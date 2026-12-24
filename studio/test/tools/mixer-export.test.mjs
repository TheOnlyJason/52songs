import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import * as L from '../../src/mixer/lines.js';
import { addEffect, effectNamed, setStrip } from '../../src/mixer/effects.js';
import { measure } from '../../src/export/loudness.js';
import { mixerOnly } from '../../src/export/leftout.js';
import { midiFile } from '../../src/export/midi.js';
import { sonicPi } from '../../src/export/sonicpi.js';
import { stored, zip, zipBlob } from '../../src/export/zip.js';

const one = M.prepare(JSON.parse(fs.readFileSync(new URL('../../songs/w01.json', import.meta.url)))), near = (a, b, d) => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b}`), sine = (hz, db, secs, rate) => Float32Array.from({ length: secs * rate }, (_, i) => 10 ** (db / 20) * Math.sin(2 * Math.PI * hz * i / rate));
test('loudness as in the test signals of EBU Tech 3341', () => {
  for (const rate of [44100, 48000]) { const at = db => { const x = sine(1000, db, 8, rate); return measure([x, x], rate); }; near(at(-23).lufs, -23, 0.1); near(at(-33).lufs, -33, 0.1); near(at(-23).peak, -23, 0.05); }
  const parts = [[-36, 4], [-23, 12], [-36, 4]].map(([db, s]) => sine(1000, db, s, 48000)), x = new Float32Array(20 * 48000); let at = 0; for (const p of parts) { x.set(p, at); at += p.length; } near(measure([x, x], 48000).lufs, -23, 0.1); assert.equal(measure([new Float32Array(48000)], 48000).lufs, -Infinity);
});
const controls = file => { const b = Buffer.from(file), out = []; for (let i = 0; i < b.length - 2; i++) if ((b[i] & 0xf0) === 0xb0 && (b[i + 1] === 11 || b[i + 1] === 10)) out.push([b[i + 1], b[i + 2]]); return out; };
test('MIDI: volume curves and balance as controllers, and nothing new without them', () => {
  const p = M.setTrack(L.setLine(one, 'bass', [[16, 1], [48, 0]]), 'bass', { pan: -0.5 }), c = controls(midiFile(p)), v = c.filter(k => k[0] === 11).map(k => k[1]); assert.ok(v.length > 40); assert.equal(v[0], 104); assert.equal(v.at(-1), 0); assert.ok(v.slice(0, 40).every((x, i) => !i || x <= v[i - 1])); assert.ok(c.some(k => k[0] === 10 && k[1] === 33 || k[1] === 32));
});
test('what a file cannot hold is said, and an untouched song says nothing', () => {
  assert.deepEqual(mixerOnly(one), []); assert.ok(!/Only in the studio/.test(sonicPi(one))); const p = L.setLine(setStrip(addEffect(one, 'bass', effectNamed('reverb'))[0], 'mix', { comp: 0.4 }), 'drums', [[4, 0.5]]);
  assert.deepEqual(mixerOnly(p), ['Bass: reverb', 'Drums: volume curve or fades', 'Whole mix: compressor']); assert.deepEqual(mixerOnly(p, { notes: true }), ['Bass: reverb', 'Drums: volume curve or fades', 'Whole mix: compressor']); assert.match(sonicPi(p), /# Only in the studio .*: Bass: reverb\n/);
});
test('a zip as a blob is the same archive', async () => { const f = [{ name: 'a.wav', data: Uint8Array.of(1, 2, 3) }, { name: 'ü.txt', data: 'x' }]; assert.deepEqual(new Uint8Array(await zipBlob(f).arrayBuffer()), zip(f)); assert.deepEqual(new Uint8Array(await zipBlob(f.map(x => ({ ...x, data: typeof x.data === 'string' ? x.data : stored(x.data) }))).arrayBuffer()), zip(f)); });
test('nothing is cut off in a file: what goes over is turned down as a whole, what fits stays bit for bit', async () => {
  const { fit } = await import('../../src/export/loudness.js'), a = Float32Array.from([0.2, -0.5, 0.99]), b = Float32Array.from([1.1, 0.55, -0.2]); fit([a]); assert.deepEqual([...a], [...Float32Array.from([0.2, -0.5, 0.99])]); fit([a, b]); assert.ok(Math.abs(b[0] - 0.98) < 1e-6 && Math.abs(a[0] / b[1] - 0.2 / 0.55) < 1e-6);
});
