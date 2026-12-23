// Ideas for the Channel Rack: random rows that still groove, a loop that varies itself a little, the tempo from taps. Pure functions with a seed: the same seed gives the same idea.
import * as M from '../model.js';
import * as R from './steps.js';
import { isCompound } from '../theory.js';

const EPS = 1e-4, { index, round } = M;
/** numbers from 0 to 1 that look random and come out the same for the same seed */
export const dice = seed => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const pickOne = (rnd, list) => list[Math.floor(rnd() * list.length)];

const KINDS = [['crash', /crash|splash|crackle|vinyl|noise/i], ['kick', /kick|\bbd\b|bass drum|stomp/i], ['ghost', /ghost/i], ['open', /open/i], ['ride', /ride/i], ['hat', /hat|\btick/i], ['shaker', /shak|tamb|maraca|cabasa/i], ['tom', /tom\b|toms/i], ['snare', /snare|clap|snap|stick|\bsd\b|\bsn\b/i]];
/** what a row is, by its name; anything else is percussion */
export const kindOf = name => KINDS.find(([, re]) => re.test(name))?.[0] || 'perc';

/** the grid of ideas: 16ths. {step, bar: steps in a bar, beat: steps in a beat, half: where the second half of a beat begins (6/8: its last 8th), unit: the finest place for a strong hit, back: the steps of a bar where the snare is at home} */
export function gridOf(p) {
  const six = isCompound(p), step = six ? 1 / 6 : 1 / 4, beat = six ? 6 : 4, bar = Math.round(p.bar / step), beats = Math.round(bar / beat);
  return { step, beat, bar, half: six ? 4 : 2, unit: six ? 2 : 1, back: beats === 1 ? [bar / 2] : beats % 2 ? [bar - beat] : Array.from({ length: beats / 2 }, (_, i) => (2 * i + 1) * beat) };
}
/** k hits as even as they can be in n steps */
const even = (k, n, turn) => { const out = new Array(n).fill(0); for (let i = 0; i < k; i++) out[(Math.floor(i * n / k) + turn) % n] = 1; return out; };

/** one bar for a row: a level for each step (0: nothing). `heavy`: the steps where a loud snare or clap plays, `low`: where the kick plays; `four`: the kick plays every beat in this song */
function barOf(kind, g, rnd, { heavy = [], low = [], four = false } = {}) {
  const { bar, beat, back, half } = g, six = beat === 6, out = new Array(bar).fill(0), chance = x => rnd() < x, off = k => k % 2 !== 0;
  if (kind === 'kick' && four) { for (let k = 0; k < bar; k += beat) out[k] = 1; if (chance(0.6)) { const l = []; for (let k = half; k < bar; k++) if (!out[k] && !heavy.includes(k) && (k % 2 === 0 || k % beat === beat - 1)) l.push(k); if (l.length) out[pickOne(rnd, l)] = 0.8; } }
  else if (kind === 'kick') {
    out[0] = 1; const want = 1 + Math.floor(rnd() * 3), spots = []; for (let k = half; k < bar; k++) if (!heavy.includes(k) && !(heavy.includes(k - 1) && off(k)) && !(six && off(k))) spots.push([k, k % beat === 0 ? 2.2 : off(k) ? 1.3 : 2]);
    for (let i = 0; i < want && spots.length; i++) { let x = rnd() * spots.reduce((s, [, w]) => s + w, 0), j = 0; while (j < spots.length - 1 && (x -= spots[j][1]) > 0) j++; const [[k]] = spots.splice(j, 1); if (!(out[k - 1] && out[k - 2]) && !(out[k + 1] && out[k + 2])) out[k] = 1; }
  } else if (kind === 'snare') { for (const k of back) out[k] = 1; if (chance(0.35)) { const k = pickOne(rnd, back) + pickOne(rnd, six ? [2, 4, -2] : [-1, 3, 2]); if (k > 0 && k < bar && !out[k]) out[k] = 0.55; } }
  else if (kind === 'ghost') { for (let k = 1; k < bar; k++) if (off(k) && !low.includes(k) && chance(0.22)) out[k] = 0.55; if (!out.some(Boolean)) out[back[0] + 1 < bar ? back[0] + 1 : 1] = 0.55; }
  else if (kind === 'hat' || kind === 'shaker' || kind === 'ride') {
    const way = pickOne(rnd, kind === 'ride' ? ['beats', 'eighths'] : six ? ['eighths', 'all', 'gallop'] : kind === 'shaker' ? ['all', 'gallop', 'eighths'] : ['eighths', 'eighths', 'all', 'gallop', 'threes']);
    for (let k = 0; k < bar; k++) out[k] = way === 'beats' ? +(k % beat === 0) : way === 'eighths' ? +!off(k) * (six && k % beat ? 0.55 + 0.45 * (kind === 'hat') : 1) : six ? (k % beat === 0 ? 1 : way === 'all' ? 0.55 : k % beat === half ? 1 : 0) : way === 'threes' ? +((k % (2 * beat)) % 3 === 0) : way === 'gallop' ? (k % beat === 1 ? 0 : off(k) ? 0.55 : 1) : off(k) ? 0.55 : 1;
    if (way === 'eighths' && beat === 4) for (let i = 0; i < 2; i++) if (chance(0.5)) { const k = 2 * Math.floor(rnd() * bar / 2) + 1; out[k] = 0.55; }
  } else if (kind === 'open') { const spots = []; for (let k = half; k < bar; k += beat) if (!heavy.includes(k)) spots.push(k); out[pickOne(rnd, spots.length ? spots : [bar - 1])] = 1; if (chance(0.3) && spots.length) out[spots.at(-1)] = 1; }
  else if (kind === 'crash') { out[0] = 1; }
  else if (kind === 'tom') { const n = 2 + Math.floor(rnd() * 2); for (let i = 0; i < n; i++) out[bar - 1 - i * (chance(0.4) ? 2 : 1)] = 1; }
  else { const n = six ? bar / 2 : bar, thin = even(pickOne(rnd, [3, 3, 4, 5].filter(k => k < n)), n, pickOne(rnd, [0, 1, 2, 3])), pulse = six ? thin.flatMap(h => [h, 0]) : thin; pulse.forEach((h, k) => { if (h && !heavy.includes(k)) out[k] = off(k) && chance(0.4) ? 0.55 : 1; }); if (!out.some(Boolean)) out[half] = 1; }
  return out;
}
/** a few bars for a row: the first two bars differ a little, crash and toms play once */
function rowOf(kind, g, bars, rnd, around) {
  const a = barOf(kind, g, rnd, around), out = [], way = Math.floor(rnd() * 3); for (let b = 0; b < bars; b++) {
    let v = a; if (kind === 'snare' && around.homes) v = barOf(kind, { ...g, back: around.homes[b % around.homes.length] }, rnd, around); else if (kind === 'crash') v = a.map((_, k) => +(way < 2 && !b && !k || way && b === bars - 1 && k === g.bar - g.beat)); else if (kind === 'tom') v = b === bars - 1 ? a : a.map(() => 0); else if (b % 2 && kind !== 'snare' && rnd() < 0.8) { const c = barOf(kind, g, rnd, around), cut = Math.floor(g.bar / 2 / g.beat) * g.beat || g.beat; v = a.map((x, k) => k < cut || kind === 'hat' || kind === 'shaker' ? x : c[k]); if (kind === 'hat' && rnd() < 0.6) v = v.map((x, k) => k === g.bar - 1 ? x || 0.55 : x); }
    out.push(...v);
  } return out;
}
const busy = (p, track, view, rows, least) => { const g = gridOf(p), n = Math.round(view.step * view.count / g.step), on = new Set(); for (const r of rows) R.cells(p, track, r, view.from, g.step, n).forEach((c, k) => { if (c.some(h => (h.m.v ?? 1) / R.normalOf(p, track, r) >= least)) on.add(k % g.bar); }); return [...on]; };
const stretch = (p, view) => { const g = gridOf(p), count = Math.max(Math.round(view.step * view.count / g.step), 1); return { g, view: { from: view.from, step: g.step, count }, bars: Math.max(Math.ceil(count / g.bar), 1) }; };

/** what makes the style of a beat, and stays: where the loud snares are, bar by bar (homes), and whether the kick plays every beat (four) */
function habits(p, track, view) {
  const t = index(p).tracks.get(track), { g, view: v, bars } = stretch(p, view), out = {}, on = (kind, b) => { const l = new Set(); t.rows.forEach((n, r) => { if (kindOf(n) !== kind) return; const base = R.normalOf(p, track, r); R.cells(p, track, r, round(v.from + b * g.bar * g.step), g.step, Math.min(g.bar, v.count - b * g.bar)).forEach((c, k) => { if (c.some(h => (h.m.v ?? 1) >= base * 0.8)) l.add(k); }); }); return [...l].sort((x, y) => x - y); };
  const homes = Array.from({ length: Math.min(bars, 2) }, (_, b) => on('snare', b)); if (homes.every(l => l.length && l.length <= 4)) out.homes = homes; const kick = on('kick', 0); if (g.bar > g.beat * 2 && Array.from({ length: g.bar / g.beat }, (_, b) => b * g.beat).every(k => kick.includes(k))) out.four = true; return out;
}
/** the loop that plays here as a view of its own, so that an idea fills it once and whole; where nothing plays the view stays */
export function loopView(p, track, view) {
  const at = R.blockAt(p, track, view.from), g = gridOf(p); if (!at || at.q.len > 8 * p.bar + EPS) return view; let from = round(view.from - at.local); if (from < at.c.t - EPS) from = round(from + at.q.len); return from + at.q.len > at.c.t + at.c.len + EPS ? view : { from, step: g.step, count: Math.round(at.q.len / g.step) };
}

/** another idea for one row in the bars of the view, one that leaves room for the snare and goes with the kick. Always something else than what is there */
export function surprise(p, track, row, view, seed) {
  const t = index(p).tracks.get(track), rnd = dice(seed), of = k => t.rows.map((n, r) => kindOf(n) === k && r !== row ? r : -1).filter(r => r >= 0), around = { heavy: busy(p, track, view, of('snare'), 0.8), low: busy(p, track, view, of('kick'), 0.1), ...habits(p, track, view) }, { g, view: v, bars } = stretch(p, view), look = l => l.map(x => x ? R.loudness(x) : '-').join('');
  const now = R.cells(p, track, row, v.from, v.step, v.count).map(c => c.length ? R.loudness(Math.max(...c.map(h => h.m.v ?? 1)), R.normalOf(p, track, row)) : '-').join(''); let hits, best = -1; for (let i = 0; i < 24 && best < bars; i++) { const h = rowOf(kindOf(t.rows[row]), g, bars, rnd, around), l = look(h.slice(0, v.count)); let n = 0; for (let b = 0; b < bars; b++) if (l.slice(b * g.bar, (b + 1) * g.bar) !== now.slice(b * g.bar, (b + 1) * g.bar)) n++; if (n > best) [hits, best] = [h, n]; }   // best: other in every bar, so that one sees it wherever one looks
  return R.writeRow(p, track, row, v, k => hits[k] || 0);
}
/** a whole new beat for a kit: kick, snare and one hat always play, of the rest about half */
export function newBeat(p, track, view, seed) {
  const t = index(p).tracks.get(track), rnd = dice(seed), kinds = t.rows.map(kindOf), first = k => kinds.indexOf(k), { g, view: v, bars } = stretch(p, view), order = [...kinds.keys()].sort((a, b) => (kinds[b] === 'snare') - (kinds[a] === 'snare') || (kinds[b] === 'kick') - (kinds[a] === 'kick')), had = habits(p, track, view), around = { heavy: had.homes ? [...new Set(had.homes.flat())] : [...g.back], low: [], ...had }; let q = p;
  for (const r of order) { const k = kinds[r], must = r === first(k) && ['kick', 'snare', 'hat'].includes(k), plays = must || (k !== 'tom' && rnd() < (k === 'kick' ? 0 : k === 'snare' ? 0.35 : 0.5)), hits = plays ? rowOf(k, g, bars, rnd, around) : []; if (k === 'kick' && plays) hits.forEach((h, i) => h && around.low.push(i % g.bar)); q = R.writeRow(q, track, r, v, i => hits[i] || 0); }
  return q;
}

/**
 * The loop at this beat, written out over its block (8 bars at most) as a loop of its own, in which every round is a little different: hits a touch louder or softer, a kick or a ghost note more,
 * a hat less, a small fill at the end. The first round, the kick on one and the loud snares stay as they are. Returns [project, loop id], or [p, null] where nothing plays or the block has only one bar.
 */
export function vary(p, track, beat, seed) {
  const at = R.blockAt(p, track, beat); if (!at || !at.q.notes.length) return [p, null]; const most = 8 * p.bar, len = at.c.len <= most + EPS ? round(at.c.len + mod(at.c.off || 0, at.q.len)) : Math.max(Math.floor(most / at.q.len + EPS), 1) * at.q.len; if (len < 2 * p.bar - EPS) return [p, null];
  const name = at.q.name.replace(/, varied( \(\d+\))?$/, ''); let [q, id] = R.anotherLoop(p, track, beat); q = R.loopLength(q, id, Math.max(len, at.q.len)); q = M.setPattern(q, id, { name: M.freeName({ ...q, patterns: q.patterns.filter(l => l.id !== id) }, track, `${name}, varied`).replace(/ \(2\)$/, l => q.patterns.some(o => o.id !== id && o.track === track && o.name === `${name}, varied`) ? l : '') });
  const t = index(q).tracks.get(track), rnd = dice(seed), g = gridOf(p), rows = t.rows.map(kindOf), find = k => rows.indexOf(k), whole = index(q).pats.get(id).len, bars = Math.round(whole / p.bar), round1 = Math.min(at.q.len, whole / 2), normal = r => R.normalOf(p, track, r), out = []; let i = Math.max(-1, ...index(q).pats.get(id).notes.map(n => n.i)) + 1;
  for (const n of index(q).pats.get(id).notes) {   // what is there
    if (n.t < round1 - EPS || n.t >= whole - EPS) { out.push(n); continue; } const r = M.rowOf(t, n), k = rows[r], s = Math.round(R.straight(p, n.t) / g.step), v = n.v ?? 1, soft = v < normal(r) * 0.72;
    if ((k === 'hat' || k === 'shaker' || k === 'perc') && s % g.beat && rnd() < 0.07) continue; if (k === 'snare' && !soft || k === 'kick' && s % g.bar === 0 || k === 'crash') { out.push(n); continue; }
    out.push({ ...n, v: round(v * (0.9 + rnd() * 0.2)) });
  }
  const free = (r, s) => !out.some(n => M.rowOf(t, n) === r && Math.abs(R.straight(p, n.t) - s * g.step) < g.step / 2), put = (r, s, v) => { if (r < 0 || s < 0 || s * g.step >= whole - EPS || !free(r, s)) return; const like = out.find(n => M.rowOf(t, n) === r) || at.q.notes.find(n => M.rowOf(t, n) === r), x = t.voices.findIndex(w => (w.row ?? 0) === r); out.push({ ...(like ? (({ w, ...m }) => m)(like) : { n: 60, l: g.step }), ...(like ? {} : x ? { x } : {}), t: Math.min(R.swung(q, round(s * g.step)), whole - 0.02), v: round(normal(r) * v), i: i++ }); };
  const kick = find('kick'), snare = find('snare'), ghost = find('ghost') >= 0 ? find('ghost') : snare, from = Math.max(Math.round(round1 / p.bar), 1);
  for (let b = from; b < bars; b++) {
    const s0 = b * g.bar, last = b === bars - 1, mid = b % 4 === 3; if (kick >= 0 && rnd() < 0.55) { const s = pickOne(rnd, [g.beat - g.unit, g.beat + g.half, g.bar - g.beat + g.half, g.bar - g.beat - g.unit].filter(k => k > 0 && k < g.bar && !g.back.includes(k))); if (s !== undefined && free(snare, s0 + s)) put(kick, s0 + s, 0.8); }
    if (ghost >= 0 && rnd() < 0.6) put(ghost, s0 + pickOne(rnd, g.back) + pickOne(rnd, g.unit === 2 ? [-2, 2, 4] : [-1, 1, 3]), 0.4);
    if (last || mid && rnd() < 0.7) { const high = rows.map((k, r) => k === 'tom' ? r : -1).filter(r => r >= 0), shape = last ? pickOne(rnd, [[4, 2, 1], [3, 2, 1], [6, 4, 3, 1]]) : pickOne(rnd, [[1], [2, 1]]); shape.forEach((back, n) => put(high.length ? high[Math.min(Math.floor(n * high.length / shape.length), high.length - 1)] : snare >= 0 ? snare : ghost, s0 + g.bar - back, 0.6 + 0.35 * (n + 1) / shape.length)); }
  }
  return [M.setNotes(q, id, out.sort((a, b) => a.t - b.t)), id];
}
const mod = (a, n) => ((a % n) + n) % n;

/** the tempo from taps: tap(time in ms) -> beats per minute, or null for the first two. A pause of more than two seconds begins anew */
export function tapper() {
  let at = []; return now => { if (at.length && now - at.at(-1) > 2000) at = []; at.push(now); if (at.length > 9) at.shift(); if (at.length < 3) return null; const gaps = at.slice(1).map((t, i) => t - at[i]).sort((a, b) => a - b), mid = gaps[gaps.length >> 1], good = gaps.filter(x => Math.abs(x - mid) < mid * 0.35); return Math.min(Math.max(Math.round(60000 * good.length / good.reduce((s, x) => s + x, 0)), 40), 260); };
}
