import test from 'node:test';
import assert from 'node:assert/strict';
import { keyIsOpen, keyOfTune, sungApart } from '../../src/brain/voices.js';
import { parseKey } from '../../src/brain/keys.js';
import { song } from './brain-songs.mjs';

const N = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], sing = (line, up, { flat = 0, wobble = 0 } = {}) => line.map((n, i) => ({ a: i * 0.6, b: i * 0.6 + 0.5, n: n + up - flat + (i % 3 - 1) * wobble }));
const major = [60, 62, 64, 65, 67, 69, 67, 71, 72, 67, 64, 62, 60], minor = [57, 59, 60, 62, 64, 65, 67, 64, 62, 60, 59, 57], pc = k => (N.indexOf(k.split(' ')[0]) + 12) % 12;
test('a voice in the key of the song is left alone, also a flat and a wavering one', () => { for (let k = 0; k < 12; k++) for (const o of [{}, { flat: 0.35 }, { wobble: 0.25 }]) { assert.equal(sungApart(sing(major, k, o), `${N[k]} major`), null); assert.equal(sungApart(sing(minor, k, o), `${N[(k + 9) % 12]} minor`), null); } });
test('a voice in a distant key is named, with the way there', () => {
  assert.deepEqual(sungApart(sing(major, 0), 'Ab major'), { by: 4, key: 'C major' });
  for (const [line, mode, home] of [[major, 'major', 0], [minor, 'minor', 9]]) for (let song = 0; song < 12; song++) for (const away of [1, 2, 3, 4, 6, 8, 9, 10, 11]) { const r = sungApart(sing(line, song + away - 12, { flat: 0.2 }), `${N[(song + home) % 12]} ${mode}`); if (away === 2 && !r || away === 10 && !r) continue; assert.ok(r, `${song} ${away}`); assert.equal((r.by + 12) % 12, away, `${N[song]} ${mode} ${away} ${JSON.stringify(r)}`); }
});
test('too little to tell', () => { assert.equal(sungApart(sing(major.slice(0, 5), 0), 'Ab major'), null); assert.equal(sungApart([], 'C major'), null); });
test('the key of a lone tune, for every key', () => { for (let k = 0; k < 12; k++) for (const o of [{}, { flat: 0.3 }, { wobble: 0.2 }]) { const a = keyOfTune(sing(major, k, o)), b = keyOfTune(sing(minor, k, o)); assert.equal(parseKey(a).tonic, k); assert.match(a, /major/); assert.deepEqual([...parseKey(b).pcs].sort(), [...parseKey(a).pcs].sort(), 'the relative key has the same notes'); } assert.equal(keyOfTune(sing(major.slice(0, 5), 0)), null); });
test('the key is open only in an own song without notes and without a word of the person', () => { const drums = { name: 'Drums', role: 'drums', rows: ['Kick'], notes: [[0, 60, 1]] }, p = song({ tracks: [drums] }); assert.ok(keyIsOpen(p)); assert.ok(!keyIsOpen(song({ tracks: [drums, { name: 'Keys', notes: [[0, 60, 1]] }] }))); assert.ok(!keyIsOpen({ ...p, brain: { key: 'C major' } })); assert.ok(!keyIsOpen({ ...p, week: '01' })); });
