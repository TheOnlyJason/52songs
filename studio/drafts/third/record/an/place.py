# how far every supporting instrument is above its place under the tune while it plays: answer -5, plucks and keys -5, chords -5, pad -9 (LU); writes place.json
from lib import *; from jump import moments
AIM = {'backing': -5, 'keys': -5, 'chords': -5, 'pad': -9}; out = {}
for f in sorted(os.listdir(f'{R}/proj')):
    if not f.endswith('0-done.json'): continue
    n = f[:-10]; p = proj(f); lead = next(t['id'] for t in p['tracks'] if t['role'] in ('vocal', 'lead')); by = {}
    for part in ('hook', 'verse'):
        if not os.path.exists(f'{R}/wav/{n}-{part}~{lead}.f32'): continue
        L = moments(load(f'{n}-{part}~{lead}')); ref = np.percentile(L[L > L.max() - 25], 90)
        for t in p['tracks']:
            g = f'{n}-{part}~{t["id"]}'
            if t['role'] not in AIM or not os.path.exists(f'{R}/wav/{g}.f32'): continue
            x = load(g)
            if np.abs(x).max() < 1e-4: continue
            l = moments(x); d = float(np.percentile(l[l > l.max() - 25], 90) - ref) - AIM[t['role']]
            if d > 0.5: by[t['id']] = max(by.get(t['id'], 0), round(d, 1))
    out[n] = by; print(n, by)
json.dump(out, open(f'{R}/an/place.json', 'w'))
