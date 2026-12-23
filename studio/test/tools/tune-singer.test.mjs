// Pitch correction, measured on an artificial singer whose pitch is known. node --test studio/test/tools/tune-singer.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { sing, line } from './singer.js'; import * as V from '../../src/tune/voice.js'; import * as P from '../../src/tune/plan.js'; import * as M from '../../src/model.js'; import { spectrum, db } from '../../src/dsp.js';
const near = (a, b, d, what = '') => assert.ok(Math.abs(a - b) <= d, `${what} ${a} instead of ${b}`), C = new Set([0, 2, 4, 5, 7, 9, 11]), all = l => new Set(l.keys()), report = (t, s) => t.diagnostic(s);
const take = (low, o, count) => { const s = sing(line(low, count), o), tr = V.track(s.x, s.rate); return { s, tr, ns: V.notes(tr) }; }, sung = (x, rate) => V.track(x, rate);
test('the pitch is found: no octave errors, breath, consonants, vibrato and slides', t => {
  for (const [low, o] of [[43, {}], [52, {}], [60, {}], [69, {}], [74, {}], [55, { breath: 0.15, noise: 0.005 }], [48, { breath: 0.1, noise: 0.01 }], [57, { rate: 48000 }]]) {
    const { s, tr, ns } = take(low, o), off = []; let octave = 0, missed = 0, made = 0, n = 0; tr.f.forEach((f, j) => { const u = (j + 0.5) * V.HOP, w = s.f(u); if (s.notes.some(k => Math.abs(u - k.t) < 0.03 || Math.abs(u - k.t - k.l) < 0.04)) return; if (!w) { if (f) made++; return; } n++; if (!f) missed++; else if (Math.abs(f - w) > 6) octave++; else off.push(Math.abs(f - w) * 100); }); off.sort((a, b) => a - b);
    const mid = off[off.length >> 1], most = off[Math.floor(off.length * 0.95)]; report(t, `from ${low} ${JSON.stringify(o)}: half within ${mid.toFixed(1)} cents, 95 % within ${most.toFixed(1)}, ${ns.length} notes of 12`); assert.equal(octave, 0); assert.ok(missed / n < 0.005 && made < 4 && mid < 3 && most < 10); assert.ok(Math.abs(ns.length - 12) <= 1);
  }
});
test('silence, noise and very short sound do no harm', () => {
  const r = 44100; for (const x of [new Float32Array(r), new Float32Array(10), new Float32Array(1), Float32Array.from({ length: r }, (_, i) => Math.sin(i * i * 12.9898) * 0.2)]) { const tr = V.track(x, r), ns = V.notes(tr); assert.ok(ns.length < 4); const [y] = V.sing([x], r, tr, {}); assert.equal(y.length, x.length); assert.ok(y.every(Number.isFinite)); const [z] = V.sing([x], r, tr, { shift: new Float32Array(tr.f.length).fill(3), map: [[0, 0], [x.length / r, x.length / r * 1.5]] }); assert.ok(z.every(Number.isFinite)); }
});
test('notes are sung where they shall be, and nothing else is touched', t => {
  for (const low of [43, 55, 67]) {
    const { s, tr, ns } = take(low, {}), [same] = V.sing([s.x], s.rate, tr, {}); assert.ok(same.every((v, i) => v === s.x[i]), 'without a change every sample is the same');
    const list = P.fix(ns, C, 0.5), [y] = V.sing([s.x], s.rate, tr, { shift: V.shifts(tr, list) }), now = sung(y, s.rate), off = list.map(n => 100 * (V.centre(now, n.a, n.b) - P.pitch(n))); assert.ok(list.every(n => C.has(((P.pitch(n) % 12) + 12) % 12) || Math.abs(P.pitch(n) - Math.round(P.pitch(n))) > 0)); off.forEach(c => near(c, 0, 3)); report(t, `from ${low}: within ${Math.max(...off.map(Math.abs)).toFixed(1)} cents`);
    const swing = (tk, n) => { let lo = 99, hi = -99, u; for (let j = Math.round((n.a + 0.4) / V.HOP); j < (n.b - 0.1) / V.HOP; j++) { u = tk.f[j]; lo = Math.min(lo, u); hi = Math.max(hi, u); } return (hi - lo) * 100; }, long = list.filter(n => n.b - n.a > 0.7); for (const n of long) near(swing(now, n), swing(tr, n), 10, 'vibrato');
    const robot = P.fix(ns, C, 1), [z] = V.sing([s.x], s.rate, tr, { shift: V.shifts(tr, robot) }), flat = sung(z, s.rate); for (const n of robot.filter(n => n.b - n.a > 0.7)) assert.ok(swing(flat, n) < 25, `held straight: ${swing(flat, n)}`);
    const jump = x => { let m = 0; for (let i = 2; i < x.length; i++) m = Math.max(m, Math.abs(x[i] - 2 * x[i - 1] + x[i - 2])); return m; }; assert.ok(jump(y) < jump(s.x) * 1.3 && jump(z) < jump(s.x) * 1.35, `no clicks: ${jump(s.x)} ${jump(y)} ${jump(z)}`);
  }
});
test('the vowels stay: a voice moved by four semitones is close to one that really sings there', t => {
  const bands = (x, rate) => { const p = spectrum(x, { n: 8192, from: Math.round(0.3 * rate), to: Math.round(1.7 * rate) }), out = []; for (let f = 250; f < 4500; f *= 2 ** (1 / 2)) { let s = 0; for (let k = Math.ceil(f / rate * 8192); k < f * 2 ** (1 / 2) / rate * 8192; k++) s += p[k]; out.push(db(s)); } return out; };
  for (const v of ['a', 'e', 'o']) for (const up of [4, -4]) { const one = n => sing([{ t: 0.1, l: 1.8, n, v }], { dur: 2 }), a = one(52), b = one(52 + up), tr = V.track(a.x, a.rate), ns = V.notes(tr), [y] = V.sing([a.x], a.rate, tr, { shift: V.shifts(tr, P.lift(ns, all(ns), up)) }), [p, q, o] = [bands(y, a.rate), bands(b.x, a.rate), bands(a.x, a.rate)], shift = p.reduce((s, z, i) => s + z - q[i], 0) / p.length, off = Math.sqrt(p.reduce((s, z, i) => s + (z - q[i] - shift) ** 2, 0) / p.length); report(t, `${v} ${up}: ${off.toFixed(1)} dB`); assert.ok(off < 4.5, `${v} ${up}: ${off} dB`); }
});
test('times: longer without another pitch, notes moved to where they shall be', t => {
  const { s, tr, ns } = take(55, {}), dur = s.x.length / s.rate; for (const k of [0.8, 1.25, 1.6]) { const [y] = V.sing([s.x], s.rate, tr, { map: P.mapOf(ns, dur, k).map(q => q), dur: dur * k }); near(y.length / s.rate, dur * k, 0.001); }
  for (const k of [0.8, 1.3]) { const l = P.stretched(ns, k), [y] = V.sing([s.x], s.rate, tr, { map: P.mapOf(l, dur, k) }), now = sung(y, s.rate); l.forEach(n => near(100 * (V.centre(now, P.at(n), P.end(n)) - n.n), 0, 6, 'pitch')); const was = V.notes(now); l.forEach(n => assert.ok(was.some(m => Math.abs(m.a - P.at(n)) < 0.02), `note at ${P.at(n)}`)); }
  const grid = 0.25, l = P.lineUp(ns, x => Math.round(x / grid) * grid, 1), [y] = V.sing([s.x], s.rate, tr, { map: P.mapOf(l, dur) }), now = V.notes(sung(y, s.rate)); let hit = 0; for (const n of now) if (Math.abs(n.a / grid - Math.round(n.a / grid)) * grid < 0.02) hit++; report(t, `${hit} of ${now.length} on the grid`); assert.ok(hit >= now.length - 3); l.forEach((n, i) => i && assert.ok(P.at(n) >= P.end(l[i - 1]) - 1e-3));
});
test('editing: neighbours give way, cut and joined, tuned by a singer who is flat all the way', () => {
  const { tr, ns } = take(55, {}), dur = 9; for (const i of ns.keys()) for (const dt of [-2, -0.05, 0.05, 2]) { const l = P.move(ns, new Set([i]), dt, dur); l.forEach((n, k) => { assert.ok(P.len(n) > 0.055); assert.ok(P.at(n) >= 0); if (k) assert.ok(P.at(n) >= P.end(l[k - 1]) - 2e-4); }); near(P.len(l[i]), P.len(ns[i]), 1e-3); for (const side of 'lr') P.edge(ns, i, side, P.at(ns[i]) + dt, dur).forEach((n, k, q) => { assert.ok(P.len(n) > 0.055); if (k) assert.ok(P.at(n) >= P.end(q[k - 1]) - 2e-4); }); }
  const i = ns.findIndex(n => n.b - n.a > 0.6), two = P.cut(ns, i, (ns[i].a + ns[i].b) / 2, tr); assert.equal(two.length, ns.length + 1); const one = P.join(two, i, tr); assert.deepEqual([one[i].a, one[i].b], [ns[i].a, ns[i].b]); assert.deepEqual(P.unpack(P.pack(P.fix(two, C, 0.8))), P.fix(two, C, 0.8)); assert.ok(P.back(P.fix(P.lift(ns, all(ns), 1), C, 1), all(ns)).every(P.plain));
  const flat = [60, 62, 64, 65, 67, 69, 71, 72].map((n, k) => ({ a: k, b: k + 0.9, n: n - 0.38 + (k % 3 - 1) * 0.08 })); assert.deepEqual(P.fix(flat, C, 0.5).map(P.pitch), [60, 62, 64, 65, 67, 69, 71, 72]);
});
test('in the song: another sound in its place, blocks go with a new length, and back', () => {
  let [p, track, clip] = M.addAudio(M.prepare(M.unpack(JSON.parse(fs.readFileSync(new URL('../../songs/w01.json', import.meta.url))))), { src: 'own:aa', dur: 6, channels: 1, name: 'Verse', t: 16 }); const c = q => q.clips.find(k => k.id === clip), of = { src: 'own:aa', dur: 6, notes: [[0, 1, 60, 61]] };
  const a = P.swap(p, 'own:aa', { src: 'own:bb', dur: 6 }, of); M.checked(M.pack(a)); assert.ok(M.used(a).has('own:bb') && !M.used(a).has('own:aa') && M.roots(a).has('own:aa')); assert.equal(c(a).len, c(p).len); const b = P.swap(a, 'own:bb', { src: 'own:cc', dur: 9 }, { ...of, k: 1.5 }); near(c(b).len, c(p).len * 1.5, 1e-3); assert.equal(c(b).t, 16); assert.equal(Object.keys(b.samples).length, Object.keys(p.samples).length);
  const z = P.swap(b, 'own:cc', { src: 'own:aa', dur: 6 }, null); near(c(z).len, c(p).len, 1e-3); assert.ok(M.used(z).has('own:aa') && !M.roots(z).size); assert.ok(track);
});
