import * as M from '../model.js';
import * as R from './steps.js';
import { dice, kindOf } from './groove.js';

const { index, round } = M, clamp = (x, a, b) => Math.min(Math.max(x, a), b), sixteenth = p => R.sizeOf(p, '16').beats;
/** what can be drawn over the steps of a row. A hit further ahead than 0.28 of a step would count as the end of the step before */
export const LANES = { level: { name: 'Level', lo: 0, hi: 1.6, rest: 1 }, pitch: { name: 'Pitch', lo: -12, hi: 12, rest: 0 }, side: { name: 'Side', lo: -1, hi: 1, rest: 0 }, late: { name: 'Late', lo: -0.28, hi: 0.5, rest: 0 } };

/** the hits of a row in view, in order: x and w = place and width in steps, and the four values */
export function hitsIn(p, track, row, view) {
  const normal = R.normalOf(p, track, row), { from, step, count } = view;
  return R.cells(p, track, row, from, step, count).flatMap((cell, k) => cell.map((h, j) => ({ ...h, k, x: k + j / cell.length, w: 1 / cell.length, id: `${h.q.id} ${h.m.i}`, level: (h.m.v ?? 1) / normal, pitch: h.m.n - 60, side: h.m.p || 0, late: (h.t - R.swung(p, round(from + k * step))) / step - j / cell.length })));
}

const plain = n => { const { v, p, ...rest } = n; return { ...rest, ...(v === undefined || v === 1 ? {} : { v }), ...(p ? { p } : {}) }; };
/** new values for single hits: list of [hit from hitsIn, value] */
export function put(p, track, row, view, what, list) {
  const by = new Map(), normal = R.normalOf(p, track, row); for (const [h, x] of list) { if (!by.has(h.q.id)) by.set(h.q.id, new Map()); by.get(h.q.id).set(h.m.i, [h, x]); } let q = p;
  for (const [id, own] of by) { const l = index(q).pats.get(id); q = M.setNotes(q, id, l.notes.map(n => {
    if (!own.has(n.i)) return n; const [h, to] = own.get(n.i), x = clamp(to, LANES[what].lo, LANES[what].hi);
    if (what === 'level') return plain({ ...n, v: round(Math.max(x, 0.02) * normal) }); if (what === 'pitch') return { ...n, n: 60 + Math.round(x) }; if (what === 'side') return plain({ ...n, p: Math.abs(x) < 0.05 ? 0 : round(x) });
    return { ...n, t: round(clamp(h.m.t + ((Math.abs(x) < 0.025 ? 0 : clamp(x, LANES.late.lo * h.w, LANES.late.hi * h.w)) - h.late) * view.step, 0, l.len - 0.01)) };
  })); } return q;
}

const WANDER = new Set(['hat', 'shaker', 'perc', 'open', 'ride', 'tom']), START = 14;
/** what a pull from a step makes of it, in pixels to the right and upwards: null while it is no roll yet */
export function pulled(right, up, name) {
  if (Math.abs(up) <= START) return null; const far = Math.abs(up) - START, way = Math.sign(up), climb = way * Math.min(Math.floor(far / 16), 6), much = Math.min(far / 32, 1), hits = [2, 3, 4, 6, 8][Math.min(Math.max(Math.round(right / 24), 0), 4)];
  return { hits, climb, grow: round(way * much * 0.7), wander: WANDER.has(kindOf(name)) ? round(way * much * 0.6) : 0, text: `${hits} hits${climb ? `, each ${Math.abs(climb)} ${climb > 0 ? 'higher' : 'lower'}` : ''}` };
}
/** a step becomes a roll: `hits` in the time of one step, each `climb` semitones above the one before; grow 0..1 = how much softer than the usual hit it begins (below 0: ends), wander -1..1 = from which side to which */
export function roll(p, track, row, beat, step, { hits = 4, climb = 0, grow = 0, wander = 0, len } = {}) {
  let q = R.setHit(R.clearHits(p, R.cells(p, track, row, beat, step, 1)[0]), track, row, beat, { len }); const at = R.blockAt(q, track, beat), start = R.swung(q, at.local), normal = R.normalOf(p, track, row), t = index(q).tracks.get(track);
  q = M.setNotes(q, at.q.id, index(q).pats.get(at.q.id).notes.filter(n => !(M.rowOf(t, n) === row && Math.abs(n.t - start) < 1e-3)));
  for (let j = 0; j < hits; j++) { const f = hits > 1 ? j / (hits - 1) : 0, v = round(normal * (1 - (grow > 0 ? grow * (1 - f) : -grow * f))), side = round(wander * (2 * f - 1)), when = round(start + j * step / hits); if (when < at.q.len - 0.01) q = M.addNote(q, at.q.id, { t: when, row, up: climb * j, ...(v === 1 ? {} : { v }), ...(side ? { p: side } : {}) })[0]; }
  return q;
}

const normal = rnd => { let x; do x = Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd()); while (Math.abs(x) > 2); return x; };
const seedOf = (id, i) => { let a = 7; for (const c of `${id} ${i}`) a = (a * 31 + c.charCodeAt(0)) | 0; return a; };
const groups = notes => { const out = []; for (const n of [...notes].sort((a, b) => a.t - b.t || a.n - b.n)) { const g = out.at(-1); if (g && n.t - g[0].t < 0.02) g.push(n); else out.push([n]); } return out; };
const fresh = notes => { let i = notes.reduce((m, n) => Math.max(m, n.i), -1); return () => ++i; };

/** 0.3 spreads the starts by 8 ms; the first beat of a bar stays, or the whole bar would seem to stumble. The same notes always fall the same way */
function looser(p, q, notes, own, by) {
  const beats = 0.0303 * by * p.bpm / 60, most = sixteenth(p) * 0.25; return notes.map(n => { if (!own(n)) return n; const rnd = dice(seedOf(q.id, n.i)), d = clamp(normal(rnd) * beats, -most, most), v = (n.v ?? 1) * (1 + 0.2 * by * normal(rnd)), first = n.t % p.bar < 0.01; return plain({ ...n, t: round(clamp(n.t + (first ? Math.min(Math.abs(d), 0.0025 * p.bpm / 60) : d), 0, q.len - 0.01)), v: round(clamp(v, 0.02, 2)) }); });
}
/** `by` seconds before a hit the same one, softly. Ghost notes get none, nor does a hit at the very start of the loop */
function flam(p, q, notes, own, by, usual) {
  const d = Math.min(by * p.bpm / 60, sixteenth(p) * 0.28), next = fresh(notes); return notes.flatMap(n => !own(n) || n.t < d || (n.v ?? 1) < usual(n) * 0.72 ? [n] : [{ ...n, i: next(), t: round(n.t - d), v: round((n.v ?? 1) * 0.4) }, n]);
}
/** below 0: from the highest string down */
function strum(p, q, notes, own, by) {
  const late = new Map(); for (const g of groups(notes.filter(own))) (by < 0 ? [...g].reverse() : g).forEach((n, j) => late.set(n.i, Math.min(j * Math.abs(by) * p.bpm / 60, n.l * 0.8))); return notes.map(n => late.get(n.i) ? { ...n, t: round(n.t + late.get(n.i)), l: round(n.l - late.get(n.i)) } : n);
}
function joined(p, q, notes, own, by) {
  const starts = groups(notes).map(g => g[0].t); return notes.map(n => { if (!own(n) || n.s) return n; const gap = (starts.find(t => t > n.t + 0.02) ?? q.len) - n.t; return { ...n, l: round(n.l + (gap - n.l) * by) }; });
}
/** what carries the bar least goes first; the first beat stays */
function thinner(p, q, notes, own, by) {
  const six = sixteenth(p), weight = n => { const t = n.t / six; return (n.v ?? 1) + (Math.abs(t % (p.bar / six)) < 0.1 ? 9 : 0) + [[4, 0.6], [2, 0.3], [1, 0.1]].reduce((s, [g, w]) => s + (Math.abs(t / g - Math.round(t / g)) * g < 0.1 ? w : 0), 0) + 0.15 * dice(seedOf(q.id, n.i))(); };
  const l = notes.filter(own).sort((a, b) => weight(a) - weight(b)), gone = new Set(l.slice(0, Math.floor(l.length * by * 0.8)).map(n => n.i)); return notes.filter(n => !gone.has(n.i));
}
/** The notes of a loop as hands would play them. set: {looser, thinner, joined: 0..1, flam, strum: seconds}; which: Set of note numbers, or a row of a kit, or nothing for all */
export function byHand(p, id, set, which) {
  const q = index(p).pats.get(id), t = index(p).tracks.get(q.track), drums = t.kind === 'drums', chosen = which instanceof Set ? n => which.has(n.i) : which === undefined ? () => true : n => M.rowOf(t, n) === which, own = n => n.t < q.len - 1e-4 && chosen(n), usual = n => drums ? R.normalOf(p, q.track, M.rowOf(t, n)) : 1; let notes = q.notes;
  if (set.thinner) notes = thinner(p, q, notes, own, set.thinner); if (set.joined && !drums) notes = joined(p, q, notes, own, set.joined); if (set.strum && !drums) notes = strum(p, q, notes, own, set.strum); if (set.looser) notes = looser(p, q, notes, own, set.looser); if (set.flam && drums) notes = flam(p, q, notes, own, set.flam, usual); return notes;
}
