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

// ---------------------------------------------------------------- effects and the operation
const F = await import('../../src/mixer/effects.js'), { effect } = await import('../../src/mixer/op.js'), ops = await import('../../src/ops.js'); ops.register('effect', effect, ''); const twelve = load('12');
test('every effect: usual settings and both ends of every knob make a project that is accepted, and find their way back', () => {
  for (const p of [one, twelve]) for (const e of F.EFFECTS) for (const id of e.whole ? [F.MIX] : [p.tracks[0].id, F.MIX]) { let [q, i] = F.addEffect(p, id, e); M.checked(q); assert.equal(F.effectOf(F.slotsOf(q, id)[0]), e, e.id);
    for (const n of e.knobs) for (const v of F.steps(n, p)?.map(x => x[1]) || [0, 0.5, 1].map(x => F.valueAt(n, x))) { const r = M.checked(F.setEffect(q, id, i, { [n.k]: v })); assert.equal(F.effectOf(F.slotsOf(r, id)[0]), e); assert.ok(F.reading(n, v, p).length); if (!F.steps(n, p)) assert.ok(Math.abs(F.valueAt(n, F.share(n, v)) - v) <= Math.abs(v) * 0.02 + 0.002); }
    q = F.removeEffect(q, id, i); assert.deepEqual({ ...q, scale: 0 }, { ...p, scale: 0 }, 'taken away, the song is as before'); }
});
test('the order of effects, off and on, and channels without settings', () => {
  let p = one; for (const n of ['reverb', 'delay', 'chorus']) [p] = F.addEffect(p, 'bass', F.effectNamed(n)); const names = q => F.slotsOf(q, 'bass').map(u => F.effectOf(u).id).join(); assert.equal(names(F.moveEffect(p, 'bass', 2, -1)), 'reverb,chorus,delay'); assert.equal(names(F.moveEffect(p, 'bass', 0, -1)), 'reverb,delay,chorus');
  p = F.switchEffect(p, 'bass', 1, false); assert.equal(new Session(p).slots(F.channelOf(p, 'bass')).length, 2); assert.equal(F.slotsOf(F.switchEffect(p, 'bass', 1, true), 'bass')[1].off, undefined); assert.equal(F.setStrip(F.setStrip(one, F.MIX, { hp: 40 }), F.MIX, { hp: undefined }).mix, undefined);
});
test('the operation: by name, on instruments or the whole mix, in words that tell what is wrong', () => {
  const go = (p, ...l) => ops.apply(p, l.map(o => ({ op: 'effect', ...o }))); let r = go(one, { tracks: 'bass', fx: 'distortion', amount: 20 }, { tracks: 'mix', fx: 'limiter' }, { tracks: 'bass', fx: 'Distortion', amount: 60 }, { tracks: 'drums', fx: 'compressor', amount: 50 }, { tracks: 'bass', fx: 'echo', set: { time: '1/8 dotted', repeats: 50 } }); assert.deepEqual(r.failed, []);
  const b = F.slotsOf(r.project, 'bass'); assert.equal(b.length, 2); assert.equal(b[0].a.amount, 0.6); assert.equal(b[1].a.time, 0.75); assert.equal(r.project.mix.rack.length, 1); assert.ok(F.channelOf(r.project, 'drums').strip.comp); assert.match(r.done[4].text, /Bass: delay time 1\/8 dotted, repeats 50 %/);
  r = go(r.project, { tracks: 'bass', fx: 'delay', off: true }, { tracks: 'bass', fx: 'distortion', remove: true }); assert.equal(F.slotsOf(r.project, 'bass').length, 1); assert.equal(F.slotsOf(r.project, 'bass')[0].off, 1);
  r = go(one, { tracks: 'bass', fx: 'magic' }, { tracks: 'nobody', fx: 'reverb' }, { tracks: 'bass', fx: 'reverb', off: true }, { tracks: 'bass', fx: 'delay', set: { time: 'long' } }); assert.equal(r.failed.length, 3); assert.match(r.failed[0].why, /reverb, delay/); assert.match(r.failed[2].why, /1\/8 dotted/); assert.match(r.done[0].text, /nothing to take away/); assert.equal(r.project, one);
});
test('auto-tune without notes of its own goes by the key; moving effects hear of every bar', () => {
  const s = new Session(one), [p] = F.addEffect(one, 'bass', F.effectNamed('autotune')); assert.equal(s.slots(F.channelOf(p, 'bass'))[0].a.keys, [4, 6, 8, 9, 11, 1, 3].reduce((m, k) => m + 2 ** k, 0)); assert.equal(compile(one).sync, undefined);
  const [q] = F.addEffect(one, 'bass', F.effectNamed('gate')), c = compile(q, { from: 5 }); assert.deepEqual(c.sync.slice(0, 3).map(x => x.t), [5, 8, 12]);
});
test('meters: they go in and out without leaving anything behind', () => {
  const s = new Session(one); s.open(trackLevels(one)); const n = s.own.size; for (let k = 0; k < 5; k++) { s.watch(); s.look('bass'); const p = M.setTrack(one, 'bass', rack(0.2)); s.turn(p, trackLevels(p), k * 20 + 1); s.look('bass'); assert.ok(s.seen.bus === s.lanes.get('bass').out); s.turn(one, trackLevels(one), k * 20 + 2); s.unwatch(); for (let t = 3; t < 20; t += 0.1) s.sweep(k * 20 + t); } assert.ok(s.own.size <= n + 2); assert.equal(s.seen, null);
});
test('the curve of the equalizer', () => { const near = (a, b, d = 0.3) => assert.ok(Math.abs(a - b) < d, `${a} ${b}`); near(F.toneAt({}, 1000), 0); near(F.toneAt({ a: [1000, 6, 1] }, 1000), 6); near(F.toneAt({ low: [200, -8] }, 25), -8); near(F.toneAt({ high: [5000, 5] }, 18000), 5); near(F.toneAt({ low: [200, -8] }, 8000), 0); near(F.toneAt({ hp: 100 }, 50), -24, 1); near(F.toneAt({ lp: 1000 }, 2000), -12, 1); });
test('no more effects than a saved song may have, and a new key reaches auto-tune everywhere', () => {
  let p = one; for (let k = 0; k < 12; k++) [p] = F.addEffect(p, 'bass', F.effectNamed('reverb')); assert.equal(F.slotsOf(p, 'bass').length, F.FULL); M.checked(M.pack(p)); const r = ops.apply(p, [{ op: 'effect', tracks: 'bass', fx: 'delay' }]); assert.match(r.failed[0].why, /10 effects already/);
  [p] = F.addEffect(one, 'drums', F.effectNamed('autotune')); [p] = F.addEffect(p, F.MIX, F.effectNamed('autotune')); const s = new Session(p); s.open(trackLevels(p)); const m = s.turn({ ...p, key: 'G major' }, trackLevels(p), 5).flatMap(x => x[1]).filter(x => x.includes('keys')); assert.equal(m.length, 2);
});
