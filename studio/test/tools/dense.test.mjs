import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { DENSE, dense, full, handOver, handedOver, loose, small } from '../../src/dense.js';

const songs = fs.readdirSync(new URL('../../songs/', import.meta.url)).filter(f => /^w\d+\.json$/.test(f)).map(f => fs.readFileSync(new URL(`../../songs/${f}`, import.meta.url), 'utf8')); let seed = 7; const chance = n => (seed = seed * 48271 % 2147483647) % n;
const text = (n, letters) => Array.from({ length: n }, () => letters[chance(letters.length)]).join('');
test('what was packed comes back letter by letter', () => {
  const wide = Array.from({ length: 256 }, (_, i) => String.fromCodePoint(32 + i * 7)); for (const s of [...songs, 'a', 'aaa', 'abababababab', 'a'.repeat(9000), 'ünï çödé 🎻🥁 ♭♯', '"\\\n\t{}[]', ...[1, 2, 3, 26].map(k => text(40000, [...'abcdefghijklmnopqrstuvwxyz'].slice(0, k))), text(400000, wide)]) assert.ok(full(small(s)) === s, `${s.slice(0, 30)} (${s.length})`);
  for (let n = 1; n < 1500; n++) { const s = text(n, wide); assert.equal(full(small(s)), s, `${n} letters`); }
});
test('a long song needs less than half the room, a short one goes as it is', () => {
  const long = { v: 1, f: 5, title: 'x', at: 3, project: songs.join('') }; while (long.project.length <= 150000) long.project += songs[0]; const d = dense(long); assert.ok(d.project.length < long.project.length / 2, `${d.project.length} of ${long.project.length}`); assert.equal(d.f, DENSE); assert.deepEqual({ ...loose(d), f: 5 }, long); assert.equal(dense({ ...long, f: 9 }).f, 9, 'a page that does not know its fields must not think that it does');
  for (const d of [{ v: 1, f: 5, project: '{"a":1}' }, { v: 1, f: 5, project: '' }, { v: 1 }]) { assert.equal(dense(d), d); assert.equal(loose(d), d); } for (const d of [null, undefined]) assert.equal(loose(d), d);
});
test('what cannot be unpacked stays as it is, to be kept', () => { for (const project of ['lzw:%%%', 'lzw:////////////']) { const d = { v: 1, f: DENSE, project }; assert.equal(loose(d), d); } });
test('a page hands a long song over packed, a short one as it is', () => { const short = JSON.parse(songs[0]), long = { ...short, more: 'xyz'.repeat(90000) }; assert.equal(handOver(short), short); assert.equal(handedOver(short), short); assert.equal(handedOver(null), null); assert.equal(typeof handOver(long), 'string'); assert.deepEqual(handedOver(handOver(long)), long); });
