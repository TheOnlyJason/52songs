// All pitches of a line are found together: chosen one by one they make a row of guesses without direction or end.
import { EPS, near, clamp, dice, mod, pc, round, triad, weight } from './context.js';

const TOP = { vocal: [57, 79], backing: [52, 79], bass: [26, 52] };
export function range(c, more = 0) {
  const l = c.notes.map(n => n.n), [lo, hi] = TOP[c.kind === 'bass' ? 'bass' : c.track.role] || [48, 88]; if (!l.length) return c.kind === 'bass' ? [28, 45] : c.track.role === 'pad' ? [55, 74] : [60, 76];
  const a = Math.min(...l), b = Math.max(...l), wide = Math.max(12 - (b - a), 0) / 2, low = a - Math.max(2, wide * 0.7), high = b + Math.max(2, wide) + more; return [Math.min(Math.max(low, lo), a), Math.max(Math.min(high, hi), b)].map(Math.round);
}

export function alike(a, b) { if (!a.length || !b.length) return 0; const has = (l, n) => l.some(m => Math.abs(m.t - n.t) < 0.06); return (a.filter(n => has(b, n)).length + b.filter(n => has(a, n)).length) / (a.length + b.length); }
export function period(c) {
  const b = c.bars.slice(c.first), m = b.length; if (m < 3) return Math.max(m, 1); let best = null; for (const p of [1, 2, 4, 8]) { if (p > m / 2 && p !== 4 && !(p === 2 && m === 3)) continue; if (p >= m) continue; let s = 0, k = 0; for (let i = p; i < m; i++) { s += alike(b[i], b[i - p]); k++; } s = s / k + (p === 4 ? 0.08 : p === 1 ? -0.12 : 0); if (!best || s > best.s) best = { p, s }; }
  return best && best.s > 0.5 ? best.p : m >= 4 ? 4 : m;
}
export function sources(c, n, shift = 0) {
  const m = c.used, per = Math.max(period(c), Math.min(m >= 4 && n >= 4 ? 4 : m >= 2 && n >= 2 ? 2 : 1, m)), out = [], full = c.bars.filter(b => b.length), least = full.reduce((a, b) => a + b.length, 0) / Math.max(full.length, 1) * 0.4, poor = k => (c.bars[k]?.length || 0) < Math.max(least, 1); for (let i = 0; i < n; i++) { let k = c.next - per + mod(i + shift, per); if (poor(k)) { const l = c.bars.map((_, j) => j).filter(j => !poor(j)).sort((a, b) => Math.abs(a - k) - Math.abs(b - k) || b - a); k = l[0] ?? c.first; } out.push(k); } return out;
}

export function land(c, notes, full) {
  if (notes.length < 2) return notes.map(n => ({ ...n, l: Math.max(n.l, Math.min(c.bar - n.t - 0.5, c.bar / 2)), end: true })); const good = notes.filter(n => n.t <= c.bar * 0.63 && weight(c, n.t) >= 0.6), at = good.at(-1) || notes[0], keep = notes.filter(n => n.t <= at.t + EPS), room = c.bar - at.t, rest = Math.max(c.bar / 8, 0.25);
  return keep.map(n => n === at ? { ...n, l: round(clamp(full ? room - rest : Math.min(room - rest, c.bar / 2), 0.4, c.bar)), end: true } : n);
}
export function thin(c, notes, share, roll) { const order = notes.map((n, i) => ({ i, w: weight(c, n.t) + (n.l > 0.9 ? 0.3 : 0) + (i ? 0 : 0.5) + roll() * 0.1 })).sort((a, b) => a.w - b.w), gone = new Set(order.slice(0, Math.round(notes.length * share)).map(o => o.i)); return join(notes, notes.filter((_, i) => !gone.has(i))); }
function join(was, now) { return now.map((n, i) => { const o = was.findIndex(m => m.t === n.t), next = was[o + 1], close = next && next.t - n.t - n.l < 0.13, to = now[i + 1]; return close && to && to.t - n.t < 2.01 ? { ...n, l: round(n.l + to.t - next.t) } : n; }); }
export function fill(c, notes, many) { const step = c.compound ? 1 / 3 : 0.5, out = [...notes]; for (let k = 0; k < many; k++) { const l = out.map((n, i) => ({ i, l: (out[i + 1]?.t ?? c.bar) - n.t })).filter(o => o.l >= step * 2 - 0.02).sort((a, b) => b.l - a.l)[0]; if (!l) break; const n = out[l.i], t = round(n.t + (l.l >= 1 ? Math.round(l.l / 2 / step) * step : step)); out.splice(l.i + 1, 0, { ...n, t, l: round(Math.max(Math.min(n.l + n.t - t, l.l + n.t - t), step * 0.9)), v: round(n.v * 0.92), i: undefined }); out[l.i] = { ...n, l: round(Math.min(n.l, t - n.t)) }; } return out; }

// the same rhythm in every bar is heard through after the third one, so the bar before the last holds back
const relief = (c, notes, roll) => roll() < 0.4 ? late(c, notes) : held(notes), held = notes => [{ ...notes[0], l: round(Math.max(notes.at(-1).t - notes[0].t - 0.05, notes[0].l)) }, notes.at(-1)], late = (c, notes) => notes.length > 2 ? notes.slice(1) : notes;
export function pitches(c, slots, chord, clash, { from = null, lo, hi, pull = 0.35, home = null, leap = 1, roll = () => 0.5, only = false }) {
  if (!slots.length) return []; const { key } = c, cand = slots.map((s, i) => {
    const ch = chord(s.t), w = weight(c, s.t + c.phase), strong = w >= 0.6 || s.l >= 0.95, out = [], held = clash(s.t, s.t + Math.max(s.l, 0.2)); for (let n = lo; n <= hi; n++) {
      const inside = ch?.pcs.has(pc(n)), scale = key.pcs.has(pc(n)); if (!scale && !inside && !(s.same && n === s.want)) continue; if (only && ch && !inside) continue; let cost = s.want === null ? Math.abs(n - (lo + hi) / 2) * 0.05 : Math.abs(n - s.want) * pull;
      if (ch && !inside) cost += strong ? (s.l >= 0.95 ? 2.6 : 1.9) * (0.5 + w / 2) : 0.35; if (s.same && n === s.want) cost -= 1.2;
      if (ch && scale && ch.kind !== undefined && !ch.pcs.has(pc(n)) && [...ch.pcs].some(q => mod(n - q, 12) === 1) && s.l > 0.45) cost += 1.3;   // a semitone above a chord note rubs
      for (const h of held) { const d = Math.abs(h.n - n); if (d === 1 || d === 13 || (d === 11 && h.n > n)) cost += Math.min(Math.min(s.t + s.l, h.z) - Math.max(s.t, h.a), 1) * 3.5; }
      if (s.end && home) cost += home[0] === pc(n) ? 0 : home.includes(pc(n)) ? 0.5 : 4; cost += roll() * 0.08; out.push({ n, cost, inside: !ch || inside });
    }
    return out.length ? out : [{ n: s.want ?? Math.round((lo + hi) / 2), cost: 0, inside: true }];
  });
  let best = cand[0].map(k => ({ ...k, sum: k.cost + (from === null ? 0 : jump(k.n - from, null) * leap * 0.6), back: null })); const rows = [best];
  for (let i = 1; i < slots.length; i++) { const wish = slots[i].want !== null && slots[i - 1].want !== null ? slots[i].want - slots[i - 1].want : null, gap = slots[i].t - slots[i - 1].t - slots[i - 1].l > 0.7; best = cand[i].map(k => { let top = null; for (const b of best) { const d = k.n - b.n, s = b.sum + k.cost + jump(d, wish) * leap * (gap ? 0.5 : 1) + (!b.inside && Math.abs(d) > 2 ? 1.3 : 0) + (!k.inside && Math.abs(d) > 4 ? 0.7 : 0); if (!top || s < top.s) top = { s, b }; } return { ...k, sum: top.s, back: top.b }; }); rows.push(best); }
  let e = best.reduce((a, b) => b.sum < a.sum ? b : a); const out = []; while (e) { out.unshift(e.n); e = e.back; } return out;
}
function jump(d, wish) { const a = Math.abs(d); let s = a <= 2 ? 0 : a <= 4 ? 0.15 : a <= 7 ? 0.45 : a <= 9 ? 1.2 : a === 12 ? 1 : 3; if (wish !== null) { if (Math.sign(d) !== Math.sign(wish)) s += d ? 0.55 : 0.95; s = Math.max(s - (Math.abs(a - Math.abs(wish)) <= 1 ? 0.8 : 0), 0) + Math.abs(a - Math.abs(wish)) * 0.06; } else if (!d) s += 0.35; return s; }

// Two bars are said again, broken once, and brought home. Each plan has one highest note, in the bar named by peak. Blind readers preferred the first plan nearly everywhere; the others are there to choose from.
const PLANS = [
  { peak: 6, build: ({ a, b, close, rise, rush, same, up, turn, climbing }) => [same(a), turn(close), up(a, rise), up(b, rise), climbing(rush)] },
  { peak: 5, leap: 5, build: ({ a, b, close, bar, same, up, summit }) => [same(a), same(b), up(b, -1), summit([{ t: a[0].t < bar / 4 ? 0 : a[0].t, l: round(bar * 0.6), v: 1 }]), up(close, 1)] },
  { peak: 5, build: ({ a, b, close, bar, rise, rush, up, climbing }) => { const half = a.filter(m => m.t < bar / 2 - EPS).map(m => ({ ...m, l: Math.min(m.l, round(bar / 2 - m.t)) })); return [up(a, -1), up(close, -1), up([...half, ...half.map(m => ({ ...m, t: round(m.t + bar / 2) }))], (m, k) => k < half.length ? 0 : rise), climbing(rush), up(late(null, b), 0)]; } },
  { peak: 6, build: ({ a, b, bar, unit, rise, rush, same, up, climbing }) => [same(a), same(b), up([2, 1].map(k => ({ ...a[0], t: round(bar - k * unit), l: unit * 0.9 })), (m, k) => rise - 2 + k || -1), up(a, rise), climbing(rush)] }];
export const plans = PLANS.length;
export function sentence(c, a, b, chord, clash, { roll, home = [c.key.tonic], plan = 0 }) {
  // two long notes at the end of every tune give away that one hand wrote them all, and before there are chords the last bar already belongs to the key note
  const rest_ = triad(c.key, 1), sounds = t => chord(t) || (t >= 7 * c.bar - EPS ? rest_ : null), ending = Math.floor(roll() * 3);
  const { key, bar } = c, given = [...a, ...b].map(m => m.n), top = Math.max(...given), lo = Math.min(...given) - 4, climb = (n, k) => { let m = n; for (let i = 0; i < Math.abs(k); i++) do m += Math.sign(k); while (!key.pcs.has(pc(m))); return m; }, rise = top <= 74 ? 2 : 1, slots = [], put = (i, l) => l.forEach(m => slots.push({ ...m, t: round(i * bar + m.t) }));
  const close = b.length > 2 ? held(b) : b, rush = a.length > 2 ? a : b.length > 2 ? b : a, at = rush.reduce((x, m, k) => k && m.l >= rush[x].l - 0.05 ? k : x, rush.length > 1 ? 1 : 0), start = climb(b.at(-1).n, rise), ceiling = climb(top, rise), { peak: high, leap = 1, build } = PLANS[plan % PLANS.length], as = (l, want, more = () => ({})) => l.map((m, k) => ({ t: m.t, l: m.l, v: m.v, want: want(m, k), ...more(m, k) }));
  build({ a, b, close, bar, unit: c.compound ? 1 / 3 : 0.5, rise, rush, same: l => as(l, m => m.n, () => ({ same: true })), up: (l, by) => as(l, (m, k) => climb(m.n, typeof by === 'function' ? by(m, k) : by)), turn: l => as(l, (m, k) => k ? climb(m.n, m.n > (lo + top) / 2 ? -1 : 1) : m.n), summit: l => as(l, () => ceiling, () => ({ peak: true })), climbing: l => as(l, (m, k) => k <= at ? start + (ceiling - start) * (k / Math.max(at, 1)) : ceiling - 3 * (k - at), (m, k) => ({ peak: k === at })) }).forEach((l, i) => put(i + 2, l));
  const step = c.compound ? 1 / 3 : 0.5, fall = [step, 2 * step, 4 * step].map((t, k) => ({ t, l: round([step, 2 * step, bar][k] * 0.95), v: 1, n: b[0].n })), last = ending === 2 && bar > 6 * step ? land(c, fall, true) : land(c, ending === 1 && b.length > 2 ? b : b.length > 1 ? close : [{ t: 0, l: bar / 4, v: 1, n: b[0].n }, { t: bar / 2, l: bar / 4, v: 1, n: b[0].n }], true); put(7, as(last, (m, k) => climb(b[0].n, last.length - 1 - k), (m, k) => ({ end: k === last.length - 1 })));
  const n = pitches(c, slots, sounds, clash, { from: b.at(-1).n, lo, hi: ceiling, pull: 0.5, home, roll }), others = Math.max(top, ...n.filter((_, i) => !slots[i].peak)), i = slots.findIndex(s => s.peak), under = chord(slots[i].t), least = Math.max(others + 1, Math.min((n[i - 1] ?? 0) + leap, others + 5)), peak = [0, 1, 2, 3, 4].map(d => least + d).find(x => key.pcs.has(pc(x)) && (!under || under.pcs.has(pc(x)))) ?? climb(others, 1); n[i] = peak; if (!home.includes(pc(n.at(-1)))) n[n.length - 1] = near(n.at(-1), home[0]); if (n.length > 1 && n.at(-1) - n.at(-2) > 4) n[n.length - 1] -= 12;
  // the last bar walks down to the key note; where only two notes are left the first one is long and has to be the third of the chord
  if (home[0] === key.tonic && sounds(7 * bar)?.pcs.has(key.tonic) && last.length > 1) { const many = last.length, above = k => k === many - 1 ? 0 : many === 2 ? 2 : many - 1 - k; const before = n.at(-many - 1) ?? b[0].n, h = [-24, -12, 0, 12].map(d => near(b[0].n, key.tonic) + d).filter(x => climb(x, above(0)) < peak).reduce((x, y) => Math.abs(climb(y, above(0)) - before) < Math.abs(climb(x, above(0)) - before) ? y : x); last.forEach((_, k) => { n[n.length - many + k] = above(k) ? climb(h, above(k)) : h; }); }
  for (let k = i - 1, after = peak; leap === 1 && k >= 0 && slots[k].t >= high * bar - EPS; after = n[k], k--) if (after - n[k] > 7) n[k] = climb(after, -3); if (slots[i + 1] && !slots[i + 1].end && peak - n[i + 1] > 9) n[i + 1] = climb(peak, -4);
  return slots.map((x, k) => ({ t: x.t, l: x.l, v: x.v, n: n[k] })).map((m, k, l) => l[k + 1] && m.t + m.l > l[k + 1].t ? { ...m, l: round(l[k + 1].t - m.t) } : m);
}
const START = [[0, 1, 1.5, 2, 3], [0, 0.5, 1.5, 2, 2.5], [0, 1.5, 2]], START6 = [[0, 2 / 3, 1, 4 / 3], [0, 1 / 3, 2 / 3, 1], [0, 1]];
export function melody(c, h, clash, { n, idea, close, taste, end }) {
  const way = idea % 3, roll = dice(idea * 77 + c.next * 13 + c.notes.length), { key } = c, tune = c.notes, [lo, hi] = range(c, way ? 2 : 0), more = Math.floor(idea / 3), chord = h.chord, empty = !tune.length, base = empty ? (c.compound ? START6 : START)[way].map((t, i, l) => ({ t: t * (c.compound ? c.bar / 2 : c.bar / 4), l: ((l[i + 1] ?? (c.compound ? 2 : 4)) - t) * 0.92 * (c.compound ? c.bar / 2 : c.bar / 4), v: 1, n: null })) : null;
  const src = empty ? Array(n).fill(0) : sources(c, n, way === 2 && c.used > 1 ? 1 : 0), mean = empty ? (lo + hi) / 2 : tune.reduce((a, m) => a + m.n, 0) / tune.length, room = hi - Math.max(...tune.map(m => m.n), mean), up = (room >= 2.5 ? 1 : -1) * (more % 2 ? -1 : 1), slots = [];
  const past = c.bars.filter(b => b.length), per = past.reduce((a, b) => a + b.length, 0) / Math.max(past.length, 1), dens = clamp(taste.density ?? 1, 0.6, 1.5);
  const lift = clamp(hi - 2 * mean + Math.min(...tune.map(m => m.n), mean), 0, 3);   // the line turned over must not press against the top of the range
  const stamped = past.length > 1 && past.slice(-4).every((b, i, l) => !i || alike(b, l[i - 1]) > 0.9);
  const step = (v, k) => { let m = v; for (let i = 0; i < Math.abs(k); i++) do m += Math.sign(k); while (!key.pcs.has(pc(m))); return m; };
  for (let i = 0; i < n; i++) {
    const from = empty ? null : c.line(src[i]), then = empty ? null : h.get(Math.max(from, 0)), now = chord(c.at + i * c.bar), same = Boolean(then && now && then.root === now.root) || (!then && !now); let b = empty ? base : c.bars[src[i]].map(m => ({ ...m })), last = i === n - 1, turn = way ? 0 : 1; const phrase = last || (n >= 4 && i === n / 2 - 1);
    if (way === 1) turn = up * ((n > 2 && i >= n / 2 ? 2 : 1) + (more >> 1) % 2); if (way === 2) { b = i % 2 && b.length < per * 0.8 ? fill(c, b, 1) : thin(c, b, b.length > 5 ? 0.35 : b.length > 2 ? 0.25 : 0, roll); }
    if (dens < 0.85) b = thin(c, b, 1 - dens, roll); else if (dens > 1.2) b = fill(c, b, Math.round(b.length * (dens - 1))); if (way < 2 && b.length > 2) { if (stamped && i % 2) b = held(b); else if (!empty && n >= 3 && i === n - 2) b = stamped ? late(c, b) : relief(c, b, roll); } if (phrase && (close || last)) b = land(c, b, last && close === 'full');
    for (const m of b) { let want = m.n; if (want !== null) { if (way === 1) want = clamp(step(want, turn), lo, hi); if (way === 2) want = clamp(2 * mean - want + (i < n / 2 ? lift : 0) - more % 3 * 2, lo, hi); if (way === 0 && last && !m.end) want = want + (m.t / c.bar) * (mean - want) * 0.5; } slots.push({ t: round(c.at + i * c.bar + m.t), l: m.l, v: m.v, x: m.x, b: m.b, want, end: m.end && last, same: same && way === 0 && !last }); }
  }
  const third = [...key.pcs].map(s => mod(s - key.tonic, 12)).find(s => s === 3 || s === 4) ?? 4, lies = end && h.given(slots.at(-1)?.t ?? c.at), home = lies && !lies.pcs.has(key.tonic) ? [lies.root, ...lies.pcs] : end ? [key.tonic] : close === 'full' ? [key.tonic, mod(key.tonic + third, 12)] : close === 'half' ? [mod(key.tonic + 7, 12), mod(key.tonic + 2, 12), mod(key.tonic + third, 12)] : null;
  const p = pitches(c, slots, chord, clash, { from: tune.at(-1)?.n ?? null, lo, hi, pull: [0.35, 0.45, 0.16][way], home, leap: way === 2 ? 1.2 : 1, roll });
  return { title: empty ? 'A first phrase' : ['Answers it', up > 0 ? 'Climbs from there' : 'Steps down from there', 'Something new from it'][way], notes: slots.map((s, i) => ({ t: s.t, l: s.l, v: s.v, x: s.x, b: s.b, n: p[i] })) };
}
