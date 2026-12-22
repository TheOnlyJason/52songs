#!/usr/bin/env python3
"""How loud is the vocal guide against everything else?   stem.py FULL.wav VOX_ONLY.wav SONG_DIR
Both recordings come from tools/render.rb --vox (the second with every non-vocal layer muted).
Levels are measured only while the vocal guide is sounding, full band and in the 300 Hz-5 kHz band
where a lead has to cut through. The backing level is estimated as mix minus vocal guide (power)."""
import sys, wave, json, os, re
import numpy as np

def read(path):
    w = wave.open(path); sr, ch, sw, n = w.getframerate(), w.getnchannels(), w.getsampwidth(), w.getnframes()
    raw = w.readframes(n); w.close()
    if sw == 2: x = np.frombuffer(raw, dtype="<i2").astype(np.float64) / 32768
    elif sw == 3:
        b = np.frombuffer(raw, dtype=np.uint8).reshape(-1, 3)
        x = (b[:, 0].astype(np.int32) | (b[:, 1].astype(np.int32) << 8) | (b[:, 2].astype(np.int8).astype(np.int32) << 16)) / 8388608.0
    else: x = np.frombuffer(raw, dtype="<i4").astype(np.float64) / 2147483648
    return x.reshape(-1, ch).mean(axis=1), sr
full, sr = read(sys.argv[1]); vox, sr2 = read(sys.argv[2]); outdir = sys.argv[3]
lead = int(np.argmax(np.abs(full) > 0.001)) if np.any(np.abs(full) > 0.001) else 0
full, vox = full[lead:], vox[lead:]
n = min(len(full), len(vox)); full, vox = full[:n], vox[:n]
def band(x, lo=300.0, hi=5000.0):
    N = 1 << len(x).bit_length()  # zero-padded: an FFT whose length has a large prime factor takes several times longer
    X = np.fft.rfft(x, N); f = np.fft.rfftfreq(N, 1 / sr); X[(f < lo) | (f > hi)] = 0
    return np.fft.irfft(X, N)[:len(x)]
fullb, voxb = band(full), band(vox)
hop = int(0.05 * sr)
def frames(x): return np.sqrt(np.mean(x[: len(x) // hop * hop].reshape(-1, hop) ** 2, axis=1))
fv, ff, fvb, ffb = frames(vox), frames(full), frames(voxb), frames(fullb)
active = fv > 10 ** (-50 / 20)
db = lambda v: 20 * np.log10(max(float(v), 1e-9))
def level(mask):
    if mask.sum() < 4: return None
    p = lambda a: float(np.mean(a[mask] ** 2))
    v, m, vb, mb = p(fv), p(ff), p(fvb), p(ffb)
    back, backb = max(m - v, 1e-12), max(mb - vb, 1e-12)
    return dict(vox=10 * np.log10(max(v, 1e-12)), back=10 * np.log10(back), d=10 * np.log10(max(v, 1e-12) / back), db=10 * np.log10(max(vb, 1e-12) / backb), share=mask.mean())
print("VOCAL GUIDE vs BACKING (from a vocal-guide-only render; measured while the guide is sounding)")
if active.sum() < 20:
    print("  the vocal-guide-only render is silent: no VOX:/RAP: threads produced sound"); print("VOX WARNINGS:\n  - no vocal guide audio found"); sys.exit(0)
print("  section                          guide dBFS  backing dBFS  guide-backing full band   in 300 Hz-5 kHz")
rows = []
whole = level(active)
rows.append(("whole song", whole, False))
try:
    summ = json.load(open(os.path.join(outdir, "check-summary.json"))); secs = summ["sections"]
    t0 = min((s["t"] for s in secs), default=0)
    for i, s in enumerate(secs):
        a = int((s["t"]) / 0.05); b = int((secs[i + 1]["t"] if i + 1 < len(secs) else summ["length"]) / 0.05)
        m = np.zeros_like(active); m[a:b] = True
        lv = level(active & m)
        if lv and (active & m).sum() >= 0.05 * max(b - a, 1): rows.append((s["name"], lv, s.get("hook", False)))
except Exception:
    pass
for name, lv, hook in rows:
    if lv: print(f"  {name[:32]:32s} {lv['vox']:8.1f}   {lv['back']:8.1f}        {lv['d']:+6.1f} dB             {lv['db']:+6.1f} dB")
warn = []
hooks = [(nm, lv) for nm, lv, h in rows if h and lv]
for nm, lv in hooks[:1] + [(nm, lv) for nm, lv, h in rows[1:] if lv and not h and lv["db"] < -6][:3]:
    if lv["db"] < -3: warn.append(f"the vocal guide is masked in '{nm}': {lv['db']:+.1f} dB against the backing between 300 Hz and 5 kHz (aim for 0 to +8 dB). Raise the guide, brighten it, or thin the chords/leads that share its register")
for nm, lv in hooks[:1]:
    if lv["db"] > 9: warn.append(f"the vocal guide is very loud against the backing in '{nm}' ({lv['db']:+.1f} dB between 300 Hz and 5 kHz; aim for 0 to +8 dB): it will sound like a solo line with a faint accompaniment. Lower the guide or fill out the backing")
if whole["d"] < -14: warn.append(f"the vocal guide is {abs(whole['d']):.0f} dB below the backing overall: it is buried")
if whole["db"] > 16: warn.append(f"the backing is very thin under the vocal guide ({whole['db']:+.0f} dB in the 300 Hz-5 kHz band): the track may sound like a solo line over drums and bass")
print("VOX WARNINGS:" + (" none" if not warn else ""))
for w in warn: print("  - " + w)
