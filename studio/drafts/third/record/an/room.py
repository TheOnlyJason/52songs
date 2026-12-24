# python3 room.py NAME PROJ ...   how long things ring after they stop: decay of the band 500-4000 Hz after the loudest falls in the file, and the share of late energy after a snare in the drum stem
from lib import *
def decays(x, lo=500, hi=6000):
    sos = sg.butter(4, [lo, hi], 'band', fs=FS, output='sos'); y = sg.sosfiltfilt(sos, x.mean(axis=1)); n = 441; e = (y[:len(y) // n * n].reshape(-1, n) ** 2).mean(axis=1); return db(e)   # 10 ms
def after_hits(stem, hits, spans=((0, .03), (.06, .1), (.1, .2), (.2, .35))):
    """level in stretches after each hit against its first 30 ms; hits: seconds, only those with no other hit within the longest stretch"""
    sos = sg.butter(4, [300, 8000], 'band', fs=FS, output='sos'); y = sg.sosfiltfilt(sos, stem, axis=0); out = []
    for t in hits:
        a = int(t * FS); v = []
        for s, e in spans: z = y[a + int(s * FS):a + int(e * FS)]; v.append((z ** 2).mean() if len(z) else 1e-14)
        out.append(db(np.array(v)) - db(v[0]))
    return np.median(np.array(out), axis=0) if out else None
