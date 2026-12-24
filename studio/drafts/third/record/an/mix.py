# python3 mix.py NAME PROJ.json ...   the numbers of a finished file, whole and by section
from lib import *
rows = []
for name, pf in zip(sys.argv[1::2], sys.argv[2::2]):
    x = load(name); p = proj(pf); t = tenths(x); I = integrated(t); S = shortterm(t); tp = truepeak(x); sec = sections(p); spb = 60 / p['bpm']
    kind = lambda n, h: 'hook' if h else 'verse' if n.lower().startswith('verse') else 'pre' if 'pre' in n.lower() or 'build' in n.lower() else 'bridge' if 'bridge' in n.lower() or 'break' in n.lower() else 'other'
    loud = {}; per = []
    for n, h, a, b in sec:
        l = integrated(tenths(x[a:b])) if b - a > FS else -99; per.append((n, h, round(l, 1))); loud.setdefault(kind(n, h), []).append((l, b - a))
    mean = lambda l: float(lufs(np.average([10 ** ((v + 0.691) / 10) for v, _ in l], weights=[w for _, w in l]))) if l else None
    H, V = mean(loud.get('hook')), mean(loud.get('verse')); hk = np.concatenate([x[a:b] for n, h, a, b in sec if h]) if any(h for _, h, _, _ in sec) else x; vs = [x[a:b] for n, h, a, b in sec if kind(n, h) == 'verse']; vs = np.concatenate(vs) if vs else x
    B, W, wide = spectra(hk); Bv, Wv, widev = spectra(vs); ref = record_bands(); low = hk.copy(); sos = sg.butter(4, 120, 'low', fs=FS, output='sos'); lw = sg.sosfilt(sos, low, axis=0); corr = float((lw[:, 0] * lw[:, 1]).mean() / np.sqrt((lw[:, 0] ** 2).mean() * (lw[:, 1] ** 2).mean() + 1e-20))
    mono = float(db(((hk[:, 0] + hk[:, 1]) ** 2).mean() / 4) - db((hk ** 2).mean()))   # what a phone speaker loses
    # peak to short-term ratio in the hooks, 100 ms crest
    ps = [truepeak(x[a:b]) - shortterm(tenths(x[a:b])).max() for n, h, a, b in sec if h and b - a > 3 * FS]
    rows.append(dict(name=name, bpm=p['bpm'], I=round(I, 1), Smax=round(float(S.max()), 1), LRA=round(lra(t), 1), TP=round(tp, 1), PLR=round(tp - I, 1), PSR=round(float(np.mean(ps)), 1) if ps else None, hook=round(H, 1) if H else None, verse=round(V, 1) if V else None, lift=round(H - V, 1) if H and V else None, bands=[round(float(v), 1) for v in B], against=[round(float(v), 1) for v in (B - ref)], side=[round(float(v), 1) for v in W], wide=round(wide, 1), widev=round(widev, 1), corr=round(corr, 2), mono=round(mono, 1), per=per))
json.dump(rows, open(f'{R}/an/mix.json', 'w'), indent=0) if '--save' in os.environ.get('OPT', '') else None
for r in rows: print(json.dumps(r))
