# the best combination with the limiter as the very last thing, measured, and pairs of files at equal loudness for somebody who can hear
from lib import *; from master import judge
from scipy.ndimage import maximum_filter1d, uniform_filter1d
def last(x, push, ceil_db=-1.05, look=.0015, rel=.09):
    """the limiter as the very last thing, listening between the samples too"""
    c = 10 ** (ceil_db / 20); z = x * 10 ** (push / 20); up = np.abs(sg.resample_poly(z, 4, 1, axis=0)).max(axis=1); v = up[:len(z) * 4].reshape(-1, 4).max(axis=1); n = int(look * FS); v = maximum_filter1d(v, 2 * n + 1); g = np.minimum(c / np.maximum(v, 1e-9), 1); k = np.exp(-1 / (rel * FS)); out = np.empty(len(g)); e = 1.0
    for i, s in enumerate(g):
        r = 1 - (1 - e) * k; e = s if s < r else r; out[i] = e
    return z * uniform_filter1d(out, n)[:, None], out
import soundfile as sf, subprocess
for s in sys.argv[1:]:
    x = load(f'{s}-best2'); p = proj(f'{s}0-done.json'); sec = sections(p); hooks = [(a, b) for n, h, a, b in sec if h]; hk = np.concatenate([x[a:b] for a, b in hooks]); x = x / np.abs(x).max()
    lo, hi = 0, 14
    for _ in range(8):   # as loud in the hook as -9.5 LUFS, or until the limiter does as much harm as the present finish
        q = (lo + hi) / 2; y, g = last(x, q); I = integrated(tenths(np.concatenate([y[a:b] for a, b in hooks]))); d = judge(x, y); lo, hi = (q, hi) if I < -9.5 and d < -14 else (lo, q)
    tp = truepeak(y); y = y * 10 ** (min(-1.0 - tp, 0) / 20); y.astype(np.float32).tofile(f'{R}/wav/{s}-best.f32'); print(s, f'push {q:.1f}, takes {-20 * np.log10(g).mean():.2f} dB, damage {d:.1f} dB, hook {I:.1f} LUFS, peak {tp:.1f} -> {truepeak(y):.1f}')
    a0 = load(f'{s}0-done'); i = next(k for k, (n, h, a, b) in enumerate(sec) if h and k and b - a > 9 * FS); n, h, a, b = sec[i]; spb = 60 / p['bpm']; start = max(a - int(8 * p['bar'] * spb * FS), 0); end = min(b, a + int(8 * p['bar'] * spb * FS))
    for k, z in (('A', a0), ('B', y)):
        e = z[start:end].copy(); e *= 10 ** ((-14 - integrated(tenths(e))) / 20); f = int(.05 * FS); e[:f] *= np.linspace(0, 1, f)[:, None]; e[-f * 6:] *= np.linspace(1, 0, f * 6)[:, None]; w = f'{R}/listen/{s}-{k}.wav'; sf.write(w, np.clip(e, -1, 1), FS, subtype='PCM_24'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-b:a', '256k', w.replace('.wav', '.mp3')]); os.remove(w)
