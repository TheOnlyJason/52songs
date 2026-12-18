#!/usr/bin/env python3
"""Cross-song distinctiveness check from the check summaries of all finished weeks.
   python3 tools/fingerprint.py              # fingerprint table of every finished week + the most similar pairs
   python3 tools/fingerprint.py week-07      # nearest neighbours of one week, with the reasons
   python3 tools/fingerprint.py --refresh    # re-run tools/check.rb for every week first
A week's summary (check-summary.json, written by tools/check.rb) is refreshed automatically when it is
missing or older than the song. Similarity is 0..1 per aspect; the overall score weights tempo, key,
chord loops, drum kit and patterns, synth palette, vocal-guide voice and hook contour."""
import json, os, sys, glob, subprocess, difflib, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
refresh = "--refresh" in sys.argv
focus = next((a for a in sys.argv[1:] if not a.startswith("--")), None)
songs = {}
for d in sorted(glob.glob(os.path.join(ROOT, "week-[0-9][0-9]"))):
    song, summ = os.path.join(d, "song.rb"), os.path.join(d, "check-summary.json")
    if not os.path.exists(song): continue
    if refresh or not os.path.exists(summ) or os.path.getmtime(summ) < os.path.getmtime(song):
        subprocess.run(["ruby", os.path.join(ROOT, "tools", "check.rb"), song], capture_output=True)
    if os.path.exists(summ): songs[os.path.basename(d)] = json.load(open(summ))
if len(songs) < 2:
    print(f"{len(songs)} finished week(s) with a check summary: nothing to compare yet."); sys.exit(0)

def sec(s, pred):
    return next((x for x in s["sections"] if pred(x)), None)
def hook_sec(s): return sec(s, lambda x: x["hook"]) or sec(s, lambda x: re.search("chorus", x["name"], re.I) and not re.match(r"\s*pre", x["name"], re.I))
def verse_sec(s): return sec(s, lambda x: re.search("verse", x["name"], re.I))
def loop_sim(a, b):
    if not a or not b: return 0.0
    a = [tuple(x) for x in a][:8]; b = [tuple(x) for x in b][:8]
    best = 0.0
    for sh in range(12):                      # any transposition (a loop moved to another degree is still the same loop)
        bt = [((r + sh) % 12, q) for r, q in b]
        for rot in range(len(bt)):
            br = bt[rot:] + bt[:rot]
            best = max(best, difflib.SequenceMatcher(None, a, br).ratio())
    return best
def jac(a, b):
    a, b = set(a), set(b)
    return len(a & b) / len(a | b) if a | b else 0.0
def pat_sim(a, b):
    if not a or not b or a["steps"] != b["steps"]: return 0.0
    tot = n = 0
    for cls in ("kick", "snare", "hat"):
        pa, pb = a["patterns"].get(cls), b["patterns"].get(cls)
        if pa is None and pb is None: continue
        n += 1
        if pa and pb: tot += sum(1 for x, y in zip(pa, pb) if x == y and (x == "1")) * 2 / max(pa.count("1") + pb.count("1"), 1)
    return tot / n if n else 0.0
def contour(s):
    m = s.get("hook_melody") or []
    iv = [b[1] - a[1] for a, b in zip(m, m[1:])][:16]
    rh = [round(b[0] - a[0], 2) for a, b in zip(m, m[1:])][:16]
    return iv, rh
def compare(a, b):
    r = {}
    ra = a["bpm"] / b["bpm"]
    r["tempo"] = max(0.0, 1 - abs(a["bpm"] - b["bpm"]) / 16)
    for mult in (2.0, 0.5):                   # half/double-time relatives feel alike too
        r["tempo"] = max(r["tempo"], 0.6 * max(0.0, 1 - abs(a["bpm"] - b["bpm"] * mult) / 16))
    r["key"] = 1.0 if (a["key_pc"], a["mode"]) == (b["key_pc"], b["mode"]) else (0.4 if a["key_pc"] == b["key_pc"] else 0.0)
    ha, hb, va, vb = hook_sec(a), hook_sec(b), verse_sec(a), verse_sec(b)
    r["chords"] = max(loop_sim(ha and ha["loop"], hb and hb["loop"]), 0.8 * loop_sim(va and va["loop"], vb and vb["loop"]))
    r["kit"] = jac(a["samples"], b["samples"])
    r["groove"] = max(pat_sim(ha and ha["drums"], hb and hb["drums"]), pat_sim(va and va["drums"], vb and vb["drums"]))
    sa = {k.replace(" [vox]", "") for k in a["synths"]}; sb = {k.replace(" [vox]", "") for k in b["synths"]}
    r["palette"] = jac(sa, sb)
    r["voice"] = 1.0 if set(a["vox_synths"]) & set(b["vox_synths"]) else 0.0
    (ia, rha), (ib, rhb) = contour(a), contour(b)
    r["hook"] = 0.5 * difflib.SequenceMatcher(None, ia, ib).ratio() + 0.5 * difflib.SequenceMatcher(None, rha, rhb).ratio() if ia and ib else 0.0
    w = dict(tempo=2.0, key=0.7, chords=2.0, kit=1.2, groove=1.6, palette=1.5, voice=0.8, hook=1.6)
    r["overall"] = sum(r[k] * w[k] for k in w) / sum(w.values())
    return r
names = sorted(songs)
pairs = []
for i, x in enumerate(names):
    for y in names[i + 1:]:
        pairs.append((compare(songs[x], songs[y]), x, y))
def show(r, x, y):
    parts = " ".join(f"{k} {r[k]:.2f}" for k in ("tempo", "key", "chords", "kit", "groove", "palette", "voice", "hook"))
    return f"{r['overall']:.2f}  {x} {songs[x]['title'][:24]:24s} ~ {y} {songs[y]['title'][:24]:24s} | {parts}"
if focus:
    focus = os.path.basename(focus.rstrip("/"))
    mine = sorted([p for p in pairs if focus in (p[1], p[2])], key=lambda p: -p[0]["overall"])
    print(f"Nearest neighbours of {focus} ({songs[focus]['title']}) among {len(names)} finished weeks (1.00 = identical in that aspect):")
    for r, x, y in mine[:8]: print("  " + show(r, x, y))
else:
    print("FINGERPRINTS")
    print("  week     title                     bpm   key           vox        bass      hook loop (degrees)            kit")
    for n in names:
        s = songs[n]; h = hook_sec(s)
        loop = " ".join(f"{r}{q}" for r, q in (h["loop"] if h else [])[:6])
        print(f"  {n}  {s['title'][:24]:24s} {s['bpm']:5g}  {str(s['key'])[:12]:12s}  {','.join(s['vox_synths'])[:10]:10s} {str(s['bass_synth'])[:9]:9s} {loop[:30]:30s} {' '.join(sorted(s['samples']))[:60]}")
    print(f"\nMOST SIMILAR PAIRS of {len(pairs)} (overall >= 0.55 deserves a look; >= 0.70 is too close)")
    for r, x, y in sorted(pairs, key=lambda p: -p[0]["overall"])[:25]: print("  " + show(r, x, y))
    same_loop = [(x, y) for r, x, y in pairs if r["chords"] >= 0.99]
    if same_loop: print("\nSAME CHORD LOOP (up to transposition/rotation): " + ", ".join(f"{x}~{y}" for x, y in same_loop))
