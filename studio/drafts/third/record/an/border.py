# the step into every hook: loudness of the last two bars before it against its first two bars (LU), and of the lows (below 150 Hz)
from lib import *
def step(name, pf):
    x = load(name); p = proj(pf); spb = 60 / p['bpm']; bar = p['bar'] * spb; out = []
    sos = sg.butter(4, 150, 'low', fs=FS, output='sos')
    for i, s in enumerate(p['sections']):
        if not s.get('hook') or i == 0 or p['sections'][i - 1].get('hook'): continue
        t = s['t'] * spb; a, m, b = int((t - 2 * bar) * FS), int(t * FS), int((t + 2 * bar) * FS); pre, hk = x[max(a, 0):m], x[m:b]; L = lambda z: float(lufs(tenths(z).mean())); lo = lambda z: float(db((sg.sosfilt(sos, z, axis=0) ** 2).mean()))
        out.append((s['name'], round(L(hk) - L(pre), 1), round(lo(hk) - lo(pre), 1)))
    return out
if __name__ == '__main__':
    al = []
    for n, pf in zip(sys.argv[1::2], sys.argv[2::2]): r = step(n, pf); al += [v for _, v, _ in r]; print(f'{n:18s}', r)
    print('mean step', round(float(np.mean(al)), 1), 'LU over', len(al), 'hooks; below 1.5 LU:', sum(v < 1.5 for v in al))
