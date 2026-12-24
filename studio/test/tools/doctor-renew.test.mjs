// node --test studio/test/tools/doctor-renew.test.mjs   an old song gets the new sound only when asked, and then nothing but the sound changes
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
globalThis.document = { hidden: false, addEventListener() {} }; globalThis.window = globalThis;
const M = await import('../../src/model.js'), { dated, newSound, renewed } = await import('../../src/doctor/renew.js'), { build } = await import('../../src/rack/styles.js'), { without } = await import('../../src/players/feel.js'), { sounding } = await import('../../src/score.js');
const { ROOM, setSend } = await import('../../src/mixer/effects.js'), { setLine } = await import('../../src/mixer/lines.js');
const load = w => M.prepare(JSON.parse(fs.readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url)))), written = p => JSON.stringify(p.tracks.map(t => sounding(p, t.id).map(s => [s.t, s.n, s.m.l, s.m.v ?? 1])));
/** a new song as it was saved before there was a desk */
const old = style => { const p = without(build({ style, week: 'oabcdefg' })), { room, ...mix } = p.mix; return M.prepare({ ...p, mix, tracks: p.tracks.map(({ send, pan, rack, ...t }) => t) }); };

test('finished weeks and old songs: same notes, a valid song, and a second press gives nothing', () => {
  for (const p of [load('01'), load('12'), ...['trap', 'pop', 'folk', 'house'].map(old)]) { assert.ok(!renewed(p)); const before = JSON.stringify(p), q = M.checked(M.prepare(newSound(p))); assert.equal(JSON.stringify(p), before); assert.equal(written(p), written(q)); assert.ok(q.tracks.some(t => t.send)); assert.ok(renewed(q)); assert.equal(newSound(q), null); }
});
test('what somebody has set stays', () => { const p = old('pop'), id = p.tracks.find(t => t.role === 'lead').id, q = newSound(M.setTrack(p, id, { pan: 0.7, send: 0.05 })), t = q.tracks.find(t => t.id === id); assert.equal(t.pan, 0.7); assert.equal(t.send, 0.05); });
test('a balance that moves and a room that is in use stay', () => {
  const p = old('trap'), id = p.tracks.find(t => t.role === 'keys' || t.role === 'chords').id, line = [[0, 0.2], [16, 1.8]], n = newSound(setLine(p, id, line, 'pan')).tracks.find(t => t.id === id); assert.equal(n.pan, undefined); assert.deepEqual(n.lines.pan, line);
  assert.deepEqual(newSound(setSend(p, id, 0.3)).mix.room, ROOM); assert.notDeepEqual(newSound(p).mix.room, ROOM);
});
test('a new song has it already', () => { for (const s of ['trap', 'pop', 'folk']) assert.equal(newSound(build({ style: s })), null); });
test('it is offered only for what this page made before the new sound', () => {
  const made = (at, more = {}) => ({ ...old('pop'), week: `o${Date.parse(at).toString(36)}ab`, ...more }); assert.ok(dated(made('2026-12-20'))); assert.ok(dated(load('01'))); assert.ok(!dated(made('2027-01-03')), 'made later'); assert.ok(!dated(made('2026-12-20', { genre: '' })), 'brought in from elsewhere'); assert.ok(!dated(build({ style: 'pop' })));
});
