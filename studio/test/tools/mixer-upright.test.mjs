import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../../src/mixer/effects.js';
import * as K from '../../src/mixer/knobs.js';
import * as L from '../../src/mixer/lines.js';
import { upright } from '../../src/mixer/upright.js';
import { effect } from '../../src/mixer/op.js';

const base = { bpm: 97, bar: 4, length: 64, clips: [], patterns: [], tracks: [{ id: 'a', name: 'A', kind: 'notes', fx: [], voices: [] }], scale: {} };
const [low, i] = F.addEffect(base, 'a', F.effectNamed('lowpass'), { res: 0 }), OLD = `fx${i}.hz`, NEW = `fx${i}.open`, of = p => F.channelOf(p, 'a');
const heard = p => L.bends(p, 3.3, 64).map(b => [b.t, K.turned(of(p), b.track.split('|')[1], b.v).rack[0].a.hz]);
test('a curve of the low-pass filter from before is turned round and sounds the same, to the last bit', () => {
  let seed = 7; const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 60; n++) { const l = Array.from({ length: 2 + n % 7 }, (_, k) => [k * 7 + chance() * 6, chance()]), p = L.setLine(low, 'a', l, OLD), q = upright(p), a = heard(p), b = heard(q); assert.ok(!of(q).lines[OLD] && of(q).lines[NEW] && a.length > 3); assert.deepEqual(b, a); assert.equal(upright(q), q); }
  const swings = F.setChannel(low, 'a', { moves: { [OLD]: { by: 0.3, every: 4 } } }), q = upright(swings); assert.equal(of(q).moves[NEW].by, -0.3); assert.deepEqual(heard(q), heard(swings));
});
test('up opens the low-pass filter, and a song without such a curve stays the same object', () => {
  assert.ok(K.turned(of(low), NEW, 1).rack[0].a.hz === 14000 && K.turned(of(low), NEW, 0).rack[0].a.hz === 180); assert.equal(upright(low), low); assert.equal(K.knobOf(of(low), NEW).name, 'Low-pass filter: Opens');
  const [high, k] = F.addEffect(base, 'a', F.effectNamed('highpass')), p = L.setLine(high, 'a', [[0, 0], [8, 1]], `fx${k}.hz`); assert.equal(upright(p), p);
});
test('for Claude, more of the low-pass filter is still darker', () => {
  const ways = { say: m => { throw new Error(m); }, tracksNamed: p => p.tracks, who: () => 'A', number: (o, k) => o[k], all: () => [] }, hz = o => of(effect(base, { tracks: ['A'], fx: 'lowpass', ...o }, ways).p).rack[0].a.hz;
  assert.ok(hz({ amount: 80 }) < 500 && hz({ amount: 10 }) > 8000); assert.equal(hz({ set: { Amount: 80 } }), hz({ amount: 80 })); assert.ok(hz({ set: { opens: 80 } }) > 5000);
});
