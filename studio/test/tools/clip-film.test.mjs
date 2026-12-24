import test from 'node:test'; import assert from 'node:assert/strict';
import { LINE_RATE as R, elsewhere, lineUp } from '../../src/clip/line-up.js';
const dice = s => () => { s |= 0; s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** a beat with a bass and a tune that never repeats exactly, `secs` long */
export function music(secs, r, bpm = 120) {
  const x = new Float32Array(secs * R), step = 60 / bpm / 2; for (let k = 0; k * step < secs; k++) { const at = Math.round(k * step * R), hit = (len, f) => { for (let i = 0; i < len * R && at + i < x.length; i++) x[at + i] += f(i / R); }; if (k % 4 === 0) hit(0.15, t => Math.sin(2 * Math.PI * (50 + 80 * Math.exp(-t * 40)) * t) * Math.exp(-t * 20)); if (k % 4 === 2) hit(0.1, t => (r() * 2 - 1) * Math.exp(-t * 35) * 0.6); if (r() < 0.75) { const f = 220 * 2 ** ([0, 3, 5, 7, 10, 12][Math.floor(r() * 6)] / 12); hit(step * 0.9, t => (((t * f) % 1) - 0.5) * 0.4 * Math.exp(-t * 4)); } } return x;
}
/** as a phone hears it: small loudspeaker, room, somebody singing as loud as the song, noise */
function filmed(clip, begin, rounds, r) {
  const n = clip.length, len = Math.round(begin * R + n * rounds + R * 0.7), y = new Float32Array(len); let hp = 0, was = 0, power = 0; const at = Math.round(begin * R); for (let i = at; i < len; i++) { const v = clip[(i - at) % n]; hp = 0.87 * (hp + v - was); was = v; y[i] = hp; } for (const [d, g] of [[211, 0.4], [557, 0.3], [1201, 0.25], [2503, 0.15]]) for (let i = len - 1; i >= d; i--) y[i] += y[i - d] * g; for (const v of y) power += v * v; const rms = Math.sqrt(power / len);
  for (let k = 0; k * 0.45 * R < len; k++) { const f = [220, 247, 262, 294, 330][Math.floor(r() * 5)], a = Math.floor(k * 0.45 * R), m = 0.4 * R; for (let i = 0; i < m && a + i < len; i++) { let v = 0; for (let h = 1; h < 6; h++) v += Math.sin(2 * Math.PI * f * h * i / R) / h; y[a + i] += v * Math.sin(Math.PI * i / m) * rms * 1.2; } } for (let i = 0; i < len; i++) y[i] += (r() * 2 - 1) * rms * 0.6; return y;
}
test('a film shot in a room is lined up within one picture', () => {
  const r = dice(7); let good = 0; const off = []; for (let k = 0; k < 10; k++) { const clip = music(16 + k, r, 90 + 9 * k), begin = r() * 6, film = filmed(clip, begin, 1 + (k % 3) * 0.6, r), f = lineUp(clip, film), n = clip.length / R, d = f.at - begin, e = (d - Math.round(d / n) * n) * 1000; off.push(Math.round(e)); if (Math.abs(e) <= 33 && f.sure >= 1 && f.whole) good++; } assert.ok(good >= 9, `${good} of 10: ${off}`);
});
test('begun in the middle: the round that is there completely', () => { const r = dice(3), clip = music(15, r), n = clip.length, twice = new Float32Array(n * 2.8); for (let i = 0; i < twice.length; i++) twice[i] = clip[(i + Math.round(n * 0.4)) % n]; const f = lineUp(clip, filmed(twice, 0, 1, r)); assert.ok(f.whole); assert.ok(Math.abs(f.at - 9) < 0.034 || Math.abs(f.at - 24) < 0.034, `${f.at}`); });
test('another song, or silence: it says that it is not sure', () => { const r = dice(5); for (let k = 0; k < 4; k++) { const f = lineUp(music(16, r, 100), filmed(music(20, r, 100), 1, 1, r)); assert.ok(f.sure < 1, `${f.sure}`); } assert.ok(lineUp(music(16, r), new Float32Array(R * 20)).sure < 1); });

test('a film of another part of the same song, at the same tempo, is told from one of the clip', async () => {
  const r = dice(11); for (const bpm of [80, 108, 136]) { const song = music(90, r, bpm), clip = song.slice(40 * R, 60 * R), of = (x, asked = () => Promise.resolve(song)) => elsewhere(clip, asked, x); const right = await of(filmed(clip, 1.3, 1.2, r), () => assert.fail('the whole song is not needed')); assert.ok(right.here && !right.other);
    const wrong = await of(filmed(song.slice(65 * R, 88 * R), 0.8, 1, r)); assert.ok(wrong.other && !wrong.here && Math.abs(wrong.begins - 64.2) < 0.1, JSON.stringify(wrong)); const none = await of(filmed(music(25, r, bpm), 1, 1, r)); assert.ok(!none.here && !none.other, JSON.stringify(none)); } assert.equal(await elsewhere(music(16, r), null, new Float32Array(R)), null);
});
