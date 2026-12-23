// node --test studio/test/tools/mixer.test.mjs   the mixer without a browser: what a running set of the engine is told when the song changes, effects, volume curves, files
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import { compile } from '../../src/compile.js';
import { Session, trackLevels } from '../../src/session.js';

const load = w => M.prepare(JSON.parse(fs.readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url)))), one = load('01');
const verb = (list, v) => list.flatMap(([, m]) => m).filter(x => x[0] === v), rack = (...l) => ({ rack: l.map((mix, i) => ({ i, fx: 'reverb', a: { mix } })) });

test('a running set follows the song: settings are sent, other effects get a chain of their own, the old one goes after a while and gives everything back', () => {
  const s = new Session(one); s.open(trackLevels(one)); const buses = s.own.size, go = (p, t) => s.turn(p, trackLevels(p), t); assert.deepEqual(go(one, 0), [[0, []]]);
  let p = M.setTrack(one, 'bass', rack(0.2)), m = go(p, 1); assert.equal(verb(m, '/s_new').filter(x => x[1] === 'studio_handover').length, 1); assert.equal(verb(m, '/s_new').length, 3); assert.equal(s.channels('bass').length, 2);
  p = M.setTrack(p, 'bass', rack(0.5)); m = go(p, 2); assert.equal(verb(m, '/s_new').length, 0); assert.deepEqual(verb(m, '/n_set')[0].slice(2), ['mix_slide', 0.04, 'mix', 0.5]);
  p = { ...p, bpm: 150 }; assert.equal(verb(go(p, 3), '/s_new').filter(x => x[1] === 'studio_handover').length, 0); p = M.removeTrack(p, 'pad'); m = go(p, 4); assert.ok(!s.lanes.has('pad') && verb(m, '/n_set').some(x => x[2] === 'amp' && x[3] === 0));
  m = go(one, 5); assert.equal(s.lanes.size, one.tracks.length); assert.equal(s.lanes.get('bass').chain.units.length, 0); let freed = 0; for (let t = 5; t < 40; t += 0.1) freed += s.sweep(t).filter(x => x[0] === '/n_free').length; assert.ok(freed >= 5); assert.equal(s.old.length, 0); assert.ok(s.own.size <= buses + 2, `${s.own.size} of ${buses}`);
  for (let k = 0; k < 400; k++) { go(M.setTrack(one, 'bass', rack(...Array(k % 3).fill(0.1))), 50 + k); s.sweep(50 + k); } for (let t = 460; t < 480; t += 0.1) s.sweep(t); assert.ok(s.own.size <= buses + 2, 'hundreds of changes use up nothing');
});
test('playback that comes in on a held note knows how the note began', () => {
  const c = compile(one, { from: 141, chase: true }), late = c.notes.filter(n => n.was); assert.ok(late.length > 0); for (const n of late) { assert.ok(n.was.t < 141 && n.t === 141); assert.ok(compile(one).notes.some(o => o.track === n.track && Math.abs(o.t - n.was.t) < 1e-6 && JSON.stringify(o.layers) === JSON.stringify(n.was.layers))); }
});
