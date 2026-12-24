import sys, json, os
sys.path.insert(0, '/tmp/claude-0/s/704629355729/scratchpad/third/record/py')
import numpy as np
from scipy import signal as sg
R = '/tmp/claude-0/s/704629355729/scratchpad/third/record'; FS = 44100
db = lambda p: 10 * np.log10(np.maximum(p, 1e-14))

def load(name):
    x = np.fromfile(f'{R}/wav/{name}.f32', dtype=np.float32); return x.reshape(-1, 2).astype(np.float64)

def kweight(rate):
    K = np.tan(np.pi * 1681.974450955533 / rate); Q = 0.7071752369554196; V = 10 ** (3.999843853973347 / 20); B = V ** 0.4996667741545416
    k = np.tan(np.pi * 38.13547087602444 / rate); q = 0.5003270373238773; a0 = 1 + K / Q + K * K
    b1 = np.array([V + B * K / Q + K * K, 2 * (K * K - V), V - B * K / Q + K * K]) / a0; a1 = np.array([1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0])
    d = 1 + k / q + k * k; return (b1, a1), (np.array([1., -2., 1.]), np.array([1, 2 * (k * k - 1) / d, (1 - k / q + k * k) / d]))

def kpower(x, fs=FS):
    y = x
    for b, a in kweight(fs): y = sg.lfilter(b, a, y, axis=0)
    return y ** 2

def tenths(x, fs=FS):
    p = kpower(x, fs).sum(axis=1); n = int(round(fs * 0.1)); m = len(p) // n; return p[:m * n].reshape(m, n).mean(axis=1)

lufs = lambda p: -0.691 + 10 * np.log10(np.maximum(p, 1e-12))
def integrated(t):
    if len(t) < 4: return lufs(t.mean()) if len(t) else -120
    b = np.convolve(t, np.ones(4) / 4, 'valid'); g = b[lufs(b) > -70]
    if not len(g): return -120
    r = lufs(g.mean()) - 10; g = g[lufs(g) > r]; return float(lufs(g.mean()))
def shortterm(t):
    return lufs(np.convolve(t, np.ones(30) / 30, 'valid')) if len(t) >= 30 else np.array([lufs(t.mean())])
def lra(t):
    s = shortterm(t); s = s[s > -70]; p = 10 ** ((s + 0.691) / 10); r = lufs(p.mean()) - 20; s = s[s > r]; return float(np.percentile(s, 95) - np.percentile(s, 10))
def truepeak(x):
    top = 0
    for c in x.T:
        y = np.abs(c); m = y.max()
        if m <= 0: continue
        idx = np.where(y > m * 0.7)[0]; up = 0
        # only neighbourhoods of loud samples
        blocks = np.unique(idx // 4096)
        for b in blocks:
            a = max(b * 4096 - 64, 0); z = sg.resample_poly(c[a:(b + 1) * 4096 + 64], 4, 1); up = max(up, np.abs(z).max())
        top = max(top, up, m)
    return float(20 * np.log10(max(top, 1e-9)))

EDGES = [20, 60, 120, 250, 500, 1000, 2000, 4000, 8000, 16000]
NAMES = ['20-60', '60-120', '120-250', '250-500', '500-1k', '1-2k', '2-4k', '4-8k', '8-16k']
def psd(x, n=16384):
    f, p = sg.welch(x, FS, window='hann', nperseg=n, noverlap=n // 2, axis=0, scaling='spectrum'); return f, p
def bandsof(f, p, edges=EDGES):
    return np.array([p[(f >= a) & (f < b)].sum() for a, b in zip(edges[:-1], edges[1:])])
def spectra(x):
    """dB of each band against the whole, for mid+side; side against mid per band; correlation per band"""
    m = (x[:, 0] + x[:, 1]) / 2; s = (x[:, 0] - x[:, 1]) / 2; f, pm = psd(m); _, ps = psd(s); bm, bs = bandsof(f, pm), bandsof(f, ps); tot = (bm + bs).sum()
    return db((bm + bs) / tot), db(bs / np.maximum(bm, 1e-14)), 100 * bs.sum() / tot
def third_edges(): c = 1000 * 2 ** (np.arange(-16, 13) / 3); return c, c * 2 ** (-1 / 6), c * 2 ** (1 / 6)
def thirds(x):
    f, p = psd(x, 32768 if len(x) > 65536 else 8192); p = p.sum(axis=1) if p.ndim > 1 else p; c, lo, hi = third_edges(); return c, np.array([p[(f >= a) & (f < b)].sum() for a, b in zip(lo, hi)])
def slope(hz): return np.where(hz < 60, -14 * np.log2(60 / hz), np.where(hz < 120, 0, np.where(hz < 4000, -2 * np.log2(hz / 120), -2 * np.log2(4000 / 120) - 4 * np.log2(hz / 4000) - np.where(hz > 10000, 6 * np.log2(np.maximum(hz, 1) / 10000), 0))))
def record_bands(edges=EDGES):
    """the average of commercial records (Pestana 2013, as doctor/finish.js writes it) summed into the same bands"""
    c, lo, hi = third_edges(); w = 10 ** (slope(c) / 10); out = np.array([w[(c >= a) & (c < b)].sum() for a, b in zip(edges[:-1], edges[1:])]); return db(out / out.sum())
def sections(p, tail=0):
    spb = 60 / p['bpm']; return [(s['name'], bool(s.get('hook')), int(s['t'] * spb * FS), int((s['t'] + s['len']) * spb * FS)) for s in p['sections']]
def proj(name): return json.load(open(name if '/' in name else f'{R}/proj/{name}'))
