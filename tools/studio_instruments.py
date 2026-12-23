#!/usr/bin/env python3
"""Real instruments recorded note by note: cut out of the MuseScore General sound font (MIT, parts CC0 and public domain; studio/src/sounds/instruments/CREDITS.txt) into one MP3 for each.

    python3 -I tools/studio_instruments.py MuseScore_General_Full.sf3 [names]   # from the Ubuntu package musescore-general-soundfont-lossless / musescore-general-soundfont 0.2.1

Writes src/sounds/instruments/NAME.mp3 and data/instruments.json: {real_NAME: {dur, src, zones, about}}. A zone: {lo, hi, root, start, end} (seconds in the file) and, where needed, loop [from, to], gain,
v [from, to] (which accents), tone (Hz), fade (dB a second), low (dB at which that ends), wait (seconds before it), key (a drum: its number). tools/studio_soundlist.py makes sounds of them.
Every file begins with a click at 0.05 s: an MP3 decoder may add a little silence at the start, and the page (src/zones.js) sees by the click how much.
"""
import concurrent.futures, json, math, os, struct, subprocess, sys
sys.path[:0] = [p for p in ("/usr/lib/python3/dist-packages",) if p not in sys.path]
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, "studio/src/sounds/instruments"); TABLE = os.path.join(ROOT, "studio/data/instruments.json"); RATE, CLICK, LEAD, GAP = 44100, 0.05, 0.15, 0.06
# name: (bank, program, {step: semitones between the recorded notes that are kept, sec: longest at middle C, vel: velocities that get recordings of their own, stereo, lo, hi: range, skip: recorded notes that are out of tune with themselves, start: dB under its full level at which a slow note may begin})
LIST = {
    "grand": (0, 0, dict(step=5, sec=3.6, vel=(55, 100), stereo=1, lo=24, hi=105, tone=20000)), "tine": (0, 4, dict(vel=(40, 72, 104), step=5, sec=4)), "harpsichord": (0, 6, {}), "clavinet": (0, 7, {}), "celesta": (0, 8, dict(partials=(1,))), "glockenspiel": (0, 9, dict(partials=(1,))), "vibraphone": (0, 11, dict(partials=(1,))), "marimba": (0, 12, dict(partials=(1,))), "xylophone": (0, 13, dict(partials=(1,))), "dulcimer": (0, 15, {}),
    "jazz-organ": (0, 17, dict(step=5, sec=3)), "rock-organ": (0, 18, dict(step=5)), "church-organ": (0, 19, dict(step=5, skip=(60,))), "reed-organ": (0, 20, {}), "accordion": (0, 21, {}), "harmonica": (0, 22, {}),
    "nylon": (0, 24, {}), "steel": (0, 25, {}), "jazz-guitar": (0, 26, dict(vel=(50, 100))), "clean-guitar": (0, 27, dict(vel=(50, 100))), "muted-guitar": (0, 28, dict(hi=60, skip=(65,))), "overdrive": (0, 29, dict(sec=5, skip=(50,))), "distortion": (0, 30, dict(sec=5)),
    "upright": (0, 32, {}), "finger-bass": (0, 33, {}), "pick-bass": (0, 34, {}), "fretless": (0, 35, {}), "slap-bass": (0, 36, {}), "pop-bass": (0, 37, {}),
    "violin": (0, 40, {}), "viola": (0, 41, {}), "cello": (0, 42, dict(vel=(100,), lo=36)), "contrabass": (0, 43, {}), "tremolo": (0, 44, dict(lo=40, partials=(), start=12, stereo=1, step=5, sec=4)), "pizzicato": (0, 45, dict(stereo=1, step=4, sec=2)), "harp": (0, 46, {}), "timpani": (0, 47, dict(partials=())), "strings-fast": (0, 48, dict(hi=96, start=12, stereo=1, step=5, sec=4)), "strings-slow": (0, 49, dict(start=22, stereo=1, step=5, sec=5)),
    "choir": (0, 52, dict(stereo=1)), "oohs": (0, 53, {}), "trumpet": (0, 56, {}), "trombone": (0, 57, {}), "tuba": (0, 58, dict(lo=26, hi=64)), "muted-trumpet": (0, 59, {}), "horns": (0, 60, {}), "brass-section": (0, 61, {}), "soprano-sax": (0, 64, {}), "alto-sax": (0, 65, {}), "tenor-sax": (0, 66, {}), "baritone-sax": (0, 67, {}), "oboe": (0, 68, {}), "english-horn": (0, 69, {}), "bassoon": (0, 70, {}), "clarinet": (0, 71, {}),
    "flute": (0, 73, {}), "recorder": (0, 74, {}), "pan-flute": (0, 75, {}), "shakuhachi": (0, 77, {}), "sitar": (0, 104, {}), "banjo": (0, 105, {}), "shamisen": (0, 106, {}), "koto": (0, 107, {}), "kalimba": (0, 108, dict(partials=(1,))), "steel-drums": (0, 114, dict(partials=(1,))),
}
# held as long as wanted: a loop in them does not die away
HELD = set("jazz-organ rock-organ church-organ reed-organ accordion harmonica violin viola cello contrabass tremolo strings-fast strings-slow choir oohs trumpet trombone tuba muted-trumpet horns brass-section soprano-sax alto-sax tenor-sax baritone-sax oboe english-horn bassoon clarinet flute recorder pan-flute shakuhachi".split())
# drum kits: name: (bank, program, the General MIDI drum notes that are kept)
KITS = {"kit": (128, 0, [36, 38, 37, 40, 42, 44, 46, 41, 45, 48, 49, 51, 53, 55, 57]), "jazz-kit": (128, 32, [36, 38, 37, 42, 46, 41, 45, 48, 49, 51]), "brushes": (128, 40, [38, 39, 40, 42, 46]), "power-kit": (128, 16, [36, 38, 41, 45, 48]), "hand-percussion": (128, 0, [39, 54, 56, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 73, 74, 75, 76, 77, 78, 79, 80, 81]), "orchestra-kit": (128, 48, [36, 38, 57, 59])}


def font(path):
    """the presets of a sound font: {(bank, program): (name, [zone])}; a zone: {key, vel, s, root, corr, g: {generator: value}}"""
    b = open(path, "rb").read(); at = {}
    def walk(o, e):
        while o + 8 <= e:
            i, n = b[o:o + 4], struct.unpack("<I", b[o + 4:o + 8])[0]
            if i in (b"RIFF", b"LIST"): walk(o + 12, o + 8 + n)
            else: at[i.decode("latin1")] = (o + 8, n)
            o += 8 + n + (n & 1)
    walk(0, len(b)); rec = lambda k, f: [struct.unpack_from(f, b, at[k][0] + i) for i in range(0, at[k][1], struct.calcsize(f))]; word = lambda x: x.split(b"\0")[0].decode("latin1")
    ph, pb, pg, ih, ib, ig, sh = rec("phdr", "<20sHHHIII"), rec("pbag", "<HH"), rec("pgen", "<HH"), rec("inst", "<20sH"), rec("ibag", "<HH"), rec("igen", "<HH"), rec("shdr", "<20sIIIIIBbHH")
    def gens(bags, g, a, z): return [{op: (v & 255, v >> 8) if op in (43, 44) else v - 65536 if v > 32767 else v for op, v in g[bags[i][0]:bags[i + 1][0]]} for i in range(a, z)]
    cut = lambda a, b: (max(a[0], b[0]), min(a[1], b[1])); out = {}; ANY = (0, 127); BASE = {8: 13500, 33: -12000, 34: -12000, 35: -12000, 36: -12000, 38: -12000}
    for i, p in enumerate(ph[:-1]):
        zs = gens(pb, pg, p[3], ph[i + 1][3]); common = zs[0] if zs and 41 not in zs[0] else {}; rows = []
        for z in (z for z in zs if 41 in z):
            z = {**common, **z}; own = gens(ib, ig, ih[z[41]][1], ih[z[41] + 1][1]); g0 = own[0] if own and 53 not in own[0] else {}
            for q in (q for q in own if 53 in q):
                d = {**g0, **q}; k, v = cut(d.get(43, ANY), z.get(43, ANY)), cut(d.get(44, ANY), z.get(44, ANY))
                if k[0] > k[1] or v[0] > v[1]: continue
                for o, x in z.items():
                    if o not in (41, 43, 44): d[o] = d.get(o, BASE.get(o, 0)) + x
                h = sh[q[53]]; rows.append(dict(key=k, vel=v, s=q[53], root=d[58] if d.get(58, -1) >= 0 else h[6], corr=h[7], g=d))
        out[p[2], p[1]] = (word(p[0]), rows)
    def audio(s):
        h = sh[s]; o = at["smpl"][0]; r = subprocess.run(["ffmpeg", "-v", "error", "-i", "pipe:0", "-f", "f32le", "-ac", "1", "pipe:1"], input=b[o + h[1]:o + h[2]], stdout=subprocess.PIPE, check=True); return np.frombuffer(r.stdout, np.float32).astype(np.float64), h[5], h[3], h[4]
    return out, audio


cents = lambda x: 2 ** (x / 1200)
def resample(x, frm):
    """to 44.1 kHz through the spectrum: exact for whole recordings"""
    if frm == RATE: return x
    pad = 2048; y = np.concatenate([np.zeros(pad), x, np.zeros(pad)]); n = len(y); m = int(round(n * RATE / frm)); X = np.fft.rfft(y); Y = np.zeros(m // 2 + 1, complex); k = min(len(X), len(Y)); Y[:k] = X[:k]; return np.fft.irfft(Y, m)[int(round(pad * RATE / frm)):][:int(round(len(x) * RATE / frm))] * m / n
def loud(x):
    """power in dB as the ear weighs it (A), over the loudest half second or so"""
    x = x[:int(RATE * 0.6)]; X = np.abs(np.fft.rfft(x * np.hanning(2 * len(x))[len(x):])) ** 2; f = np.fft.rfftfreq(len(x), 1 / RATE) ** 2; w = (12194 ** 2 * f * f / ((f + 20.6 ** 2) * np.sqrt((f + 107.7 ** 2) * (f + 737.9 ** 2)) * (f + 12194 ** 2))) ** 2; side = lambda p: 10 * math.log10(p / len(x) ** 2 * 4 + 1e-12); return (side((X * w).sum()) + side(X[f > 35 ** 2].sum())) / 2   # half as an ear weighs it, half as it is: weighed alone, low notes would need too much level
def off(x, hz, partials=(1, 2, 3, 4)):
    """by how many cents a recording is beside the pitch it should have: the middle of each partial's peak (a vibrato or a section makes it broad), the strong ones counting more"""
    a = int(RATE * min(0.12, len(x) / RATE / 4)); y = x[a:a + int(RATE * 1.6)]; n = 1 << 18; at = power = 0
    if len(y) < RATE * 0.05: return None
    X = np.abs(np.fft.rfft(y * np.hanning(len(y)), n)) ** 2; f = np.arange(len(X)) * RATE / n
    for h in partials:
        near = lambda c, w: slice(max(int(c * 2 ** (-w / 1200) * n / RATE), 1), int(c * 2 ** (w / 1200) * n / RATE) + 2)
        if hz * h * 1.05 > RATE / 2: break
        w = near(hz * h, 60); k = w.start + int(np.argmax(X[w])); w = near(k * RATE / n, 45); p = X[w].sum(); at += p * 1200 * math.log2((X[w] * f[w]).sum() / p / hz / h); power += p
    return at / power if power else None
def clear(x):
    """without what no speaker plays: the rumble under 20 Hz and a wave that does not lie around zero"""
    n = len(x); X = np.fft.rfft(np.concatenate([x, x[::-1]])); f = np.fft.rfftfreq(2 * n, 1 / RATE); return np.fft.irfft(X * np.clip((f - 14) / 8, 0, 1), 2 * n)[:n]
def held(x, a, b, seconds=2.2):
    """a recording as it sounds when it is held"""
    if b is None or b / RATE > seconds: return x
    t = np.arange(int(seconds * RATE)); p = np.where(t < b, t, a + (t - a) % (b - a)); return np.interp(p, np.arange(len(x)), x)
def seam(x, a, b):
    """how much a wave jumps where its loop closes, against how much it bends anyway around there"""
    g = np.arange(-400, 400); p = b + g; p = np.where(g < 0, p, a + g % max(b - a, 1)); y = np.interp(p, np.arange(len(x)), x); d = np.abs(np.diff(y, 2)); return d[380:420].max() / (np.sort(d)[int(len(d) * 0.98)] * 0.5 + np.sort(d)[len(d) // 2] + 1e-6)
def mend(x, a, b, hz):
    """a loop that clicks: its end moved to where the wave fits best, and then led over into the start"""
    mono = x.mean(0); was = max(seam(c, a, b) for c in x)
    if was < 3: return x, a, b
    n = np.arange(len(mono)); per = RATE / hz; w = np.arange(-min(per, 300), min(per, 300)); like = np.interp(a + w, n, mono); tries = np.arange(max(-per * (0.75 if b - a > per * 12 else 0.03), a - b + 30), per * 0.03, 0.1)   # a loop of a few waves keeps its length, or it would change the pitch; best = min(tries, key=lambda k: float(((np.interp(b + k + w, n, mono) - like) ** 2).sum())); b = b + float(best)
    f = int(min(per * 2, (b - a) / 2, a - 2, 0.02 * RATE)); y = x.copy()
    if f > 8:
        i = np.arange(int(b) - f, int(b) + 1); t = np.clip((i - (b - f)) / f, 0, 1); t = t * t * (3 - 2 * t)
        for c in range(len(y)): y[c, i] = x[c, i] * (1 - t) + np.interp(a + (i - b), n, x[c]) * t
    k = np.arange(int(b) + 1, y.shape[1])
    for c in range(len(y)): y[c, k] = np.interp(a + (k - b) % (b - a), n, x[c])
    return y, a, b
def loop_in(x, at, hz):
    """a loop near the end of a recording that is cut short: two places where the wave looks the same, the level between them evened out, the end faded into the start. Returns (x, from, to, dB a second)"""
    chans = x; mono = x.mean(0); per = RATE / hz; w = int(max(0.03 * RATE, 3 * per)); end = at - w; best = (-9, 0)
    for n in range(int(0.35 * RATE), int(min(0.9 * RATE, end * 0.5)), max(int(per / 24), 1)):
        a = mono[end - n - w // 2:end - n + w // 2]; b = mono[end - w // 2:end + w // 2]; c = float(a @ b / math.sqrt((a @ a) * (b @ b) + 1e-20))
        if c > best[0]: best = (c, n)
    n = best[1]; e = lambda i: float((mono[i - w:i + w] ** 2).mean()) + 1e-14; drop = 10 * math.log10(e(end - n) / e(end)); drop = min(max(drop, 0), 30); a = end - n; ramp = np.ones(chans.shape[1]); ramp[a:] = 10 ** (drop / 20 * np.arange(chans.shape[1] - a) / n); y = chans * ramp
    f = int(min(0.12 * RATE, n // 3, a - 1)); t = np.linspace(0, 1, f); y[:, end - f:end] = y[:, end - f:end] * np.sqrt(1 - t) + y[:, a - f:a] * np.sqrt(t) if best[0] < 0.7 else y[:, end - f:end] * (1 - t) + y[:, a - f:a] * t
    tail = int(0.03 * RATE); y = np.concatenate([y[:, :end], y[:, a:a + tail]], 1); return y, a, end, drop / (n / RATE)


def cut(name, F, audio):
    kit = name in KITS; bank, prog, o = (*KITS[name][:2], {}) if kit else LIST[name]; title, rows = F[bank, prog]; stereo = o.get("stereo"); jobs = []; vels = (45, 72, 104) if kit else o.get("vel", (100,)); edge = {1: [(0, 9)], 2: [(0, 0.72), (0.72, 9)], 3: [(0, 0.6), (0.6, 0.85), (0.85, 9)]}[len(vels)]
    for vi, vel in enumerate(vels):
        here = [r for r in rows if r["vel"][0] <= vel <= r["vel"][1] and r["root"] not in o.get("skip", ())]; groups = {}
        for r in here: groups.setdefault(r["key"], []).append(r)
        if len(groups) > 2: groups = {k: g for k, g in groups.items() if k[1] - k[0] < 60 or kit}   # a noise under all notes
        if kit:
            for note in KITS[name][2]:
                g = [r for r in here if r["key"][0] <= note <= r["key"][1]]
                if g: jobs.append((vi, note, note, note, note, g))
            continue
        keys = sorted(groups, key=lambda k: k[0]); mids = [(k, groups[k][0]["root"]) for k in keys if k[1] >= o.get("lo", 0) and k[0] <= o.get("hi", 127)]; kept = []
        for k, root in mids:
            place = min(max(root, k[0]), k[1])
            if not kept or place - kept[-1][1] >= o.get("step", 0): kept.append((k, place))
        for i, (k, place) in enumerate(kept):
            lo = o.get("lo", max(k[0], place - 5)) if i == 0 else (kept[i - 1][1] + place) // 2 + 1 if o.get("step") else k[0]; hi = o.get("hi", min(k[1], place + 7)) if i == len(kept) - 1 else (place + kept[i + 1][1]) // 2 if o.get("step") else k[1]; jobs.append((vi, lo, hi, place, None, groups[k]))
    parts, zones, t, cache, level = [], [], LEAD, {}, {}
    for vi, lo, hi, place, key, g in jobs:
        left = min(g, key=lambda r: r["g"].get(17, 0)); right = max(g, key=lambda r: r["g"].get(17, 0)); two = stereo and left is not right; take = [left, right] if two else [g[0]]; r = take[0]; d = r["g"]; root = r["root"] - d.get(51, 0) - (d.get(52, 0) + r["corr"]) / 100
        if key is not None: root = 60 - (key - root) * d.get(56, 100) / 100   # a drum: note 60 is the pitch it has in the kit
        same = tuple(q["s"] for q in take)
        if same not in cache:
            raw = [audio(s) for s in same]; _, rate, a, b = raw[0]; k = RATE / rate; ch = [clear(resample(x, rt)) for x, rt, _, _ in raw]; n = min(map(len, ch)); x = np.stack([c[:n] for c in ch]); a, b = a * k, b * k; looped = d.get(54, 0) & 1 and b > a + 8; fade = 0
            hz = 440 * 2 ** ((r["root"] - 69) / 12)
            if "start" in o:
                w = int(0.05 * RATE); e = np.sqrt(np.convolve((x ** 2).mean(0)[:3 * RATE], np.ones(w) / w, "same")); k = max(int(np.argmax(e > e.max() * 10 ** (-o["start"] / 20))) - w // 2, 0); x = x[:, k:].copy(); a -= k; b -= k; n -= k; x[:, :900] *= np.linspace(0, 1, 900)
            most = int(RATE * o.get("sec", 6) * 2 ** ((60 - min(max(r["root"], 24), 100)) / 30))
            if looped and int(b) > most + RATE // 4 and not kit: x, a, b, fade = loop_in(x, most, hz); fade = 0 if name in HELD else fade
            elif looped: tail = np.arange(int(b), int(b) + int(0.03 * RATE)); q = a + (tail - a) % (b - a); x = np.concatenate([x[:, :int(b)], np.stack([np.interp(q, np.arange(n), c) for c in x])], 1)
            else:
                top = np.abs(x).max(); live = np.nonzero(np.abs(x).max(0) > top * 10 ** (-62 / 20))[0]; x = x[:, :min(live[-1] + 200, n)].copy(); f = min(x.shape[1] // 4, 1500); x[:, -f:] *= np.linspace(1, 0, f) ** 2
            if looped: x, a, b = mend(x, a, b, hz)
            f = min(40, x.shape[1] // 8); x = x.copy()
            if np.abs(x[:, 0]).max() > 1e-3: x[:, :f] *= np.linspace(0, 1, f)
            m = off(held(x.mean(0), a, b if looped else None), hz * cents(-r["corr"]), o.get("partials", (1, 2, 3, 4))) if key is None and o.get("partials") != () else None; top = np.abs(x).max(); x = x * (0.7 / top); cache[same] = dict(start=t, end=t + x.shape[1] / RATE, loop=[t + a / RATE, t + b / RATE] if looped else None, fade=fade, wait=b / RATE if fade else 0, off=m, loud=max(loud(y[i:]) for y in [held(x.mean(0), a, b if looped else None)] for i in ((0, 13000, 26000, 40000) if name in HELD else (0,)) if not i or len(y) > i + 5000)); parts.append((t, x)); t = cache[same]["end"] + GAP
        c = cache[same]; fc = d.get(8, 13500) + (max(d.get(11, 0), 0) if d.get(26, -12000) < -2000 else 0); tone = o.get("tone") or 8.176 * cents(fc); z = dict(lo=lo, hi=hi, root=round(root if c["off"] is None or abs(c["off"]) > 45 else r["root"] - d.get(51, 0) - r["corr"] / 100 + c["off"] / 100, 3), start=round(c["start"], 6), end=round(c["end"], 6))
        if key is not None: z.update(key=key, lo=0, hi=127)
        if c["loop"]: z["loop"] = [round(v, 8) for v in c["loop"]]
        if len(vels) > 1: z["v"] = list(edge[vi])
        if tone < 15000: z["tone"] = round(tone)
        if c["loop"] and d.get(37, 0) > 200 and d.get(36, -12000) > -4000: f = 100 / cents(d[36]); z.update(fade=round(f, 2), low=round(min(d[37] / 10, 100)), wait=round(cents(d.get(35, -12000)), 3))
        if c["fade"]: z.update(fade=round(max(c["fade"], z.get("fade", 0)), 2), low=100, wait=round(c["wait"], 3))
        z["_"] = c["loud"] - (3 if tone < 3000 else 0); zones.append(z)
        if "tone" in z and len(vels) == 1: z["tone"] = max(z["tone"], 3000)
    if kit:   # drums: every hit as loud as the others of its kind is done by the library; the layers of one drum even
        for z in zones: z["gain"] = round(10 ** ((max(q["_"] for q in zones if q["key"] == z["key"]) - z["_"]) / 20), 3)
    else:
        mid = sorted(z["_"] for z in zones)[len(zones) // 2]
        for z in zones: z["gain"] = round(10 ** ((mid - z["_"]) / 20), 3)
    for z in zones: del z["_"]
    if not kit:
        for z in zones: z["lo"], z["hi"] = max(z["lo"], o.get("lo", 0)), min(z["hi"], o.get("hi", 127))
    one = []
    for z in zones:   # strengths that share a recording and its brightness are one zone
        old = next((y for y in one if y.get("v") and all(y.get(k) == z.get(k) for k in ("key", "lo", "hi", "start", "tone")) and y["v"][1] == z["v"][0]), None)
        if old: old["v"][1] = z["v"][1]
        else: one.append(z)
    for z in one:
        if z.get("v") == [0, 9]: del z["v"]
    zones = one
    if not kit:   # a note left out: its neighbours take over
        for a, b in zip(sorted(zones, key=lambda z: z["lo"]), sorted(zones, key=lambda z: z["lo"])[1:]):
            if b["lo"] > a["hi"] + 1: m = (a["hi"] + b["lo"]) // 2; a["hi"], b["lo"] = m, m + 1
    total = np.zeros((2 if stereo else 1, int((t + 0.1) * RATE))); total[:, int(CLICK * RATE)] = 0.9
    for at, x in parts: i = int(round(at * RATE)); total[:, i:i + x.shape[1]] += x
    pcm = (np.clip(total, -1, 1).T * 32767).astype("<i2").tobytes(); path = os.path.join(OUT, name + ".mp3"); subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", str(total.shape[0]), "-i", "pipe:0", "-map_metadata", "-1", "-c:a", "libmp3lame", "-q:a", "3", path], input=pcm, check=True)
    return name, dict(dur=round(t, 3), src=f"sounds/instruments/{name}.mp3", channels=total.shape[0], zones=zones), os.path.getsize(path), title, [float(round(c["off"], 1)) for c in cache.values() if c["off"] is not None and abs(c["off"]) > 12]


def main():
    F, audio = font(sys.argv[1]); names = sys.argv[2:] or [*LIST, *KITS]; os.makedirs(OUT, exist_ok=True); table = json.load(open(TABLE)) if os.path.exists(TABLE) else {}; size = 0
    with concurrent.futures.ThreadPoolExecutor(4) as ex:
        for name, row, n, title, offs in ex.map(lambda n: cut(n, F, audio), names): table["real_" + name.replace("-", "_")] = row; size += n; print(f"{name}: {title}, {len(row['zones'])} zones, {row['dur']:.0f} s, {n / 1e3:.0f} KB{f', was off by {offs} cents' if offs else ''}")
    open(TABLE, "w").write("{\n" + ",\n".join(f"{json.dumps(k)}: {json.dumps(table[k], separators=(',', ':'))}" for k in sorted(table)) + "\n}\n"); print(f"{size / 1e6:.1f} MB")


if __name__ == "__main__": main()
