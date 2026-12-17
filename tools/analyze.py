#!/usr/bin/env python3
"""Mix analysis of a rendered song: analyze.py IN.wav OUT_DIR
Trims silence, writes OUT_DIR/preview.mp3 + OUT_DIR/spectrogram.png, prints a report."""
import sys, subprocess, wave, os
import numpy as np

src, out = sys.argv[1], sys.argv[2]
trimmed = src[:-4] + ".trim.wav"
# trim leading silence and trailing silence
subprocess.run(["sox", src, trimmed, "silence", "1", "0.05", "0.1%", "reverse",
                "silence", "1", "0.05", "0.1%", "reverse"], check=True)
w = wave.open(trimmed)
sr, ch, sw, n = w.getframerate(), w.getnchannels(), w.getsampwidth(), w.getnframes()
raw = w.readframes(n); w.close()
if sw == 2: x = np.frombuffer(raw, dtype="<i2").astype(np.float64) / 32768
elif sw == 3:
    b = np.frombuffer(raw, dtype=np.uint8).reshape(-1, 3)
    x = ((b[:, 0].astype(np.int32) | (b[:, 1].astype(np.int32) << 8) | (b[:, 2].astype(np.int8).astype(np.int32) << 16))) / 8388608.0
else: x = np.frombuffer(raw, dtype="<i4").astype(np.float64) / 2147483648
x = x.reshape(-1, ch)
mono = x.mean(axis=1)
dur = len(mono) / sr
db = lambda v: 20 * np.log10(max(v, 1e-9))
rms = lambda s: float(np.sqrt(np.mean(s ** 2))) if len(s) else 0.0
peak = float(np.abs(x).max())
hot = float((np.abs(x) > 0.97).mean() * 100)

print(f"duration      {int(dur//60)}:{dur%60:04.1f}  ({dur:.1f}s)")
print(f"peak          {db(peak):6.1f} dBFS")
print(f"loudness RMS  {db(rms(mono)):6.1f} dBFS   crest {db(peak)-db(rms(mono)):.1f} dB")
print(f"limiter-hot   {hot:.3f}% of samples above 0.97 (Sonic Pi's master limiter sits at ~1.0)")
if ch == 2:
    l, r = x[:, 0], x[:, 1]
    c = float(np.corrcoef(l, r)[0, 1]) if l.std() > 0 and r.std() > 0 else 1.0
    print(f"stereo        L/R correlation {c:.2f}  balance L {db(rms(l)):.1f} / R {db(rms(r)):.1f} dB")

# spectral balance
N = 1 << int(np.floor(np.log2(len(mono))))
seg = 1 << 15
hops = range(0, len(mono) - seg, seg)
acc = np.zeros(seg // 2 + 1)
win = np.hanning(seg)
for h in hops: acc += np.abs(np.fft.rfft(mono[h:h + seg] * win)) ** 2
freqs = np.fft.rfftfreq(seg, 1 / sr)
tot = acc.sum() or 1
bands = [("sub <60", 0, 60), ("bass 60-250", 60, 250), ("lowmid 250-800", 250, 800),
         ("mid 800-2.5k", 800, 2500), ("presence 2.5-6k", 2500, 6000), ("air >6k", 6000, 1e9)]
print("spectral balance (share of energy):")
for name, lo, hi in bands:
    p = acc[(freqs >= lo) & (freqs < hi)].sum() / tot * 100
    print(f"  {name:16s} {p:5.1f}%  {'#' * int(round(p / 2))}")

# loudness timeline
step = 5
print(f"loudness timeline ({step}s windows, dBFS RMS; '!' = limiter-hot window, '_' = near-silent):")
vals = []
for i in range(0, len(mono), step * sr):
    s = mono[i:i + step * sr]; xs = x[i:i + step * sr]
    v = db(rms(s)); vals.append(v)
    flag = "!" if (np.abs(xs) > 0.97).mean() > 0.002 else ("_" if v < -45 else " ")
    t = i // sr
    print(f"  {t//60}:{t%60:02d} {v:6.1f} {flag} {'#' * max(0, int((v + 50) / 1.5))}")
body = [v for v in vals[:-1]] or vals
print(f"dynamic range across windows: {max(body)-min(body):.1f} dB (quietest {min(body):.1f}, loudest {max(body):.1f})")

warn = []
if dur < 105: warn.append(f"song is short ({dur:.0f}s); target 2:00-3:30")
if dur > 225: warn.append(f"song is long ({dur:.0f}s); target 2:00-3:30")
if hot > 0.5: warn.append("mix is slamming the master limiter (>0.5% samples hot): lower amps")
if db(rms(mono)) > -11: warn.append("overall level very hot (RMS > -11 dBFS): likely pumping/distortion, lower amps")
if db(rms(mono)) < -27: warn.append("overall level quiet (RMS < -27 dBFS): raise amps")
sub = acc[freqs < 250].sum() / tot * 100
if sub > 90: warn.append(f"low end dominates ({sub:.0f}% of energy below 250Hz): bass/kick masking everything else")
if sub < 15: warn.append(f"thin low end ({sub:.0f}% of energy below 250Hz)")
hi = acc[freqs >= 6000].sum() / tot * 100
if hi > 12: warn.append(f"harsh/bright top ({hi:.0f}% of energy above 6k): tame hats/noise/saw cutoffs")
if max(body) - min(body) < 4: warn.append("flat dynamics: sections barely differ in level, no lift into the chorus")
mid = [i for i, v in enumerate(vals[1:-2], 1) if v < -45]
if mid: warn.append("near-silent windows mid-song at " + ", ".join(f"{i*step//60}:{i*step%60:02d}" for i in mid))
print("WARNINGS:" if warn else "WARNINGS: none")
for m in warn: print("  - " + m)

subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", trimmed, "-codec:a", "libmp3lame", "-b:a", "128k",
                os.path.join(out, "preview.mp3")], check=True)
subprocess.run(["sox", trimmed, "-n", "remix", "-", "rate", "16k", "spectrogram", "-x", "1200", "-y", "257", "-z", "80",
                "-o", os.path.join(out, "spectrogram.png")], check=True)
os.remove(trimmed)
print(f"wrote {out}/preview.mp3 and {out}/spectrogram.png")
