# how loud every instrument is while it plays (loudest 400 ms, and the usual loud moment), against the tune: python3 jump.py SONG0 ...
from lib import *
def moments(x):
    t = tenths(x); b = np.convolve(t, np.ones(4) / 4, 'valid'); l = lufs(b); return l
bad = []
if __name__ != "__main__": sys.argv = sys.argv[:1]
for n in sys.argv[1:]:
    p = proj(f'{n}-done.json') if os.path.exists(f'{R}/proj/{n}-done.json') else proj(f'{n}.json'); T = p['tracks']; lead = next((t['id'] for t in T if t['role'] in ('vocal', 'lead')), None)
    for part in ('hook', 'verse'):
        if not os.path.exists(f'{R}/wav/{n}-{part}~{lead}.f32'): continue
        lx = load(f'{n}-{part}~{lead}'); L = moments(lx); on = L[L > L.max() - 25]; ref = np.percentile(on, 90); lp = 20 * np.log10(np.abs(lx).max()); out = []
        for t in T:
            f = f'{n}-{part}~{t["id"]}'
            if t['id'] == lead or not os.path.exists(f'{R}/wav/{f}.f32'): continue
            x = load(f)
            if np.abs(x).max() < 1e-4: continue
            l = moments(x); o = l[l > l.max() - 25]; d = np.percentile(o, 90) - ref; pk = 20 * np.log10(np.abs(x).max()) - lp; share = (l > l.max() - 20).mean(); out.append((t['name'], t['role'], round(float(d), 1), round(float(pk), 1), round(float(share), 2)))
            if t['role'] not in ('drums', 'bass', 'fx') and (d > -1): bad.append((n, part, t['name'], round(float(d), 1), round(float(pk), 1), round(float(share), 2)))
        print(n, part, 'tune = 0:', ', '.join(f'{a} {d:+.1f} LU (peak {k:+.1f}, {int(100*s)} % of the time)' for a, r, d, k, s in out))
print('\nsupporting instruments as loud as the tune or louder while they play:'); [print('  ', *b) for b in bad]
