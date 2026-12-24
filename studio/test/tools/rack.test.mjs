import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import * as R from '../../src/rack/steps.js';
import { sounding } from '../../src/score.js';
import { compile } from '../../src/compile.js';
import * as sounds from '../../src/sounds/index.js';

const file = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url))), freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
sounds.load(file('../../src/sounds/library.json')); const load = w => freeze(M.prepare(file(`../../songs/w${w}.json`))), one = load('01'), twelve = load('12');
const heard = (p, id) => sounding(p, id).map(h => [h.t, h.n, h.row, h.m.v ?? 1].join()), line = (p, id, row, view) => R.cells(p, id, row, view.from, view.step, view.count).map(c => c.length ? R.loudness(Math.max(...c.map(h => h.m.v ?? 1)), R.normalOf(p, id, row)) : '-').join('');
const kit = (more = {}) => { let [p, id] = sounds.put(M.emptySong({ bpm: 90, ...more }), null, 'kick-tight', { name: 'Drums' }); for (const s of ['snare-tight', 'hat-closed']) { const x = sounds.get(s); [p] = R.addRow(p, id, { name: x.name, voice: x.voice, id: s, ...sounds.needs(x) }); } return [freeze(M.checked(p)), id]; };
const bar = { from: 0, step: 0.25, count: 16 };

test('every hit of the finished songs lands in exactly one step', () => {
  for (const p of [one, twelve]) for (const t of p.tracks.filter(k => k.kind === 'drums')) { const step = R.sizeOf(p, '16').beats, count = Math.round(p.length / step); let n = 0; t.rows.forEach((_, r) => { n += R.cells(p, t.id, r, 0, step, count).flat().length; }); const all = sounding(p, t.id, 0, p.length - step / 2).length; assert.equal(n, all, `${p.week} ${t.name}`); }
});
test('the first hit makes a loop for the whole section, the next ones go into it, and clearing takes them out again', () => {
  const [p, id] = kit(); let q = R.setHit(p, id, 0, 0); assert.deepEqual(q.clips.map(c => [c.t, c.len]), [[0, 32]]); assert.equal(q.patterns[0].len, 4); q = R.setHit(q, id, 1, 5); q = R.setHit(q, id, 1, 3, { v: R.LOUD.X }); assert.equal(q.patterns.length, 1);
  assert.equal(line(q, id, 0, bar), 'x---------------'); assert.equal(line(q, id, 1, bar), '----x-------X---'); assert.equal(line(q, id, 1, { ...bar, from: 28 }), '----x-------X---', 'heard in every bar'); M.checked(q);
  const r = R.clearHits(q, R.cells(q, id, 1, 0, 0.25, 16)[4]); assert.equal(line(r, id, 1, bar), '------------X---'); assert.equal(compile(r).notes.length, 16);
});
test('a second section starts empty, and hits there do not touch the first', () => {
  let [p, id] = kit({ bars: 4 }); p = R.setHit(p, id, 0, 0); p = { ...p, length: 32, sections: [...p.sections, { name: 'Hook', t: 16, len: 16, i: 1 }] }; assert.equal(R.blockAt(p, id, 17), null); const q = R.setHit(p, id, 2, 18.5); assert.deepEqual(q.clips.map(c => [c.t, c.len]), [[0, 16], [16, 16]]); assert.equal(line(q, id, 0, { ...bar, from: 16 }), '-'.repeat(16)); assert.equal(line(q, id, 2, bar), '-'.repeat(16)); assert.match(M.index(q).pats.get(q.clips[1].p).name, /Hook/);
});
test('fill, shift, copy and paste', () => {
  const [p, id] = kit(), q = R.fillRow(p, id, 2, bar, 2); assert.equal(line(q, id, 2, bar), 'x-'.repeat(8)); assert.equal(line(R.shiftRow(q, id, 2, bar, 1), id, 2, bar), '-x'.repeat(8)); const back = R.shiftRow(R.shiftRow(q, id, 2, bar, -1), id, 2, bar, 1); assert.deepEqual(heard(back, id), heard(q, id));
  let r = R.fillRow(q, id, 0, bar, 4); r = R.clearHits(r, R.cells(r, id, 0, 0, 0.25, 16)[4]); assert.equal(line(R.pasteRow(r, id, 1, bar, R.copyRow(r, id, 0, bar)), id, 1, bar), 'x-------x---x---');
  const two = { ...bar, count: 32 }, s = R.fillRow(q, id, 2, two, 4); assert.equal(s.patterns[0].notes.length, 4, 'two bars in view, a loop of one: every hit once'); assert.equal(line(R.fillRow(q, id, 2, bar, 8), id, 2, two), 'x-------'.repeat(4));
});
test('two different bars pasted into a loop of one bar make it two bars long', () => {
  const [p, id] = kit(), two = { ...bar, count: 32 }, a = R.fillRow(p, id, 2, bar, 4), copy = { span: 8, hits: [{ t: 1, v: 1 }, { t: 7.25, v: 1 }] }, q = R.pasteRow(a, id, 1, two, copy); assert.equal(line(q, id, 1, two), Array.from({ length: 32 }, (_, k) => k === 4 || k === 29 ? 'x' : '-').join('')); assert.equal(line(q, id, 2, two), 'x---'.repeat(8)); assert.equal(q.patterns[0].len, 8);
});
test('a longer loop sounds the same; a shorter one hides its end, which comes back', () => {
  for (const [p, id] of [[one, 'drums'], [twelve, 'drums']]) { const c = p.clips.find(k => M.index(p).pats.get(k.p).track === id && k.len > M.index(p).pats.get(k.p).len) || p.clips.find(k => M.index(p).pats.get(k.p).track === id), q = M.index(p).pats.get(c.p), r = M.checked(R.loopLength(p, q.id, q.len * 2)); assert.deepEqual(heard(r, id), heard(p, id)); const s = R.loopLength(R.loopLength(r, q.id, q.len), q.id, q.len * 2); assert.ok(M.same(s, r)); }
});
test('swing: second 16ths come later, a click lands there too, and it goes back exactly', () => {
  const [p, id] = kit(); let q = R.setSwing(R.fillRow(p, id, 2, bar, 1), 0.6); const t = q.patterns[0].notes.map(n => n.t); assert.deepEqual(t.slice(0, 4), [0, 0.298, 0.5, 0.798]); assert.equal(line(q, id, 2, bar), 'x'.repeat(16)); assert.equal(line(q, id, 2, { from: 0, step: 0.125, count: 32 }), 'x-'.repeat(16)); M.checked(q); assert.ok(!M.same(q, R.setSwing(q, 0.5)));
  q = R.setHit(q, id, 0, 0.75); assert.equal(q.patterns[0].notes.find(n => !n.x).t, 0.798); const back = R.setSwing(q, 0); assert.deepEqual(back.patterns[0].notes.filter(n => n.x === 2).map(n => n.t), Array.from({ length: 16 }, (_, i) => i / 4)); assert.equal(back.swing, undefined);
  for (const s of [one, twelve]) { const r = R.setSwing(R.setSwing(s, 0.7), 0); let k = 0; r.patterns.forEach((l, i) => l.notes.forEach((n, j) => { if (n.t !== s.patterns[i].notes[j].t) k++; })); assert.ok(k <= (s === one ? 0 : 4), `${s.week}: ${k}`); }   // week 12: four notes of a loose strum lie just where a swung one would
  assert.ok(M.changes(one, R.setSwing(one, 0.7)).some(x => x === 'Swing 0 to 70 %'));
});
test('volume, balance and mute of one row reach the engine and go back without a trace', () => {
  const id = 'drums', kick = p => compile(p, { from: 136, to: 200 }).notes.filter(n => n.track === id && M.rowOf(M.index(p).tracks.get(id), n.note) === 0), amp = p => kick(p).map(n => n.layers.map(l => l.a.amp)).flat(), q = R.setRow(one, id, 0, { vol: 0.5, pan: -0.4 }); M.checked(JSON.parse(JSON.stringify(M.pack(q))));
  amp(q).forEach((a, i) => assert.ok(Math.abs(a - amp(one)[i] / 2) < 1e-4)); assert.ok(kick(q).every(n => n.layers.every(l => l.a.pan < 0))); assert.ok(amp(R.setRow(q, id, 0, { mute: true })).every(a => a === 0)); assert.deepEqual(R.rowSettings(q.tracks.find(t => t.id === id), 0), { vol: 0.5, pan: -0.4, mute: false });
  assert.ok(M.same(R.setRow(R.setRow(q, id, 0, { mute: true }), id, 0, { vol: 1, pan: 0, mute: false }), one)); assert.equal(compile(q).notes.length, compile(one).notes.length);
});
test('rows can be added, renamed, moved and removed; the hits stay with their drum', () => {
  const id = 'drums', by = p => { const t = M.index(p).tracks.get(id); return sounding(p, id).map(h => `${h.t} ${t.rows[h.row]} ${t.voices[h.m.x || 0].layers[0].y}`).sort(); }, q = R.moveRow(one, id, 0, 4); M.checked(q); assert.deepEqual(by(q), by(one)); assert.equal(q.tracks.find(t => t.id === id).rows[4], 'Kick'); assert.ok(M.same(R.moveRow(q, id, 4, 0), one));
  const r = M.checked(R.removeRow(one, id, 0)); assert.deepEqual(by(r), by(one).filter(x => !/ Kick /.test(x))); assert.equal(R.renameRow(one, id, 0, 'Snare').tracks.find(t => t.id === id).rows[0], 'Snare 2'); const duck = { ...one, tracks: one.tracks.map(t => t.id === 'bass' ? { ...t, duck: { by: id, row: 0, db: 6, ms: 100 } } : t) }; assert.equal(R.moveRow(duck, id, 0, 4).tracks.find(t => t.id === 'bass').duck.row, 4); assert.equal(R.removeRow(duck, id, 0).tracks.find(t => t.id === 'bass').duck, undefined);
});
test('several loops for one place', () => {
  const [p, id] = kit(), a = R.fillRow(p, id, 0, bar, 4), [b, loop] = R.anotherLoop(a, id, 0, { empty: true }); assert.equal(line(b, id, 0, bar), '-'.repeat(16)); assert.equal(R.loopsOf(b, id, 0).length, 2); const c = R.useLoop(R.fillRow(b, id, 0, bar, 8), id, 0, a.patterns[0].id); assert.equal(line(c, id, 0, bar), 'x---'.repeat(4)); assert.equal(line(R.useLoop(c, id, 0, loop), id, 0, bar), 'x-------'.repeat(2)); M.checked(c);
});
test('12/8 and triplets', () => {
  const [p, id] = kit({ bar: 4, meter: '12/8 (bar = 4 beats)' }), s = R.sizeOf(p, '16'); assert.equal(s.group, 6); const view = { from: 0, step: s.beats, count: 24 }, q = R.fillRow(p, id, 2, view, 2); assert.equal(line(q, id, 2, view), 'x-'.repeat(12)); assert.ok(q.patterns[0].notes.every(n => Math.abs(n.t * 3 - Math.round(n.t * 3)) < 1e-3));
});
test('a copied row keeps rolls, triplets and feel', () => {
  const [p, id] = kit(), loop = q => R.blockAt(q, id, 0).q, a = R.fillRow(p, id, 2, bar, 4), b = M.addNote(M.addNote(M.addNote(a, loop(a).id, { t: 3.5, row: 2 })[0], loop(a).id, { t: 3.625, row: 2, v: 0.55 })[0], loop(a).id, { t: 1.02, row: 2 })[0], q = R.pasteRow(b, id, 0, bar, R.copyRow(b, id, 2, bar)), of = r => loop(q).notes.filter(n => M.rowOf(M.index(q).tracks.get(id), n) === r).map(n => [n.t, n.v ?? 1].join()).sort(); assert.deepEqual(of(0), of(2)); assert.ok(of(0).includes('3.625,0.55'));
});
test('a muted loop is no empty place', () => { const [p, id] = kit(), a = R.fillRow(p, id, 0, bar, 4), q = { ...a, clips: a.clips.map(c => ({ ...c, mute: true })) }; assert.equal(R.blockAt(q, id, 1), null); assert.equal(R.mutedAt(q, id, 1).id, a.clips[0].id); assert.equal(R.mutedAt(a, id, 1), null); });
test('a roll of three at the end of a bar belongs to that bar, a beat played a little early to its own', () => {
  const [p, id] = kit(), loop = q => R.blockAt(q, id, 0).q, two = R.fillRow(p, id, 0, { ...bar, count: 32 }, 16), add = (q, t) => M.addNote(q, loop(q).id, { t, row: 2 })[0], a = [3.75, 3.833, 3.917].reduce(add, two); assert.equal(R.cells(a, id, 2, 0, 0.25, 16)[15].length, 3); assert.equal(R.cells(a, id, 2, 4, 0.25, 16).flat().length, 0); const copy = R.copyRow(a, id, 2, bar); assert.deepEqual(copy.hits.map(h => h.t), [3.75, 3.833, 3.917]); const early = add(two, 3.96); assert.equal(R.cells(early, id, 2, 4, 0.25, 16)[0].length, 1);
});
test('a drum loop with a row volume of its own goes with the tempo', () => {
  const [p, id] = kit(), layer = { ...p.tracks.find(t => t.id === id).voices[1].layers[0], a: { rate: 0.75 } }, own = M.setTrack(p, id, { voices: p.tracks.find(t => t.id === id).voices.map((v, i) => i === 1 ? { ...v, layers: [layer], loop: 1 } : v) }), row = own.tracks.find(t => t.id === id).voices[1].row ?? 1;
  const q = R.setRow(M.setSong(R.setRow(own, id, row, { vol: 0.5 }), { bpm: p.bpm * 2 }), id, row, { vol: 0.8 }), v = q.tracks.find(t => t.id === id).voices[1]; assert.equal(v.layers[0].a.rate, 1.5); assert.equal(R.setRow(q, id, row, { vol: 1 }).tracks.find(t => t.id === id).voices[1].layers[0].a.rate, 1.5);
});
test('a copied row keeps what was set for its steps: side, pitch and how hard it is played', () => {
  const [p, id] = kit(), a = R.fillRow(p, id, 0, bar, 4), { q } = R.blockAt(a, id, 0), own = { p: -0.5, n: 63, h: 1.3 }, b = M.setNotes(a, q.id, q.notes.map(n => ({ ...n, ...own }))), r = R.pasteRow(b, id, 1, bar, R.copyRow(b, id, 0, bar)), l = R.cells(r, id, 1, 0, 0.25, 16).flat().map(h => h.m);
  assert.equal(l.length, 4); for (const n of l) assert.deepEqual({ p: n.p, n: n.n, h: n.h }, own);
});
