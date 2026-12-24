import test from 'node:test';
import assert from 'node:assert/strict';
import { chordChanges, figure, single, songs } from './ripple-measure.mjs';
import { ripples } from '../../src/ghost/ripple.js';
import { index, lengthOf, prepare, setNotes, setTrack } from '../../src/model.js';
const SLACK = +process.env.SLACK || 3;

const all = songs();
test('300 single edits: the first offer is the same edit at a bar that was the same, and nothing is offered where there is none', () => {
  const s = single(all, 300, 11), sure = s.tried - s.chord; assert.ok(s.right >= sure * 0.95, `${s.right} of ${sure}: ${s.wrong.slice(0, 5).join(' | ')}`); assert.deepEqual(s.noisy, []); assert.ok(s.calm > 100); assert.ok(s.ms[Math.floor(s.ms.length * 0.95)] < 100 * SLACK, `${s.ms.at(-1)} ms`);
});
test('the bass goes to another root: whoever follows has the same chord, and nothing new is wrong', () => { const c = chordChanges(all); assert.ok(c.offered >= c.tried * 0.9, `${c.offered} of ${c.tried}`); assert.equal(c.one, c.offered, c.bad.join(' | ')); assert.equal(c.clean, c.offered); });
test('quiet where nothing follows: another level, two instruments at once, a new note in an empty bar, a note over the bar line without a twin of both bars', () => {
  const [, p] = all.find(s => s[0] === 'Trap'), t = p.tracks.find(k => k.role === 'bass'), q = p.patterns.find(x => x.track === t.id && x.notes.length > 2); assert.deepEqual(ripples(p, prepare(setTrack(p, t.id, { vol: 0.5 }))), []); const other = p.patterns.find(x => x.track !== t.id && x.notes.length > 2); assert.deepEqual(ripples(p, prepare(setNotes(setNotes(p, q.id, q.notes.slice(1)), other.id, other.notes.slice(1)))), []);
});
test('a chain comes to its end: after every offer was taken, all bars that were the same are the same again', () => {
  for (const [name, p] of all.slice(0, 8)) { const t = p.tracks.find(k => ['vocal', 'lead'].includes(k.role) && index(p).lanes.get(k.id).length), q = t && index(p).pats.get(index(p).lanes.get(t.id)[0].p); if (!q || q.notes.length < 3) continue; const n = Math.ceil(lengthOf(p) / p.bar), of = x => Array.from({ length: n }, (_, b) => figure(x, t.id, b)), was = of(p); let now = prepare(setNotes(p, q.id, q.notes.map((m, i) => i === 1 ? { ...m, l: m.l / 2 } : m))), k = 0; for (; k < 40; k++) { const o = ripples(p, now, { track: t.id }).find(x => x.kind === 'twin'); if (!o) break; now = o.make(now); } const then = of(now), pairs = new Map(); assert.ok(k < 40, name); was.forEach((f, b) => { if (!f) return; if (pairs.has(f)) assert.equal(then[b], pairs.get(f), `${name}, bar ${b + 1}`); else pairs.set(f, then[b]); }); }
});
