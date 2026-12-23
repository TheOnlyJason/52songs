#!/usr/bin/env python3
"""Musical lint of a Sonic Pi song from its event trace.   lint.py TRACE.json SONG.rb [--full]
The trace comes from tools/check.rb (fast dry run) or tools/render.rb (real-time render).
Prints: structure, layers per section, lead sheet (lyrics vs melody vs harmony), and checks."""
import sys, json, re, os, collections, difflib, math

tracef, songf = sys.argv[1], sys.argv[2]
FULL = "--full" in sys.argv
EV = json.load(open(tracef))
SRC = open(songf, encoding="utf-8").read()
HERE = os.path.dirname(os.path.abspath(__file__))
DEF = json.load(open(os.path.join(HERE, "synth_defaults.json")))
ARGS = json.load(open(os.path.join(HERE, "synth_args.json")))
EXTRA = {"note", "notes", "on", "slide", "duration", "out_bus", "in_bus", "reps", "kill_delay", "beat_stretch", "pitch_stretch", "rpitch",
         "onset", "slice", "num_slices", "cutoff", "res", "buf", "seed", "rand_buf"}
def allowed(base):
    out = set(EXTRA)
    for a in base: out |= {a, a + "_slide", a + "_slide_shape", a + "_slide_curve"}
    return out
unknown = collections.Counter()
def check_args(kind, name, a):
    base = ARGS["samples"] if kind == "sample" else ARGS[kind].get(name)
    if base is None: return
    ok = allowed(base)
    for k in (a or {}):
        if k not in ok: unknown[(kind if kind == "sample" else f"{kind[:-1] if kind.endswith('s') else kind} :{name}", k)] += 1
NOISE = {"noise", "bnoise", "cnoise", "gnoise", "pnoise", "chipnoise"}
NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"]
ERR, WARN, INFO = [], [], []

def nn(m):
    m = int(round(m)); return f"{NAMES[m % 12]}{m // 12 - 1}"
def ts(t): return f"{int(t // 60)}:{t % 60:04.1f}"

# ---------- header ----------
def header(field, default=None):
    m = re.search(r"^#\s*%s\s*:\s*(.+)$" % field, SRC, re.I | re.M)
    return m.group(1).strip() if m else default
title = header("Title", "?")
key_decl = header("Key")
meter = header("Meter", "4/4")
m = re.search(r"bar\s*=\s*([\d.]+)\s*beats?", meter or "", re.I)
BAR = float(m.group(1)) if m else 4.0
for f in ("Title", "Week", "Genre", "BPM", "Key", "Meter"):
    if header(f) is None: ERR.append(f"song.rb header is missing '# {f}: ...'")
if re.search(r"^\s*live_loop\b", SRC, re.M): ERR.append("live_loop is not allowed (the song must end on its own)")
if not re.search(r"^\s*use_random_seed\b", SRC, re.M): WARN.append("no use_random_seed: random choices will differ between runs")
if len(SRC.encode()) > 30000: ERR.append(f"song.rb is {len(SRC.encode())} bytes; keep it under 30 KB")

# ---------- events ----------
parent = {e["th"]: e["parent"] for e in EV if e["k"] == "th"}
notes, samples, msgs, fxs, ctl = [], [], [], [], []
bpms = collections.Counter()
for e in EV:
    k = e["k"]
    if k == "s":
        a = e.get("a", {}); bpm = e.get("bpm", 60.0); bpms[round(bpm, 3)] += 1
        check_args("synths", e["synth"], a)
        d = DEF.get(e["synth"], {})
        sc = 60.0 / bpm
        env = {x: (a[x] if isinstance(a.get(x), (int, float)) else d.get(x, 0) * sc) for x in ("attack", "decay", "sustain", "release")}
        body = env["attack"] + env["decay"] + env["sustain"]
        dur = body + env["release"]
        amp = a.get("amp", 1.0); amp = amp if isinstance(amp, (int, float)) else 1.0
        ns = a.get("note")
        ns = ns if isinstance(ns, list) else [ns]
        ns = [x for x in ns if isinstance(x, (int, float))]
        if e["synth"] in NOISE: ns = []
        for i, n in enumerate(ns if ns else [None]):
            notes.append(dict(t=e["t"], th=e["th"], synth=e["synth"], note=n, amp=amp / (len(ns) if e.get("chord") and ns else 1),
                              body=max(body, min(dur, 0.12)), dur=max(dur, 0.05), bpm=bpm, chord=len(ns) > 1, node=e.get("node"),
                              pan=a.get("pan", 0), cutoff=a.get("cutoff")))
    elif k == "p":
        a = e.get("a", {}); amp = a.get("amp", 1.0)
        check_args("sample", None, a)
        samples.append(dict(t=e["t"], th=e["th"], name=os.path.basename(e["path"]).rsplit(".", 1)[0], amp=amp if isinstance(amp, (int, float)) else 1.0,
                            rate=a.get("rate", 1), dur=e.get("dur") or 0, bpm=e.get("bpm", 60.0)))
    elif k == "m":
        x = str(e.get("x", ""))
        if len(x) >= 2 and x[0] == '"' and x[-1] == '"':   # puts logs strings in inspect form
            try: x = json.loads(x)
            except Exception: x = x[1:-1].replace('\\"', '"')
        e["x"] = x
        msgs.append(e)
    elif k == "fx":
        fxs.append(e); check_args("fx", e["fx"], e.get("a"))
    elif k == "c": ctl.append(e)
for (who, k), c in unknown.most_common(12):
    WARN.append(f"{who} has no opt '{k}' (used {c}x): Sonic Pi silently ignores it, so it does nothing; check the spelling or the synth's real opts")
if not notes and not samples:
    print("LINT FAILED: the trace contains no sound events."); sys.exit(1)
BPM = bpms.most_common(1)[0][0] if bpms else 60.0
SPB = 60.0 / BPM
if len(bpms) > 1: INFO.append(f"tempo changes detected {dict(bpms)}; bar numbers assume {BPM} BPM throughout")
for e in msgs:
    if e.get("ty") in (2, 3) or str(e.get("x", "")).startswith("!!"):
        WARN.append(f"Sonic Pi warning at {ts(e['t'])}: {e['x'][:120]}")
end_t = max([n["t"] + n["dur"] for n in notes] + [s["t"] + min(s["dur"] / max(abs(s["rate"]) if isinstance(s["rate"], (int, float)) and s["rate"] else 1, 0.05), 8) for s in samples])
last_onset = max([n["t"] for n in notes] + [s["t"] for s in samples])
def beat(t): return t / SPB
def barpos(t):
    b = beat(t) + 1e-6
    return int(b // BAR) + 1, (b % BAR) + 1
def bp(t):
    b, x = barpos(t); return f"{b}:{round(x, 2):g}"

# ---------- sections ----------
secs = []
for e in sorted(msgs, key=lambda e: e["t"]):
    m = re.match(r"\s*SECTION\s*[:|]\s*(.+)", str(e.get("x", "")), re.I)
    if m: secs.append(dict(name=m.group(1).strip(), t=e["t"]))
if not secs:
    ERR.append('no section markers: announce every section with puts "SECTION: <name>" at its first beat')
    secs = [dict(name="(whole song)", t=0.0)]
if secs[0]["t"] > 0.01: secs.insert(0, dict(name="(before first section)", t=0.0))
for i, s in enumerate(secs):
    s["end"] = secs[i + 1]["t"] if i + 1 < len(secs) else max(last_onset + SPB, s["t"] + SPB)
    s["bars"] = (s["end"] - s["t"]) / SPB / BAR
    s["hook"] = bool(re.search(r"hook", s["name"], re.I))
song_len = end_t
def sec_of(t):
    for s in reversed(secs):
        if t >= s["t"] - 1e-6: return s
    return secs[0]

# ---------- vox ----------
def descends(th, anc):
    seen = 0
    while th is not None and seen < 50:
        if th == anc: return True
        th = parent.get(th); seen += 1
    return False
vox_marks = []
for e in sorted(msgs, key=lambda e: e["t"]):
    m = re.match(r"\s*(VOX|RAP)\s*[:|]\s?(.*)", str(e.get("x", "")), re.I)
    if m: vox_marks.append(dict(text=m.group(2).strip(), t=e["t"], th=e["th"], rap=m.group(1).upper() == "RAP"))
by_th = collections.defaultdict(list)
for i, n in enumerate(notes): by_th[n["th"]].append(i)
vox_idx = set()
for vi, v in enumerate(vox_marks):
    nxt = [w["t"] for w in vox_marks[vi + 1:] if w["th"] == v["th"]]
    stop = min(nxt) if nxt else float("inf")
    cand = [i for i, n in enumerate(notes) if (n["note"] is not None or v["rap"]) and v["t"] - 1e-6 <= n["t"] < stop - 1e-6 and descends(n["th"], v["th"])]
    onsets = collections.OrderedDict()
    for i in sorted(cand, key=lambda i: notes[i]["t"]):
        onsets.setdefault(round(notes[i]["t"], 4), []).append(i)
    v["onsets"] = []
    for t, idxs in onsets.items():
        top = max(idxs, key=lambda i: notes[i]["note"] or 0)
        v["onsets"].append(dict(t=notes[top]["t"], note=notes[top]["note"], dur=notes[top]["dur"], body=notes[top]["body"], synth=notes[top]["synth"], amp=sum(notes[i]["amp"] for i in idxs)))
        vox_idx.update(idxs)
    if v["rap"]:   # a rap rhythm may also be tapped out with samples
        have = {round(o["t"], 4) for o in v["onsets"]}
        for sm_ in samples:
            if v["t"] - 1e-6 <= sm_["t"] < stop - 1e-6 and descends(sm_["th"], v["th"]) and round(sm_["t"], 4) not in have:
                have.add(round(sm_["t"], 4)); sm_["rapguide"] = True
                v["onsets"].append(dict(t=sm_["t"], note=None, dur=0.1, body=0.1, synth=sm_["name"], amp=sm_["amp"]))
        v["onsets"].sort(key=lambda o: o["t"])
    have_t = {round(o["t"], 4) for o in v["onsets"]}
    for c in ctl:   # a glide to a new pitch (control s, note: ...) is a sung note too; one with note_slide_shape is a bend or vibrato within the note (scripts of the studio)
        nt = None if "note_slide_shape" in (c.get("a") or {}) else (c.get("a") or {}).get("note")
        if isinstance(nt, (int, float)) and v["t"] - 1e-6 <= c["t"] < stop - 1e-6 and descends(c["th"], v["th"]) and round(c["t"], 4) not in have_t and v["onsets"]:
            have_t.add(round(c["t"], 4))
            v["onsets"].append(dict(t=c["t"], note=nt, dur=0.3, body=0.3, synth=v["onsets"][0]["synth"], amp=v["onsets"][0]["amp"]))
    v["onsets"].sort(key=lambda o: o["t"])
    for a, b in zip(v["onsets"], v["onsets"][1:]): a["gap"] = b["t"] - a["t"]
    if v["onsets"]: v["onsets"][-1]["gap"] = v["onsets"][-1]["dur"]
    words = [w for w in re.split(r"\s+", v["text"]) if w]
    syl = []
    for w in words:
        for part in [p for p in w.split("-") if p != ""]:
            base = part.replace("~", "")
            if not re.search(r"[A-Za-z0-9]", base): continue
            syl.append(base); syl.extend(["~"] * part.count("~"))
    v["syl"] = syl
is_vox = [i in vox_idx for i in range(len(notes))]
pitched = [n for n in notes if n["note"] is not None]
acc = [n for i, n in enumerate(notes) if n["note"] is not None and not is_vox[i]]
if not vox_marks:
    ERR.append('no vocal-guide markers: announce every sung line with puts "VOX: <ly-ric line>" (rapped/spoken lines with puts "RAP: ...") in the thread that then plays its notes')
sung_marks = [v for v in vox_marks if not v["rap"]]

# ---------- harmony helpers ----------
acc_sorted = sorted(acc, key=lambda n: n["t"])
def sounding(t0, t1, pool=None, min_overlap=0.0):
    out = []
    for n in (pool if pool is not None else acc_sorted):
        if n["t"] >= t1 - 1e-4: break
        if n["t"] + n["body"] > t0 + max(min_overlap, 1e-3) and n["t"] < t1 - max(min_overlap, 1e-3): out.append(n)
    return out
TEMPL = [("", (0, 4, 7)), ("m", (0, 3, 7)), ("7", (0, 4, 7, 10)), ("maj7", (0, 4, 7, 11)), ("m7", (0, 3, 7, 10)), ("m(maj7)", (0, 3, 7, 11)),
         ("dim", (0, 3, 6)), ("m7b5", (0, 3, 6, 10)), ("dim7", (0, 3, 6, 9)), ("aug", (0, 4, 8)), ("sus4", (0, 5, 7)), ("sus2", (0, 2, 7)),
         ("6", (0, 4, 7, 9)), ("m6", (0, 3, 7, 9)), ("9", (0, 2, 4, 7, 10)), ("maj9", (0, 2, 4, 7, 11)), ("m9", (0, 2, 3, 7, 10)), ("add9", (0, 2, 4, 7)),
         ("7sus4", (0, 5, 7, 10)), ("5", (0, 7)), ("m11", (0, 3, 5, 7, 10)), ("13", (0, 4, 7, 9, 10)), ("m(add9)", (0, 2, 3, 7))]
def chord_name(ns):
    if not ns: return "-"
    w = collections.Counter()
    for n in ns: w[int(round(n["note"])) % 12] += n["wt"]
    tot = sum(w.values()); pcs = {p for p, x in w.items() if x >= 0.08 * tot}
    bass = int(round(min(ns, key=lambda n: (round(n["note"]), -n["wt"]))["note"])) % 12
    best = None
    for root in pcs:
        rel = {(p - root) % 12 for p in pcs}
        for nm, tpl in TEMPL:
            tp = set(tpl)
            score = len(rel & tp) * 2 - len(rel - tp) * 2.2 - len(tp - rel) * 1.2 + (0.6 if root == bass else 0) + w[root] / tot
            if best is None or score > best[0]: best = (score, root, nm)
    if best is None: return "-"
    nm = NAMES[best[1]] + best[2]
    if bass != best[1]: nm += "/" + NAMES[bass]
    chord_name.root = best[1]
    return nm
def harmony(t0, t1):
    ns = []
    for n in sounding(t0, t1):
        ov = min(n["t"] + n["body"], t1) - max(n["t"], t0)
        if ov > 0: ns.append(dict(note=n["note"], wt=ov * (0.5 + n["amp"])))
    return ns

# ---------- report ----------
print(f"SONG  {title}   {BPM:g} BPM, bar = {BAR:g} beats ({BAR * SPB:.2f}s), declared key {key_decl or '?'}")
print(f"LENGTH {ts(song_len)} ({song_len:.1f}s), {len(notes)} synth notes, {len(samples)} sample hits, {len(fxs)} fx instances, {len(vox_marks)} vocal lines")
if song_len < 115: ERR.append(f"song is {song_len:.0f}s long; target 2:00-3:30")
elif song_len > 215: ERR.append(f"song is {song_len:.0f}s long; target 2:00-3:30")
if len(fxs) > 120: WARN.append(f"{len(fxs)} fx instances: with_fx is probably inside a loop; hoist it out")

print("\nSTRUCTURE")
print("  start   bars   len   section                              vox  layers (events)")
for s in secs:
    ns = [n for n in notes if s["t"] - 1e-6 <= n["t"] < s["end"] - 1e-6]
    ss = [x for x in samples if s["t"] - 1e-6 <= x["t"] < s["end"] - 1e-6]
    lay = collections.Counter(n["synth"] for n in ns)
    fam = collections.Counter(re.sub(r"_.*", "", x["name"]) for x in ss)
    nv = sum(1 for v in vox_marks if s["t"] - 1e-6 <= v["t"] < s["end"] - 1e-6)
    layers = " ".join(f"{k}:{c}" for k, c in lay.most_common()) + (" | " + " ".join(f"{k}*:{c}" for k, c in fam.most_common()) if fam else "")
    s["nvox"] = nv; s["layers"] = set(lay) | {k + "*" for k in fam}; s["events"] = len(ns) + len(ss)
    flag = "" if abs(s["bars"] - round(s["bars"])) < 0.02 or s is secs[-1] else "  <-- not a whole number of bars"
    print(f"  {ts(s['t']):>6} {s['bars']:6.2f} {s['end'] - s['t']:5.1f}s  {s['name'][:36]:36s} {nv:3d}  {layers}{flag}")
    if flag and s is not secs[-1]: WARN.append(f"section '{s['name']}' at {ts(s['t'])} lasts {s['bars']:.2f} bars (not a whole number)")
hooks = [s for s in secs if s["hook"]]
if not hooks: ERR.append('no section is marked as the hook: put HOOK in the name of the TikTok-hook section, e.g. puts "SECTION: Chorus 1 (TIKTOK HOOK)"')
else:
    h = hooks[0]; hl = h["end"] - h["t"]
    print(f"\nHOOK  first at {ts(h['t'])}, {hl:.1f}s long, appears {len(hooks)}x")
    if not 14.5 <= hl <= 31: WARN.append(f"hook section is {hl:.1f}s; the clip-able hook should be 15-30s")
    if h["t"] > 65: WARN.append(f"first hook only arrives at {ts(h['t'])}; aim for the first hook within the first minute")
    if len(hooks) < 2: WARN.append("the hook section appears only once; a hook needs repetition")
    if h["nvox"] == 0: ERR.append("the hook section has no vocal-guide lines")
    elif not any((not v["rap"]) and h["t"] - 1e-6 <= v["t"] < h["end"] - 1e-6 for v in vox_marks): WARN.append("the hook section is rapped only: the hook needs a sung, melodic line")
first_sound = min([n["t"] for n in notes] + [s["t"] for s in samples])
fv = min([v["t"] for v in vox_marks], default=None)
if fv is not None and fv > 22: WARN.append(f"vocal does not enter until {ts(fv)}; long intros lose listeners (aim under ~15s)")

# layers table
print("\nLAYERS (whole song)")
print("  synth           notes  pitch range   amp min/med/max   total note-seconds")
bysyn = collections.defaultdict(list)
for i, n in enumerate(notes): bysyn[n["synth"] + (" [vox]" if is_vox[i] else "")].append(n)
for k, ns in sorted(bysyn.items(), key=lambda kv: -len(kv[1])):
    ps = [n["note"] for n in ns if n["note"] is not None]; am = sorted(n["amp"] for n in ns)
    rng = f"{nn(min(ps))}-{nn(max(ps))}" if ps else "(noise)"
    print(f"  {k:15s} {len(ns):5d}  {rng:12s}  {am[0]:.2f}/{am[len(am) // 2]:.2f}/{am[-1]:.2f}       {sum(n['dur'] for n in ns):7.1f}")
print("  sample               hits  amp min/med/max  rates")
bysam = collections.defaultdict(list)
for s in samples: bysam[s["name"]].append(s)
for k, ss in sorted(bysam.items(), key=lambda kv: -len(kv[1])):
    am = sorted(s["amp"] for s in ss); rates = sorted({round(s["rate"], 2) if isinstance(s["rate"], (int, float)) else 1 for s in ss})
    print(f"  {k:20s} {len(ss):4d}  {am[0]:.2f}/{am[len(am) // 2]:.2f}/{am[-1]:.2f}     {rates[:6]}")
if fxs: print("  fx: " + ", ".join(f"{k} x{c}" for k, c in collections.Counter(e["fx"] for e in fxs).most_common()))

# ---------- key ----------
SCALES = {"major": (0, 2, 4, 5, 7, 9, 11), "minor": (0, 2, 3, 5, 7, 8, 10), "dorian": (0, 2, 3, 5, 7, 9, 10), "mixolydian": (0, 2, 4, 5, 7, 9, 10),
          "lydian": (0, 2, 4, 6, 7, 9, 11), "phrygian": (0, 1, 3, 5, 7, 8, 10), "harmonic minor": (0, 2, 3, 5, 7, 8, 11)}
pcw = collections.Counter()
for n in pitched: pcw[int(round(n["note"])) % 12] += n["body"] * (0.3 + n["amp"])
tot = sum(pcw.values()) or 1
fits = sorted(((sum(pcw[(r + i) % 12] for i in sc) / tot, NAMES[r], nm) for r in range(12) for nm, sc in SCALES.items() if nm in ("major", "minor")), reverse=True)
print(f"\nKEY   best-fitting scales by note weight: " + ", ".join(f"{r} {nm} {f * 100:.0f}%" for f, r, nm in fits[:3]))
decl = None
if key_decl:
    m = re.match(r"\s*([A-Ga-g])\s*([#b♯♭]?)\s*(major|minor|maj|min|dorian|mixolydian|lydian|phrygian|harmonic minor|m\b)?", key_decl)
    if m:
        root = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}[m.group(1).upper()] + {"#": 1, "♯": 1, "b": -1, "♭": -1, "": 0}[m.group(2)]
        mode = (m.group(3) or "major").lower(); mode = {"maj": "major", "min": "minor", "m": "minor"}.get(mode, mode)
        decl = (root % 12, mode)
if decl:
    sc = {(decl[0] + i) % 12 for i in SCALES[decl[1]]}
    inw = sum(pcw[p] for p in sc) / tot
    outs = [(pcw[p] / tot, NAMES[p]) for p in range(12) if p not in sc and pcw[p] / tot > 0.004]
    print(f"      declared {key_decl}: {inw * 100:.0f}% of note weight in scale; outside: " + (", ".join(f"{nm} {w * 100:.1f}%" for w, nm in sorted(outs, reverse=True)) or "none"))
    if inw < 0.80: WARN.append(f"only {inw * 100:.0f}% of note weight lies in the declared key {key_decl}: check the key, or wrong notes")

# ---------- chord chart ----------
print("\nCHORDS heard in the accompaniment, bar by bar (a guess from the notes; '.' = nothing pitched)")
for s in secs:
    nb = int(round(s["bars"])) if abs(s["bars"] - round(s["bars"])) < 0.02 else int(math.ceil(s["bars"]))
    cells = []
    for b in range(min(nb, 40)):
        t0 = s["t"] + b * BAR * SPB; half = BAR * SPB / 2
        c1 = chord_name(harmony(t0, t0 + half)); r1 = getattr(chord_name, "root", None)
        c2 = chord_name(harmony(t0 + half, t0 + 2 * half)); r2 = getattr(chord_name, "root", None)
        whole = chord_name(harmony(t0, t0 + 2 * half))
        if c1 == "-" and c2 == "-": cells.append(".")
        elif c1 != "-" and c2 != "-" and r1 != r2: cells.append(f"{c1} {c2}")
        else: cells.append(whole)
    s["chords"] = cells
    print(f"  {s['name'][:28]:28s} | " + " | ".join(cells) + " |")
def loop_sig(cells):
    seq = []
    for c in cells:
        for x in c.split():
            m = re.match(r"([A-G][#b]?)(m(?!aj))?", x)
            if m and (not seq or seq[-1] != (m.group(1), bool(m.group(2)))): seq.append((m.group(1), bool(m.group(2))))
    return seq
vs = [s for s in secs if re.search(r"verse", s["name"], re.I)]; hs_ = [s for s in secs if s["hook"]]
if vs and hs_ and loop_sig(vs[0]["chords"]) and loop_sig(vs[0]["chords"])[:8] == loop_sig(hs_[0]["chords"])[:8]:
    INFO.append("verse and hook appear to use the same chord progression; a different chorus progression usually makes the hook lift")

# ---------- lead sheet ----------
print("\nLEAD SHEET  (bar:beat syllable note; '~' = melisma; harmony = what the accompaniment plays in that bar)")
vr = [o["note"] for v in sung_marks for o in v["onsets"]]
cur = None
vox_lines_out = []
for v in vox_marks:
    s = sec_of(v["t"])
    if s is not cur:
        cur = s; print(f"\n  [{s['name']}]  {ts(s['t'])}  bar {barpos(s['t'])[0]}")
    on, syl = v["onsets"], v["syl"]
    if not on:
        ERR.append(f"vocal line at {ts(v['t'])} has no notes in its thread: \"{v['text'][:50]}\""); print(f"   {ts(v['t'])}  \"{v['text']}\"  <-- NO NOTES"); continue
    if len(on) != len(syl):
        ERR.append(f"vocal line at {ts(on[0]['t'])} \"{v['text'][:60]}\": {len(syl)} syllables but {len(on)} notes (hyphenate syllables, use ~ for extra notes on one syllable)")
    b0 = barpos(on[0]["t"])[0]; b1 = barpos(on[-1]["t"])[0]
    harm = " | ".join(chord_name(harmony((b - 1) * BAR * SPB, b * BAR * SPB)) for b in range(b0, min(b1, b0 + 7) + 1))
    print(f"   {ts(on[0]['t'])}  {'(rap) ' if v['rap'] else ''}\"{v['text']}\"   [{len(syl)} syl / {len(on)} notes]   harmony: {harm}")
    cells = []
    for i, o in enumerate(on):
        sy = syl[i] if i < len(syl) else "?"
        cells.append(f"{bp(o['t'])} {sy}" + ("" if v["rap"] or o["note"] is None else f" {nn(o['note'])}"))
    line = "      "
    for c in cells:
        if len(line) + len(c) > 118: print(line); line = "      "
        line += c + "   "
    print(line)
    v["sec"] = s
    vox_lines_out.append(v)

# ---------- vox checks ----------
if vr:
    lo, hi = min(vr), max(vr); med = sorted(vr)[len(vr) // 2]
    print(f"\nVOX   range {nn(lo)}-{nn(hi)} (median {nn(med)}), {len(vr)} sung notes, synths: {sorted({o['synth'] for v in sung_marks for o in v['onsets']})}" + (f"; plus {len(vox_marks) - len(sung_marks)} rapped lines" if len(vox_marks) > len(sung_marks) else ""))
    if hi > 81: WARN.append(f"vocal guide reaches {nn(hi)}: above a comfortable sung range (keep roughly A3-E5, peaks to G5)")
    if lo < 50: WARN.append(f"vocal guide drops to {nn(lo)}: below a comfortable sung range")
    if hi - lo > 22: WARN.append(f"vocal range spans {int(hi - lo)} semitones; most hit toplines sit within about an octave and a half")
    def secmean(pred):
        xs = [o["note"] for v in sung_marks if v.get("sec") and pred(v["sec"]) for o in v["onsets"]]
        return (sum(xs) / len(xs), max(xs)) if xs else None
    ch = secmean(lambda s: s["hook"] or re.search(r"(?<!pre-)(?<!pre )(?<!pre)chorus", s["name"], re.I)); ve = secmean(lambda s: re.search(r"verse", s["name"], re.I))
    if ch and ve:
        print(f"      chorus/hook mean pitch {nn(ch[0])} (top {nn(ch[1])}) vs verse mean {nn(ve[0])} (top {nn(ve[1])})")
        if ch[0] < ve[0] - 0.5 and ch[1] <= ve[1]: WARN.append("the chorus melody sits lower than the verse melody: the hook should lift")
    # melodic consistency of repeated sections
    def sig(sec):
        return [(round(beat(o["t"] - sec["t"]), 2), int(round(o["note"]))) for v in sung_marks if v.get("sec") is sec for o in v["onsets"]]
    if len(hooks) >= 2:
        a = sig(hooks[0])
        for h2 in hooks[1:]:
            b = sig(h2); sm = difflib.SequenceMatcher(None, a, b).ratio()
            print(f"      hook melody at {ts(h2['t'])} matches first hook: {sm * 100:.0f}%")
    # avoid-note clashes
    clash = []
    for v in sung_marks:
        for i, o in enumerate(v["onsets"]):
            hs = sounding(o["t"] + 0.02, o["t"] + max(min(o.get("gap", o["dur"]), o["dur"]) * 0.6, 0.06))
            hpc = collections.Counter()
            for n in hs:
                if n["amp"] >= 0.02: hpc[int(round(n["note"])) % 12] += min(n["body"], 2 * SPB)   # presence, not loudness
            vp = int(round(o["note"])) % 12
            if not hpc or vp in hpc: continue
            thr = 0.25 * max(hpc.values())
            below, above = (vp - 1) % 12, (vp + 1) % 12
            kind = None
            if hpc.get(below, 0) >= thr: kind, other = "above", below          # b9 against a chord tone: harshest
            elif hpc.get(above, 0) >= thr:
                bass = int(round(min(hs, key=lambda n: n["note"])["note"])) % 12
                chord_name([dict(note=n["note"], wt=n["amp"] * min(n["body"], 4 * SPB)) for n in hs])
                if above not in (bass, getattr(chord_name, "root", bass)): kind, other = "below", above   # a major 7th over the root is fine
            if kind:
                held = o.get("gap", o["dur"]) / SPB
                b, x = barpos(o["t"]); strong = abs(x - 1) < 0.02 or abs(x - (1 + BAR / 2)) < 0.02
                sev = held * (1.6 if strong else 1.0) * (1.0 if kind == "above" else 0.8)
                clash.append((sev, o["t"], v["syl"][i] if i < len(v["syl"]) else "?", o["note"], other, held, strong, v["text"], kind))
    hard = [c for c in clash if c[0] >= 1.0]
    if clash:
        print(f"      melody notes a semitone away from a sounding accompaniment note they are not part of: {len(clash)} total, {len(hard)} sustained or on a strong beat")
        for c in sorted(hard, reverse=True)[:14 if not FULL else 80]:
            print(f"        {ts(c[1])} bar {bp(c[1])} '{c[2]}' {nn(c[3])} is a semitone {c[8]} the accompaniment's {NAMES[c[4]]}, held {c[5]:.2f} beats{', strong beat' if c[6] else ''}   (\"{c[7][:40]}\")")
    if len(hard) > 3: WARN.append(f"{len(hard)} sustained or strong-beat melody notes clash by a semitone with the accompaniment (wrong note against the chord, unless it is a deliberate blue note or suspension); see VOX")
    # monotony of the hook
    for h in hooks[:1]:
        hn = [o["note"] for v in sung_marks if v.get("sec") is h for o in v["onsets"]]
        if len(hn) >= 6:
            rep = sum(1 for a, b in zip(hn, hn[1:]) if a == b) / (len(hn) - 1)
            if max(hn) - min(hn) < 4 or rep > 0.7: WARN.append(f"the hook melody is nearly monotone (range {int(max(hn) - min(hn))} semitones, {rep * 100:.0f}% repeated notes): give it a contour and a memorable leap")
            if len(set(int(round(x)) for x in hn)) > 9: INFO.append("the hook melody uses more than 9 different pitches: sticky hooks are usually built from few notes and a repeated motif")
    # off-grid onsets (drift from float arithmetic or mistyped durations)
    offgrid = [o for v in sung_marks for o in v["onsets"] if min(abs(beat(o["t"]) * d - round(beat(o["t"]) * d)) / d for d in (4, 6)) > 0.02]
    if len(offgrid) > max(3, 0.05 * len(vr)): INFO.append(f"{len(offgrid)} sung notes start off the 16th/triplet grid (first at {ts(offgrid[0]['t'])}): intended swing/humanising, or drifting durations?")
    # rhythm variety and leaps
    for v in sung_marks:
        on = v["onsets"]
        leaps = [abs(b["note"] - a["note"]) for a, b in zip(on, on[1:])]
        if leaps and max(leaps) > 12: WARN.append(f"vocal leap of {int(max(leaps))} semitones in \"{v['text'][:40]}\" at {ts(on[0]['t'])}: hard to sing")
        fast = [a for a in on if a.get("gap", 1) / SPB < 0.2]
        if len(fast) > 2 and not re.search(r"rap", (v.get("sec") or {}).get("name", ""), re.I): INFO.append(f"very fast syllables (<0.2 beat) in \"{v['text'][:40]}\" at {ts(on[0]['t'])}")
    # line overlapping next line or crossing far into next section
    for a, b in zip(vox_lines_out, vox_lines_out[1:]):
        if a["onsets"] and b["onsets"] and a["onsets"][-1]["t"] > b["onsets"][0]["t"] + 1e-3 and a["th"] != b["th"]:
            INFO.append(f"vocal lines overlap at {ts(b['onsets'][0]['t'])}: \"{a['text'][:30]}\" / \"{b['text'][:30]}\" (fine if this is a deliberate overlap or backing vocal)")

# ---------- accompaniment clashes ----------
rub = collections.Counter(); rub_ex = {}
A = acc_sorted
for i, a in enumerate(A):
    a_end = a["t"] + a["body"]
    for j in range(i + 1, len(A)):
        b = A[j]
        if b["t"] >= a_end - 0.05: break
        ov = min(a_end, b["t"] + b["body"]) - b["t"]
        d = abs(int(round(a["note"])) - int(round(b["note"])))
        if d in (1, 13) and ov >= 0.5 * SPB and min(a["amp"], b["amp"]) >= 0.03:
            same = a["synth"] == b["synth"] and abs(a["t"] - b["t"]) < 1e-3
            kind = "inside one voicing" if same else "between layers"
            key = (kind, tuple(sorted((a["synth"], b["synth"]))))
            rub[key] += 1; rub_ex.setdefault(key, (a["t"], a["note"], b["note"]))
cross = sum(c for (k, _), c in rub.items() if k == "between layers")
if rub:
    print("\nSEMITONE RUBS in the accompaniment (two notes a minor 2nd / minor 9th apart sounding together)")
    for (kind, pair), c in rub.most_common(8):
        t, x, y = rub_ex[(kind, pair)]
        print(f"   {c:4d} x {kind:18s} {pair[0]} / {pair[1]}   e.g. {ts(t)} bar {bp(t)}: {nn(x)} against {nn(y)}")
    if cross > 16: WARN.append(f"{cross} semitone clashes between different accompaniment layers (e.g. an arp or bass note against a held chord tone); see SEMITONE RUBS")
# low-end mud
mud = 0; mud_ex = None
low = [n for n in sorted(pitched, key=lambda n: n["t"]) if n["note"] < 43]
for i, a in enumerate(low):
    for b in low[i + 1:]:
        if b["t"] >= a["t"] + a["body"] - 0.05: break
        if int(round(a["note"])) % 12 != int(round(b["note"])) % 12 and min(a["t"] + a["body"], b["t"] + b["body"]) - b["t"] > 0.25 * SPB:
            mud += 1; mud_ex = mud_ex or (b["t"], a["note"], b["note"], a["synth"], b["synth"])
if mud > 8:
    t, x, y, s1, s2 = mud_ex
    WARN.append(f"{mud} overlaps of two different notes below G2 (muddy low end), e.g. {ts(t)}: {s1} {nn(x)} with {s2} {nn(y)}; shorten bass notes or keep one bass voice")
lowch = [n for n in acc if n["chord"] and n["note"] < 45]
if len(lowch) > 20: INFO.append(f"{len(lowch)} chord tones voiced below A2: low chord voicings get muddy; voice chords from about C3 up and leave the lows to the bass")
# pitched samples against the key
try: FACTS = json.load(open(os.path.join(HERE, "sample_facts.json")))
except Exception: FACTS = {}
if decl and FACTS:
    scale = {(decl[0] + i) % 12 for i in SCALES[decl[1]]}
    off = collections.Counter(); detuned = collections.Counter()
    for x in samples:
        f = FACTS.get(x["name"])
        if not f or f["tonal"] < 50 or f["pitch"] < 43 or f["audible"] < 0.12 or x["amp"] < 0.05: continue
        r = abs(x["rate"]) if isinstance(x["rate"], (int, float)) and x["rate"] else 1.0
        p_ = f["pitch"] + 12 * math.log2(r); pc = int(round(p_)) % 12; cents = (p_ - round(p_)) * 100
        if abs(cents) > 30: detuned[(x["name"], round(cents / 10) * 10)] += 1
        elif pc not in scale: off[(x["name"], pc)] += 1
    for (nm, pc), c in off.most_common(6):
        up = next(d for d in range(1, 7) if (pc + d) % 12 in scale); dn = next(d for d in range(1, 7) if (pc - d) % 12 in scale)
        WARN.append(f"sample {nm} is pitched and sounds as {NAMES[pc]} ({c}x), which is outside {key_decl}: retune it (rpitch {'+' if up <= dn else '-'}{min(up, dn)} more gives {NAMES[(pc + up) % 12] if up <= dn else NAMES[(pc - dn) % 12]}) unless the chromatic colour is deliberate")
    for (nm, cents), c in detuned.most_common(4):
        WARN.append(f"sample {nm} sounds about {cents:+d} cents away from concert pitch ({c}x): it will sound out of tune against the synths; correct it with a fractional rpitch (see docs/samples.md)")
# double sample hits
dbl = collections.Counter((s["name"], round(s["t"], 3)) for s in samples)
nd = sum(1 for c in dbl.values() if c > 1)
if nd > 8: WARN.append(f"{nd} moments where the same sample is triggered twice at the same instant (doubles its level, can phase): e.g. {next(k for k, c in dbl.items() if c > 1)}")
# polyphony
evs = sorted([(n["t"], 1) for n in notes] + [(n["t"] + n["dur"], -1) for n in notes]); cur = mx = 0
for _, d in evs:
    cur += d; mx = max(mx, cur)
print(f"\nDENSITY peak polyphony {mx} synth voices")
if mx > 60: WARN.append(f"peak polyphony {mx} voices: long releases are piling up (CPU load and mud); shorten release times")
# arrangement lift
def sec_stats(pred):
    xs = [s for s in secs if pred(s)]
    return (sum(len(s["layers"]) for s in xs) / len(xs), sum(s["events"] / max(s["bars"], 0.1) for s in xs) / len(xs)) if xs else None
ch = sec_stats(lambda s: s["hook"]); ve = sec_stats(lambda s: re.search(r"verse", s["name"], re.I))
if ch and ve:
    print(f"ARRANGEMENT hook sections: {ch[0]:.1f} layers, {ch[1]:.0f} events/bar; verses: {ve[0]:.1f} layers, {ve[1]:.0f} events/bar")
    if ch[0] <= ve[0] and ch[1] <= ve[1] * 1.05: WARN.append("the hook is not denser than the verses (same or fewer layers and events): the chorus should lift")
if len(secs) < 6: WARN.append(f"only {len(secs)} sections: a full song needs intro, verses, choruses, a bridge or breakdown, and an outro")
if not any(re.search(r"bridge|breakdown|middle|drop|interlude|solo", s["name"], re.I) for s in secs): INFO.append("no bridge/breakdown/middle-eight section found")

# ---------- lyrics.md cross-check ----------
lyf = os.path.join(os.path.dirname(os.path.abspath(songf)), "lyrics.md")
def norm(s):
    s = s.lower().replace("—", " ").replace("–", " ").replace(" - ", " ").replace("’", "'").replace("‘", "'")
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9' ]", "", s.replace("-", "").replace("~", ""))).strip()
sung = [norm(v["text"]) for v in vox_marks if norm(v["text"])]
if os.path.exists(lyf):
    lines = []
    for ln in open(lyf, encoding="utf-8"):
        ln = ln.strip()
        if not ln or ln.startswith(("#", ">", "---", "|", "<!--")): continue
        ln = re.sub(r"^\s*[-*]\s+", "", ln)
        ln = ln.rstrip("\\").strip()
        # a line wholly wrapped in (...), [...], *...* or _..._ is a stage direction, not a lyric
        if re.fullmatch(r"\(.*\)|\[.*\]|\*[^*].*[^*]\*|_.*_", ln): continue
        ln = re.sub(r"[*_`]", "", ln)
        ln = re.sub(r"\((?:x\s*\d+|\d+\s*x|repeat[^)]*|instrumental[^)]*)\)", "", ln, flags=re.I)
        if norm(ln): lines.append(norm(ln))
    sm = difflib.SequenceMatcher(None, lines, sung, autojunk=False)
    missing = [l for tag, i1, i2, j1, j2 in sm.get_opcodes() if tag in ("delete", "replace") for l in lines[i1:i2]]
    extra = [l for tag, i1, i2, j1, j2 in sm.get_opcodes() if tag in ("insert", "replace") for l in sung[j1:j2]]
    print(f"\nLYRICS lyrics.md has {len(lines)} lines, song.rb sings {len(sung)} lines, sequence match {sm.ratio() * 100:.0f}%")
    if missing or extra:
        for l in missing[:10 if not FULL else 99]: print(f"   in lyrics.md but not sung at that point: \"{l}\"")
        for l in extra[:10 if not FULL else 99]: print(f"   sung but not in lyrics.md at that point:  \"{l}\"")
        ERR.append(f"lyrics.md and the VOX lines in song.rb disagree ({len(missing)} lyric lines not sung, {len(extra)} sung lines not in lyrics.md): they must match line for line, in order")
else:
    WARN.append("lyrics.md not found next to song.rb")

# ---------- machine-readable summary (used by tools/fingerprint.py) ----------
def drum_class(name):
    if re.match(r"bd_|drum_bass|drum_heavy_kick|elec_soft_kick|elec_hollow_kick", name): return "kick"
    if re.match(r"sn_|drum_snare|elec_.*snare|perc_snap|elec_snare", name): return "snare"
    if re.match(r"drum_cymbal|elec_tick|elec_cymbal|drum_splash", name): return "hat"
    return "perc"
def bar_grids(sec):
    best = None
    for steps in (16, 12):
        grids = collections.defaultdict(lambda: collections.Counter()); err = 0.0; n = 0
        for x in samples:
            if x.get("rapguide") or not (sec["t"] - 1e-6 <= x["t"] < sec["end"] - 1e-6): continue
            pos = (beat(x["t"] - sec["t"]) % BAR) / BAR * steps
            q = int(round(pos)) % steps; err += abs(pos - round(pos)); n += 1
            bar_i = int(beat(x["t"] - sec["t"]) // BAR)
            grids[(drum_class(x["name"]), bar_i)][q] += 1
        pats = {}
        for cls in ("kick", "snare", "hat", "perc"):
            bars = collections.Counter("".join("1" if g[i] else "0" for i in range(steps)) for (c, b), g in grids.items() if c == cls)
            if bars: pats[cls] = bars.most_common(1)[0][0]
        cand = (err / n if n else 9, steps, pats)
        if best is None or cand[0] < best[0] - 0.02: best = cand
    return {"steps": best[1], "patterns": best[2]} if best and best[2] else None
def rel_loop(cells):
    out = []
    for c in cells:
        for x in c.split():
            m = re.match(r"([A-G][#b]?)(m(?!aj))?", x)
            if m:
                pc = NAMES.index({"Db": "C#", "D#": "Eb", "Gb": "F#", "G#": "Ab", "A#": "Bb"}.get(m.group(1), m.group(1)))
                item = [(pc - (decl[0] if decl else 0)) % 12, "m" if m.group(2) else "M"]
                if not out or out[-1] != item: out.append(item)
    return out
acc_by_syn = collections.defaultdict(list)
for n in acc: acc_by_syn[n["synth"]].append(n["note"])
bass_syn = min(acc_by_syn, key=lambda k: sorted(acc_by_syn[k])[len(acc_by_syn[k]) // 2]) if acc_by_syn else None
summary = dict(
    title=title, bpm=BPM, bar=BAR, key=key_decl, key_pc=(decl[0] if decl else None), mode=(decl[1] if decl else None), length=round(song_len, 1),
    sections=[dict(name=s_["name"], t=round(s_["t"], 3), bars=round(s_["bars"], 2), hook=s_["hook"], chords=s_.get("chords", []), loop=rel_loop(s_.get("chords", [])),
                   layers=sorted(s_.get("layers", [])), drums=bar_grids(s_)) for s_ in secs],
    synths={k: len(v) for k, v in bysyn.items()}, samples={k: len(v) for k, v in bysam.items()}, fx=dict(collections.Counter(e["fx"] for e in fxs)),
    vox_synths=sorted({o["synth"] for v in sung_marks for o in v["onsets"]}), bass_synth=bass_syn,
    vox_range=[min(vr), max(vr)] if vr else None,
    hook_melody=[[round(beat(o["t"] - hooks[0]["t"]), 3), int(round(o["note"]))] for v in sung_marks if hooks and v.get("sec") is hooks[0] for o in v["onsets"]],
    hook=dict(t=round(hooks[0]["t"], 2), length=round(hooks[0]["end"] - hooks[0]["t"], 2), count=len(hooks)) if hooks else None,
    lyrics=[v["text"] for v in vox_marks], errors=ERR, warnings=WARN)
try:
    json.dump(summary, open(os.path.join(os.path.dirname(os.path.abspath(tracef)), "check-summary.json"), "w"), indent=1)
except Exception as ex:
    INFO.append(f"could not write check-summary.json: {ex}")

print("\nERRORS:" + (" none" if not ERR else ""))
for x in ERR: print("  - " + x)
print("WARNINGS:" + (" none" if not WARN else ""))
for x in WARN: print("  - " + x)
if INFO:
    print("NOTES:")
    for x in (INFO if FULL else INFO[:12]): print("  - " + x)
sys.exit(1 if ERR else 0)
