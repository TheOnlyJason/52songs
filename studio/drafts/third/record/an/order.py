# the same limiter, the same equaliser, the same output stage: only the order differs. As it is: limiter, equaliser, output filters. Tried: equaliser, output filters, limiter last
from lib import *; from master import page, judge
T = 2 * np.pi / FS
def pas(f, rq, high): w = T * f; c = np.cos(w); al = np.sin(w) * rq / 2; k = 1 + c if high else 1 - c; return [k / 2, -k if high else k, k / 2], [1 + al, -2 * c, 1 - al]
def bell(f, d, q=1): A = 10 ** (d / 40); w = T * f; c = np.cos(w); al = np.sin(w) / (2 * max(q, .1)); return [1 + al * A, -2 * c, 1 - al * A], [1 + al / A, -2 * c, 1 - al / A]
def shelf(f, d, up): A = 10 ** (d / 40); w = T * f; c = np.cos(w) * (-1 if up else 1); k = 2 * np.sqrt(A) * np.sin(w) / 2 * np.sqrt(2); s = -1 if up else 1; return [A * (A + 1 - (A - 1) * c + k), s * 2 * A * (A - 1 - (A + 1) * c), A * (A + 1 - (A - 1) * c - k)], [A + 1 + (A - 1) * c + k, s * -2 * (A - 1 + (A + 1) * c), A + 1 + (A - 1) * c - k]
OUT = [pas(440 * 2 ** ((22 - 69) / 12), np.sqrt(2), True), ([1, -1, 0], [1, -.995, 0]), pas(10, np.sqrt(2), True)]
def run(x, l):
    for b, a in l: x = sg.lfilter(b, a, x, axis=0)
    return x
def strip(s): return ([shelf(*s['low'], False)] if s.get('low') else []) + [bell(*s[k]) for k in 'ab' if s.get(k)] + ([shelf(*s['high'], True)] if s.get('high') else [])
def wide(x, mix):
    m = x.mean(axis=1); a = sg.lfilter(*pas(350, 1.2, True), m)
    for t in (.0061, .0093, .0137):
        d = int(round(t * FS)); g = 10 ** (-3 * t / .04); b = np.zeros(d + 1); b[0] = -g; b[d] = 1; q = np.zeros(d + 1); q[0] = 1; q[d] = -g; a = sg.lfilter(b, q, a)
    s = (x[:, 0] - x[:, 1]) / 2 * (1 + .6 * mix) + a * .6 * mix; return np.stack([m + s, m - s], axis=1)
if __name__ == '__main__':
    for n in sys.argv[1:]:
        p = proj(f'{n}0-done.json'); mix = p['mix']; lim = next(u['a'] for u in mix['rack'] if u['fx'] == 'studio_limit'); w = next((u['a']['mix'] for u in mix['rack'] if u['fx'] == 'studio_wide'), 0); vol = .3 * mix.get('vol', 1)
        x = sum(load(f'{n}0-hook~{t["id"]}') for t in p['tracks'] if os.path.exists(f'{R}/wav/{n}0-hook~{t["id"]}.f32'))[:int(15 * FS)]; x = wide(x, w) if w else x; eq = strip(mix['strip']); clean = run(run(x, eq), OUT) * vol
        y, g = page(x, lim['push'], lim['top']); gr = -20 * np.log10(g); now = run(run(y, eq), OUT) * vol; I0, T0 = integrated(tenths(now)), truepeak(now); d0 = judge(clean, now); print(f'{n}: as it is (limiter, equaliser, output): {I0:.1f} LUFS, peak {T0:.1f} dB, takes {gr[gr > 0].size / gr.size * 100:.0f} % of the time, {gr.mean():.2f} dB, damage {d0:.1f} dB;  peak behind the limiter {truepeak(y * vol):.1f} dB')
        # limiter last, ceiling at the same true peak, pushed until the damage is the same
        lo, hi = 0, 16
        for _ in range(9):
            q = (lo + hi) / 2; z, h = page(clean, q, T0 - .3); d = judge(clean, z); lo, hi = (q, hi) if d < d0 else (lo, q)
        z = z * 10 ** ((T0 - truepeak(z)) / 20); print(f'   limiter last: {integrated(tenths(z)):.1f} LUFS, peak {truepeak(z):.1f} dB, push {q:.1f}, damage {d:.1f} dB  ->  {integrated(tenths(z)) - I0:+.1f} dB louder for nothing')
