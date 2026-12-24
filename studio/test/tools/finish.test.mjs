import test from 'node:test';
import assert from 'node:assert/strict';
import { MIDDLES } from '../../src/doctor/ear.js';
import { AIM, RECORD, balance, design, distance, ended, enough, leaving, limited, verdict, widened } from '../../src/doctor/finish.js';
import { loudnessOf, truePeak } from '../../src/doctor/loud.js';
import { finished, remains, unfinished } from '../../src/doctor/mark.js';
import { hunks, mixed } from '../../src/takes/diff.js';
import { build } from '../../src/rack/styles.js';
import { prepare } from '../../src/model.js';

const RATE = 44100, tone = (hz, db, secs = 5, phase = 0) => Float32Array.from({ length: secs * RATE }, (_, i) => 10 ** (db / 20) * Math.sin(2 * Math.PI * hz * i / RATE + phase)), near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, expected ${b}`);
const song = (seed = 7) => { let s = seed; const noise = () => (s = (s * 16807) % 2147483647) / 1073741824 - 1, out = new Float32Array(12 * RATE); let low = 0; for (let i = 0; i < out.length; i++) { const beat = i % 22050 / RATE; low += (noise() - low) * 0.12; out[i] = 1.5 * Math.sin(2 * Math.PI * 55 * beat) * Math.exp(-beat * 9) + low * 0.75 + 0.06 * noise(); } return [out, out.slice()]; };

test('loudness as EBU Tech 3341 has it: a stereo tone of 1 kHz at -23 dBFS is -23 LUFS, and silence does not count', () => {
  const x = tone(1000, -23); near(loudnessOf([x, x], RATE), -23, 0.1, 'tone'); const y = new Float32Array(x.length * 3); y.set(x); near(loudnessOf([y, y], RATE), -23, 0.2, 'with silence'); near(loudnessOf([x.map(v => v / 2), x.map(v => v / 2)], RATE), -29, 0.1, 'half as strong');
});
test('the peak between two samples is found', () => { const x = tone(RATE / 4, 0, 1, Math.PI / 4); near(20 * Math.log10(Math.max(...x)), -3, 0.05, 'samples'); near(truePeak([x]), 0, 0.15, 'true peak'); });
test('the limiter keeps its ceiling, and what is made wider is the same in mono', () => { const x = song(), { sound } = limited(x, 9, -3); assert.ok(20 * Math.log10(sound[0].reduce((m, v) => Math.max(m, Math.abs(v)), 0)) <= -2.99); const [l, r] = widened(x, 0.5); for (let i = 0; i < l.length; i += 997) near((l[i] + r[i]) / 2, x[0][i], 1e-5, 'mono'); });
test('tone: a mix like the average record is left alone, a crooked one is set straight, and what the person has set stays', () => {
  assert.deepEqual(balance(RECORD, RECORD), {}); const dull = RECORD.map((d, k) => d - (MIDDLES[k] > 3000 ? 9 : 0)), s = balance(dull, RECORD); assert.ok(s.high?.[1] > 0 || s.b?.[1] > 0, JSON.stringify(s)); for (const v of Object.values(s)) assert.ok(Math.abs(v[1]) <= AIM.eq); assert.equal(balance(dull, RECORD, { taken: { high: [8000, 1] } }).high, undefined);
});
test('design: louder, under the peak, towards the guide song', () => {
  const whole = song(), x = leaving(whole.map(c => c.map(v => v * 0.3))), d = design(x, whole), was = verdict(x); assert.ok(d.loud > was.loud + 1 && d.peak < -1 && d.less <= AIM.squeeze + 0.3, JSON.stringify({ ...d, was: was.loud })); assert.ok(d.width > 0, 'a mono mix gets some width');
  const bright = Array.from(RECORD, (v, k) => v + (MIDDLES[k] > 2000 ? 6 : 0)), g = design(x, whole, { guide: { bands: bright, loud: -14, wide: null } }); assert.equal(g.goal, -14); assert.ok(g.push < d.push, JSON.stringify([d, g].map(x => ({ ...x, was: 0 })))); assert.ok(distance(d.was.bands, bright) > 0 && (g.strip.high?.[1] ?? 0) + (g.strip.b?.[1] ?? 0) > (d.strip.high?.[1] ?? 0) + (d.strip.b?.[1] ?? 0));
});
test('taking the finish off gives back what was there and keeps what the person has set since', () => {
  const unit = (i, fx, a) => ({ i, fx, a }), was = { vol: 0.9, strip: { low: [100, 2] }, rack: [unit(0, 'studio_reverb', { mix: 0.1 })] }, made = { vol: 0.8, strip: { low: [100, 2], high: [7000, 1] }, rack: [...was.rack, unit(1, 'studio_limit', { push: 4, top: 7 })] }, p = { mix: made, brain: { key: 'x', finish: { made, before: was } } };
  assert.ok(finished(p)); assert.deepEqual(unfinished(p), { mix: was, brain: { key: 'x' } }); assert.deepEqual(unfinished({ mix: made, brain: { finish: { made } } }), {}); const own = { ...p, mix: { ...made, strip: { ...made.strip, high: [9000, -2] } } }; assert.ok(!finished(own)); assert.deepEqual(unfinished(own).mix, { ...was, strip: { low: [100, 2], high: [9000, -2] } });
});
test('some parts of a finish switched off in Take Diff: the mark goes with what is left of it', () => {
  const p = prepare(build({ style: 'house', week: 'oabcdefg' })), made = { vol: 0.9, strip: { high: [7000, 1] }, rack: [{ i: 0, fx: 'studio_limit', a: { push: 4, top: 7, mix: 1 } }] }, q = { ...p, mix: made, brain: { finish: { made, was: {}, now: {} } } }, l = hunks(p, q); assert.ok(l.length >= 2 && l.every(h => h.kind === 'mix'), JSON.stringify(l));
  const some = mixed(p, q, new Set([l.find(h => h.key === 'strip').id])); assert.ok(remains(some)); assert.equal(unfinished(some).mix, undefined); assert.equal(mixed(p, q, new Set(l.map(h => h.id))).brain?.finish, undefined);
});
test('a silent hook decides nothing', () => {
  const loud = song(), n = loud[0].length, x = loud.map(c => { const o = new Float32Array(n * 2); o.set(c); return o; }), places = [{ from: 0, to: n, weight: 8, hook: false }, { from: n, to: 2 * n, weight: 8, hook: true }], a = verdict(x, places), b = verdict(loud, [places[0]]); near(distance(a.bands, b.bands), 0, 0.1, 'bands'); assert.equal(a.range, 0);
});
test('a limiter of the person comes back when the finish is taken off', () => {
  const p = prepare(build({ style: 'house', week: 'oabcdefg' })), own = { i: 0, fx: 'studio_limit', a: { push: 4, top: 9.5, mix: 1 } }, made = { rack: [{ i: 0, fx: 'studio_wide', a: { mix: 0.3 } }, { i: 1, fx: 'studio_limit', a: { push: 6, top: 8, mix: 1 } }] }, later = { i: 2, fx: 'studio_wide', a: { mix: -0.1 } }, q = { ...p, mix: made, brain: { finish: { made, before: { rack: [own] }, was: {}, now: {} } } };
  assert.deepEqual(unfinished(q).mix, { rack: [own] }); assert.deepEqual(unfinished({ ...q, mix: { rack: [...made.rack, later] } }).mix, { rack: [own, later] });
});
test('a song is not made softer than it was, not even one its owner had pressed hard', () => {
  const raw = song().map(c => c.map(v => v * 1.3)), own = { push: 9, top: 8 }, out = x => leaving(x.map(c => c.map(v => v * 0.3))), floor = loudnessOf(out(limited(raw, own.push, own.top).sound), RATE), d = design(out(raw), raw, { own, floor }); assert.ok(d.loud > floor - 0.4 && d.peak < -1, JSON.stringify([floor, d.loud, d.peak, d.less]));
});
test('nothing is lifted where there is enough of it already', () => {
  const muddy = RECORD.map((d, k) => d + (MIDDLES[k] > 230 && MIDDLES[k] < 500 ? 5 : 0) - (MIDDLES[k] > 80 && MIDDLES[k] < 230 ? 7 : 0)); assert.ok(enough(muddy).includes('mud')); const free = balance(muddy, RECORD), s = balance(muddy, RECORD, { against: enough(muddy) }); assert.ok(!(s.a?.[1] > 0 && s.a[0] < 600) && !(s.low?.[1] > 0 && s.low[0] > 100), JSON.stringify({ s, free }));
  const sharp = RECORD.map((d, k) => d + (MIDDLES[k] > 2500 && MIDDLES[k] < 6000 ? 8 : 0) - (MIDDLES[k] > 6000 ? 12 : 0)); assert.ok(enough(sharp).includes('bite')); const t = balance(sharp, RECORD, { against: enough(sharp) }); assert.ok(!(t.high?.[1] > 0 && t.high[0] < 8000) && !(t.b?.[1] > 0 && t.b[0] > 1500), JSON.stringify(t)); assert.deepEqual(enough(RECORD), []);
});
test('the finish never leaves the balance worse than it was, by its own number', () => {
  const quiet = song().map(c => c.map((v, i) => v * 0.05 + (i % 44100 < 9000 ? 0.5 * Math.sin(2 * Math.PI * 48 * i / RATE) * Math.exp(-(i % 44100) / 4000) : 0))), x = leaving(quiet.map(c => c.map(v => v * 0.3))), d = design(x, quiet, { places: [{ from: 0, to: x[0].length, weight: 12, hook: true }] }), y = verdict(ended(x.map(c => c), d.push, d.top).sound), far = b => distance(b, RECORD);
  assert.ok(far(d.bands ?? y.bands) <= far(d.was.bands) + 0.3, `${far(d.was.bands)} > ${far(d.bands ?? y.bands)}, ${JSON.stringify(d.strip)}`);
});
