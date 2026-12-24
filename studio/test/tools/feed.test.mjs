// node --test studio/test/tools/feed.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOKS, bare, dress, keptIn, orderFor, tuneOf } from '../../src/feed/dress.js';
import { build } from '../../src/rack/styles.js';
import { facts } from '../../src/brain/facts.js';
import { checks } from '../../src/brain/checks.js';
import { nextSteps } from '../../src/ghost/next.js';
import { checked, emptySong, pack } from '../../src/model.js';
import { sounding } from '../../src/score.js';
const songs = [['pop', 92, 'G major'], ['trap', 140, 'F minor'], ['folk', 100, 'C major'], ['drill', 130, 'D minor']].map(([style, bpm, key]) => build({ style, bpm, key, week: 'oabc123' })), kick = q => { const d = facts(q).drums; return JSON.stringify(sounding(q, d.track, 0, 8).filter(s => s.row === d.kick).map(s => s.t)); };
test('sixteen styles, one tune: it stays as it is, the drums do not, nothing rubs that did not before', t => {
  for (const p of songs) { const tune = tuneOf(p), b = bare(p, tune), kicks = new Set(), own = new Set(checks(b).map(x => x.text)); assert.equal(LOOKS.length, 16); for (const s of LOOKS) for (const way of [0, 1, 2]) { const q = dress(b, s, way); checked(JSON.parse(JSON.stringify(pack(q)))); assert.deepEqual(tuneOf(q).notes, tune.notes, s.id); assert.equal(q.genre, s.genre); assert.equal(q.bpm, p.bpm); assert.ok(q.tracks.length >= 4, `${s.id} ${q.tracks.length}`); const bad = checks(q).filter(x => !own.has(x.text) && x.kind !== 'key'); assert.equal(bad.length, 0, `${s.id} ${way}: ${bad.map(x => x.text)}`); if (!way) kicks.add(kick(q)); } t.diagnostic(`${p.title}: ${kicks.size} kick patterns`); assert.ok(kicks.size >= 12); }
});
test('sideways the chords change and the instruments do not', () => { const p = songs[0], b = bare(p, tuneOf(p)); for (const s of LOOKS) { const [x, y] = [0, 1].map(w => dress(b, s, w)); assert.deepEqual(x.tracks.map(t => t.name), y.tracks.map(t => t.name)); assert.notDeepEqual(x.patterns.map(q => q.notes.map(m => m.n)), y.patterns.map(q => q.notes.map(m => m.n)), s.id); } });
test('what was kept comes sooner; the kept version offers a whole song next; without a tune there is no feed', () => {
  const p = songs[0], b = bare(p, tuneOf(p)), a = orderFor(b), last = a[8].id; assert.ok(orderFor(b, { [last]: 4 }).findIndex(s => s.id === last) < 8); const q = checked(JSON.parse(JSON.stringify(pack(keptIn(p, dress(b, a[0])))))); assert.equal(q.title, p.title); assert.ok(nextSteps(q).some(s => /^Make it a song/.test(s.text)), nextSteps(q).map(s => s.text).join()); assert.equal(tuneOf(emptySong()), null);
});
