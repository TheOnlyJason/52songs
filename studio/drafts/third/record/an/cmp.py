# python3 cmp.py part SONG ...   one change at a time against the finished song, same bars, same master
from lib import *; from stems import tail_after; from hits import hits_of, alone
def snare_tail(stem, song):
    p = proj(f'{song}0-done.json'); h = next((s for s in p['sections'] if s.get('hook') and s['len'] >= 8 * p['bar']), next(s for s in p['sections'] if s.get('hook'))); H = hits_of(f'{R}/proj/{song}0-done.json', h['t'], h['t'] + min(h['len'], 8 * p['bar']), None); all_ = sorted(t for k, l in H.items() if k not in ('hat', 'shaker', 'crash', 'ghost') for t, _, _ in l); sn = sorted(set(t for t, v, r in H.get('snare', []) if v >= 0.9)); sn = [t for t in sn if not any(0.0005 < o - t < .34 for o in all_)] or sn; T = tail_after(load(stem), sn); return None if T is None else np.round(T[1:], 1)
def short(name):
    x = load(name); B, W, wide = spectra(x); ref = record_bands(); t = tenths(x); mono = float(db((((x[:, 0] + x[:, 1]) / 2) ** 2).mean()) - db((x ** 2).mean())); return dict(I=round(integrated(t), 1), wide=round(wide, 1), side=np.round(W[3:], 1), against=np.round(B - ref, 1), mono=round(mono, 2), low=round(float(W[1]), 1))
if __name__ == '__main__':
    for s in sys.argv[2:]:
        base = short(f'{s}0-hook'); print(f"== {s} as it is      {base}\n     snare tail {snare_tail(f'{s}0-hook~drums', s)}")
        for k in ('room', 'kit', 'wide', 'floors'):
            n = f'{s}-try-{k}'
            if not os.path.exists(f'{R}/wav/{n}.f32'): continue
            a = short(n); print(f'   {k:8s} {a}', f"\n     snare tail {snare_tail(f'{n}~drums', s)}" if os.path.exists(f'{R}/wav/{n}~drums.f32') else '')
