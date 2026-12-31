import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as M from '../../src/model.js'; import { compile } from '../../src/compile.js'; import { dense } from '../../src/dense.js';

const file = fs.readFileSync(new URL('../../../extra/you-still-awake/song.json', import.meta.url), 'utf8'), song = M.prepare(M.checked(JSON.parse(file))), sound = p => JSON.stringify(compile(p).notes.map(n => [n.t, n.end, n.track, n.layers]));
test('the orchestra song opens with all its players, and each of them has something to play', () => {
  assert.equal(song.tracks.length, 44); const busy = new Set(compile(song).notes.map(n => n.track)); assert.deepEqual(song.tracks.filter(t => !busy.has(t.id)).map(t => t.name), []);
});
test('saved and opened again it sounds the same, and it leaves room for changes in the page\'s memory', () => {
  const packed = JSON.stringify(M.pack(song)); assert.equal(sound(M.prepare(M.checked(JSON.parse(packed)))), sound(song)); const d = dense({ v: 1, f: 5, title: song.title, at: 1, project: packed }); assert.ok(Buffer.byteLength(JSON.stringify(d)) < 150000, `${Buffer.byteLength(JSON.stringify(d))} bytes`);
});
