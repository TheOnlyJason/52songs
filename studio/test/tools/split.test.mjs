import { line, sing } from './singer.js'; import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { FFT } from '../../src/split/core.js'; import { find } from '../../src/split/find.js'; import { RANGES, follow, notes } from '../../src/split/notes.js'; import { hits } from '../../src/split/beats.js'; import { listen } from '../../src/split/listen.js'; import { onGrid as straight } from '../../src/split/to-notes.js'; import { sectionsOf } from '../../src/split/sections.js'; import { parseKey } from '../../src/theory.js'; import { noted, onGrid, placed, recorded, remix, skipFor } from '../../src/split/place.js'; import { addAudio, checked, index, setClips, setTrack } from '../../src/model.js';
const RATE = 44100, project = () => JSON.parse(fs.readFileSync(new URL('../../songs/w01.json', import.meta.url), 'utf8'));

function made({ bpm, bars, per = 4, lead = 0, chords }) {
  const beat = 60 / bpm, n = Math.round((lead + bars * per * beat + 0.5) * RATE), drums = new Int16Array(2 * n), other = new Int16Array(2 * n), add = (x, at, secs, f) => { const a = Math.round(at * RATE); for (let i = 0; i < secs * RATE && a + i < n; i++) { const v = f(i / RATE) * 32767; x[2 * (a + i)] += v; x[2 * (a + i) + 1] += v; } }; let seed = 7; const noise = () => (seed = seed * 16807 % 2147483647) / 1073741823.5 - 1;
  for (let b = 0; b < bars * per; b++) { const t = lead + b * beat; add(drums, t, 0.15, s => 0.5 * Math.exp(-s * 30) * Math.cos(2 * Math.PI * 60 * s)); add(drums, t + beat / 2, 0.03, s => 0.1 * Math.exp(-s * 150) * noise()); if (b % per === 0) for (const [k, m] of chords[b / per % chords.length].entries()) add(other, t, per * beat * 0.95, s => (k ? 0.06 : 0.15) * Math.min(s * 200, 1) * Math.exp(-s) * (Math.sin(2 * Math.PI * 440 * 2 ** ((m - 69) / 12) * s) + 0.4 * Math.sin(4 * Math.PI * 440 * 2 ** ((m - 69) / 12) * s))); }
  return { drums, other };
}
const C = [[36, 60, 64, 67], [45, 60, 64, 69], [41, 60, 65, 69], [43, 59, 62, 67]];

test('the transform: there and back', () => { const f = new FFT(256), re = Float64Array.from({ length: 256 }, (_, i) => Math.cos(2 * Math.PI * 5 * i / 256)), im = new Float64Array(256); f.go(re, im); assert.ok(Math.abs(re[5] - 128) < 1e-9 && Math.abs(re[251] - 128) < 1e-9 && Math.abs(re[6]) < 1e-9); });
test('tempo, first bar and key', () => {
  for (const [bpm, lead] of [[92, 0], [117.4, 1.234], [150, 0.4]]) { const r = find(made({ bpm, bars: 12, lead, chords: C })); assert.ok(Math.abs(r.tempo.bpm - bpm) < 0.06, `${r.tempo.bpm} for ${bpm}`); assert.ok(Math.abs(r.bar - lead) < 0.012, `first bar ${r.bar} for ${lead}`); assert.equal(r.key.key, 'C major'); assert.ok(r.tempo.steady > 0.9); }
  assert.equal(find(made({ bpm: 90, bars: 10, chords: C }), { like: 180 }).tempo.bpm, 180);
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
  const p = project(), sound = q => [{ ...q, tracks: [...q.tracks, { ...q.tracks.find(t => t.kind === 'notes'), id: 'new', name: 'New' }] }, 'new'], notes = [9, 10, 13, 18].map(t => ({ t, l: 0.5, n: 40, v: 1 }));
  let [q, id, n] = noted(p, { notes, name: 'Bass', sound }), c = index(q).clips.get(id), pat = index(q).pats.get(c.p); assert.equal(n, 4); assert.equal(c.t, 8); assert.equal(c.len, 12); assert.deepEqual(pat.notes.map(m => c.t + m.t), [9, 10, 13, 18]); assert.ok(checked(q).clips.some(x => x.id === id));
  [q, id, n] = noted(p, { notes, name: 'Bass', from: 10, to: 14, sound }); c = index(q).clips.get(id); assert.deepEqual(index(q).pats.get(c.p).notes.map(m => c.t + m.t), [10, 13]); assert.deepEqual(noted(p, { name: 'x', sound }), [p, null, 0]);
  [q, id] = noted(p, { hits: [{ t: 0, drum: 'kick', v: 1 }, { t: 1, drum: 'snare', v: 1 }, { t: 1, drum: 'hat', v: 0.5 }], name: 'Beat', sound }); assert.deepEqual(index(q).pats.get(index(q).clips.get(id).p).notes.map(m => [m.t, m.x || 0]), [[0, 0], [1, 1], [1, 2]]);
});
test('a beat: kick and hat told apart, and taken for a beat', () => {
  const { drums } = made({ bpm: 100, bars: 4, chords: C }), n = drums.length / 2, x = i => drums[2 * i] / 32768, l = hits(x, n), of = d => l.filter(h => h.drum === d).map(h => h.at / 0.3); assert.equal(of('kick').length, 16); assert.ok(of('hat').filter(b => Math.abs(b % 2 - 1) < 0.1).length >= 15); assert.equal(listen(Float32Array.from({ length: n }, (_, i) => x(i)), null, RATE).kind, 'drums');
});
test('hummed late and beside the key: on the grid, in the key', () => {
  const heard = { notes: [0, 1, 2, 3, 4].map((k, i) => ({ at: 0.06 + k * 0.5 + [0.01, -0.01, 0.02, 0, -0.02][i], len: 0.4, n: [60, 62, 63, 65, 67][i], p: [60.1, 62, 63.4, 65, 67][i], v: 1 })), hits: [] }, r = straight(heard, { bpm: 120, at: 4, step: 0.5, key: parseKey('C major') }); assert.deepEqual(r.notes.map(o => o.t), [4, 5, 6, 7, 8]); assert.deepEqual(r.notes.map(o => o.n), [60, 62, 64, 65, 67]); assert.equal(r.notes[0].l, 1); assert.ok(Math.abs(r.notes[1].raw - 5.1) < 1e-6); assert.ok(Math.abs(r.late - 0.12) < 0.02);
  const fast = straight({ notes: [0, 0.03, 0.06, 0.25].map(at => ({ at, len: 0.03, n: 60, v: 1 })), hits: [{ at: 0, drum: 'hat', v: 1 }, { at: 0.05, drum: 'hat', v: 1 }, { at: 0, drum: 'kick', v: 1 }] }, { bpm: 60, step: 0.25 }); assert.equal(new Set(fast.notes.map(o => o.t)).size, 4); assert.ok(fast.notes.every((o, i) => !i || o.t > fast.notes[i - 1].t && fast.notes[i - 1].t + fast.notes[i - 1].l <= o.t + 1e-6)); assert.deepEqual(fast.hits.map(o => o.t), [0, 0.125, 0]);
});
test('a remix project: parts, tempo, key, sections', () => {
  const quiet = made({ bpm: 120, bars: 8, chords: C }), loud = made({ bpm: 120, bars: 8, chords: [[43, 62, 67, 71], [40, 59, 64, 67]] }), size = 8 * 4 * 0.5 * RATE * 2, join = k => { const x = new Int16Array(size * 4); [[quiet, k === 'drums' ? 0 : 0.4], [loud, 1.6], [quiet, k === 'drums' ? 0 : 0.4], [loud, 1.6]].forEach(([m, g], i) => { for (let j = 0; j < size; j++) x[i * size + j] = m[k][j] * g; }); return x; };
  const pcm = { drums: join('drums'), other: join('other') }, sections = sectionsOf(pcm, { bpm: 120, bar: 0 }); assert.deepEqual(sections.map(s => [Math.round(s.at), s.name]), [[0, 'Intro'], [16, 'Chorus 1'], [32, 'Part A'], [48, 'Chorus 2']]);
  const p = checked(remix({ parts: [{ part: 'drums', src: `own:${'a'.repeat(32)}` }, { part: 'other', src: `own:${'b'.repeat(32)}` }], dur: 64.5, title: 'Demo', scale: 0.7, found: { tempo: { bpm: 120 }, bar: 0.5, key: { key: 'G major' }, start: 0.5, sections: sections.map(s => ({ ...s, at: s.at + 0.5, to: s.to + 0.5 })) }, week: 'oabcdefgh1', name: 'Demo remix' }));
  assert.equal(p.bpm, 120); assert.equal(p.key, 'G major'); assert.equal(p.length, 128); assert.deepEqual(p.sections.map(s => [s.t, s.len]), [[0, 32], [32, 32], [64, 32], [96, 32]]); assert.deepEqual(p.clips.map(c => [c.t, c.off, c.len]), [[0, 1, 128], [0, 1, 128]]);
});
test('groups of three are 6/8; the remix takes the meter over', () => {
  const pcm = made({ bpm: 156, bars: 24, per: 6, chords: C }), beat = 60 / 156, n = pcm.drums.length / 2; pcm.drums.fill(0); for (let b = 0; b < 24 * 6; b++) for (let i = 0; i < 0.12 * RATE; i++) { const at = Math.round(b * beat * RATE) + i, v = at < n ? (b % 3 ? 0.12 : 0.5) * Math.exp(-i / RATE * 40) * Math.sin(2 * Math.PI * (b % 3 ? 900 : 70) * i / RATE) * 32767 : 0; if (at < n) { pcm.drums[2 * at] += v; pcm.drums[2 * at + 1] += v; } }
  assert.ok(Math.abs(find(pcm).tempo.bpm - 156) < 0.1); const f = find(pcm, { felt: true }); assert.equal(f.meter, '6/8'); assert.equal(f.per, 2); assert.ok(Math.abs(f.tempo.bpm - 52) < 0.1, String(f.tempo.bpm)); assert.ok(f.tempo.others.some(b => Math.abs(b - 156) < 0.5)); assert.ok(Math.abs(f.bar) < 0.02);
  const p = checked(remix({ parts: [{ part: 'other', src: `own:${'c'.repeat(32)}` }], dur: n / RATE, title: 'Demo', scale: 1, found: { ...f, sections: [{ at: 0, to: 9, kind: 'intro', name: 'Intro' }, { at: 2.4, to: 30, kind: 'hook', name: 'Chorus 1' }, { at: 30, to: 55, kind: 'part', name: 'Part A' }] }, per: f.per, meter: f.meter, week: 'oabcdefgh2', name: 'Demo remix' })); assert.equal(p.bar, 2); assert.match(p.meter, /^6\/8/); assert.ok(p.sections.every(x => x.len >= 4 * p.bar)); assert.equal(p.sections.reduce((a, x) => a + x.len, 0), p.length);
});
// what somebody meant who sings beside the keys is not each note rounded (meant.test.mjs); here it counts that each is found
test('a voice that sings unevenly: every note once, high and low', () => {
  for (const low of [45, 57, 69, 74]) { const want = line(low, 12, 5), { x } = sing(want, { seed: 5 }), r = listen(x, null, RATE); assert.equal(r.kind, 'tune'); const right = want.filter(w => r.notes.some(o => Math.abs(o.at - w.t) < 0.1 && Math.abs(o.n - w.n - w.off / 100) < 1.05)).length; assert.ok(right >= 11 && r.notes.length <= 13, `${low}: ${right} right of ${r.notes.length}`); }
});
test('a block late in a long recording: its own stretch is split, and the song can always be opened', () => {
  const src = `own:${'e'.repeat(32)}`, parts = [{ part: 'backing', src: `own:${'f'.repeat(32)}` }], k = project().bpm / 60; let [p, , id] = addAudio(project(), { src, dur: 900, name: 'Rehearsal', t: 0 }); p = setClips(p, id, { off: 480 * k, len: 60 * k }); const block = index(p).clips.get(id);
  const skip = skipFor(p, block, 420); assert.ok(Math.abs(skip - 480) < 1e-3); const [q, [made]] = placed(p, { parts, dur: 420, title: 'x', under: id, skip }), c = index(q).clips.get(made); assert.ok(Math.abs(c.off || 0) < 0.01); assert.ok(Math.abs(c.len - block.len) < 0.01); assert.ok(checked(q));
  const [same, none] = placed(p, { parts, dur: 420, title: 'x', under: id }); assert.equal(same, p); assert.deepEqual(none, []); assert.equal(placed(setClips(p, id, { off: 470 * k }), { parts, dur: 420, title: 'x', under: id, skip })[1].length, 0);
  const long = setClips(p, id, { off: 0, len: 600 * k }); assert.equal(skipFor(long, index(long).clips.get(id), 420), 0); const [r, [part]] = placed(long, { parts, dur: 420, title: 'x', under: id }), rest = checked(r).clips.filter(x => x.p === index(r).clips.get(id).p); assert.ok(Math.abs(index(r).clips.get(part).len - 420 * k) < 0.01); assert.deepEqual(rest.map(x => [Boolean(x.mute), Math.round(x.len / k)]), [[true, 420], [false, 180]]);
});
test('parts sound as loud as the recording they replace, with its fades and channel', () => {
  const src = `own:${'e'.repeat(32)}`, parts = ['drums', 'bass'].map((part, i) => ({ part, src: `own:${'ab'[i].repeat(32)}` }));
  for (const amp of [0.4, 1, 5]) { let [p, track, id] = addAudio(project(), { src, dur: 20, name: 'Take', t: 8, amp }); p = setClips(setTrack(p, track, { vol: 0.5, pan: -0.3, strip: { hp: 90 }, send: 0.5 }), id, { g: 0.8, fi: 2, fo: 1 }); const [q, ids, rows] = placed(p, { parts, dur: 20, title: 'Take', scale: 0.7, under: id }), i = index(q); assert.ok(checked(q));
    for (const x of ids) { const c = i.clips.get(x), layer = i.tracks.get(i.pats.get(c.p).track).voices[0].layers[0]; assert.ok(Math.abs(layer.amp * c.g * 0.7 / (1.4142 * amp * 0.8) - 1) < 1e-3); assert.deepEqual([c.fi, c.fo], [2, 1]); assert.ok(!c.mute); } for (const x of rows) { const { vol, pan, strip, send } = i.tracks.get(x); assert.deepEqual({ vol, pan, strip, send }, { vol: 0.5, pan: -0.3, strip: { hp: 90 }, send: 0.5 }); } }
});
