# python3 bars.py NAME PROJ ...   how alike the bars of a file are to the ear: 32 slices x 24 bands per bar, mean difference in dB to the most similar earlier bar
from lib import *
def picture(x, bpm, bar, off=0.0, n=1024, hop=256):
    m = x.mean(axis=1); f, t, S = sg.stft(m, FS, nperseg=n, noverlap=n - hop, boundary=None, padded=False); P = np.abs(S) ** 2; e = np.geomspace(60, 14000, 25); B = np.array([P[(f >= a) & (f < b)].sum(axis=0) if ((f >= a) & (f < b)).any() else P[np.argmin(abs(f - a))] for a, b in zip(e[:-1], e[1:])])
    spb = 60 / bpm; L = bar * spb; bars = int(len(m) / FS / L + 0.02); out = []
    for b in range(bars):
        c = []
        for k in range(32):
            a = int(((b + k / 32) * L + off) * FS / hop); z = int(((b + (k + 1) / 32) * L + off) * FS / hop); c.append(B[:, a:max(z, a + 1)].mean(axis=1))
        out.append(10 * np.log10(np.array(c).T + 1e-9))
    return np.array(out)
def alike(x, bpm, bar):
    P = picture(x, bpm, bar); top = P.max(axis=(1, 2)); keep = [b for b in range(len(P)) if top[b] > top.max() - 45]; best = []; floor = P.max() - 60
    Q = np.maximum(P, floor)
    for i, b in enumerate(keep):
        if not i: continue
        d = [np.abs(Q[b] - Q[a]).mean() for a in keep[:i]]; best.append(min(d))
    best = np.array(best); return len(keep), float(np.mean(best < 0.5)), float(np.mean(best < 1.0)), float(np.mean(best < 2.0)), float(np.median(best))
if __name__ == '__main__':
    for name, pf in zip(sys.argv[1::2], sys.argv[2::2]):
        p = proj(pf); r = alike(load(name), p['bpm'], p['bar']); print(f"{name:26s} bars {r[0]:3d}  same within 0.5 dB {100*r[1]:4.0f} %  1 dB {100*r[2]:4.0f} %  2 dB {100*r[3]:4.0f} %  median distance {r[4]:.2f} dB")
