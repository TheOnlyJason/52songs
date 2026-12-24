import { round } from '../model.js';
import { EPS, dice, pc } from './context.js';
import { pitches } from './melody.js';

// One idea for a hook of eight bars: a figure is stated and answered, comes back with another answer, and is broken once by the one highest note. Where that happens is the plan:
// lift: bar 7 climbs to it and bar 8 rests. open: the leap in the figure opens wider each time, widest in bar 5. reply: the third answer goes up instead of down. back: after the climb the opening comes back and lands.
// Lengths in quarter beats of four; `~` is a pause. Every figure has one note to hold: the place for the title.
const FIGURES = ['6 2 4', '4 2 2 4', '2 2 2 6', '2 4 6', '2 2 4 6', '8 2 2 2', '3 3 6', '4 4 6', '6 2 2 4', '~2 2 2 6', '~2 4 6', '~2 2 2 2 6', '4 2 6', '2 6 2 4', '3 3 2 6', '~4 2 2 6', '2 2 8', '4 8', '6 6', '1 1 2 4 6', '2 2 2 2 6', '~2 6 6'];
const REPLIES = ['8 ~8', '4 8 ~4', '2 2 6 ~6', '12 ~4', '~4 2 2 6 ~2', '4 4 ~8', '2 6 ~8', '~2 2 2 6 ~4', '6 6 ~4', '~8 2 2 4', '2 2 4 ~8', '4 2 6 ~4', '~2 4 6 ~4', '10 ~6', '3 3 6 ~4'];
const BREAKS = ['2 2 8 4', '2 2 2 8 2', '4 8 4', '2 2 4 8', '4 4 8', '2 2 2 2 8', '~2 2 2 8 2', '4 2 10', '2 4 8 2', '3 3 8 2'], RESTS = ['12 ~4', '4 8 ~4', '10 ~6', '2 10 ~4', '4 6 ~6', '2 2 8 ~4'];
// short notes that lead into the held one
const OPENING = ['4 10', '2 10', '6 8', '2 2 10', '3 9', '4 2 8', '~2 2 10'];
const read = text => { const out = []; let t = 0; for (const w of text.split(' ')) { const pause = w[0] === '~', l = +w.replace('~', '') / 4; if (!pause) out.push([t, l]); t += l; } return out; };
const pick = (l, roll) => l[Math.floor(roll() * l.length)], WAYS = ['turn', 'climb', 'fall', 'reach', 'knock'], PLANS = ['lift', 'lift', 'open', 'open', 'reply', 'reply', 'back'];
// steps of the scale along a figure: small ones, and at most one leap, which leads to the held note
function contour(cells, way, roll) {
  const n = cells.length, hold = cells.reduce((b, c, i) => c[1] > cells[b][1] ? i : b, 0), out = []; let s = 0; for (let i = 0; i < n; i++) { if (i) s += way === 'climb' ? 1 : way === 'fall' ? -1 : way === 'knock' ? (i === n - 1 ? pick([1, 2, -1], roll) : 0) : i === hold && way === 'reach' ? pick([3, 4], roll) : pick([1, -1, -1, 1, 2, -2], roll); out.push(s); } const mean = out.reduce((a, b) => a + b, 0) / n; return out.map(x => x - Math.round(mean));
}

/** where the kick of the song strikes in a bar: a tune that only doubles them has no rhythm of its own */
export function strikes(p, sounding, facts, from) { const d = facts(p).drums; if (!d || d.kick === null) return []; const t = p.tracks.find(k => k.id === d.track); return sounding(p, d.track, from, from + p.bar).filter(s => s.t >= from - EPS && s.t < from + p.bar - EPS && t.voices[s.m.x || 0]?.row === d.kick).map(s => round((s.t - from) % p.bar)); }

/** one candidate. chord(t), clash(a, z): what the band plays; low, high: the singer */
export function idea({ key, chord, clash, centre, low, high, roll, only = null }) {
  const bar = 4, c = { key, bar, phase: 0, compound: false }, plan = only || pick(PLANS, roll), figure = read(pick(plan === 'open' ? OPENING : FIGURES, roll)), way = plan === 'open' ? 'reach' : pick(WAYS, roll), shape = plan === 'open' ? figure.map((_, i, all) => i === all.length - 1 ? 2 : -2) : contour(figure, way, roll), replies = Array.from({ length: 3 }, () => read(pick(REPLIES, roll))), falls = (cells, by) => cells.map((_, i) => by - i), rises = (cells, by) => cells.map((_, i) => by + i), slots = [];
  // a tune is known by bar 3 when its answers keep one rhythm, too; only the third may leave it
  replies[1] = replies[0]; if (roll() < 0.65) replies[2] = replies[0]; const hold = cells => cells.reduce((b, x, i) => i && x[1] >= cells[b][1] ? i : b, cells.length > 1 ? 1 : 0), add = (b, cells, steps, more = () => ({}), early = 0) => cells.forEach(([t, l], i) => slots.push({ t: round(b * bar + t - early), l: round(l * 0.95), v: 1, b, k: i, want: steps[i], ...more(i) }));
  // coming back half a beat early pulls the figure over the bar line. Only a short note may do that, after a rest: a long one there sounds like a miscount
  const room = cells => { const [t, l] = cells.at(-1); return t + l <= 3 + EPS; }, early = k => figure[0][0] < EPS && figure[0][1] <= 0.5 && room(replies[k]) && pull ? 0.5 : 0, pull = roll() < 0.3, move = plan === 'open' ? 0 : pick([-1, 0, 0, 0, 1], roll), lift = plan === 'open' ? 0 : pick([0, 0, 0, 1, 2], roll), at = shape.at(-1), down = roll() < 0.7, low_ = plan === 'open' ? 1 : at - 1;
  add(0, figure, shape); add(1, replies[0], down ? falls(replies[0], low_) : rises(replies[0], low_ - 1)); add(2, figure, shape, () => ({}), early(0)); add(3, replies[1], down ? rises(replies[1], at + move - 1) : falls(replies[1], at + move)); add(4, figure, shape, i => plan === 'open' && i === figure.length - 1 ? { peak: true } : {}, early(1));
  const top = replies[2], turn = plan === 'reply' ? hold(top) : -1; add(5, top, plan === 'reply' ? top.map((_, i) => i <= turn ? 5 - (turn - i) * 1.5 : 5 - (i - turn) * 2) : plan === 'open' ? falls(top, 2) : rises(top, at + lift), i => ({ peak: i === turn }));
  const end = read(pick(RESTS, roll)); if (plan === 'lift' || plan === 'back') { const stop = read(pick(BREAKS, roll)), held = hold(stop); add(6, stop, stop.map((_, i) => i <= held ? 5 - (held - i) * 1.5 : 5 - (i - held) * 2), i => ({ peak: i === held })); } else add(6, figure, shape.map(x => x - (plan === 'open' ? 1 : 0)));
  const close = plan === 'back' ? figure : end; add(7, close, plan === 'back' ? shape.map(x => x - 1) : end.map((_, i) => end.length - 1 - i), i => ({ end: i === close.length - 1 }));
  slots.sort((x, y) => x.t - y.t); for (const s of slots) s.want = centre + s.want * 12 / 7; const climb = (n, k) => { let m = n; for (let i = 0; i < Math.abs(k); i++) do m += Math.sign(k); while (!key.pcs.has(pc(m))); return m; };
  // what comes back is heard as the same only when its shape is the same: its first pitches are found once, and moved as a whole
  const first = pitches(c, slots.filter(s => !s.b), chord, clash, { lo: low, hi: high - 5, pull: 0.45, roll }), again = (b, k) => slots.filter(s => s.b === b && !s.peak).forEach(s => { s.want = climb(first[s.k], k); s.same = !k; }); again(0, 0); again(2, move); again(4, lift); if (plan === 'open') { const s = slots.find(x => x.b === 2 && x.k === figure.length - 1); s.want = climb(first.at(-1), 1); s.same = false; } if (plan === 'reply' || plan === 'open') again(6, 0);
  const peak = slots.findIndex(s => s.peak), last = chord(slots.at(-1).t), home = !last || last.pcs.has(key.tonic) ? [key.tonic, ...(last ? [...last.pcs].filter(q => q !== key.tonic) : [])] : [last.root, ...last.pcs];
  // the chord decides how high the one highest note can be: everything else has to stay below that
  const under = chord(slots[peak].t), fits = x => key.pcs.has(pc(x)) && (!under || under.pcs.has(pc(x))); let crown = high; while (crown > centre + 3 && !fits(crown)) crown--;
  const n = pitches(c, slots, chord, clash, { lo: low, hi: crown - 1, pull: 0.6, home, leap: 1, roll }), roof = Math.max(...n.filter((_, i) => i !== peak)), from = n[peak - 1] ?? roof, wide = plan === 'open' ? [12, 9, 8, 7, 10].map(d => from + d) : [], to = [...wide, ...[1, 2, 3, 4, 5].map(d => roof + d)].find(x => x > roof && x <= high && fits(x) && x - from <= 12 && ![6, 11].includes(x - from)); if (to === undefined) return null; n[peak] = to;
  // the note after the peak comes down from it, it does not drop
  const after = slots[peak + 1]; if (after && to - n[peak + 1] > 7 && after.t - slots[peak].t - slots[peak].l < 0.6) { const x = [3, 4, 5, 2].map(d => to - d).find(y => key.pcs.has(pc(y)) && !clash(after.t, after.t + 0.4).some(h => Math.abs(h.n - y) === 1)); if (x) n[peak + 1] = x; }
  // a note from beside the chord, held on the first beat and let down by one step: the one place that aches
  const z = slots.length - 1, before = slots[z - 1]; let ache = false; if (before?.b === 7 && before.l > 0.8 && Math.abs(before.t % 4) < EPS && roll() < 0.6) { const x = climb(n[z], 1); if (!clash(before.t, before.t + before.l).some(h => Math.abs(h.n - x) === 1)) { n[z - 1] = x; ache = true; } }
  return { way, plan, ache, notes: slots.map((s, i) => ({ t: s.t, l: round(Math.min(s.l, (slots[i + 1]?.t ?? 32) - s.t)), v: s.peak ? 1.12 : i && s.t % 1 ? 0.92 : 1, n: n[i] })) };
}

const share = (l, f) => l.filter(f).length / Math.max(l.length, 1);
/** what a tune is like, in numbers */
export function traits(l, chord = () => null, drums = []) {
  const bar = 4, n = l.map(m => m.n), d = n.slice(1).map((x, i) => x - n[i]), top = Math.max(...n), at = l.find(m => m.n === top), of = b => l.filter(m => Math.floor(m.t / bar + 0.004) === b), on = b => of(b).map(m => round(m.t - b * bar)), like = (a, b) => { const x = on(a), y = on(b); return 2 * x.filter(t => y.some(u => Math.abs(u - t) < 0.06)).length / Math.max(x.length + y.length, 1); }, mean = (...bs) => { const x = bs.flatMap(of); return x.length ? x.reduce((a, m) => a + m.n, 0) / x.length : 0; }, rest = l.map((m, i) => (l[i + 1]?.t ?? 32) - m.t - m.l);
  const way = b => of(b).map((m, i, all) => i ? Math.sign(m.n - all[i - 1].n) : '').join(), notes = b => of(b).map(m => m.n).join();
  return { shape: (way(0) === way(2) ? 1 : 0) + (way(0) === way(4) ? 1 : 0), exact: (notes(0) === notes(2) ? 1 : 0) + (notes(0) === notes(4) ? 1 : 0), title: Math.min(Math.max(...of(0).map(m => m.l), 0), 3), reply: like(1, 3), jump: Math.min(Math.max(...d), 14), rhythms: new Set(Array.from({ length: 8 }, (_, b) => on(b).join())).size, peak: Math.floor(at.t / bar + 0.004) + 1, held: Math.min(at.l, 3), rise: mean(4, 5, 6) - mean(0, 1, 2), step: share(d, x => x && Math.abs(x) <= 2), same: share(d, x => !x), leap: share(d, x => Math.abs(x) >= 5), wide: top - Math.min(...n), again: like(0, 2), back: like(0, 4), broken: like(0, 6), long: share(l, m => m.l >= 1.4), holes: rest.filter(r => r >= 0.8).length, last: of(7).length, first: of(0).length, notes: l.length, off: share(l, m => Math.abs(m.t - Math.round(m.t)) > 0.1), sour: share(l, m => { const c = chord(m.t); return m.l >= 0.9 && c && !c.pcs.has(pc(m.n)); }), doubled: drums.length ? share(l.filter(m => m.t < 8), m => drums.some(t => Math.abs(m.t % bar - t) < 0.06)) : 0.5 };
}

// [mean, spread, weight]: what blind readers' marks for 160 tunes went with. A weak judge (0.17 on tunes it had not seen), so it only sorts; [mean, spread] of the 48 hooks written by hand says what is odd.
const LIKED = { exact: [0.54, 0.59, 0.24], peak: [5, 2.09, 0.24], held: [1.36, 0.51, 0.18], shape: [1.26, 0.75, 0.12], wide: [12.35, 2.44, 0.15], rhythms: [2.84, 1.31, 0.11], title: [1.46, 0.48, 0.07], first: [3.74, 1.2, 0.13], leap: [0.24, 0.15, -0.12], last: [2.64, 0.81, -0.1], off: [0.53, 0.23, -0.08] };
const USUAL = { rhythms: [4.35, 1.03], peak: [6.63, 0.7], rise: [2.08, 0.97], step: [0.4, 0.12], same: [0.08, 0.07], leap: [0.16, 0.08], wide: [12.44, 1.86], broken: [0.74, 0.23], long: [0.22, 0.1], holes: [4.44, 1], last: [2, 0.76], first: [4.33, 0.94], notes: [27.38, 4.14], off: [0.4, 0.12] };
export const worth = t => Object.entries(LIKED).reduce((a, [k, [m, s, w]]) => a + Math.min(Math.max((t[k] - m) / s, -2.5), 2.5) * w, 0) - 0.12 * Object.entries(USUAL).reduce((a, [k, [m, s]]) => a + Math.max(Math.abs(t[k] - m) / s - 1, 0) ** 2, 0);

/** many candidates, best first; plan: only of this one */
export function* writing({ key, chord, held, drums, centre, low, high, seed, plan = null, many = 800 }) {
  const roll = dice(seed), out = [], clash = (a, z) => held.filter(h => h.a < z - 0.05 && h.z > a + 0.05); for (let k = 0; k < many; k++) { if (k % 12 === 11) yield; const x = idea({ key, chord, clash, centre: centre + k % 3 - 1, low, high, roll, only: plan }); if (!x) continue; const t = traits(x.notes, chord, drums); if (t.sour > 0.08 || t.wide < 8 || t.wide > 16 || t.doubled > 0.8) continue; out.push({ ...x, traits: t, worth: worth(t) }); }
  return out.sort((a, b) => b.worth - a.worth);
}
