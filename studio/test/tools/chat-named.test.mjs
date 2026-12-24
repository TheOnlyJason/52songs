import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import { apply } from '../../src/ops.js';
import { named } from '../../src/chat/named.js';
import { understood } from '../../src/chat/plain.js';
import { toText } from '../../src/score.js';

const one = M.prepare(JSON.parse(fs.readFileSync(new URL('../../songs/w01.json', import.meta.url)))), short = r => r && (r.fact || (r.op ? r.op.op : r.undo ? `undo ${r.undo}` : [r.name, r.to, r.bars, r.how && '?'].filter(x => x !== undefined && x !== false).join(' ')));
const taken = s => understood(one, s, { sel: {}, sounds: [] }) ? 'plain' : short(named(one, s));

test('what names a command of the page is understood', () => {
  for (const [s, want] of [['turn the metronome on', 'metronome on'], ['metronome off please', 'metronome off'], ['count in 2 bars', 'count-in 2'], ['set the grid to 32nds', 'grid 32'], ['turn off the grid', 'grid off'], ['loop chorus 2 so i can practice', 'repeat 76-92'], ['loop bars 5 to 8', 'repeat 5-8'], ['record over the second chorus', 'record 76-92'], ['how do i record my voice', 'record ?'], ['export the stems', 'export stems'], ['i need a wav for the mastering guy', 'export wav'], ['how do i export as mp3?', 'export mp3 ?'], ['undo the last 3 changes', 'undo 3'], ['tune my voice', 'fix voice'], ['my vocals sound off, can you fix it', 'fix voice'], ['check my mix', 'check mix'], ['master this song', 'finish sound'], ['rename Bass to Low End', 'rename'], ['rename verse 1 to Morning', 'rename_section'], ['what key is this in?', 'key'], ['whats the bpm', 'tempo'], ['how long is my song', 'length'], ['open the mixer', 'open mixer']]) assert.equal(taken(s), want, s);
});
test('what only sounds like one goes to Claude', () => {
  for (const s of ['what now', 'what is this', 'what key change would help here', 'which key suits my voice', 'how fast should this be', 'how long should the intro be', 'record the bass louder', 'export a better hook', 'master the art of the drop', 'loop something nice under the verse', 'my voice should sound like a robot', 'my voice is too loud', 'the vocals are boring', 'call the chorus back at the end', 'make a version of the chorus with strings', 'sing something sadder', 'check whether the bass clashes with the kick', 'fix the bridge', 'save the drop for later', 'loop the hook but quieter', 'loop the hook and add a snare', 'tune the 808 to the kick', 'is the mix better with more bass', 'name three things that are wrong', 'how many sections should it have', 'open up the chorus', 'render the bass more aggressive', 'repeat the hook motif in the bridge', 'grid of hats in the verse', 'help me with the lyrics']) assert.ok(!named(one, s) || short(named(one, s)).startsWith('open '), `${s} => ${short(named(one, s))}`);
});
test('a single drum in some bars changes only that drum there, and a field that is not known is refused', () => {
  const at = q => { const out = []; for (let b = 0; b < 131; b++) for (const t of one.tracks) { const s = [[b * one.bar, (b + 1) * one.bar]]; if (toText(one, t.id, s).join() !== toText(q, t.id, s).join()) out.push([b + 1, t.name]); } return out; };
  const r = apply(one, [{ op: 'level', tracks: 'Drums: Kick', bars: 'Chorus 2', db: 3 }]), l = at(r.project); assert.ok(l.length && l.every(([b, n]) => n === 'Drums' && b >= 76 && b <= 92)); const other = q => toText(q, one.tracks.find(t => t.name === 'Drums').id, [[75 * one.bar, 92 * one.bar]]).join('\n').split(/\n|\/ /).filter(s => !/Kick/.test(s)).join(); assert.equal(other(one).length, other(r.project).length);
  for (const o of [{ op: 'eq', tracks: 'Bass', kind: 'bell', hz: 60, db: 3, bars: 'Verse 1' }, { op: 'tempo', bpm: 100, bars: '1-4' }, { op: 'level', tracks: 'Bass', db: 1, only: true }]) { const x = apply(one, [o]); assert.equal(x.project, one); assert.match(x.failed[0].why, /takes no/); }
  assert.match(apply(one, [{ op: 'eq', tracks: 'Drums: Kick', kind: 'bell', hz: 60, db: 3 }]).failed[0].why, /own_channel/); const own = apply(one, [{ op: 'own_channel', drum: 'Drums: Kick' }, { op: 'eq', tracks: 'Kick', kind: 'bell', hz: 60, db: 3 }]); assert.equal(own.failed.length, 0); const still = apply(one, [{ op: 'own_channel', drum: 'Drums: Kick' }, { op: 'groove', tracks: 'Drums: Kick', tighten: 100 }, { op: 'level', tracks: 'Drums: Kick', db: 2 }]); assert.equal(still.failed.length, 0);
  assert.equal(named(one, 'how many bars does this have', { sel: { kind: 'section', section: 'Intro' } }), null);
});
