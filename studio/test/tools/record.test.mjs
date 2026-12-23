// node --test studio/test/tools/record.test.mjs   recordings as blocks (pure part): trims, cuts, fades, takes, tempo; FLAC; reading headers; waveforms
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as M from '../../src/model.js'; import { compile } from '../../src/compile.js'; import { flac } from '../../src/record/flac.js'; import { wav } from '../../src/dsp.js';
globalThis.window ??= {}; const { waveform } = await import('../../src/record/waves.js'), { look, levelled, roleOf } = await import('../../src/record/files.js');
const near = (a, b, e = 1e-3) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`), song = w => M.prepare(JSON.parse(fs.readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url))));
const start = (more = {}, bpm = 120) => { const [p, track, clip] = M.addAudio(M.emptySong({ bpm, bars: 16 }), { src: 'own:abc', dur: 10, channels: 1, name: 'Verse', t: 4, ...more }); return { p, track, clip }; };
const heard = (p, o) => compile(p, o).notes.filter(n => n.rec).map(n => ({ t: n.t, end: n.end, ...n.layers[0].a })), long = a => a.attack + a.decay + a.sustain + a.release;

test('both real songs take a recording, and are the same again without it', () => {
  for (const w of ['01', '12']) { const o = song(w), [p, id] = M.addAudio(o, { src: 'own:abc', dur: 7.3, name: 'Verse', t: 32 }); M.checked(JSON.parse(JSON.stringify(M.pack(p)))); assert.match(M.changes(o, p).join('\n'), /new recording "Verse", 7 seconds/); assert.doesNotMatch(M.changes(o, p).join('\n'), /1 note/); const back = M.removeTrack(p, id); assert.equal(back.clips.length, o.clips.length); }
});
test('a recording ends where its sound does, on both sides, and never starts again', () => {
  const { p, clip } = start(), c = q => M.index(q).clips.get(clip); near(c(p).len, 20); near(c(M.resizeClip(p, clip, 'r', 90)).len, 20);
  const a = M.resizeClip(p, clip, 'l', 10); near(c(a).off, 6); near(c(a).len, 14); const b = M.resizeClip(a, clip, 'l', 0); near(c(b).t, 4); near(c(b).len, 20); assert.equal(c(b).off, undefined); near(heard(a)[0].start, 0.3);
});
test('fades: in, out, both, entered midway; a cut gives each piece its own side', () => {
  const { p, clip } = start(); let q = M.fadeClips(p, [clip], 'fi', 4); q = M.fadeClips(q, [clip], 'fo', 6); const [a] = heard(q); near(a.attack, 2); near(a.release, 3); near(long(a), 10, 0.01);
  const [b] = heard(q, { from: 6, chase: true }); near(b.attack_level, 0.5); near(b.attack + b.decay, 1, 0.01); near(long(b), 9, 0.01); const [z] = heard(q, { from: 21, chase: true }); near(z.attack_level, 0.5); near(z.sustain_level, 0.5); near(long(z), 1.5, 0.02);
  const [r, [right]] = M.splitClips(q, [clip], 12), cs = M.index(r).clips; assert.equal(cs.get(clip).fo, undefined); assert.equal(cs.get(right).fi, undefined); assert.equal(cs.get(right).fo, 6); const one = heard(r); assert.equal(one.length, 1, 'a cut alone is not heard'); near(one[0].attack, 2); near(one[0].release, 3); near(long(one[0]), 10, 0.01);
  const over = M.fadeClips(q, [clip], 'fi', 18); near(M.index(over).clips.get(clip).fo, 2); const small = M.resizeClip(q, clip, 'r', 9); assert.ok(M.index(small).clips.get(clip).fi + (M.index(small).clips.get(clip).fo || 0) <= 5.0001);
  M.checked(q); assert.match(M.changes(p, q).join(), /fades in over 4 beats; fades out over 6 beats/); for (const [i, o] of [[0.01, 0], [0, 0.01], [19.9, 0.1], [10, 10]]) { const f = heard(M.fadeClips(M.fadeClips(p, [clip], 'fi', i), [clip], 'fo', o))[0]; assert.ok(f.sustain > 0 && f.attack >= 0 && f.release > 0 && Math.abs(long(f) - 10) < 0.03, `${i} ${o} ${JSON.stringify(f)}`); }
  for (let from = 4; from < 24; from += 0.37) for (const [i, o] of [[4, 6], [10, 10], [0, 20], [20, 0]]) { const f = heard(M.fadeClips(M.fadeClips(p, [clip], 'fi', i), [clip], 'fo', o), { from, chase: true })[0]; if (!f) continue; assert.ok(['attack', 'decay', 'sustain', 'release'].every(k => f[k] >= 0) && Math.abs(long(f) - (24 - from) / 2) < 0.03, `${from} ${i} ${o} ${JSON.stringify(f)}`); }
});
test('the repeated part ends a recording that goes on behind it', () => { const { p } = start(), [a] = heard(p, { from: 4, to: 12, chase: true }); near(long(a), 4.0, 0.02); });
test('another tempo: as many seconds as before, pieces stay together, and back again', () => {
  const { p, clip } = start(); const [q, [right]] = M.splitClips(M.fadeClips(p, [clip], 'fi', 2), [clip], 10), f = M.setSong(q, { bpm: 150 }), x = M.index(f).clips; near(x.get(clip).t, 4); near(x.get(clip).len, 7.5); near(x.get(right).t, 11.5); near(x.get(right).off, 7.5); near(x.get(clip).fi, 2.5); const h = heard(f); assert.equal(h.length, 1); near(long(h[0]), 10, 0.02); assert.ok(M.same(q, M.setSong(f, { bpm: 120 })));
  const w = song('01'); assert.equal(M.setSong(w, { bpm: 170 }).clips, w.clips, 'a song without recordings keeps its blocks');
});
test('takes: another one in the same place, also for a piece', () => {
  const { p, clip } = start({ more: { off: 4, len: 4, tk: { k: 1, at: [0, 4, 8] } } }); near(heard(p)[0].start, 0.2); const q = M.chooseTake(p, [clip], 2); near(heard(q)[0].start, 0.4); const [r, [right]] = M.splitClips(q, [clip], 6), s = M.chooseTake(r, [right], 0), h = heard(s); assert.equal(h.length, 2); near(h[1].start, 0.1); M.checked(s); assert.match(M.changes(p, q).join(), /take 3/); assert.equal(M.chooseTake(p, [clip], 7), p);
});
test('to another row, and on a row of its own', () => {
  let { p, track, clip } = start(); const [q, other] = M.addAudio(p, { src: 'own:def', dur: 2, name: 'Two', t: 0 }), [r] = M.rowClips(q, [clip], other); M.checked(r); assert.equal(M.trackOf(r, clip).id, other); assert.equal(heard(r).length, 2); assert.equal(new Set(compile(r).notes.map(n => n.layers[0].buf)).size, 2); const [s, id] = M.rowClips(r, [clip], null); M.checked(s); assert.equal(M.trackOf(s, clip).id, id); assert.ok(id !== other && id !== track);
});
test('FLAC and WAV headers; a FLAC is smaller than the WAV', () => {
  const s = [0, 1].map(k => Float32Array.from({ length: 48000 }, (_, i) => 0.4 * Math.sin(i / (20 + k)))), f = flac(s, 48000, 24), w = wav(s, 48000, 16); assert.deepEqual(look(f.buffer), { kind: 'flac', rate: 48000, bits: 24 }); assert.deepEqual(look(w.buffer), { kind: 'wav', rate: 48000, bits: 16 }); assert.ok(f.length < s[0].length * 2 * 3 * 0.75); assert.equal(look(new Uint8Array(40).buffer).kind, ''); const mp3 = new Uint8Array(9000); mp3.set([0xff, 0xfb, 0x94, 0x00], 200); assert.deepEqual(look(mp3.buffer), { kind: 'mp3', rate: 48000 });
});
test('waveform, loudness, first sound; names tell the part', () => {
  const x = new Float32Array(44100 * 4); for (let i = 44100; i < 88200; i++) x[i] = 0.5 * Math.sin(i / 10); const v = waveform([x], 44100); near(v.first, 1, 0.02); near(v.loud, -9.03, 1); near(v.top, 0.5, 0.01); assert.equal(v.lo[10], 0); assert.ok(v.hi[200] > 120 && v.lo[200] < -120); near(levelled(-12), 1); assert.ok(levelled(-30) > 7 && levelled(-120) === 12);
  assert.deepEqual(['Lead Vox 3', 'backing vocals', '808_sub', 'Drum loop', 'gtr-clean', 'noise'].map(roleOf), ['vocal', 'backing', 'bass', 'perc', 'lead', 'fx']);
});
test('files that hold only notes leave recordings out', async () => {
  const { midiFile } = await import('../../src/export/midi.js'), { sonicPi } = await import('../../src/export/sonicpi.js'); for (const w of ['01', '12']) { const o = song(w), [p] = M.addAudio(o, { src: 'own:abc', dur: 7, name: 'Verse', t: 32 }); assert.deepEqual(midiFile(p), midiFile(o)); const rb = sonicPi(p); assert.ok(rb.startsWith(sonicPi(o).trimEnd())); assert.match(rb, /recordings of this version are not in this script/); assert.doesNotMatch(rb, /own_/); }
});
