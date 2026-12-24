// Live Jam: what is heard of a guitar and a voice, made up in jam-sounds.mjs, and what the band makes of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Hearing } from '../../src/jam/hearing.js';
import { Apart, Leak, Mic, echo } from '../../src/jam/mic.js';
import { Jam } from '../../src/jam/jam.js';
import { RATE, blank, hum, pluck } from './jam-sounds.mjs';
import { RIFFS, dice } from './jam-players.mjs';
const LINE = [57, 60, 62, 64, 62, 60, 57, 55, 57, 60, 64, 67, 69, 67, 64, 62], mid = l => [...l].sort((a, b) => a - b)[l.length >> 1];
const hear = x => { const got = [], h = new Hearing(RATE, { down: (t, n, v, now) => got.push({ t, n, now }), up() {} }); for (let i = 0; i + 256 <= x.length; i += 256) h.push(x.subarray(i, i + 256), i / RATE); return got; };
const score = (got, want) => { const used = new Set(), err = [], late = []; for (const [t, n] of want) { const i = got.findIndex((g, i) => !used.has(i) && g.n === n && Math.abs(g.t - t) < 0.07); if (i >= 0) { used.add(i); err.push(Math.abs(got[i].t - t)); late.push(got[i].now - t); } } return { hit: used.size, extra: got.length - used.size, err: mid(err) * 1000, late: mid(late) * 1000 }; };
const picked = (up, gap, len) => { const w = LINE.map((n, i) => [0.5 + i * gap, n + up, len]), x = blank(1.5 + 16 * gap); w.forEach(([t, n, l], i) => pluck(x, t, n, l, 0.4 + 0.2 * (i % 3 === 0), i + 1)); return [x, w]; }, sung = (up, gap, len, o) => { const w = LINE.map((n, i) => [0.5 + i * gap, n + up, len, 0.4]), x = blank(1.5 + 16 * gap); hum(x, w, o); return [x, w]; };

test('one note at a time: guitar, voice, whistling', t => {
  for (const [name, [x, w], least = 16, more = 0] of [['guitar', picked(0, 0.33, 0.3)], ['low strings', picked(-17, 0.33, 0.3)], ['high strings', picked(12, 0.33, 0.3)], ['fast', picked(0, 0.14, 0.13)], ['humming', sung(0, 0.4, 0.3)], ['in one breath', sung(0, 0.4, 0.4)], ['low voice', sung(-12, 0.4, 0.33), 14, 2], ['vibrato', sung(0, 0.5, 0.42, { vibrato: 0.5 }), 14, 4], ['whistling', sung(12, 0.4, 0.3, { open: 0.05 })]]) { const s = score(hear(x), w); t.diagnostic(`${name}: ${s.hit} of 16, ${s.extra} too many, ${s.err.toFixed(0)} ms off, known after ${s.late.toFixed(0)} ms`); assert.ok(s.hit >= least && s.extra <= more && s.err < 25 && s.late < 115, name); }
});
test('strummed chords', t => {
  const CH = { Am: [45, 52, 57, 60, 64], F: [41, 48, 53, 57, 60, 65], C: [48, 52, 55, 60, 64], G: [43, 47, 50, 55, 59, 67], Em: [40, 47, 52, 55, 59, 64], Dm: [50, 57, 62, 65] }, names = ['Am', 'F', 'C', 'G', 'Em', 'Dm', 'Am', 'G'], x = blank(8.5); names.forEach((c, i) => CH[c].forEach((n, j) => pluck(x, 0.5 + i + j * 0.008, n, 0.95, 0.22, i * 9 + j))); const g = hear(x); let low = 0;
  names.forEach((c, i) => { const l = g.filter(a => Math.abs(a.t - 0.5 - i) < 0.1).map(a => a.n), pcs = new Set(CH[c].map(n => n % 12)); assert.ok(l.every(n => pcs.has(n % 12)), `${c}: ${l}`); assert.equal(new Set(l.map(n => n % 12)).size, 3, c); if (Math.min(...l) % 12 === CH[c][0] % 12) low++; }); t.diagnostic(`the lowest note is right in ${low} of 8`); assert.ok(low >= 7);
});
test('hiss alone is nothing', () => assert.equal(hear(blank(6, 0.004)).length, 0));
test('the loudspeaker in the microphone', () => {
  const l = new Leak(); for (let t = 0; t < 6; t += 0.01) l.add(t, t < 3 ? -12 : -30 + 3 * Math.sin(t * 20), -15 + 3 * Math.sin(t * 20)); assert.ok(Math.abs(l.gain + 15) < 1.5, `${l.gain}`); assert.ok(l.covers(-29) && !l.covers(-15));
  const band = [{ who: 'keys', t: 1, d: 0.5, n: 57 }, { who: 'drums', t: 1, d: 0.1, n: 60 }]; assert.ok(echo({ t: 1.05, n: 57, one: true }, band) && echo({ t: 1.05, n: 76, one: true }, band) && echo({ t: 1.05, n: 60, one: false }, band)); assert.ok(!echo({ t: 1.05, n: 60, one: true }, band));
});
test('the band finds beat, bar and key of a guitar and of a voice', t => {
  const P = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], p = 60 / 96, secs = 18; for (const [name, how] of [['minorWalk', 'guitar'], ['shuffle', 'guitar'], ['chordsPop', 'guitar'], ['waltz', 'guitar'], ['minorWalk', 'hum'], ['longLine', 'hum'], ['quarters', 'hum']]) {
    const R = RIFFS[name], r = dice(4), x = blank(secs + 1), ev = []; for (let k = 0; k * R.len * p < secs; k++) for (const [b, ns, l] of R.notes) { const at = 0.4 + (b + k * R.len) * p + (r() - 0.5) * 0.03; if (at < secs - 1) for (const q of [ns].flat()) ev.push([at, q, l * p * 0.92, [ns].flat().length > 1 ? 0.2 : 0.4]); } ev.sort((a, b) => a[0] - b[0]); if (how === 'hum') hum(x, ev); else ev.forEach((e, i) => pluck(x, ...e, i + 1));
    const j = new Jam({ seed: 2 }), h = new Hearing(RATE, { down: (t, n, v) => j.down(t, n, v), up: (t, n) => j.up(t, n) }), hats = []; for (let i = 0; i + 1024 <= x.length; i += 1024) { h.push(x.subarray(i, i + 1024), i / RATE); const now = (i + 1024) / RATE + 0.02; hats.push(...j.plan(now + 0.12, now).filter(e => e.who === 'drums' && e.t > 11)); }
    const off = mid(hats.map(e => { const b = (e.t - 0.4) / p; return Math.abs(b - Math.round(b * 2) / 2) * p; })) * 1000, key = j.key && `${P[j.key.tonic]} ${j.key.mode}`; t.diagnostic(`${name}, ${how}: ${(60 / j.clock.p).toFixed(1)} BPM, ${j.bar} beats, ${key}, ${off.toFixed(0)} ms`); assert.ok(Math.abs(60 / j.clock.p - 96) < 2 && j.bar === R.bar && key === R.key, `${name} ${how}`); if (name !== 'shuffle') assert.ok(off < (how === 'hum' ? 30 : 12), `${name} ${how} ${off}`);
  }
});
test('claps in a room are not chords, and a chord is right while the last one still rings', t => {
  for (const long of [0.03, 0.06, 0.15]) { const x = blank(12); for (let i = 0; i < 16; i++) { const r = dice(i + 3); let s = 0; for (let j = 0, at = Math.round((0.5 + i * 0.65) * RATE); j < RATE / 2; j++) { s += 0.6 * ((r() - 0.5) * 2 - s); x[at + j] += 0.5 * s * Math.exp(-j / RATE / long); } } assert.equal(hear(x).length, 0, `${long}`); }
  const CH = [[45, 52, 57, 60, 64], [41, 48, 53, 57, 60, 65], [48, 52, 55, 60, 64], [43, 47, 50, 55, 59, 67], [40, 47, 52, 55, 59, 64]]; let bad = 0, all = 0; for (let k = 0; k < 8; k++) { const x = blank(6); CH.forEach((c, i) => c.forEach((n, j) => pluck(x, 0.5 + k * 0.021 + i + j * 0.008, n, 1.2, 0.22, i * 9 + j))); const g = hear(x); CH.forEach((c, i) => { all++; if (g.some(a => Math.abs(a.t - 0.5 - k * 0.021 - i) < 0.1 && !c.some(n => (n - a.n) % 12 === 0))) bad++; }); } t.diagnostic(`${bad} of ${all} chords over a ringing one have a wrong note`); assert.ok(bad <= 0.2 * all);
});
test('the speaker is turned up: the band is recognised again after three of its notes', () => {
  const band = [57, 60, 64, 67, 69].map((n, i) => ({ who: 'keys', n, t: 1 + i, d: 0.5 })), got = [], mic = new Mic({ band: () => band, onDown: (t, n) => got.push(n), onUp() {} }); Object.assign(mic, { leak: new Leak(), passed: new Set(), room: null }); mic.leak.gain = -30; for (const e of band) { mic.leak.out = [[e.t, -15]]; mic.heard(e.t + 0.01, e.n, 0.8, -36, true); } assert.deepEqual(got, [57, 60]); mic.heard(5.5, 61, 0.8, -36, true); assert.deepEqual(got, [57, 60, 61]);
});
test('the two clocks after dropped sound: right again within a third of a second', () => { const a = new Apart(), r = dice(3); let last = 0; for (let t = 0; t < 4; t += 0.0107) { const true_ = t < 2 ? 0.5 : 0.528, got = a.add(t, true_ + r() * 0.01 + (r() < 0.1 ? 0.03 : 0)); if (Math.abs(got - true_) > 0.004 && t > 0.3) last = t; } assert.ok(last < 2.32, `${last}`); });
