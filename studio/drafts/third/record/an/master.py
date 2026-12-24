# how loud can the same mix get: the page's limiter against a clipper for the shortest peaks and a limiter that looks ahead. Same true peak (-1 dB), same amount of damage (error against the untouched mix)
from lib import *
from scipy.ndimage import maximum_filter1d, uniform_filter1d
def page(x, push, top=0.0):
    u = 10 ** (push / 20); t = 10 ** (top / 20); v = np.abs(x).max(axis=1) * u; UP = np.exp(np.log(.1) / (.0005 * FS)); DN = np.exp(np.log(.1) / (.12 * FS)); env = np.empty(len(v)); e = 0.0
    for i, s in enumerate(v): e = s + (UP if s > e else DN) * (e - s); env[i] = e
    g = np.where(env > t, t / np.maximum(env, 1e-9), 1); y = np.zeros_like(x); d = 66; y[d:] = x[:-d] * u * g[d:, None]; return np.clip(y, -t, t), g
def clip4(x, ceil, knee=0.7):
    y = sg.resample_poly(x, 4, 1, axis=0); a = np.abs(y); k = knee * ceil; over = a > k; y = np.where(over, np.sign(y) * (k + (ceil - k) * np.tanh((a - k) / (ceil - k))), y); return sg.resample_poly(y, 1, 4, axis=0)[:len(x)]
def ahead(x, ceil, look=.004, rel=.06):
    n = int(look * FS); v = maximum_filter1d(np.abs(x).max(axis=1), 2 * n + 1); g = np.minimum(ceil / np.maximum(v, 1e-9), 1); R_ = np.exp(-1 / (rel * FS)); out = np.empty(len(g)); e = 1.0
    for i, s in enumerate(g): e = s if s < e else 1 - (1 - e) * R_ if 1 - (1 - e) * R_ < s else s; out[i] = e
    return x * uniform_filter1d(out, n)[:, None], out
def judge(x, y):
    """level of what was changed, against the sound itself (dB, lower = less damage), at the best fitting gain and delay"""
    best = None
    for d in (0, 66):
        a = x[:len(x) - d] if d else x; b = y[d:]; k = (a * b).sum() / (a * a).sum(); r = db(((b - k * a) ** 2).mean() / ((k * a) ** 2).mean()); best = r if best is None else min(best, r)
    return float(best)
def norm(y): return y * 10 ** ((-1.0 - truepeak(y)) / 20)
for s in (sys.argv[1:] if __name__ == "__main__" else []):
    p = proj(f'{s}0-done.json'); x = sum(load(f'{s}0-hook~{t["id"]}') for t in p['tracks'] if os.path.exists(f'{R}/wav/{s}0-hook~{t["id"]}.f32'))[:int(15 * FS)]; x = x / np.abs(x).max(); raw = integrated(tenths(norm(x)))
    print(f'{s}: untouched, peak at -1 dB: {raw:.1f} LUFS')
    for push in (4, 6, 8): y, g = page(x, push); print(f'   page limiter    push {push}: {integrated(tenths(norm(y))):6.1f} LUFS, takes {-20 * np.log10(g).mean():.1f} dB on average, damage {judge(x, y):.1f} dB')
    for c, push in ((3, 3), (4, 4), (5, 5), (6, 6)):
        z = clip4(x * 10 ** (c / 20), 1.0); y, g = ahead(z * 10 ** ((push - 2) / 20), 0.97); print(f'   clip {c} + look-ahead {push - 2}: {integrated(tenths(norm(y))):6.1f} LUFS, takes {-20 * np.log10(g).mean():.1f} dB on average, damage {judge(x, y):.1f} dB')
