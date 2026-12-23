// node --test studio/test/tools/split.test.mjs   Stem separation without a browser: the transform, tempo, first bar and key of made-up sound, where the parts go
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { FFT } from '../../src/split/core.js'; import { find } from '../../src/split/find.js'; import { RANGES, follow, notes } from '../../src/split/notes.js'; import { noted, onGrid, placed, recorded } from '../../src/split/place.js'; import { addAudio, checked, index, setClips } from '../../src/model.js';
const RATE = 44100, project = () => JSON.parse(fs.readFileSync(new URL('../../songs/w01.json', import.meta.url), 'utf8'));

/** a made-up song: a kick on every beat, hats between, a chord and its bass note for every bar; `lead` seconds of silence before it */
function made({ bpm, bars, per = 4, lead = 0, chords }) {
  const beat = 60 / bpm, n = Math.round((lead + bars * per * beat + 0.5) * RATE), drums = new Int16Array(2 * n), other = new Int16Array(2 * n), add = (x, at, secs, f) => { const a = Math.round(at * RATE); for (let i = 0; i < secs * RATE && a + i < n; i++) { const v = f(i / RATE) * 32767; x[2 * (a + i)] += v; x[2 * (a + i) + 1] += v; } }; let seed = 7; const noise = () => (seed = seed * 16807 % 2147483647) / 1073741823.5 - 1;
  for (let b = 0; b < bars * per; b++) { const t = lead + b * beat; add(drums, t, 0.15, s => 0.5 * Math.exp(-s * 30) * Math.cos(2 * Math.PI * 60 * s)); add(drums, t + beat / 2, 0.03, s => 0.1 * Math.exp(-s * 150) * noise()); if (b % per === 0) for (const [k, m] of chords[b / per % chords.length].entries()) add(other, t, per * beat * 0.95, s => (k ? 0.06 : 0.15) * Math.min(s * 200, 1) * Math.exp(-s) * (Math.sin(2 * Math.PI * 440 * 2 ** ((m - 69) / 12) * s) + 0.4 * Math.sin(4 * Math.PI * 440 * 2 ** ((m - 69) / 12) * s))); }
  return { drums, other };
}
const C = [[36, 60, 64, 67], [45, 60, 64, 69], [41, 60, 65, 69], [43, 59, 62, 67]];

test('the transform: there and back', () => { const f = new FFT(256), re = Float64Array.from({ length: 256 }, (_, i) => Math.cos(2 * Math.PI * 5 * i / 256)), im = new Float64Array(256); f.go(re, im); assert.ok(Math.abs(re[5] - 128) < 1e-9 && Math.abs(re[251] - 128) < 1e-9 && Math.abs(re[6]) < 1e-9); });
test('tempo, first bar and key', () => {
  for (const [bpm, lead] of [[92, 0], [117.4, 1.234], [150, 0.4]]) { const r = find(made({ bpm, bars: 12, lead, chords: C })); assert.ok(Math.abs(r.tempo.bpm - bpm) < 0.06, `${r.tempo.bpm} for ${bpm}`); assert.ok(Math.abs(r.bar - lead) < 0.012, `first bar ${r.bar} for ${lead}`); assert.equal(r.key.key, 'C major'); assert.ok(r.tempo.steady > 0.9); }
  assert.equal(find(made({ bpm: 90, bars: 10, chords: C }), { like: 180 }).tempo.bpm, 180);   // the tempo of the open song, when it fits as well
});
test('a tempo that moves is noticed', () => {
  const a = made({ bpm: 100, bars: 6, chords: C }), b = made({ bpm: 104, bars: 6, chords: C }), c = made({ bpm: 98, bars: 6, chords: C }), join = k => { const x = new Int16Array(a[k].length + b[k].length + c[k].length); x.set(a[k]); x.set(b[k], a[k].length); x.set(c[k], a[k].length + b[k].length); return x; }; assert.ok(find({ drums: join('drums'), other: join('other') }).tempo.steady < 0.5);
});
test('silence and very short sound: nothing is claimed', () => { for (const n of [RATE, 10 * RATE]) { const r = find({ other: new Int16Array(2 * n) }); assert.equal(r.tempo, null); assert.equal(r.key, null); } });
test('the first bar lies on a bar line; no sound is cut off', () => {
  const o = { bar: 3, bpm: 120, per: 4 }; assert.equal(onGrid({ ...o, first: 0 }), 8); assert.equal(onGrid({ ...o, first: 1 }), 6); assert.equal(onGrid({ ...o, bar: 1, first: 1, start: 1 }), -2); assert.equal(onGrid({ ...o, bar: 1, first: 1, start: 0 }), 2);
});
test('parts in the song', () => {
  const p = project(), src = `own:${'a'.repeat(32)}`, parts = [{ part: 'drums', src }, { part: 'bass', src: `own:${'b'.repeat(32)}` }], dur = 20, all = dur * p.bpm / 60;
  let [q, ids, tracks] = placed(p, { parts, dur, title: 'Demo', scale: 0.5, at: -2 }); let i = index(q); for (const id of ids) { const c = i.clips.get(id); assert.equal(c.t, 0); assert.equal(c.off, 2); assert.equal(c.g, 2); assert.ok(Math.abs(c.len - (all - 2)) < 0.01); } assert.equal(tracks.length, 2); assert.equal(recorded(q), 40); assert.deepEqual(checked(q).clips.length, q.clips.length); assert.equal(recorded(p), 0);
  let id; [q, , id] = addAudio(p, { src, dur, name: 'Take', t: 6 }); q = setClips(q, id, { off: 4, len: 8, g: 0.8 }); [q, ids] = placed(q, { parts, dur, title: 'Take', under: id }); i = index(q); for (const x of ids) { const c = i.clips.get(x); assert.deepEqual([c.t, c.off, c.len, c.g], [6, 4, 8, 0.8]); } assert.equal(i.clips.get(id).mute, true); assert.ok(ids.every(x => !i.clips.get(x).mute)); assert.ok(checked(q).clips.find(c => c.id === id).mute);
  assert.equal(recorded({ ...q, tracks: q.tracks.slice(0, p.tracks.length) }), 0);   // recordings of instruments that are gone need no room
});
test('a bass line and a melody as notes', () => {
  for (const [range, line] of [['bass', [28, 28, 40, 35, 33, 33, 45, 38]], ['melody', [60, 64, 67, 67, 72, 71, 55, 76]]]) for (const cents of [0, 0.3]) {
    const step = 0.25, n = Math.round((line.length * step + 0.3) * RATE), x = new Float32Array(n); line.forEach((m, k) => { const a = Math.round((0.1 + k * step) * RATE), f = 440 * 2 ** ((m + cents - 69) / 12); for (let i = 0; i < 0.22 * RATE; i++) { const s = i / RATE, e = Math.min(s * 200, 1) * Math.min((0.22 - s) * 60, 1) * 0.3 * Math.exp(-s * 2); for (let h = 1; h < 6; h++) x[a + i] += e / h * Math.sin(2 * Math.PI * f * h * s); } });
    const r = notes(follow(i => x[i], n, RANGES[range])); assert.deepEqual(r.notes.map(o => o.n), line, `${range} ${cents}`); r.notes.forEach((o, k) => assert.ok(Math.abs(o.at - 0.1 - k * step) < 0.03, `${range}: note ${k} at ${o.at}`)); assert.ok(Math.abs(r.off - cents) < 0.05);
  }
  assert.deepEqual(notes(follow(() => 0, RATE, RANGES.bass)).notes, []); let seed = 3; assert.ok(notes(follow(() => (seed = seed * 16807 % 2147483647) / 2147483647 - 0.5, 2 * RATE, RANGES.melody)).notes.length < 3);
});
test('heard notes lie where the recording lies', () => {
  const p = project(), k = 60 / p.bpm, sound = q => [{ ...q, tracks: [...q.tracks, { ...q.tracks.find(t => t.kind === 'notes'), id: 'new', name: 'New' }] }, 'new'], heard = [0, 1, 4, 9].map(b => ({ at: b * k, len: k / 2, n: 40, v: 1 }));
  let [q, id, n] = noted(p, { heard, name: 'Bass', at: 9, sound }), c = index(q).clips.get(id), pat = index(q).pats.get(c.p); assert.equal(n, 4); assert.equal(c.t, 8); assert.equal(c.len, 12); assert.deepEqual(pat.notes.map(m => c.t + m.t), [9, 10, 13, 18]); assert.ok(checked(q).clips.some(x => x.id === id));
  [q, id, n] = noted(p, { heard, name: 'Bass', at: 9, from: 10, to: 14, sound }); c = index(q).clips.get(id); assert.deepEqual(index(q).pats.get(c.p).notes.map(m => c.t + m.t), [10, 13]); assert.deepEqual(noted(p, { heard: [], name: 'x', at: 0, sound }), [p, null, 0]);
});
