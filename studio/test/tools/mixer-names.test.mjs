import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../../src/model.js';
import * as N from '../../src/mixer/names.js';
import * as F from '../../src/mixer/effects.js';
import * as ops from '../../src/ops.js';
import { effect } from '../../src/mixer/op.js';

ops.register('effect', effect, ''); const load = w => M.prepare(JSON.parse(readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url)))), one = load('01'), twelve = load('12'), LOUD = { lowest: 60, tallest: 90, body: -1, middle: -2, clear: -40, air: -60, level: -3 }, THIN = { lowest: 900, tallest: 1800, body: -40, middle: -3, clear: -2, air: -5, level: -50 };

test('every name gives settings the mixer knows, whatever the sound is like', () => {
  for (const p of [one, twelve]) for (const n of N.NAMES) for (const h of [undefined, LOUD, THIN]) for (const id of [p.tracks[0].id, 'mix']) {
    const q = N.named(p, id, n, h), c = F.channelOf(q, id); M.checked(M.pack(q)); assert.ok((c.rack || []).length <= F.FULL, n.id); for (const [k, v] of Object.entries(c.strip || {})) assert.ok([v].flat().every(Number.isFinite), `${n.id} ${k}`);
  }
});
test('a name replaces what was there before and leaves the fader, the balance and "make room" alone', () => {
  const p = M.setTrack(one, 'bass', { vol: 0.7, pan: -0.2, duck: { by: 'drums', db: 6 } }), q = N.named(N.named(p, 'bass', N.nameOf('growling bass')), 'bass', N.nameOf('round bass')), t = q.tracks.find(x => x.id === 'bass'); assert.deepEqual([t.vol, t.pan, t.duck, t.rack || []], [0.7, -0.2, { by: 'drums', db: 6 }, []]); assert.deepEqual(q.tracks, N.named(p, 'bass', N.nameOf('round bass')).tracks);
});
test('names are found the way people write them and offered to the right instruments', () => {
  assert.equal(N.nameOf('Warm Vocal').id, 'warm vocal'); assert.equal(N.nameOf('lofi').id, 'lo-fi'); assert.equal(N.nameOf('held together').id, 'glue'); assert.equal(N.nameOf('nothing'), null); assert.equal(new Set(N.NAMES.map(n => n.name)).size, N.NAMES.length);
  for (const id of [...one.tracks.map(t => t.id), 'mix']) { const [own, any] = N.offered(one, id); assert.ok(own.length > 1 && any.length > 1, id); assert.ok(!own.some(n => any.includes(n)), id); }
  assert.ok(N.offered(one, 'drums')[0].some(n => n.id === 'tight kick')); assert.ok(!N.offered(one, 'bass')[0].some(n => n.id === 'warm vocal'));
});
test('the measuring: where a sound lies, and the bars in which an instrument plays most', () => {
  const x = Float32Array.from({ length: 44100 }, (_, i) => 0.5 * Math.sin(i * 2 * Math.PI * 220 / 44100)), h = N.traits([x, x]); assert.ok(Math.abs(h.tallest - 220) < 6 && h.body > -0.5 && h.clear < -40 && Math.abs(h.level + 9) < 0.3, JSON.stringify(h)); assert.equal(N.traits([new Float32Array(44100), new Float32Array(44100)]), null);
  for (const t of one.tracks) { const [a, b] = N.busiest(one, t.id); assert.ok(b > a && one.clips.some(c => M.trackOf(one, c.id).id === t.id && c.t < b && c.t + c.len > a), t.id); } assert.equal(N.busiest({ ...one, clips: [] }, 'bass'), null);
});
test('asked for in words', () => {
  const r = ops.apply(one, [{ op: 'effect', tracks: 'vocal', named: 'warm vocal' }]), bad = ops.apply(one, [{ op: 'effect', tracks: 'vocal', named: 'purple' }]); assert.equal(r.failed.length, 0, JSON.stringify(r.failed)); assert.ok(F.channelOf(r.project, 'vocal').rack.length); assert.match(JSON.stringify(bad.failed), /warm vocal/);
});
