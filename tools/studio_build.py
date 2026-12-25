#!/usr/bin/env python3
"""Assemble the studio page (studio/README.md): the pinned sound engine, the sounds the songs use, and the page's own files.

    python3 tools/studio_build.py            # studio/vendor/ and studio/dist/ (both git-ignored)
    python3 tools/studio_build.py --export   # also re-export every week that has a studio.json

What goes into the page: synths, effects and samples of the songs, of the sound library (studio/src/sounds/library.json), and of every studio/src/*/needs.json
({"defs": ["fx_echo", ...], "samples": ["bd_haus", ...]}); the studio's own synths (studio/data/defs/*.scsyndef, tools/studio_defs.py).
studio/dist/ is what gets published. Nothing third-party is kept in the repository: the engine and the MP3 encoder are
downloaded from npm at the versions below and checked against their published sha512.
"""
import base64, concurrent.futures, glob, hashlib, io, json, os, re, shutil, subprocess, sys, tarfile, urllib.request, wave, zlib

import studio_split

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ST = os.path.join(ROOT, "studio"); VENDOR = os.path.join(ST, "vendor"); DIST = os.path.join(ST, "dist"); CACHE = os.path.join(ST, ".cache")
SP = "/usr/share/sonic-pi"
PACKAGES = {   # name: (version, sha512, {file or folder in the package: place in vendor/})
    "supersonic-scsynth": ("0.104.0", "2/F1JfJIobrXvl7xt3nES1hQzfBh0yj5aXgkdNrXKtDo2alupn5LJXXpPvRClduBNCXLn7yGVtWtlO6H3tZkNg==",
        {"dist/supersonic.js": "engine/client/", "dist/osc_channel.js": "engine/client/", "dist/osc_fast.js": "engine/client/", "dist/osc_in_pump.js": "engine/client/", "dist/midi_event.js": "engine/client/", "dist/chunks/": "engine/client/chunks/", "dist/workers/": "engine/client/workers/", "LICENSE": "engine/LICENSE.txt", "COPYING": "engine/COPYING.txt"}),
    "supersonic-scsynth-core": ("0.104.0", "X43DFsS/8M+Jj+q93qKoyeeIFgPh9DKrW8SinPtESaTefhvsvLGT3WtO7PUwD8i5buuLXaN37x3dCP+mmjoQrA==",
        {"wasm/clockwork-scsynth.wasm": "engine/core/wasm/clockwork-scsynth.txt", "workers/clockwork_audio_worklet.js": "engine/core/workers/"}),
    "wasm-media-encoders": ("0.7.0", "Sp4wUasgxOK/IFfNhpon6LQQgYGwtpxyV4isjGIe1rvhnJL3w2KYr4f+CdqDNtGPDcgCDRY+uBanVfSx6Si0WQ==",   # MIT, with LAME (LGPL-2) inside: its text is that of clip/LICENSE-ffmpeg.txt
        {"dist/umd/WasmMediaEncoder.min.js": "lame.js", "wasm/mp3.wasm": "lame.txt", "LICENSE": "lame-LICENSE.txt"}),
    "onnxruntime-web": ("1.31.1", "5GeH+bWQ+HxM10z7erGlsWqryrwMbSvm/1tkIsKTT48g0fI19VXVVC435t4t7VsPdSQeS7NmuZPXrQ73k82URw==",   # MIT
        {"dist/ort.wasm.min.mjs": "split/ort.js", "dist/ort-wasm-simd-threaded.mjs": "split/ort-wasm.js", "dist/ort-wasm-simd-threaded.wasm": "split/ort-wasm.bin"}),
    "mediabunny": ("1.66.8", "/1FZuI/nWLOxvDSNTyTh5dYaVenQvAzfBm3c+jkVCiaPeuR1rSoEKS5plM8l8cJxp2TLD3BhNNtYVp4lHkh4Og==",   # MPL-2.0
        {"dist/bundles/mediabunny.min.mjs": "clip/mediabunny.js", "LICENSE": "clip/LICENSE-mediabunny.txt"}),
    "@mediabunny/aac-encoder": ("1.66.8", "5hmiSA0KRHbQh8K+xvVBIjzfLQUckiNPpv8Kw9DQ7tbj0xZlTHsx9VMblF11afxnHjcsYdIHQRh+MV5djPbFCA==",   # MPL-2.0 (the same text as mediabunny's), with FFmpeg's encoder (LGPL-2.1) inside
        {"dist/bundles/mediabunny-aac-encoder.min.mjs": "clip/aac.js", "licenses/ffmpeg/COPYING.LGPLv2.1": "clip/LICENSE-ffmpeg.txt", "licenses/ffmpeg/LICENSE.md": "clip/LICENSE-ffmpeg-parts.txt"}),
}

JOINER = {"esbuild-wasm": ("0.25.12", "rZqkjL3Y6FwLpSHzLnaEy8Ps6veCNo1kZa9EOfJvmWtBq5dJH4iVjfmOO6Mlkv9B0tt9WFPFmb/VxlgJOnueNg==",   # used here only, nothing of it is in the page
    {"lib/main.js": "esbuild/lib/", "bin/esbuild": "esbuild/bin/", "esbuild.wasm": "esbuild/", "wasm_exec.js": "esbuild/", "wasm_exec_node.js": "esbuild/", "package.json": "esbuild/"})}


def package(name, packages=PACKAGES, into=VENDOR):
    version, sha, take = packages[name]; base = name.split("/")[-1]; path = os.path.join(CACHE, f"{base}-{version}.tgz")
    if not os.path.exists(path):
        os.makedirs(CACHE, exist_ok=True)
        with urllib.request.urlopen(f"https://registry.npmjs.org/{name}/-/{base}-{version}.tgz", timeout=120) as r: data = r.read()
        open(path, "wb").write(data)
    data = open(path, "rb").read()
    if base64.b64encode(hashlib.sha512(data).digest()).decode() != sha: os.remove(path); sys.exit(f"{name} {version}: checksum mismatch")
    with tarfile.open(fileobj=io.BytesIO(data)) as t:
        for m in t.getmembers():
            rel = m.name.split("/", 1)[-1]
            for src, dst in take.items():
                if m.isfile() and (rel == src or (src.endswith("/") and rel.startswith(src))):
                    out = os.path.join(into, dst + rel[len(src):] if src.endswith("/") else dst + os.path.basename(src) if dst.endswith("/") else dst)
                    os.makedirs(os.path.dirname(out), exist_ok=True); open(out, "wb").write(t.extractfile(m).read())


def packed(path):
    # raw, without a zlib header: what the page unpacks with DecompressionStream
    z = zlib.compressobj(9, zlib.DEFLATED, -15); b = z.compress(open(path, "rb").read()) + z.flush(); open(path, "wb").write(b)


def piano(out):
    """the sample table behind the :piano synth (mda Piano by Paul Kellett, port by Dan Stowell; MIT or GPL-2+), as a WAV"""
    b = open("/usr/lib/SuperCollider/plugins/MdaUGens.so", "rb").read(); mark = b.find(bytes.fromhex("2400000025000000" + "00000000" + "b38d0000"))
    n = 586348; start = 0x2000 + 32
    if mark < 0 or not (0x2000 <= start < mark or mark < start): sys.exit("piano table not found")
    with wave.open(out, "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(44100); w.writeframes(b[start:start + 2 * n])


def as_text(path):
    """base64: whoever the page is shared with gets text files, but not .bin or .flac"""
    b = open(path, "rb").read(); open(path, "wb").write(base64.b64encode(b))


def flac(source, name):
    """half the size of a WAV and the same numbers"""
    out = os.path.join(VENDOR, "samples", name + ".txt")
    if not os.path.exists(out): subprocess.run(["sox", source, "-b", "16", "-C", "8", "-t", "flac", out + ".part"], check=True); as_text(out + ".part"); os.replace(out + ".part", out)


MOST = 512   # files in one version of a page; the platform refuses more


def together(played):
    """Small sounds that are needed together travel in one file, and packs.js tells engine.js where each of them lies; the tools' style sheets and the licences become one file each"""
    at = {}; here = lambda f: os.path.join(DIST, f); size = lambda f: os.path.getsize(here(f)); library = json.load(open(here("sounds/library.json"))); alone = set(json.loads(subprocess.run(["node", os.path.join(ROOT, "tools/studio_used.mjs")], capture_output=True, text=True, check=True).stdout))

    def pack(name, files):
        if len(files) < 2: return
        end = 0
        with open(here(name), "wb") as out:
            for f in files: b = open(here(f), "rb").read(); out.write(b); at[f] = [name, end, end + len(b)]; end += len(b); os.remove(here(f))

    def packs(name, files, most=450e3):
        full = [[]]
        for f in files:
            if full[-1] and sum(map(size, full[-1])) + size(f) > most: full.append([])
            full[-1].append(f)
        for n, l in enumerate(full): pack(name % (n + 1), l)

    samples = sorted((os.path.relpath(f, DIST) for f in glob.glob(here("vendor/samples/*.txt"))), key=size); own = lambda f: os.path.basename(f)[:-4] in played
    packs("vendor/samples/played-%d.txt", [f for f in samples if own(f) and size(f) < 50e3 and f not in alone], 1e6); packs("vendor/samples/more-%d.txt", [f for f in samples if not own(f) and size(f) < 160e3 and f not in alone])
    order = []; sources = {k: v["src"] for k, v in library["samples"].items() if v.get("src")}
    kits = {}   # a recorded kit is played as a whole, but the library is sorted by kind: each kit gets packs of its own, also where a style plays it (`alone`)
    for s in library["sounds"]:
        for f in [sources[l["y"][1:]] for l in s["voice"]["layers"] if l["y"][1:] in sources]:
            if f in order: continue
            order.append(f)
            if s["id"].startswith("live-"): kits.setdefault(s["id"].split("-")[1], []).append(f)
    packs("sounds/instruments/small-%d.mp3", [f for f in order if size(f) < 150e3 and f not in alone and not any(f in l for l in kits.values())])
    for kit, l in kits.items(): packs(f"sounds/instruments/{kit}-%d.mp3", [f for f in l if size(f) < 150e3])
    if max(end for _, _, end in at.values()) > 2e6: sys.exit("a pack is too large to wait for")
    s = open(here("packs.js")).read(); open(here("packs.js"), "w").write(s.replace("PACKED = {}", "PACKED = {\n" + ",\n".join(f"  {json.dumps(k)}: {json.dumps(v)}" for k, v in sorted(at.items())) + "\n}"))
    names = [*re.findall(r"'(\w+)'", re.search(r"^const FIRST = .*$", open(here("tools.js")).read(), re.M)[0]), "loop"]; sheets = [here(f"{n}/style.css") for n in names if os.path.exists(here(f"{n}/style.css"))]
    if set(sheets) != set(glob.glob(here("*/style.css"))): sys.exit("tools.js does not name every tool that has a style.css")
    open(here("tools.css"), "w").write("\n".join(open(f).read() for f in sheets)); licences = sorted(f for f in glob.glob(here("vendor/**/*LICENSE*"), recursive=True))
    open(here("vendor/LICENSES.txt"), "w").write("\n\n".join(f"{'=' * 20} {os.path.relpath(f, here('vendor'))} {'=' * 20}\n\n{open(f).read()}" for f in licences))
    for f in [*sheets, *licences]: os.remove(f)


def imports(path, seen):
    if path in seen: return seen
    seen[path] = True
    for rel in re.findall(r"""^\s*(?:import|export)\b(?:[^;'"]*?\bfrom)?\s*['"](\.[^'"]+)['"]""", open(path).read(), re.M):
        f = os.path.normpath(os.path.join(os.path.dirname(path), rel))
        if os.path.exists(f): imports(f, seen)
    return seen


def ahead():
    """browsers find modules one behind the other: index.html names them all, the tools' own for later (tools.js)"""
    page = os.path.join(DIST, "index.html"); link = lambda f, low='': f'<link rel="modulepreload"{low} href="./{os.path.relpath(f, DIST)}">'; now = imports(os.path.join(DIST, "main.js"), {}); later = {}
    for f in [*sorted(glob.glob(os.path.join(DIST, "*/index.js"))), os.path.join(DIST, "sounds/panel.js"), os.path.join(DIST, "find.js")]: imports(f, later)
    s = open(page).read(); head = "\n".join([*map(link, now), '<link rel="preload" as="fetch" crossorigin href="./songs/index.json">', f'<template id="later">{"".join(link(f, ' fetchpriority="low"') for f in later if f not in now)}<link rel="preload" as="fetch" crossorigin href="./sounds/library.json"></template>'])
    sheet = '<link rel="stylesheet" href="./style.css">'
    if "</head>" not in s or sheet not in s: sys.exit("index.html has no </head>, or does not name style.css")
    s = s.replace(sheet, "<style>\n" + open(os.path.join(DIST, "style.css")).read() + "</style>", 1)   # the first thing to be seen waits for nothing
    open(page, "w").write(s.replace("</head>", head + "\n</head>", 1))


def main():
    weeks = sorted(os.path.basename(os.path.dirname(p)) for p in glob.glob(os.path.join(ROOT, "week-*/studio.json")))
    if "--export" in sys.argv:
        with concurrent.futures.ThreadPoolExecutor() as ex: codes = list(ex.map(lambda w: subprocess.run([sys.executable, os.path.join(ROOT, "tools/studio_export.py"), w, "--quiet"]).returncode, weeks))
        if any(codes): sys.exit("an export failed")
    songs = []; defs = {"sonic-pi-basic_mixer", "sonic-pi-mixer"}; samples = set(); own = {os.path.basename(f)[:-9]: f for f in glob.glob(os.path.join(ST, "data/defs/*.scsyndef"))}
    for f in glob.glob(os.path.join(ST, "src/*/needs.json")) + glob.glob(os.path.join(ST, "src/sounds/library.json")):
        n = json.load(open(f)); defs |= {"sonic-pi-" + k for k in [*n.get("defs", []), *n.get("scale", {})]}; samples |= {k for k in n.get("samples", {}) if not (isinstance(n["samples"], dict) and n["samples"][k].get("src"))}
    for w in weeks:
        p = json.load(open(os.path.join(ST, "songs", f"w{w[-2:]}.json"))); defs |= {"sonic-pi-" + k for k in p["scale"]}; samples |= set(p["samples"])
        songs.append(dict(week=p["week"], title=p["title"], genre=p["genre"], bpm=p["bpm"], key=p["key"], seconds=round(p["length"] * 60 / p["bpm"], 1)))
    os.makedirs(os.path.join(VENDOR, "samples"), exist_ok=True)
    list(map(package, PACKAGES)); aac = os.path.join(VENDOR, "clip/aac.js"); code = open(aac).read().replace('from"mediabunny"', 'from"./mediabunny.js"'); open(aac, "w").write(code)   # a page without an import map does not know packages by name
    packed(os.path.join(VENDOR, "split/ort-wasm.bin")); core = os.path.join(VENDOR, "engine/core/wasm/clockwork-scsynth.txt"); packed(core); as_text(core); lame = os.path.join(VENDOR, "lame.txt"); packed(lame); as_text(lame); studio_split.main(os.path.join(VENDOR, "split"), CACHE)
    open(os.path.join(VENDOR, "split/LICENSE-onnxruntime.txt"), "w").write(studio_split.LICENCE.split("\n\n", 1)[1].replace("(c) 2019-present, Deezer SA.", "(c) Microsoft Corporation"))
    defs = {k for k in defs if not re.match(r"sonic-pi-(fx_)?studio_", k)} | set(own); place = lambda k: own.get(k) or next(f for f in (os.path.join(SP, "synthdefs/compiled", k + ".scsyndef"), os.path.join(ST, "data/defs", k + ".scsyndef")) if os.path.exists(f))
    row = lambda k: json.dumps(k) + ":" + json.dumps(base64.b64encode(open(place(k), "rb").read()).decode())
    open(os.path.join(VENDOR, "synthdefs.json"), "w").write("{\n" + ",\n".join(row(k) for k in sorted(defs)) + "\n}\n")
    with concurrent.futures.ThreadPoolExecutor() as ex: list(ex.map(lambda n: flac(os.path.join(SP, "samples", n + ".flac"), n), samples))
    if "sonic-pi-piano" in defs: wav = os.path.join(CACHE, "mda_piano.wav"); piano(wav); flac(wav, "mda_piano")
    for f in glob.glob(os.path.join(VENDOR, "samples/*")):
        if not f.endswith(".txt") or os.path.basename(f)[:-4] not in samples | {"mda_piano"}: os.remove(f)
    open(os.path.join(ST, "songs/index.json"), "w").write("[\n" + ",\n".join(json.dumps(s, ensure_ascii=False) for s in songs) + "\n]\n")
    shutil.rmtree(DIST, ignore_errors=True); shutil.copytree(os.path.join(ST, "src"), DIST, ignore=shutil.ignore_patterns("needs.json", "*.md"))
    shutil.copytree(os.path.join(ST, "songs"), os.path.join(DIST, "songs")); shutil.copytree(VENDOR, os.path.join(DIST, "vendor"))
    for old in ("wasm", "bin"):   # from builds before it was text
        if os.path.exists(f := os.path.join(DIST, "vendor/engine/core/wasm/clockwork-scsynth." + old)): os.remove(f)
    together(set(json.load(open(os.path.join(ST, "src/rack/needs.json"))).get("samples", [])) | {k for w in weeks for k in json.load(open(os.path.join(ST, "songs", f"w{w[-2:]}.json")))["samples"]})
    package("esbuild-wasm", JOINER, CACHE)
    if subprocess.run(["node", os.path.join(ROOT, "tools/studio_join.mjs"), DIST, os.path.join(CACHE, "esbuild")]).returncode: sys.exit("the scripts could not be joined")
    ahead()
    files = [os.path.join(d, f) for d, _, fs in os.walk(DIST) for f in fs]; size = sum(map(os.path.getsize, files))
    print(f"studio/dist: {len(files)} files, {size / 1e6:.1f} MB, songs {', '.join(w[-2:] for w in weeks)}, {len(defs)} synths and effects, {len(samples)} samples")
    if max(map(os.path.getsize, files)) > 30e6: sys.exit("a file is too large to publish (32 MB)")
    if len(files) > MOST or size > 180e6: sys.exit(f"too large: {MOST} files, 180 MB")   # one publish call takes 256 files and 64 MB, the rest goes in further calls


if __name__ == "__main__": main()
