import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../src/model.js';
import * as D from '../../src/rack/detail.js';
import * as R from '../../src/rack/steps.js';
import { build } from '../../src/rack/styles.js';
import { compile, noteLayers } from '../../src/compile.js';
import { hunks } from '../../src/takes/diff.js';
import { midiFile } from '../../src/export/midi.js';
import { missing } from '../../src/export/leftout.js';
import { sonicPi } from '../../src/export/sonicpi.js';

const p = M.prepare(build({ style: 'house', turn: 0, bpm: 120 })), kit = p.tracks.find(t => t.kind === 'drums'), row = kit.rows.indexOf('Shaker'), view = { from: 0, step: 0.25, count: 16 }, at = (q, k) => D.hitsIn(q, kit.id, row, view).filter(h => h.k === k), id = R.blockAt(p, kit.id, 0).q.id, notes = q => M.index(q).pats.get(id).notes;

test('a roll climbs, swells and wanders, and belongs to its step whatever the number of hits', () => {
  for (const hits of [2, 3, 4, 6, 8]) { const q = D.roll(p, kit.id, row, 0.5, 0.25, { hits, climb: 2, grow: 0.5, wander: 0.6 }), l = at(q, 2); assert.equal(l.length, hits); assert.equal(at(q, 3).length, 1); assert.deepEqual(l.map(h => h.pitch), Array.from({ length: hits }, (_, j) => 2 * j)); assert.ok(l.every((h, j) => !j || (h.level > l[j - 1].level && h.side > l[j - 1].side))); assert.equal(l[0].side, -0.6); assert.equal(l.at(-1).side, 0.6); assert.ok(l.every(h => Math.abs(h.late) < 1e-3)); }
  const q = D.roll(D.roll(p, kit.id, row, 0.5, 0.25, { hits: 8 }), kit.id, row, 0.5, 0.25, { hits: 3 }); assert.equal(at(q, 2).length, 3, 'a second roll takes the place of the first');
  assert.equal(R.cells(R.clearHits(q, R.cells(q, kit.id, row, 0.5, 0.25, 1)[0]), kit.id, row, 0.5, 0.25, 1)[0].length, 0, 'the step can be emptied with one click');
});
test('a roll in a song with swing and in a place where nothing plays yet', () => {
  const s = R.setSwing(p, 1), q = D.roll(s, kit.id, row, 0.25, 0.25, { hits: 4 }), l = R.cells(q, kit.id, row, 0.25, 0.25, 1)[0]; assert.equal(l[0].t, R.swung(s, 0.25));
  const none = { ...p, clips: p.clips.filter(c => M.trackOf(p, c.id).id !== kit.id) }, made = D.roll(none, kit.id, row, 1, 0.25, { hits: 4, len: 4 }); assert.equal(R.cells(made, kit.id, row, 1, 0.25, 1)[0].length, 4);
});
test('what is drawn is what is read, and a hit stays in its step', () => {
  for (const [what, x] of [['level', 0.4], ['pitch', 7], ['side', -0.35], ['late', 0.2], ['late', -0.25], ['late', 0.5]]) { const q = D.put(p, kit.id, row, view, what, at(p, 3).map(h => [h, x])); assert.ok(Math.abs(at(q, 3)[0][what] - x) < 2e-3, `${what} ${x}`); assert.equal(at(q, 3).length, 1); assert.equal(at(q, 4).length, 1); }
  assert.equal(at(D.put(p, kit.id, row, view, 'late', at(p, 0).map(h => [h, -0.2])), 0)[0].t, 0, 'nothing plays before the loop');
  const there = D.put(p, kit.id, row, view, 'side', at(p, 3).map(h => [h, 0.5])), back = D.put(there, kit.id, row, view, 'side', at(there, 3).map(h => [h, 0])); assert.ok(M.same(back, p));
});
test('the side of a hit is heard, on top of the side of its drum; without one nothing changes', () => {
  const [h] = at(p, 3), t = M.index(p).tracks.get(kit.id), plain = noteLayers(p, t, h.m), left = noteLayers(p, t, { ...h.m, p: -0.5 }); assert.deepEqual(noteLayers(p, t, { ...h.m, p: 0 }), plain); left.layers.forEach((la, i) => assert.ok(Math.abs(la.a.pan - Math.max((plain.layers[i].a.pan || 0) - 0.5, -1)) < 1e-3));
});
test('saving, comparing and exporting know the side of a note', () => {
  const q = D.put(p, kit.id, row, view, 'side', at(p, 3).map(h => [h, 0.4])); assert.ok(!M.same(p, q)); const back = M.checked(JSON.parse(JSON.stringify(M.pack(q)))); assert.ok(M.same(back, q)); assert.throws(() => M.checked({ ...q, patterns: q.patterns.map(l => ({ ...l, notes: l.notes.map(n => ({ ...n, p: 3 })) })) }));
  assert.match(M.changes(p, q).join('\n'), /further left or right/); assert.match(hunks(p, q).map(h => h.text).join('\n'), /further left or right/);
  assert.match(missing(q).midi.join('\n'), /side of single hits/); assert.doesNotMatch(missing(p).midi.join('\n'), /side of/); assert.match(sonicPi(q), /pan:/);
  const same = M.sided(q), a = compile(q).notes, b = compile(same).notes, pans = (s, l) => l.map(n => noteLayers(s, M.index(s).tracks.get(n.track), n.note).layers.map(la => la.a.pan || 0)); assert.deepEqual(pans(same, b), pans(q, a));
  const lead = p.tracks.find(t => t.kind === 'notes' && p.clips.some(c => M.trackOf(p, c.id).id === t.id)), l = p.clips.find(c => M.trackOf(p, c.id).id === lead.id).p, turned = M.sideNotes(p, l, new Set([M.index(p).pats.get(l).notes[0].i]), 1), has = f => { for (let i = 0; i < f.length - 2; i++) if ((f[i] & 0xf0) === 0xb0 && f[i + 1] === 10 && f[i + 2] === 127) return true; return false; }; assert.ok(has(midiFile(turned))); assert.ok(!has(midiFile(p)));
});
test('looser: spread by 8 ms at 30 %, the first beat of a bar within 3 ms, always the same way', () => {
  const off = [], first = []; for (const s of ['house', 'trap', 'dnb', 'disco', 'lofi']) { const q = M.prepare(build({ style: s, turn: 0 })), k = q.tracks.find(t => t.kind === 'drums'), l = R.blockAt(q, k.id, 0).q, now = D.byHand(q, l.id, { looser: 0.3 }); assert.deepEqual(now, D.byHand(q, l.id, { looser: 0.3 })); now.forEach((n, i) => (l.notes[i].t % q.bar < 0.01 ? first : off).push((n.t - l.notes[i].t) * 60000 / q.bpm)); }
  const sd = Math.sqrt(off.reduce((s, x) => s + x * x, 0) / off.length); assert.ok(sd > 6 && sd < 10, `${sd}`); assert.ok(first.length > 10 && first.every(x => Math.abs(x) < 3));
});
test('flam, thinner, strum and joined', () => {
  const clap = kit.rows.indexOf('Clap'), own = l => l.filter(n => M.rowOf(kit, n) === clap), was = own(notes(p)), f = own(D.byHand(p, id, { flam: 0.03 }, clap)); assert.equal(f.length, 2 * was.length); assert.ok(R.cells(M.setNotes(p, id, D.byHand(p, id, { flam: 0.03 }, clap)), kit.id, clap, 0, 0.25, 16).every(c => c.length !== 1), 'the soft hit counts to the step it leads to');
  const thin = D.byHand(p, id, { thinner: 0.5 }); assert.ok(thin.length < notes(p).length * 0.7); assert.deepEqual(thin.filter(n => n.t === 0), notes(p).filter(n => n.t === 0));
  const l = { ...M.index(p).pats.get(p.patterns.find(q => q.notes.filter(n => n.t === 0).length > 2 && q.track !== kit.id).id) }, up = D.byHand(p, l.id, { strum: 0.02 }), down = D.byHand(p, l.id, { strum: -0.02 }), chord = r => r.filter(n => n.t < 0.2).sort((a, b) => a.t - b.t).map(n => n.n); assert.deepEqual(chord(up), [...chord(up)].sort((a, b) => a - b)); assert.deepEqual(chord(down), [...chord(up)].reverse());
  const long = D.byHand(p, l.id, { joined: 1 }), starts = [...new Set(l.notes.map(n => n.t))].sort((a, b) => a - b); for (const n of long) assert.ok(Math.abs(n.t + n.l - (starts.find(t => t > n.t + 0.02) ?? l.len)) < 2e-3);
});
