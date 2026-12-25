// node --test studio/test/tools/voice-one.test.mjs     the voice and what was made of it are one row; its blocks go along with the voice's block
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../src/model.js';
import { IDS, YOURS, alongside, face, facing, gathered, leadOf, rowsOf } from '../../src/sing/one.js';

const track = (id, more) => ({ id, name: id, kind: 'audio', role: 'vocal', color: '#888888', voices: [], fx: [], ...more }), song = (lead, made, more = {}) => ({ bpm: 120, bar: 4, tracks: [track('drums', { kind: 'drums' }), track('v'), track(IDS.left), track(IDS.echo)], patterns: ['v', IDS.left, IDS.echo].map(t => ({ id: `p-${t}`, name: t, track: t, len: 99, notes: [{ i: 1, t: 0, n: 60, l: 99 }] })), clips: [...lead.map((c, i) => ({ id: `c${i}`, p: 'p-v', off: 0, ...c })), ...made.map((c, i) => ({ id: `m${i}`, p: `p-${IDS.left}`, ...c }))], samples: {}, scale: {}, sections: [], ...more });
const base = (more) => gathered(song([{ t: 8, len: 16 }, { t: 40, len: 16 }], [{ t: 12, len: 8, off: 4 }, { t: 40, len: 16, off: 0 }], more), ['v']), left = p => M.index(p).lanes.get(IDS.left).map(c => [c.t, c.len, c.off || 0, Boolean(c.mute)]), after = (p, fn) => alongside(p, fn(p));

test('one row, one name, one set of controls; opened again all are there', () => {
  const p = base(); assert.equal(leadOf(p), 'v'); assert.deepEqual(rowsOf(p).map(t => t.id), ['drums', 'v']); assert.equal(rowsOf(p, true).length, 4); assert.deepEqual(facing(p, 'v'), ['v', IDS.left, IDS.echo]); assert.deepEqual(facing(p, 'drums'), ['drums']); assert.equal(face(p, p.tracks[1]).name, 'Your voice'); assert.equal(face(p, p.tracks[1], true).name, 'v'); assert.equal(gathered(p, ['v']), p, 'made again: the same group');
});
test('a group of the person\'s own, or two rows of recordings: nothing is hidden', () => {
  const own = song([], []); own.tracks[1].group = 'g1'; own.groups = [{ id: 'g1', name: 'Mine' }]; assert.equal(gathered(own, ['v']), own); const two = base(); two.tracks.push(track('w', { group: YOURS })); const q = { ...two }; assert.equal(leadOf(q), null); assert.equal(rowsOf(q).length, 5);
});
test('moved, cut, halved, muted and deleted: what was made goes along', () => {
  const p = base(), a = fn => left(after(p, fn));
  assert.deepEqual(a(q => M.moveClips(q, ['c0'], 4)), [[16, 8, 4, false], [40, 16, 0, false]]); assert.deepEqual(a(q => M.removeClips(q, ['c0'])), [[40, 16, 0, false]]);
  assert.deepEqual(a(q => M.setClips(q, ['c0'], c => ({ ...c, len: 8 }))), [[12, 4, 4, false], [40, 16, 0, false]]); assert.deepEqual(a(q => M.setClips(q, ['c0'], c => ({ ...c, t: 14, off: 6, len: 10 }))), [[14, 6, 6, false], [40, 16, 0, false]]);
  assert.deepEqual(a(q => M.splitClips(q, ['c0'], 16)?.[0] ?? M.splitClips(q, ['c0'], 16)), left(p), 'in two halves that stay where they are');
  const off = after(p, q => M.setClips(q, ['c0'], c => ({ ...c, mute: true }))); assert.deepEqual(left(off)[0], [12, 8, 4, true]); assert.deepEqual(left(after(off, q => M.setClips(q, ['c0'], ({ mute: _, ...c }) => c))), left(p));
  const none = M.setClips(p, ['m0', 'm1'], c => ({ ...c, mute: true })), back = after(after(none, q => M.setClips(q, ['c0'], c => ({ ...c, mute: true }))), q => M.setClips(q, ['c0'], ({ mute: _, ...c }) => c)); assert.deepEqual(left(back), left(none), 'switched off stays switched off');
});
test('what a change does to them itself stays, and a song without them is not touched', () => {
  const p = base(), both = q => M.moveClips(q, ['c0', 'm0'], 4); assert.deepEqual(left(after(p, both)), left(both(p))); const plain = song([{ t: 0, len: 4 }], []), q = M.moveClips(plain, ['c0'], 4); assert.equal(alongside(plain, q), q);
});
