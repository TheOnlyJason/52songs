import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import { compile } from '../../src/compile.js';
import * as S from '../../src/sounds/index.js';
import { apply } from '../../src/ops.js';
import { character, find } from '../../src/sounds/find.js';
import { firstSound, placed, wholePart } from '../../src/sounds/try.js';
import { canLast, knobsOf, plainAgain, setKnob } from '../../src/sounds/shape.js';

const file = p => JSON.parse(fs.readFileSync(new URL(p, import.meta.url))); S.load(file('../../src/sounds/library.json')); const songs = ['01', '12'].map(w => M.prepare(file(`../../songs/w${w}.json`))), track = (p, id) => M.index(p).tracks.get(id);
test('each knob is set, read, valid, and gone again at 0', () => {
  for (const p of songs) for (const t of p.tracks.filter(t => t.kind !== 'audio')) for (const [k, v] of [['bright', 0.5], ['bright', -1], ['dirt', 1], ['wide', -0.4], ['long', 0.6], ['long', -1]]) { const q = setKnob(p, t.id, k, v); M.checked(q); assert.equal(knobsOf(track(q, t.id))[k], v); const back = track(setKnob(q, t.id, k, 0), t.id); assert.equal(back.rack, t.rack); compile(back === t ? p : setKnob(q, t.id, k, 0)); t.voices.forEach((x, i) => x.layers.forEach((la, j) => { for (const n in la.a) assert.ok(Math.abs(back.voices[i].layers[j].a[n] - la.a[n]) < 1e-5, `${t.id} ${n}`); })); }
});
test('a new instrument leaves room for the kick and the bass, one that is there keeps its settings', () => {
  for (const p of songs) { const [q, id] = placed(p, S.get('808-deep'), null), t = track(q, id); assert.ok(t.duck && M.index(q).tracks.get(t.duck.by).kind === 'drums'); M.checked(q); compile(q); const [r, pad] = placed(p, S.get('pad-warm'), null); assert.equal(track(r, pad).strip.hp, 90); assert.ok(track(r, pad).strip.b[1] < 0, 'room for the voice'); assert.equal(track(r, pad).duck, undefined); M.checked(r); }
  const [q] = placed(songs[0], S.get('808-deep'), { track: 'bass' }); assert.deepEqual(track(q, 'bass').duck, track(songs[0], 'bass').duck); const [e, id] = placed(M.emptySong({ bpm: 100 }), S.get('pad-warm'), null); assert.equal(track(e, id).strip, undefined);
});
test('longer is longer, shorter is shorter, notes start where they did', () => {
  const p = songs[0], ends = q => compile(q).notes.filter(n => n.track === 'pad').map(n => [n.t, n.end - n.t]), a = ends(p), b = ends(setKnob(p, 'pad', 'long', 0.7)), c = ends(setKnob(p, 'pad', 'long', -0.7)); assert.ok(a.length); a.forEach(([t, l], i) => { assert.equal(b[i][0], t); assert.ok(b[i][1] >= l && c[i][1] <= l); }); assert.ok(b.some(([, l], i) => l > a[i][1] * 1.1)); assert.ok(canLast(track(p, 'pad')));
});
test('another sound starts without the knobs of the one before, the other effects stay', () => {
  let p = setKnob(setKnob({ ...songs[0], scale: { ...songs[0].scale, fx_studio_wide: [] } }, 'bass', 'dirt', 0.5), 'bass', 'long', 0.5); p = M.setTrack(p, 'bass', { rack: [...track(p, 'bass').rack, { i: 9, fx: 'studio_wide', a: { mix: 0.5 } }] }); const [q] = S.put(p, 'bass', '808-deep'), t = track(q, 'bass'); assert.deepEqual(knobsOf(t), { bright: 0, dirt: 0, wide: 0, long: 0 }); assert.deepEqual(t.rack.map(x => x.fx), ['studio_wide']); M.checked(q); assert.deepEqual(knobsOf(track(plainAgain(p, 'bass'), 'bass')), { bright: 0, dirt: 0, wide: 0, long: 0 });
});

test('the notes that were heard go through the whole section, loop or song', () => {
  const s = songs[0].sections.find(s => /chorus/i.test(s.name)), a = wholePart(songs[0], S.get('bass-saw'), s.t + songs[0].bar * 2, null); assert.deepEqual([a.from, a.to, a.name], [s.t, s.t + s.len, s.name]); assert.ok(a.notes[0].t < 1e-6 && a.notes.at(-1).t > s.len - songs[0].bar * 1.01);
  const b = wholePart(songs[0], S.get('bass-saw'), 50, [40, 56]); assert.deepEqual([b.from, b.to, b.name], [40, 56, 'the loop']); let p = { ...M.emptySong({ bpm: 100 }), length: 32 }, q; p = { ...p, sections: [{ ...p.sections[0], t: 0, len: 32 }] }; const c = wholePart(p, S.get('bass-saw'), 9, null); assert.deepEqual([c.from, c.to, c.name], [0, 32, 'the whole song']);
});
test('an instrument gets its first sound back', () => {
  const p = songs[0], [q] = placed(p, S.get('bass-acid'), { track: 'bass' }), r = firstSound(setKnob(q, 'bass', 'long', 0.5), p, 'bass'); assert.deepEqual(track(r, 'bass').voices, track(p, 'bass').voices); assert.equal(track(r, 'bass').sound, track(p, 'bass').sound); assert.equal(firstSound(p, p, 'bass'), null); M.checked(r); compile(r);
});
test('a bass that is not there yet is judged by the notes it will play, and results differ in words', () => {
  let p = { ...M.emptySong({ bpm: 100 }), length: 32 }, id, pat; [p, id] = placed(p, S.get('lead-saw'), null); [p, pat] = M.addPattern(p, id, 32, 'tune'); p = M.addClip(M.setNotes(p, pat, [75, 74, 72, 70, 67, 72, 74, 75].map((n, i) => ({ t: i * 4, n, l: 3, i }))), pat, 0)[0];
  const l = find('bass that fits this melody', { project: p, track: id }); assert.ok(l.length && !l.seat); for (const x of l) assert.doesNotMatch(x.why, /too high|D#5/); assert.doesNotMatch(l.shared, /too high/);
  const d = find('dark 808', { project: songs[0], limit: 8 }).map(x => x.why); assert.ok(new Set(d.map(w => w.replace(/[\d.]+/g, ''))).size > d.length / 2, d.join(' | ')); assert.ok(character(S.get('808-deep')).length);
});
test('a sound for some bars only is refused, not done everywhere', () => { for (const op of [{ op: 'sound', track: 'Bass', sound: '808-deep', bars: 'Verse 2' }, { op: 'shape', track: 'Bass', dirtier: 0.3, bars: '1-4' }]) { const r = apply(songs[0], [op]); assert.equal(r.failed.length, 1); assert.equal(r.project, songs[0]); } });

test('a full channel refuses the knob, and the song stays readable', () => {
  const p = M.setTrack(songs[0], 'pad', { rack: Array.from({ length: 10 }, (_, i) => ({ i, fx: 'studio_wide', a: { mix: 0.1 } })) }); assert.throws(() => setKnob(p, 'pad', 'bright', 0.3), /10 effects/); setKnob(p, 'pad', 'long', 0.3); const r = apply(p, [{ op: 'shape', track: 'Synth chords', brighter: 0.3 }]); assert.match(r.failed[0].why ?? JSON.stringify(r.failed[0]), /10 effects/);
});
test('a drum put into a kit made longer is as it was when the knob is back', () => {
  for (const row of [1, 'new']) { const [q] = S.put(setKnob(songs[0], 'drums', 'long', 1), 'drums', 'snare-909', { row }), [plain] = S.put(songs[0], 'drums', 'snare-909', { row }), r = row === 'new' ? track(q, 'drums').rows.length - 1 : row, times = p => track(p, 'drums').voices.filter(v => v.row === r).flatMap(v => v.layers.map(la => la.a.release)); times(setKnob(q, 'drums', 'long', 0)).forEach((x, i) => assert.ok(Math.abs((x ?? 0) - (times(plain)[i] ?? 0)) < 1e-4)); }
});
test('a knob switched off in the mixer starts again from nothing', () => {
  const p = setKnob(songs[0], 'bass', 'bright', 0.5), t = track(p, 'bass'), q = M.setTrack(p, 'bass', { rack: t.rack.map(u => ({ ...u, off: 1 })) }); assert.equal(knobsOf(track(q, 'bass')).bright, 0); const r = track(setKnob(q, 'bass', 'wide', 0.4), 'bass').rack[0]; assert.equal(r.off, undefined); assert.deepEqual([r.a.bright, r.a.wide], [0, 0.4]);
});
