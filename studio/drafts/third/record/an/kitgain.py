from lib import *
plan = json.load(open(f'{R}/an/calplan.json')); out = {}
for s, l in plan.items():
    if not os.path.exists(f'{R}/wav/cal-{s}~drums.f32'): continue
    x = load(f'cal-{s}~drums'); g = {}
    for kind, who, at in l:
        a = int(at * FS); z = x[a:a + int(1.2 * FS)]; p = kpower(z).sum(axis=1); v = lufs(np.sort(np.convolve(p, np.ones(2205) / 2205, 'same'))[-1]); g.setdefault(kind, {}).setdefault(who, []).append(v)
    out[s] = {k: round(float(np.mean(v['old']) - np.mean(v['new'])), 1) for k, v in g.items()}; print(s, {k: (round(float(np.mean(v['old'])), 1), [round(float(q), 1) for q in v['new']]) for k, v in g.items()}, out[s])
json.dump(out, open(f'{R}/an/kitgain.json', 'w'))
