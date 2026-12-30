import test from 'node:test'; import assert from 'node:assert/strict';
import { evenness, meant, uncrackled } from '../../src/split/meant.js'; import { listen } from '../../src/split/listen.js'; import { keyOfTune } from '../../src/brain/voices.js';

// tunes that belong to everybody, as steps above the tonic and beats
const TUNES = { joy: '4 4 5 7 7 5 4 2 0 0 2 4 4:1.5 2:.5 2:2 4 4 5 7 7 5 4 2 0 0 2 4 2:1.5 0:.5 0:2', twinkle: '0 0 7 7 9 9 7:2 5 5 4 4 2 2 0:2 7 7 5 5 4 4 2:2', grace: '-5 0:2 4:.5 0:.5 4:2 2 0:2 -3 -5:2 -5 0:2 4:.5 0:.5 4:2 2 7:3', auld: '-5 0:1.5 0:.5 0 4 2:1.5 0:.5 2 4 0:1.5 0:.5 4 7 9:3', silent: '7:1.5 9:.5 7 4:3 7:1.5 9:.5 7 4:3 14:2 14 11:3 12:2 12 7:3', scarborough: '0:2 0 7:2 7 2:1.5 3:.5 2 0:3 7 10 12:2 10 7 9 5 7:3' }, ELISE = '7:.5 6:.5 7:.5 6:.5 7:.5 2:.5 5:.5 3:.5 0:1.5 -9:.5 -5:.5 0:.5 2:1.5';
const read = s => s.split(' ').map(w => { const [n, d] = w.split(':'); return { n: +n, d: +(d || 1) }; }), dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647, bell = r => Math.sqrt(-2 * Math.log(r())) * Math.cos(2 * Math.PI * r());
/** as people hum: every note off by itself, all of it sinking or rising a little */
const hummed = (tune, off, drift, r) => { const at = 45 + r() * 12; let t = 0, d = 0; return read(tune).map(o => { d += bell(r) * drift; const len = o.d * 0.45, p = at + o.n + d + bell(r) * off * (len < 0.3 ? 1.4 : 1), note = { at: t, len, p, n: Math.round(p), v: 1, struck: true }; t += o.d * 0.5; return note; }); };
// a hum has no key of its own: the tune counts, wherever it lies
const share = (list, tune) => { const want = read(tune).map(o => o.n); return Math.max(...Array.from({ length: 90 }, (_, k) => list.filter((o, i) => o.n - want[i] === k).length)) / want.length; };
const over = (names, off, drift, how) => { const r = dice(7), l = names.flatMap(n => Array.from({ length: 25 }, () => share(how(hummed(n, off, drift, r)), n))); return l.reduce((a, b) => a + b, 0) / l.length; };

test('somebody who hums a quarter of a step beside the keys gets the tune they meant, more often than by rounding note by note', () => {
  const all = Object.values(TUNES); for (const [off, drift, least, ahead] of [[0.25, 0.06, 0.92, 0.12], [0.35, 0.08, 0.82, 0.1]]) { const now = over(all, off, drift, meant), rounded = over(all, off, drift, l => l); assert.ok(now > least && now > rounded + ahead, `${off}: ${now.toFixed(2)}, rounded ${rounded.toFixed(2)}`); }
});
test('whoever sings evenly is taken at their word, notes outside the scale included', () => {
  const r = dice(3); for (const tune of [ELISE, ...Object.values(TUNES)]) { const l = hummed(tune, 0.05, 0.01, r); assert.ok(evenness(l) > 0.6); assert.equal(meant(l), l); }
});
test('the notes that were meant belong to one key, and it can be named', () => { const r = dice(11); let named = 0; for (let i = 0; i < 20; i++) { const l = meant(hummed(TUNES.joy, 0.3, 0.06, r)); if (keyOfTune(l.map(o => ({ a: o.at, b: o.at + o.len, n: o.p })))) named++; } assert.ok(named >= 17, `${named} of 20`); });
test('a slide into a note is no note of its own, two sung one after the other stay two', () => {
  const note = (at, len, p, struck = false) => ({ at, len, p, n: Math.round(p), v: 1, struck }), l = meant([note(0, 0.5, 60.3, true), note(0.6, 0.2, 61.4, true), note(0.8, 0.6, 62.2), note(1.5, 0.5, 63.6, true), note(2, 0.5, 63.7, true), note(2.7, 0.5, 65.45, true), note(3.3, 0.5, 67.5, true)]); assert.deepEqual(l.map(o => [o.at, +o.len.toFixed(2)]), [[0, 0.5], [0.6, 0.8], [1.5, 0.5], [2, 0.5], [2.7, 0.5], [3.3, 0.5]]);
});
/** a voice: a buzz through two resonances. `weak`: every second beat of the vocal folds so much softer */
const voice = (parts, rate = 16000) => { const n = Math.round(parts.reduce((s, p) => s + p.len, 0) * rate), x = new Float32Array(n); let at = 0; for (const { len, p, weak = 0 } of parts) { const T = rate / (440 * 2 ** ((p - 69) / 12)), end = at + len * rate; for (let k = 0, t = at; t < end - 40; t += T, k++) { const a = k % 2 ? 1 - weak : 1; for (let i = 0; i < 0.02 * rate; i++) { const j = Math.round(t) + i; if (j < n) x[j] += a * 0.3 * Math.exp(-i / (0.004 * rate)) * (Math.sin(2 * Math.PI * 500 * i / rate) + 0.6 * Math.sin(2 * Math.PI * 1500 * i / rate)); } } at = end; } return x; };
test('a voice that crackles does not fall an octave, and a real octave stays one', () => {
  const rate = 16000, x = voice([{ len: 0.5, p: 50 }, { len: 0.4, p: 50, weak: 0.35 }, { len: 0.5, p: 62 }], rate), list = [{ at: 0, len: 0.5, p: 50, n: 50 }, { at: 0.5, len: 0.4, p: 38, n: 38 }, { at: 0.9, len: 0.5, p: 62, n: 62 }]; assert.deepEqual(uncrackled(list, x, rate).map(o => o.n), [50, 50, 62]); assert.deepEqual(uncrackled([list[0], { ...list[1], at: 0.55 }], x, rate).map(o => o.n), [50, 38]);
});
test('through the whole listener: nothing in it speaks of attacks to those who use it', () => { const r = listen(voice([{ len: 0.5, p: 50 }, { len: 0.5, p: 52 }, { len: 0.5, p: 54 }, { len: 0.5, p: 55 }, { len: 0.7, p: 57 }], 44100), null, 44100, 'tune'); assert.ok(r.notes.length >= 4, JSON.stringify(r.notes)); assert.ok(r.notes.every(o => !('struck' in o) && !('sung' in o))); });
