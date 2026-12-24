// node --test studio/test/tools/jam-tempo.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { together } from './jam-try.mjs';
import { RIFFS } from './jam-players.mjs';
const changing = (name, from, to, at) => { const r = RIFFS[name], k = Math.round(at * from / 60 / r.len), rounds = Math.ceil(120 / r.len) + k, notes = []; for (let i = 0; i < rounds; i++) for (const [b, n, l] of r.notes) notes.push(i < k ? [b + i * r.len, n, l] : [k * r.len + (b + (i - k) * r.len) * from / to, n, l * from / to]); return [{ key: r.key, bar: r.bar, len: rounds * r.len, bpm: from, notes }, k * r.len * 60 / from]; };
test('the person goes to another tempo at once: the drummer is there within 20 seconds', t => {
  const s = []; for (const name of ['minorWalk', 'funk', 'offbeat', 'quarters']) for (const [from, to, at] of [[92, 110, 60], [110, 92, 16], [110, 140, 60], [96, 140, 16]]) { const [riff, when] = changing(name, from, to, at), R = together(riff, { loose: 0.015, seed: 2, seconds: when + 20, listens: 0 }), got = 60 / R.jam.clock.p; s.push(got.toFixed(0)); assert.ok([0.5, 1, 2].some(k => Math.abs(got / to / k - 1) < 0.035), `${name} ${from} to ${to}: ${got}`); } t.diagnostic(s.join(' '));
});
test('twelve beats: a waltz stays a waltz, and three bars of four stay in four', () => {
  const waltz = [[0, 43, 1], [1, 59, 0.8], [2, 62, 0.8], [3, 40, 1], [4, 59, 0.8], [5, 64, 0.8], [6, 36, 1], [7, 60, 0.8], [8, 64, 0.8], [9, 38, 1], [10, 57, 0.8], [11, 66, 0.8]], four = [[0, 45, 1], [0, 60, 1], [1, 64, 1], [2, 67, 1], [3, 64, 1], [4, 43, 1], [4, 62, 1], [5, 59, 1], [6, 55, 1], [7, 59, 1], [8, 41, 1], [8, 57, 1], [9, 60, 1], [10, 65, 1], [11, 60, 1]];
  for (const [bar, notes] of [[3, waltz], [4, four]]) for (const seed of [1, 2, 3, 4]) for (const bpm of [90, 140]) assert.equal(together({ key: 'G major', bar, len: 12, bpm, notes }, { loose: 0.015, seed, seconds: 30 }).jam.bar, bar, `${bar} ${seed} ${bpm}`);
});
test('one chord every two or four beats, slowly: the drummer still comes', () => {
  for (const [gap, longest] of [[4, 12.5], [2, 8]]) { const chords = [[57, 60, 64], [53, 57, 60], [48, 55, 64], [55, 59, 62]], R = together({ key: 'A minor', bar: 4, len: gap * 4, bpm: 66, notes: chords.map((c, i) => [i * gap, c, gap - 0.2]) }, { loose: 0.015, seed: 1, seconds: 25 }), hat = R.out.find(e => e.who === 'drums')?.t - R.you[0].t; assert.ok(hat < longest, `${gap}: ${hat}`); }
});
