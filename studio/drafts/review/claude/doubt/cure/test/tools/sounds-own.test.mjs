import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { plain } from '../../src/sounds/plain.js';
import * as M from '../../src/model.js';
import { compile } from '../../src/compile.js';
import * as S from '../../src/sounds/index.js';
import { keep, voiceAt } from '../../src/sounds/library.js';
import { features } from '../../src/sounds/measure.js';
import { beatsOf, cut, guess, hits, soundOf } from '../../src/sounds/mine.js';

const file = p => JSON.parse(fs.readFileSync(new URL(p, import.meta.url))), RATE = 44100, one = M.prepare(file('../../songs/w01.json')); S.load(file('../../src/sounds/library.json'));
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 1073741823.5 - 1, make = (sec, fn) => Float32Array.from({ length: Math.round(sec * RATE) }, (_, i) => fn(i / RATE)), sin = (hz, t) => Math.sin(2 * Math.PI * hz * t);
const kick = make(0.35, t => 0.9 * Math.sin(2 * Math.PI * (52 * t + 3 * (1 - Math.exp(-t * 40)))) * Math.exp(-t * 11)), hat = (() => { let a = 0, b = 0; return make(0.12, t => { const x = rnd(), y = x - 2 * a + b; b = a; a = x; return y * 0.2 * Math.exp(-t * 45); }); })(), bass = make(1.5, t => 0.5 * (sin(66.5, t) + 0.4 * sin(133, t) + 0.2 * sin(199.5, t)) * Math.min(t * 80, 1) * Math.min((1.5 - t) * 10, 1));
const groove = bpm => { const s = 60 / bpm / 4, x = new Float32Array(Math.round(16 * s * RATE)), put = (y, k) => { const o = Math.round(k * s * RATE); for (let i = 0; i < y.length && o + i < x.length; i++) x[o + i] += y[i]; }; for (const k of [0, 6, 8]) put(kick, k); for (let k = 0; k < 16; k += 2) put(hat, k); return x; };
const about = (name, x) => { const f = features(x, x, RATE), seconds = x.length / RATE, starts = hits(x, x, RATE), beats = beatsOf(name, seconds, starts); return { name, src: 'own:0a1b2c3d4e', seconds, channels: 1, f, starts, beats, kind: guess(name, f, seconds, starts, beats) }; };

test('what kind of sound a file is: by its name, or by what it sounds like', () => {
  assert.equal(about('x1.wav', kick).kind, 'kick'); assert.equal(about('x2.wav', hat).kind, 'hat'); assert.ok(['bass', 'sub', '808'].includes(about('x3.wav', bass).kind), about('x3.wav', bass).kind); assert.equal(about('My_Snare-04.wav', hat).kind, 'snare'); assert.equal(about('DarkPadCm.wav', bass).kind, 'pad'); assert.equal(about('TR808_03.wav', bass).kind, '808');
  for (const bpm of [92, 120, 140]) { const a = about('zz.wav', groove(bpm)); assert.equal(a.kind, 'loop'); assert.equal(a.beats, 4); assert.ok(a.starts.length >= 8 && Math.abs(a.starts[1] - 30 / bpm) < 0.02, `${bpm} ${a.starts.slice(0, 4)}`); } assert.equal(beatsOf('groove 97 bpm.wav', 4 * 60 / 97, []), 4); assert.equal(about('zz.wav', kick).beats, null);
});
test('a hit, an instrument in tune, a loop at the tempo of the song; found and put like all others', () => {
  const b = soundOf({ ...about('growl bass.wav', bass), level: 1 }); keep(b); assert.equal(S.get(b.id), b); assert.ok(S.find('growl', { project: one }).some(x => x.sound === b)); const [p] = S.put(one, 'bass', b.id); M.checked(p); const n = compile(p).notes.find(x => x.track === 'bass' && x.layers), la = n.layers[0], hz = 440 * 2 ** ((n.note.n - 69) / 12); assert.ok(Math.abs(1200 * Math.log2(66.5 * la.a.rate / hz)) < 3, `${66.5 * la.a.rate} ${hz}`); assert.equal(p.samples.own_0a1b2c3d4e.src, 'own:0a1b2c3d4e'); assert.equal(S.put(one, 'drums', b.id, { row: 0 })[0].tracks.find(t => t.id === 'drums').voices[0].layers[0].y, '*own_0a1b2c3d4e');
  const l = soundOf({ ...about('zz.wav', groove(120)), kind: 'loop' }); for (const bpm of [84, 100, 120, 168]) { const v = voiceAt(l, bpm), r = v.layers[0].a.rate; assert.ok(r > 0.7 && r < 1.43 && Math.abs(2 / r - v.len * 60 / bpm) < 1e-3, `${bpm}: ${r} ${v.len}`); } const brk = S.get('loop-breakbeat'); assert.equal(voiceAt(brk, 120).len, 4); keep(b.id); assert.equal(S.get(b.id), null);
});
test('a loop cut into its hits plays them where they were, at the tempo of the song', () => {
  const a = about('zz.wav', groove(100)), s = soundOf(a), [p, id] = cut(one, s, a.starts, a.seconds, a.beats, 16); M.checked(p); const t = M.index(p).tracks.get(id); assert.equal(t.rows.length, a.starts.length); const at = compile(p).notes.filter(n => n.track === id).map(n => n.t - 16); a.starts.forEach((x, i) => assert.ok(Math.abs(at[i] - x * 100 / 60) < 0.01, `${at[i]} ${x}`)); assert.ok(t.voices.every(v => v.layers[0].a.finish > v.layers[0].a.start && !v.layers[0].a.rate));
});

test('a held note of an own sound lasts as long as it is written, at every tempo, also after a change of tempo and in the script', () => {
  const b = soundOf({ ...about('growl bass.wav', bass), level: 1 }); keep(b);
  for (const from of [52, 120, 168]) for (const to of [60, 90, 168]) { let p = M.emptySong({ bpm: from }), id, pat; [p, id] = S.put(p, null, b.id); [p, pat] = M.addPattern(p, id, 8, 'a'); p = M.addClip(M.setNotes(p, pat, [[0, 0.5], [1, 1], [3, 2]].map(([at, l], i) => ({ t: at, n: 45, l, i }))), pat, 0)[0]; p = M.setSong(p, { bpm: to });
    for (const n of compile(p).notes) { const { attack, sustain, release } = n.layers[0].a, secs = n.note.l * 60 / to; assert.ok(Math.abs(attack + sustain + release - secs) < 0.002, `${from} to ${to}: ${n.note.l} beats last ${attack + sustain + release}, not ${secs}`); }
    if (from === to) for (const n of compile(plain(p)).notes) { const { attack = 0, sustain, release } = n.layers[0].a, secs = n.note.l * 60 / to; assert.ok(Math.abs(attack + sustain + release - secs) < 0.02, `script: ${attack + sustain + release}, not ${secs}`); } }
  keep(b.id);
});
