import { pitches } from '../ghost/melody.js';
import { dice, pick, seedFor } from './dice.js';

// in eighths of a bar of four: when a note begins and how long it is
const read = text => text.split('/').map(b => b.trim().split(/\s+/).map(x => x.split(':').map(Number)).map(([t, l]) => ({ t: t / 2, l: l / 2 })));
const CALLS = {
  fast: read('0:3 3:1 4:2 6:2/1:1 2:1 3:2 5:2/0:4 4:1 5:1 6:2/0:2 2:1 3:3 6:1/0:1 1:2 3:3/2:1 3:1 4:4/0:3 3:3 6:2/1:2 3:1 4:3/0:2 3:2 6:2/0:5 5:1 6:1 7:1/1:1 2:2 4:1 5:2'),
  mid: read('0:1 1:1 2:2 4:1 5:1 6:2/0:3 3:1 4:3 7:1/1:1 2:1 3:1 4:2 6:1/0:2 2:1 3:2 5:1 6:2/0:1 1:2 3:1 4:3/2:1 3:1 4:2 6:1 7:1/0:3 3:3 6:1 7:1/1:2 3:2 5:1 6:2/0:2 2:2 4:1 5:2/0:1 1:1 2:1 3:3 6:1'),
  slow: read('0:3 3:1 4:1 5:1 6:2/1:1 2:1 3:2 5:1 6:1/0:2 2:1 3:1 4:3 7:1/0:1 1:1 2:1 3:2 5:2/2:1 3:1 4:1 5:2 7:1/0:3 3:1 4:2 6:1 7:1/1:2 3:1 4:1 5:1 6:2/0:1 1:2 3:1 4:1 5:2'),
};
const REPLIES = read('0:5/0:2 2:4/0:1 1:5/1:1 2:4/0:3 3:3/0:1 1:1 2:4/2:4/0:2 2:1 3:3/1:1 2:1 3:3/0:4 4:2');
const TALK = {
  fast: read('0:1 1:1 2:1 3:2 5:1 6:2/2:1 3:1 4:1 5:2/0:3 3:1 4:3/1:1 2:1 3:1 4:3/0:2 2:1 3:1 4:2/3:1 4:1 5:1 6:2/0:1 1:2 3:1 4:3/2:2 4:1 5:2/0:2 3:1 4:1 5:2'),
  mid: read('0:1 1:1 2:1 3:1 4:2 6:1/1:1 2:1 3:1 4:1 5:2/2:1 3:1 4:1 5:1 6:2/0:1 1:1 2:1 3:2 5:1 6:1/0:2 2:1 3:1 4:1 5:2/1:1 2:2 4:1 5:1 6:1/3:1 4:1 5:1 6:1 7:1/0:1 1:2 3:1 4:1 5:2/0:1 1:1 3:1 4:1 5:2'),
  slow: read('0:1 1:1 2:1 3:1 4:1 5:2/1:1 2:1 3:1 4:1 5:1 6:2/2:1 3:1 4:1 5:1 6:1 7:1/0:1 1:1 2:1 3:2 5:1 6:2/0:2 2:1 3:1 4:1 5:1 6:1/1:2 3:1 4:1 5:2/0:1 1:2 3:1 4:1 5:1 6:1'),
};
const HOLDS = read('0:6/0:4 4:4/2:2 4:4/0:3 3:5/0:2 2:2 4:4/2:6/0:2 2:6/1:1 2:2 4:4');
const FORMS = ['ABACABDE', 'AABCAADE', 'ABABCCDE', 'ABCBABDE', 'ABACDDCE', 'AABBAADE'], SPOKEN = ['ABACABDE', 'ABCDABEE', 'AABCDDBE', 'ABCBDBCE'];
const SHAPES = [[0, 2, 4, 2], [4, 2, 0, 2], [0, -2, 0, 3], [0, 0, 3, 1], [3, 4, 1, 0], [-2, 0, 4, 5], [2, 0, 3, -1], [0, 4, 2, 0], [0, 0, -2, 2], [5, 3, 2, 0]], at = (shape, x) => { const k = x * (shape.length - 1), f = Math.min(Math.floor(k), shape.length - 2); return shape[f] + (shape[f + 1] - shape[f]) * (k - f); };
const mod = (a, n) => ((a % n) + n) % n, speed = bpm => bpm >= 128 ? 'fast' : bpm >= 88 ? 'mid' : 'slow';

function line({ key, bar, chords, seed, form, cells, low, high, middle, lifts, peak, open, bpm, thin = 0 }) {
  const roll = dice(seed), motif = {}, slots = []; for (const c of new Set(form)) motif[c] = { cell: cells(c, roll), shape: pick(roll, SHAPES) };
  [...form].forEach((c, i) => { const { cell, shape } = motif[c], first = form.indexOf(c) === i; cell.forEach((m, k) => { if (thin && k && roll() < thin) return; slots.push({ t: i * bar + m.t, l: m.l, v: 1, want: middle + at(shape, cell.length > 1 ? k / (cell.length - 1) : 0.5) + (lifts[i] || 0), same: !first && !(lifts[i]), bar: i }); }); });
  if (peak !== undefined) { const l = slots.filter(s => s.bar === peak), top = l.reduce((a, b) => b.l > a.l + 0.01 ? b : a); top.want = high; top.top = true; }
  const last = slots.at(-1); last.end = true; const ch = chords.findLast(c => c.at <= last.t + 1e-6), c = { key, bar, phase: 0, compound: false, kind: 'melody', notes: [], track: { role: 'lead' } }, chord = t => { const x = chords.findLast(q => q.at <= t + 1e-6); return x && { root: x.root, pcs: new Set(x.pcs), kind: '' }; };
  const n = pitches(c, slots, chord, () => [], { lo: low, hi: high, pull: 0.42, home: open ? [...ch.pcs] : [key.tonic], roll }); return slots.map((s, i) => ({ t: s.t, l: Math.min(s.l, (slots[i + 1]?.t ?? form.length * bar) - s.t), n: n[i], top: s.top }));
}

/** A tune over given chords, in beats from the beginning; the same seed gives the same tune. */
export function writeTune({ part, key, bar = 4, bars = 8, chords, low, high, seed, hook, bpm = 100 }) {
  const roll = dice(seedFor(seed, part)), pace = speed(bpm), n = Math.floor(roll() * 4294967296), given = { key, bar, chords, seed: n, bpm };
  if (part === 'hook') { const form = pick(roll, FORMS), first = pick(roll, CALLS[pace]); return line({ ...given, form, low, high, middle: low + (high - low) * 0.5, peak: pick(roll, [6, 6, 4, 5]), lifts: { 4: pick(roll, [0, 0, 2]), 6: 2 }, open: true, cells: (c, r) => c === 'A' ? first : 'BE'.includes(c) ? pick(r, REPLIES) : pick(r, CALLS[pace]) }); }
  if (part === 'verse') { const form = pick(roll, SPOKEN); return line({ ...given, form, low, high, middle: low + (high - low) * 0.45, lifts: { 4: 1, 5: 1, 6: 2 }, open: true, cells: (c, r) => c === 'E' ? pick(r, REPLIES) : pick(r, TALK[pace]) }); }
  if (part === 'pre') { const form = pick(roll, ['ABAB', 'AABC', 'ABCD', 'AAAB']); return line({ ...given, form, low, high, middle: low + (high - low) * 0.3, lifts: { 1: 1.5, 2: 3, 3: 4.5 }, open: true, cells: (c, r) => c === form.at(-1) && c !== 'A' ? pick(r, REPLIES) : pick(r, [...TALK[pace], ...CALLS[pace]]) }); }
  if (part === 'bridge') { const form = pick(roll, ['ABABCDCE', 'ABCBADCE', 'AABBCCDE', 'ABACADAE']); return line({ ...given, form, low, high, middle: low + (high - low) * 0.5, lifts: { 4: 1, 5: 2, 6: 3 }, open: true, cells: (c, r) => c === 'A' ? pick(r, CALLS.fast) : pick(r, HOLDS) }); }
  if (part === 'last') { const start = hook.filter(m => m.t < 6 * bar), top = Math.max(...hook.map(m => m.n)), end = line({ ...given, chords: chords.filter(c => c.at + c.len > 6 * bar).map(c => ({ ...c, at: Math.max(c.at - 6 * bar, 0) })), form: 'AB', low, high, middle: low + (high - low) * 0.6, peak: 0, lifts: {}, open: false, cells: (c, r) => c === 'A' ? pick(r, CALLS[pace]) : pick(r, REPLIES) }); const peak = end.reduce((a, b) => b.n > a.n ? b : a); return [...start, ...end.map(m => ({ ...m, t: m.t + 6 * bar, n: m === peak ? Math.max(m.n, step(top, key, chords.findLast(c => c.at <= 6 * bar + m.t + 1e-6))) : m.n }))]; }
  if (part === 'answer') return answer(roll, given, hook, low, high, bars);
  return null;
}
const step = (n, key, chord) => { let m = n + 1; while (!(chord.pcs.includes(mod(m, 12)) && key.pcs.has(mod(m, 12)))) m++; return m; };
function answer(roll, { key, bar, chords, seed }, hook, low, high, bars) {
  const slots = [], shape = pick(roll, SHAPES), size = pick(roll, [3, 3, 4]), way = Math.floor(roll() * 2); let turn = 0;
  hook.forEach((m, i) => { const from = Math.ceil((m.t + m.l) * 2 - 0.01) / 2, to = hook[i + 1]?.t ?? bars * bar; if (to - from < 1) return; if (turn++ % 3 === 2 - way) return; const many = Math.min(size, Math.floor((to - from) * 2)), start = to - many / 2 >= from + 0.5 && roll() < 0.5 ? from + 0.5 : from; for (let k = 0; k < many; k++) slots.push({ t: start + k / 2, l: k === many - 1 ? Math.min(1, to - start - k / 2) : 0.5, v: 0.7, want: (low + high) / 2 + at(shape, k / Math.max(many - 1, 1)) }); });
  // a tune that hardly breathes is answered under its long notes
  if (slots.length < 5) for (const m of hook.filter(x => x.l >= 1.5)) for (let k = 0; k < 2; k++) if (!slots.some(s => Math.abs(s.t - m.t - 0.5 - k / 2) < 0.4)) slots.push({ t: m.t + 0.5 + k / 2, l: 0.5, v: 0.7, want: (low + high) / 2 + at(shape, k) });
  slots.sort((a, b) => a.t - b.t); if (slots.length < 2) return null; const chord = t => { const x = chords.findLast(q => q.at <= t + 1e-6); return { root: x.root, pcs: new Set(x.pcs), kind: '' }; };
  const n = pitches({ key, bar, phase: 0, compound: false }, slots, chord, (a, z) => hook.filter(m => m.t < z && m.t + m.l > a).map(m => ({ a: m.t, z: m.t + m.l, n: m.n })), { lo: low, hi: high, pull: 0.3, roll: dice(seed), leap: 0.8 }); return slots.map((s, i) => ({ t: s.t, l: s.l, v: 0.7, n: n[i] }));
}
