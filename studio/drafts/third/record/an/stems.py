# python3 stems.py SONG ...   hook and verse, every instrument apart: level, place, width, room behind the snare, what is left on a phone
from lib import *
def phone(x):
    """a phone's loudspeaker: one of them, nothing below 300 Hz, little above 10 kHz"""
    m = x.mean(axis=1, keepdims=True); sos = sg.butter(3, [300, 10000], 'band', fs=FS, output='sos'); return sg.sosfilt(sos, m, axis=0)
def L(x): return integrated(tenths(x if x.ndim > 1 and x.shape[1] > 1 else np.hstack([x, x])))
def tail_after(stem, hits, lo=300, hi=8000):
    sos = sg.butter(4, [lo, hi], 'band', fs=FS, output='sos'); y = (sg.sosfiltfilt(sos, stem, axis=0) ** 2).sum(axis=1); out = []
    for t in hits:
        a = int(t * FS); 
        if a + int(.36 * FS) > len(y): continue
        w = [y[a + int(s * FS):a + int(e * FS)].mean() for s, e in ((0, .03), (.08, .12), (.15, .25), (.25, .35))]; out.append(db(np.array(w)) - db(w[0]))
    return np.median(np.array(out), axis=0) if out else None
if __name__ == '__main__':
    res = {}
    for n in sys.argv[1:]:
        p = proj(f'{n}-done.json' if os.path.exists(f'{R}/proj/{n}-done.json') else f'{n}.json'); spb = 60 / p['bpm']; T = {t['id']: t for t in p['tracks']}; pats = {q['id']: q for q in p['patterns']}
        for part in ('hook', 'verse'):
            mix = load(f'{n}-{part}'); whole = load(f'{n}-{part}~~whole') if os.path.exists(f'{R}/wav/{n}-{part}~~whole.f32') else None; ids = [t for t in T if os.path.exists(f'{R}/wav/{n}-{part}~{t}.f32')]; st = {i: load(f'{n}-{part}~{i}') for i in ids}; total = sum(st.values()); base = L(total); ph = L(phone(total)); row = {}
            for i, x in st.items():
                e = float((x ** 2).mean())
                if e < 1e-9: continue
                m = (x[:, 0] + x[:, 1]) / 2; s = (x[:, 0] - x[:, 1]) / 2; row[i] = dict(name=T[i]['name'], role=T[i]['role'], lufs=round(L(x) - base, 1), pan=round(float(db((x[:, 1] ** 2).mean()) - db((x[:, 0] ** 2).mean())), 1), side=round(float(db((s ** 2).mean()) - db((m ** 2).mean())), 1), crest=round(float(20 * np.log10(np.abs(x).max()) - db((x ** 2).mean())), 1), phone=round(L(phone(x)) - ph, 1))
            res[f'{n}-{part}'] = row
            print(f'== {n} {part}: sum {base:.1f} LUFS, on a phone {ph - base:+.1f}')
            for i, r in sorted(row.items(), key=lambda k: -k[1]['lufs']): print(f"   {r['name'][:18]:19s}{r['role']:8s} {r['lufs']:6.1f} LU  left-right {r['pan']:5.1f}  side/mid {r['side']:6.1f}  crest {r['crest']:5.1f}  on a phone {r['phone']:6.1f}")
    json.dump(res, open(f'{R}/an/stems.json', 'w'))
