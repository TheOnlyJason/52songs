#!/usr/bin/env python3
"""The sound library of the studio: writes studio/src/sounds/library.json (committed) from the table in tools/studio_soundlist.py.

    python3 tools/studio_sounds.py              # measures what is new or changed (studio/.cache/sounds.json remembers the rest), then writes
    python3 tools/studio_sounds.py --list       # and prints a line for every sound
    python3 tools/studio_sounds.py bass-acid ...# prints these, with every note that was tried

Every sound is played by the page's own engine (tools/studio_measure.cjs; needs studio/vendor: python3 tools/studio_build.py) at a pitch usual for its kind and
over its range. From that: `f`, what it is like (studio/src/sounds/measure.js), and its level: all sounds of a kind are equally loud. A sound that is out of
tune, silent, clicks at its end or never ends is reported. studio/src/sounds/README.md has the format.
"""
import functools, hashlib, json, math, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "tools"))
from studio_soundlist import S
INFO = json.load(open(os.path.join(ROOT, "studio/data/synthinfo.json"))); DEFS = os.path.join(ROOT, "studio/data/defs"); CACHE = os.path.join(ROOT, "studio/.cache/sounds.json"); OUT = os.path.join(ROOT, "studio/src/sounds/library.json")
LENGTH = {m[1]: float(m[2]) for m in re.finditer(r"^\| (\w+) \| ([\d.]+) \|", open(os.path.join(ROOT, "docs/samples.md")).read(), re.M)}
CHANNELS = functools.cache(lambda n: (open(f"/usr/share/sonic-pi/samples/{n}.flac", "rb").read(24)[20] >> 1 & 7) + 1)   # from the head of the file
TIMES = {"attack", "decay", "sustain", "release"}
DRUMS = {"kick", "snare", "clap", "hat", "open hat", "rim", "tom", "perc", "cymbal", "shaker", "cowbell"}; FREE = DRUMS | {"fx", "texture", "loop"}
#        pitch to measure at, range to try, loudness (its loudest moment as an ear hears it, before the song's own level)
KINDS = {"808": (33, (24, 48), -12), "sub": (33, (24, 45), -15), "bass": (36, (26, 55), -13), "piano": (60, (28, 96), -18), "keys": (60, (36, 88), -18), "organ": (60, (36, 84), -19), "pad": (60, (36, 84), -21), "strings": (60, (40, 88), -20), "pluck": (60, (40, 88), -18), "bell": (72, (48, 96), -20), "lead": (72, (48, 91), -15), "brass": (60, (40, 79), -17), "choir": (62, (45, 84), -19), "guitar": (52, (40, 79), -17), "wind": (72, (55, 91), -17),
         "kick": (60, None, -14), "snare": (60, None, -13), "clap": (60, None, -15), "hat": (60, None, -23), "open hat": (60, None, -21), "rim": (60, None, -20), "tom": (60, None, -14), "perc": (60, None, -17), "cymbal": (60, None, -19), "shaker": (60, None, -24), "cowbell": (60, None, -19), "fx": (60, None, -17), "texture": (60, None, -26), "loop": (60, None, -15)}


def params(key):
    """names and defaults of a synth, from its compiled definition"""
    path = next(p for p in (f"{DEFS}/{key}.scsyndef", f"{DEFS}/sonic-pi-{key}.scsyndef", f"/usr/share/sonic-pi/synthdefs/compiled/sonic-pi-{key}.scsyndef") if os.path.exists(p)); b = open(path, "rb").read(); w = 4 if b[7] == 2 else 2; o = 11 + b[10]; num = lambda o: int.from_bytes(b[o:o + w], "big")   # two versions of the format
    o += w + 4 * num(o); n = num(o); o += w + 4 * n; n = num(o); o += w; names = []
    for _ in range(n): k = b[o]; names.append(b[o + 1:o + 1 + k].decode()); o += 1 + k + w
    return names, hashlib.sha1(b).hexdigest()
def scale_of(key):
    if key in INFO: return INFO[key]["scale"]
    names, _ = params(key); return [n for n in names if (n.endswith("_slide") and not n.startswith("lfo")) or (n in TIMES and not key.startswith("sc808_"))]


REAL = json.load(open(os.path.join(ROOT, "studio/data/instruments.json"))) if os.path.exists(os.path.join(ROOT, "studio/data/instruments.json")) else {}


def library():
    scale, samples, out = {}, {}, []
    for s in S:
        layers = []
        for la in s["layers"]:
            la = json.loads(json.dumps(la))
            if la["y"][0] == "*": la["p"] = f"studio_sampler{'2' if REAL[la['y'][1:]]['channels'] == 2 else ''}" if la["y"][1:] in REAL else f"basic_{'mono' if CHANNELS(la['y'][1:]) == 1 else 'stereo'}_player"
            key = la["p"] if la["y"][0] == "*" else la["y"]; scale.setdefault(key, scale_of(key)); names, _ = params(key); wrong = [k for k in la["a"] if k not in names and not (k in ("key", "hit") and la["y"][1:] in REAL)]
            if wrong: sys.exit(f"{s['id']}: {key} has no {wrong}")
            if la["y"][1:] in REAL and la["y"][0] == "*": r = REAL[la["y"][1:]]; samples[la["y"][1:]] = dict(dur=r["dur"], players=[la["p"]], src=r["src"], zones=r["zones"])
            elif la["y"][0] == "*": x = samples.setdefault(la["y"][1:], dict(dur=LENGTH[la["y"][1:]], players=[])); x["players"] = sorted({*x["players"], la["p"]})
            layers.append(la)
        out.append({**{k: s[k] for k in ("id", "name", "kind", "tags")}, **{k: s[k] for k in ("beats", "range") if k in s and not isinstance(s[k], str)}, **({"range": [min(z["lo"] for z in REAL[s["range"]]["zones"]), max(z["hi"] for z in REAL[s["range"]]["zones"])]} if isinstance(s.get("range"), str) else {}), "voice": dict(len=s["len"], layers=layers)})
    return dict(v=2, bpm=120, scale=scale, samples=samples, sounds=out)


def tries(s):
    ref, span, _ = KINDS[s["kind"]]; ln = s["voice"]["len"]; room = min(ln / 2 + (7 if s["kind"] in ("texture", "loop", "cymbal", "bell", "fx") else 4), 14)
    if not span: return [[ref, ln, room]]
    lo, hi = s.get("range", span); return [[ref, ln, room]] + [[n, 2.4, 1.5] for n in sorted({lo, hi, *range(lo + 7, hi - 3, 9)})]


def measured(lib, only=None):
    cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}; own = open(os.path.join(ROOT, "studio/src/sounds/measure.js")).read(); defs = {k: params(k)[1] for k in lib["scale"]}; todo = []; marks = {}
    for s in lib["sounds"]:
        keys = [la.get("p") or la["y"] for la in s["voice"]["layers"]]; x = {**s, "notes": tries(s)}; marks[s["id"]] = h = hashlib.sha1(json.dumps([s["voice"], x["notes"], [defs[k] for k in keys], own, [lib["samples"].get(la["y"][1:]) for la in s["voice"]["layers"]]]).encode()).hexdigest()
        if h not in cache: todo.append(dict(id=s["id"], voice=s["voice"], notes=x["notes"]))
    if todo:
        print(f"measuring {len(todo)} sounds", flush=True); a, b = CACHE + ".in", CACHE + ".out"; os.makedirs(os.path.dirname(CACHE), exist_ok=True); todo.sort(key=lambda s: -sum(n[2] for n in s["notes"])); json.dump(dict(lib=dict(scale=lib["scale"], samples=lib["samples"]), list=todo), open(a, "w"))
        subprocess.run(["node", os.path.join(ROOT, "tools/studio_measure.cjs"), a, b], check=True); got = json.load(open(b)); cache.update({marks[i]: x for i, x in got.items()}); cache = {h: cache[h] for h in marks.values() if h in cache}; json.dump(cache, open(CACHE, "w"))
    return {i: cache[h] for i, h in marks.items()}


def faults(s, got):
    out = []; f = got[0]; pitched = KINDS[s["kind"]][1]
    if any(x.get("silent") for x in got): return [f"silent at {[x['n'] for x in got if x.get('silent')]}"]
    if any(x["last"] > 0.003 for x in got[:1]) and s["kind"] not in ("loop",): out.append(f"still sounds at the end ({f['last']:.3f})")
    if pitched:
        loose = 40 if 'wobbly' in s['tags'] or s['id'] == 'real-tremolo' else 16 if 'bowed' in s['tags'] else 14 if 'real' in s['tags'] and s['kind'] != 'piano' and f['width'] <= .04 else 25 if s['id'] == 'pad-glass' or s['kind'] == 'piano' else 20 if any((la['a'].get('detune', 0) > 3 or la['a'].get('det', 0) > 3 or la['y'] in ('supersaw', 'hoover', 'dsaw', 'prophet')) for la in s['voice']['layers']) or f['width'] > .04 else 7; off = [(x["n"], round(x["cents"], 1)) for x in got if x["cents"] is not None and abs(x["cents"]) > loose * (1.6 if x["n"] < 45 else 1)]; none = [x["n"] for x in got if x["cents"] is None and (x["over"] is None or abs(x["over"]) > 8)]
        if off: out.append(f"out of tune: {off}")
        if none: out.append(f"no clear pitch at {none}")
        lv = [x["db"] for x in got[1:]]
        if max(lv) - min(lv) > (22 if s['kind'] in ('808', 'sub', 'bass') else 16): out.append(f"uneven: {[(x['n'], x['db']) for x in got[1:]]}")
    if f["db"] < -55: out.append("hardly heard")
    return out


def main():
    lib = library(); got = measured(lib); pick = [a for a in sys.argv[1:] if a[0] != "-"]; bad = 0
    for s in lib["sounds"]:
        g = got[s["id"]]; f = {k: v for k, v in g[0].items() if k not in ("n", "cents", "over", "last")}; gain = 10 ** ((KINDS[s["kind"]][2] - f.get("db", -60)) / 20); loud = f.get("peak", 0) * gain
        if loud > 2.4: gain *= 2.4 / loud   # a very short click would need a level that overloads the mix
        for la in s["voice"]["layers"]: la["amp"] = float(f"{la['amp'] * gain:.4g}")
        for k in ("db", "peak"): f[k] = round(f[k] + 20 * math.log10(gain), 1) if k == "db" else round(f[k] * gain, 3)
        s["f"] = {k: v for k, v in f.items() if k not in ("silent",)}; w = faults(s, g); bad += len(w) > 0
        if w: print(f"{s['id']}: {'; '.join(w)}")
        if "--list" in sys.argv or s["id"] in pick: print(f"{s['kind']:9}{s['id']:22}" + " ".join(f"{k} {f[k]}" for k in ("hz", "clear", "bright", "top", "low", "attack", "decay", "len", "tail", "punch", "noise", "width", "peak") if k in f) + f" gain {gain:.2f}")
        if s["id"] in pick: [print("     ", x["n"], x["cents"], x["over"], x["db"], x["hz"], x["bright"], x["len"], x["last"]) for x in g]
    rows = ",\n  ".join(json.dumps(s, separators=(",", ":")) for s in lib["sounds"])
    open(OUT, "w").write('{"v": 2, "bpm": 120,\n "scale": %s,\n "samples": %s,\n "sounds": [\n  %s\n ]}\n' % (json.dumps(lib["scale"]), json.dumps(lib["samples"]), rows)); print(f"{len(S)} sounds, {len(lib['scale'])} synths, {len(lib['samples'])} samples, {os.path.getsize(OUT) / 1e3:.0f} KB, {bad} with something to look at")


if __name__ == "__main__":
    if "--needs" in sys.argv:   # the table alone, so that the build has the synths and samples it is measured with
        lib = library(); json.dump(lib, open(OUT, "w")); print(len(S), "sounds, not measured")
    else: main()
