// node --test studio/test/tools/record.test.mjs   recordings as blocks (pure part): trims, cuts, fades, takes, tempo; FLAC; reading headers; waveforms
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as M from '../../src/model.js'; import { compile } from '../../src/compile.js'; import { flac } from '../../src/record/flac.js'; import { wav } from '../../src/dsp.js';
globalThis.window ??= {}; const { waveform } = await import('../../src/record/waves.js'), { look, levelled, roleOf } = await import('../../src/record/files.js');
const near = (a, b, e = 1e-3) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`), song = w => M.prepare(JSON.parse(fs.readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url))));
const start = (more = {}, bpm = 120) => { const [p, track, clip] = M.addAudio(M.emptySong({ bpm, bars: 16 }), { src: 'own:abc', dur: 10, channels: 1, name: 'Verse', t: 4, ...more }); return { p, track, clip }; };
const heard = (p, o) => compile(p, o).notes.filter(n => n.layers[0].rec).map(n => ({ t: n.t, end: n.end, ...n.layers[0].a })), long = a => a.attack + a.decay + a.sustain + a.release;

test('both real songs take a recording, and are the same again without it', () => {
  for (const w of ['01', '12']) { const o = song(w), [p, id] = M.addAudio(o, { src: 'own:abc', dur: 7.3, name: 'Verse', t: 32 }); M.checked(JSON.parse(JSON.stringify(M.pack(p)))); assert.match(M.changes(o, p).join('\n'), /new recording "Verse", 7 seconds/); assert.doesNotMatch(M.changes(o, p).join('\n'), /1 note/); const back = M.removeTrack(p, id); assert.equal(back.clips.length, o.clips.length); }
});
test('a recording ends where its sound does, on both sides, and never starts again', () => {
  const { p, clip } = start(), c = q => M.index(q).clips.get(clip); near(c(p).len, 20); near(c(M.resizeClip(p, clip, 'r', 90)).len, 20);
  const a = M.resizeClip(p, clip, 'l', 10); near(c(a).off, 6); near(c(a).len, 14); const b = M.resizeClip(a, clip, 'l', 0); near(c(b).t, 4); near(c(b).len, 20); assert.equal(c(b).off, undefined); near(heard(a)[0].start, 0.3);
});
test('fades: in, out, both, entered midway; a cut leaves them as they are', () => {
  const { p, clip } = start(); let q = M.fadeClips(p, [clip], 'fi', 4); q = M.fadeClips(q, [clip], 'fo', 6); const [a] = heard(q); near(a.attack, 2); near(a.release, 3); near(long(a), 10, 0.01);
  const [b] = heard(q, { from: 6, chase: true }); near(b.attack_level, 0.5, 0.01); near(b.attack + b.decay, 1, 0.01); near(long(b), 9, 0.01); const [z] = heard(q, { from: 21, chase: true }); near(z.attack_level, 0.5, 0.01); near(long(z), 1.5, 0.02);
  const [r, [right]] = M.splitClips(q, [clip], 12), cs = M.index(r).clips; assert.equal(cs.get(clip).fo, undefined); assert.equal(cs.get(right).fi, undefined); assert.equal(cs.get(right).fo, 6); const one = heard(r); assert.equal(one.length, 1, 'a cut alone is not heard'); near(one[0].attack, 2); near(one[0].release, 3); near(long(one[0]), 10, 0.01);
  const over = M.fadeClips(q, [clip], 'fi', 18); near(M.index(over).clips.get(clip).fo, 2); const small = heard(M.resizeClip(q, clip, 'r', 9))[0]; near(long(small), 2.5, 0.01); assert.ok(small.attack_level < 1);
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

/** the level of the envelope t seconds after its start */
const env = (a, t) => { const v = a.attack_level ?? 1, d = a.decay_level ?? a.sustain_level ?? 1, s = a.sustain_level ?? 1, line = (x, y, k) => x + (y - x) * Math.min(Math.max(k, 0), 1); if (t < a.attack) return line(0, v, t / a.attack); t -= a.attack; if (t < a.decay) return line(v, d, t / a.decay); t -= a.decay; if (t < a.sustain) return line(d, s, t / a.sustain); return line(s, 0, (t - a.sustain) / a.release); };
const level = (list, beat) => list.filter(n => beat > n.t && beat < n.end).reduce((s, n) => s + env(n, (beat - n.t) / 2), 0);
test('cuts inside fades, repeats and starts anywhere: always the level the block has there', () => {
  const { p, clip } = start(); let far = 0; for (const [fi, fo] of [[12, 0], [0, 12], [8, 12], [6, 4]]) {
    const q = M.fadeClips(M.fadeClips(p, [clip], 'fi', fi), [clip], 'fo', fo), c = M.index(q).clips.get(clip), want = b => M.fadeAt(c, b - 4); for (const cuts of [[], [7], [6, 20], [5, 9.5, 14, 18, 22]]) { let r = q; for (const at of cuts) r = M.splitClips(r, r.clips.map(k => k.id), at)[0]; M.checked(r); for (const n of r.clips) for (let b = n.t + 0.1; b < n.t + n.len; b += 0.7) near(M.fadeAt(n, b - n.t), want(b), 1e-3); assert.equal(heard(r).length, 1, 'one sound'); for (let b = 4.3; b < 23.7; b += 0.7) near(level(heard(r), b), want(b), 0.02);
      const moved = M.moveClips(r, r.clips.slice(1).map(k => k.id), 3), l = heard(moved); assert.equal(l.length, cuts.length ? 2 : 1); if (cuts.length) for (let b = cuts[0] + 0.3; b < 23.7; b += 0.7) near(level(l.slice(1), b + 3), want(b), 0.02); }
    for (const [from, to] of [[4, 12], [4, 20], [9, 40], [14, 40], [4, 23]]) for (let b = from + 0.3; b < Math.min(to, 24) - 0.3; b += 0.7) near(level(heard(q, { from, to, chase: true }), b), want(b), 0.02);
  } });
test('a copy right behind a recording is heard, grown together is only what was cut', () => { const { p, clip } = start({ dur: 8 }), [q] = M.duplicateClips(p, [clip], 16), l = heard(q); assert.equal(l.length, 2); near(l[1].t, 20); near(long(l[1]), 8, 0.01); const [r] = M.duplicateClips(M.splitClips(p, [clip], 12)[0], [clip], 16); assert.ok(heard(r).length === 2); });
test('a recording alone is heard as its block has it', () => { const { p, clip } = start(), q = M.fadeClips(M.resizeClip(M.resizeClip(p, clip, 'l', 10), clip, 'r', 14), [clip], 'fi', 2), l = heard(q, { pattern: q.patterns[0].id, clip }); assert.equal(l.length, 1); near(l[0].t, 0); near(l[0].start, 0.3); near(long(l[0]), 2, 0.02); near(l[0].attack, 1); });
test('another file for a missing one keeps the names apart', () => { const { p } = start(), q = M.swapSound(p, 'own:abc', 'own:xyz', 9); M.checked(q); assert.deepEqual([...M.used(q).keys()], ['own:xyz']); const [r] = M.addAudio(q, { src: 'own:abc', dur: 10, t: 30 }); assert.deepEqual([...M.used(r).keys()].sort(), ['own:abc', 'own:xyz']); });
test('entered midway it knows how it began, also from the piece before a cut: playback goes on instead of starting anew', () => { const { p, clip } = start(), q = M.fadeClips(p, [clip], 'fo', 6), [r] = M.splitClips(q, [clip], 12), all = compile(q).notes.find(n => n.layers[0].rec); for (const v of [q, r]) for (const from of [9, 14, 20]) { const n = compile(v, { from, chase: true }).notes.find(k => k.layers[0].rec); near(n.was.t, 4); assert.deepEqual(n.was.layers[0].a, all.layers[0].a); } });
test('the best of three takes, piece by piece', () => {
  const { p, clip } = start({ dur: 14, t: 8, more: { off: 17, len: 8, tk: { k: 2, at: [1, 9, 17] } } }), song = q => heard(q).map(n => [n.t, +(n.start * 28).toFixed(2), +(long(n) * 2).toFixed(1)]), g = M.takesOf(p, clip); assert.deepEqual([g.from, g.to, g.k], [8, 16, [2]]);
  const q = M.checked(M.takeFor(p, clip, 10, 13, 0)); assert.deepEqual(M.takesOf(q, clip).k, [2, 0, 2]); assert.deepEqual(song(q), [[8, 17, 2], [10, 3, 3], [13, 22, 3]]);
  const r = M.takeFor(q, clip, 13, 16, 0); assert.deepEqual(M.takesOf(r, clip).k, [2, 0]); assert.deepEqual(song(r), [[8, 17, 2], [10, 3, 6]]); const back = M.takeFor(r, clip, 8, 16, 2); assert.equal(back.clips.length, 1); assert.ok(M.same(back, p));
  const f = M.fadeClips(p, [clip], 'fo', 4), f2 = M.takeFor(M.takeFor(f, clip, 10, 13, 1), clip, 10, 13, 2); assert.ok(M.same(f2, f), 'fades survive it'); const alone = M.moveClips(q, [M.takesOf(q, clip).ids[1]], 32); assert.deepEqual(M.takesOf(alone, clip).k, [2, 2]); assert.equal(M.takeFor(p, clip, 8, 16, 7), p);
});
