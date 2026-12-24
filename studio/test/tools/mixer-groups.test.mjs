import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../../src/model.js';
import * as F from '../../src/mixer/effects.js';
import * as G from '../../src/mixer/groups.js';
import * as ops from '../../src/ops.js';
import { effect, group } from '../../src/mixer/op.js';
import { trackLevels } from '../../src/session.js';
import { hunks, mixed } from '../../src/takes/pieces.js';
import { adopt } from '../../src/takes/sections.js';
import { overview } from '../../src/chat/digest.js';
import { missing } from '../../src/export/leftout.js';

ops.register('effect', effect, ''); ops.register('group', group, ''); const load = w => M.prepare(JSON.parse(readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url)))), one = load('01'), go = (p, ...l) => ops.apply(p, l), whole = p => M.checked(JSON.parse(JSON.stringify(M.pack(p)))), members = p => p.tracks.filter(t => t.group).map(t => t.id);

test('a group is made, saved, changed and ends without a trace', () => {
  const [p, id] = G.makeGroup(one, ['vocal', 'harmony', 'gang']); whole(p); assert.equal(G.groupOf(p, id).name, 'Voices'); const [q, id2] = G.makeGroup(p, ['drums', 'gang']); assert.deepEqual(G.membersOf(q, id).map(t => t.id), ['vocal', 'harmony']); assert.notEqual(id, id2); const loud = F.setChannel(q, id, { vol: 0.5, strip: { hp: 100 } }); whole(loud); assert.equal(trackLevels(loud).vocal, 0.5);
  const out = G.joinGroup(loud, ['vocal', 'harmony'], null); assert.equal(out.groups.length, 1); assert.equal(trackLevels(out).vocal, 0.5); assert.deepEqual(M.removeTrack(M.removeTrack(q, 'drums'), 'gang').groups.map(g => g.id), [id]); const back = G.joinGroup(p, ['vocal', 'harmony', 'gang'], null); assert.ok(!('groups' in back)); assert.ok(M.same(back, one));
});
test('a damaged song opens: a group that is gone is nobody\'s', () => { const p = whole({ ...one, tracks: one.tracks.map(t => ({ ...t, group: 'g-9' })) }); assert.equal(members(p).length, 0); });
test('in words', () => {
  let r = go(one, { op: 'group', name: 'Voices', tracks: ['Lead vocal', 'Harmony'], db: -3 }, { op: 'effect', group: 'Voices', fx: 'reverb', amount: 20 }, { op: 'effect', tracks: 'group Voices', fx: 'delay', amount: 10 }, { op: 'effect', group: 'Voices', named: 'far away' }); assert.equal(r.failed.length, 0, JSON.stringify(r.failed)); assert.deepEqual(members(r.project), ['vocal', 'harmony']); assert.ok(r.project.groups[0].rack && Math.abs(r.project.groups[0].vol - 0.708) < 1e-3); assert.ok(r.project.tracks.find(t => t.id === 'harmony').rack);
  assert.ok(missing(r.project).script.some(s => /^Group Voices: /.test(s))); r = go(r.project, { op: 'group', name: 'Voices', tracks: ['Lead vocal', 'Bass'] }, { op: 'group', name: 'Voices', apart: true }); assert.equal(r.failed.length, 0); assert.ok(!r.project.groups); assert.equal(go(one, { op: 'effect', group: 'Nobody', fx: 'reverb' }, { op: 'group', name: 'X' }).failed.length, 2);
});
test('Take Diff: groups can be taken or left, and a section from elsewhere brings no loose ends', () => {
  const p = F.setChannel(G.makeGroup(one, ['vocal', 'harmony'], '', 'g-1')[0], 'g-1', { vol: 0.5 }), l = hunks(one, p); assert.ok(l.some(h => h.kind === 'groups')); for (const off of [l.map(h => h.id), l.filter(h => h.kind === 'groups').map(h => h.id), l.filter(h => h.kind !== 'groups').map(h => h.id), []]) whole(mixed(one, p, new Set(off))); assert.ok(M.same(mixed(one, p, new Set(l.map(h => h.id))), one)); assert.ok(M.same(mixed(one, p, new Set()), p));
  const { project: q } = adopt(one, 5, p, 5); whole(q); assert.ok(!members(q).length || q.groups);
});

test('a section from a version with other groups: its instruments go into none of the wrong ones and keep their level', () => {
  const here = F.setChannel(G.makeGroup(one, ['bass', 'drums'], 'Rhythm', 'g-1')[0], 'g-1', { vol: 0.25 }), there = F.setChannel(G.makeGroup(one, ['vocal', 'harmony'], 'Voices', 'g-1')[0], 'g-1', { vol: 0.5 }), other = M.setTrack(there, 'vocal', { voices: there.tracks[0].voices.map(v => ({ ...v, layers: v.layers.map(l => ({ ...l, amp: l.amp * 1.1 })) })) });
  for (let i = 0; i < one.sections.length; i++) { const { project: q } = adopt(here, i, other, i); whole(q); for (const t of q.tracks) if (t.group) assert.ok(['bass', 'drums'].includes(t.id), t.name); for (const t of q.tracks) if (/Lead vocal, other/.test(t.name)) assert.equal(t.vol, 0.5); }
});
test('Claude is told about groups, and a new instrument never gets the id of one', () => {
  const p = F.setChannel(G.makeGroup(one, ['vocal', 'harmony'], 'Voices', 'g-1')[0], 'g-1', { vol: 0.1, strip: { hp: 100 } }); assert.match(overview(p), /- Voices: Lead vocal, Harmony; fader -20 dB, equalizer/); assert.ok(!/Groups:/.test(overview(one))); const [q, id] = M.addTrack(p, { name: 'G 1', voices: one.tracks[1].voices }); assert.notEqual(id, 'g-1'); whole(q);
});
