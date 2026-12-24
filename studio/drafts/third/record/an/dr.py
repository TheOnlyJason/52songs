from lib import *; from stems import tail_after; from hits import hits_of
for s in sys.argv[1:]:
    p = proj(f'{s}0-done.json'); h = next((x for x in p['sections'] if x.get('hook') and x['len'] >= 8 * p['bar']), next(x for x in p['sections'] if x.get('hook'))); H = hits_of(f'{R}/proj/{s}0-done.json', h['t'], h['t'] + 8 * p['bar'], None); al = sorted(t for k, l in H.items() if k not in ('hat', 'shaker', 'crash', 'ghost', 'ride', 'open') for t, _, _ in l); sn = sorted(set(t for t, v, r in H.get('snare', []) if v >= 0.9)); a = [t for t in sn if not any(0.0005 < o - t < .34 for o in al)] or sn; out = []
    for k in ('dry', 'wet'):
        x = load(f'dr-{s}-{k}'); T = tail_after(x, a); m = x.mean(axis=1); d = (x[:, 0] - x[:, 1]) / 2; out.append((np.round(T[1:], 1).tolist(), round(float(db((d ** 2).mean()) - db((m ** 2).mean())), 1), round(integrated(tenths(x)), 1)))
    print(f'{s:9s} dry: behind the snare 100/200/300 ms {out[0][0]} side/mid {out[0][1]} {out[0][2]} LUFS   in the room: {out[1][0]} side/mid {out[1][1]} {out[1][2]} LUFS   ({len(a)} hits)')
