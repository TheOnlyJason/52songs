import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../src/model.js';
import { apply } from '../../src/ops.js';
import { sounding } from '../../src/score.js';
import { heardFrom } from '../../src/doctor/stretch.js';
import { judge } from '../../src/audition/judge.js';
import { lean, renewed } from '../../src/audition/pieces.js';
import { doubles, given, scope, stand } from '../../src/audition/scope.js';
import { granted, wishOf } from '../../src/audition/wish.js';
import { told } from '../../src/audition/index.js';
import { song } from './brain-songs.mjs';

const RATE = 44100, line = (from, n, notes, len = 1) => Array.from({ length: n }, (_, i) => [from + i * len, notes[i % notes.length], len * 0.9]);
const base = () => song({ bpm: 120, bars: 16, key: 'A minor', sections: [['Verse 1', 1, 8], ['Chorus 1', 9, 8, true]], tracks: [{ name: 'Tune', role: 'lead', notes: line(0, 64, [69, 72, 76, 74]) }, { name: 'Bass', role: 'bass', notes: line(0, 32, [33, 33, 29, 31], 2) }, { name: 'Pad', role: 'pad', notes: line(0, 16, [57, 57, 53, 55], 4) }] });
/** every instrument as plain sines at a level of its own, instead of the engine */
function parts(p, s, levels, not = []) {
  const n = Math.round((s.to - s.from) * 60 / p.bpm * RATE), tracks = {}, mix = [new Float32Array(n), new Float32Array(n)];
  for (const t of p.tracks) { const y = new Float32Array(n); for (const { t: beat, n: pitch, m, c } of sounding(p, t.id, s.from, s.to - 1e-3)) { if (beat < s.from - 1e-6) continue; const a = Math.round((beat - s.from) * 60 / p.bpm * RATE), k = Math.round(m.l * 60 / p.bpm * RATE), f = 440 * 2 ** ((pitch - 69) / 12), g = (levels[t.name] ?? 0.1) * (t.vol ?? 1) * (c.g ?? 1); for (let i = 0; i < k && a + i < n; i++) { const e = Math.min(1, i / 400, (k - i) / 400), w = 2 * Math.PI * f * i / RATE; y[a + i] += g * e * (Math.sin(w) + 0.4 * Math.sin(2 * w) + 0.25 * Math.sin(3 * w)); } } if (!not.includes(t.id)) tracks[t.id] = [y, y.slice()]; for (const c of mix) for (let i = 0; i < n; i++) c[i] += y[i] * 0.3; }
  return { rate: RATE, mix, tracks };
}
const LEVELS = { Tune: 0.12, Bass: 0.25, Pad: 0.03 }, ear = (p, s, levels = LEVELS) => heardFrom(p, s, parts(p, s, levels));
async function hear(before, after, { levels = LEVELS, was = levels, ...more } = {}) { const w = scope(before, after); return { w, r: await judge({ before, after, scope: w, a: ear(before, w.same, was), b: ear(after, w.main, levels), verse: w.verse && ear(after, w.verse, levels), verseWas: w.verseWas && ear(before, w.verseWas, was), ...more }) }; }

test('what a wish asks for', () => { assert.deepEqual(wishOf('make the hook hit like a festival'), ['big']); assert.deepEqual(wishOf('a bit softer and darker please'), ['soft', 'dark']); assert.deepEqual(wishOf('not louder'), []); assert.deepEqual(wishOf('take the 808 out in the bridge'), ['lean']); assert.deepEqual(wishOf('change the lyrics'), []); });
test('a big moment has to be more in two ways, and louder in any case', () => { const a = { loud: -15, wide: 10, dense: 4, bright: -9, low: 0.5 }; assert.equal(granted(['big'], a, { ...a, loud: -13 })[0].ok, false); assert.equal(granted(['big'], a, { ...a, loud: -13, dense: 6 })[0].ok, true); assert.equal(granted(['big'], a, { ...a, loud: -15.1, wide: 5, dense: 6 })[0].ok, false); });
test('where to listen', () => {
  const p = base(), q = apply(p, [{ op: 'level', tracks: ['Pad'], bars: '1-8', db: 3 }]).project, w = scope(p, q); assert.equal(w.main.name, 'Verse 1'); assert.equal(w.verse, null); assert.equal(scope(p, p), null); assert.equal(scope(p, M.renameSection(p, 0, 'Strophe')), null);
  const h = scope(p, apply(p, [{ op: 'transpose', tracks: ['Tune'], bars: '13-16', by: 2 }]).project); assert.equal(h.main.name, 'Chorus 1'); assert.ok(h.main.bars[0] <= 13 && h.main.bars[1] === 16 && h.main.bars[1] - h.main.bars[0] < 8); assert.equal(h.verse.key, 'verse'); assert.deepEqual(h.tracks.map(t => [t.id, t.fresh, t.notes, t.set]), [[M.index(p).tracks.has('tune') ? 'tune' : p.tracks[0].id, false, true, false]]); assert.deepEqual(stand(p).map(s => s.name), ['Chorus 1', 'Verse 1']);
});
test('nothing wrong: nothing is touched, and it says so', async () => { const p = base(), q = apply(p, [{ op: 'transpose', tracks: ['Tune'], bars: '9-16', by: 12 }]).project, { r } = await hear(p, q); assert.equal(r.project, q, JSON.stringify([r.found, r.done])); assert.ok(r.ok, JSON.stringify(r.left)); assert.match(told(r).said, /nothing got worse/); assert.equal(told(r).forClaude, ''); });
test('a new instrument that covers tune and bass is placed below them', async () => {
  const p = base(), [q0, id] = M.addTrack(p, { name: 'Wall', role: 'pad', kind: 'notes', voices: p.tracks[2].voices }), q = M.checked({ ...q0, patterns: [...q0.patterns, { id: 'w', track: id, name: 'w', len: 32, notes: line(0, 32, [69, 72, 76, 74]).map(([t, n, l], i) => ({ t, n, l, i })) }], clips: [...q0.clips, { id: 'wc', p: 'w', t: 32, len: 32 }] }), { w, r } = await hear(p, q, { levels: { ...LEVELS, Wall: 0.4 }, was: LEVELS });
  assert.ok(doubles(q, id, w.tracks[0].id === id ? p.tracks[0].id : p.tracks[0].id, w.main)); assert.ok(r.found.some(x => x.id === `along:${id}`) && r.found.some(x => x.id === 'low'), JSON.stringify(r.found)); assert.ok((M.index(r.project).tracks.get(id).vol ?? 1) < 0.6); assert.ok(!r.left.some(x => /^(along|low|tune)/.test(x.id)), JSON.stringify(r.left)); assert.equal(r.steps.at(-1), r.project); assert.ok(r.done.every(d => d.title && d.for));
});
test('a setting that makes an instrument softer is made up for; a level that was meant is left', async () => {
  const p = base(), id = p.tracks[0].id, set = M.setTrack(p, id, { strip: { high: [6000, 2] } }), { r } = await hear(p, set, { levels: { ...LEVELS, Tune: 0.05 }, was: LEVELS }); assert.ok(r.found.some(x => x.id === `setting:${id}`)); const made = M.index(r.project).tracks.get(id).strip.comp[4]; assert.ok(Math.abs(made - 20 * Math.log10(0.12 / 0.05)) < 1, String(made)); assert.equal(M.index(r.project).tracks.get(id).vol, M.index(p).tracks.get(id).vol, 'the fader stays');
  const ops = [{ op: 'level', tracks: ['Bass'], db: -4 }], soft = apply(p, ops).project, m = (await hear(p, soft, { ops, wish: 'less bass' })).r; assert.equal(m.project, soft, JSON.stringify(m.done));
});
test('what was asked for stays, also where the low end pays for it', async () => {
  const p = base(), id = p.tracks[1].id; for (const wish of ['less bass', 'make it calmer', '']) { const q = apply(p, [{ op: 'level', tracks: ['Bass'], bars: '9-16', db: -5 }, { op: 'level', tracks: ['Pad'], db: 5 }]).project, { w, r } = await hear(p, q, { wish }); assert.ok(given(r.project, id, w.main) <= given(q, id, w.main) + 1e-6, `${wish}: ${JSON.stringify(r.done)}`); }
});
test('only what is new is heard again, and it comes to the same', () => {
  const p = base(), q = apply(p, [{ op: 'transpose', tracks: ['Tune'], bars: '9-16', by: 12 }]).project, w = scope(p, q), some = lean(p, q, w), id = p.tracks[0].id; assert.deepEqual(some.tracks, [id]); assert.equal(some.project.tracks.length, 1); const a = parts(p, w.same, LEVELS), old = heardFrom(p, w.same, a), whole = heardFrom(q, w.main, parts(q, w.main, LEVELS)), one = parts(some.project, w.main, LEVELS), made = renewed(old, p, q, w.main, one, { ...a.tracks, length: a.mix[0].length });
  const sum = h => h.leaves.reduce((s, v, k) => s + v * Object.values(h.tracks).reduce((x, t) => { for (let f = 0; f < h.mix.frames; f++) x += t.ll[f * h.leaves.length + k] + t.rr[f * h.leaves.length + k]; return x; }, 0), 0); assert.ok(Math.abs(10 * Math.log10(sum(made) / sum(whole))) < 0.3); assert.equal(lean(p, M.setSong(q, { bpm: 90 }), scope(p, M.setSong(q, { bpm: 90 }))), null);
});
