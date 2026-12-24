import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../src/model.js';
import { apply } from '../../src/ops.js';
import { sounding } from '../../src/score.js';
import { heardFrom } from '../../src/doctor/stretch.js';
import { judge } from '../../src/audition/judge.js';
import { lean, renewed } from '../../src/audition/pieces.js';
import { gather } from '../../src/audition/gather.js';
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

const ask = async (ops, wish, more = {}) => { const p = more.p || base(), q = more.q || apply(p, ops).project, o = await hear(p, q, { wish, ...more.ear }); return { p, q, ...o, ids: o.r.left.map(x => x.id), text: told(o.r) }; };
test('a whole section that was turned down stays down', async () => { const { q, w, r } = await ask([{ op: 'level', tracks: ['all'], bars: '9-16', db: -4 }], 'make the chorus softer'); for (const t of q.tracks) assert.ok(given(r.project, t.id, w.main) <= given(q, t.id, w.main) + 1e-6, JSON.stringify(r.done)); assert.ok(r.wishes.every(x => x.ok)); });
test('a setting that does what was asked for is not made up for', async () => { const p = base(), id = p.tracks[1].id, q = M.setTrack(p, id, { strip: { low: [100, 9] } }), { r } = await ask(null, 'make the bass much deeper', { p, q, ear: { levels: { ...LEVELS, Bass: 0.5 }, was: LEVELS } }); assert.ok(!r.found.some(x => x.id.startsWith('setting:')), JSON.stringify(r.found)); assert.deepEqual(r.wishes.map(x => [x.wish, x.ok]), [['deep', true]]); });
test('pumping that was asked for stays; so does a groove laid back', async () => {
  const p = base(), q = M.setTrack(p, p.tracks[1].id, { duck: { by: p.tracks[0].id, row: 0, db: 14, ms: 300 } }), a = await ask(null, 'make the bass pump hard', { p, q }); assert.equal(M.index(a.r.project).tracks.get(p.tracks[1].id).duck.db, 14);
  const g = await ask([{ op: 'groove', tracks: ['Pad'], push: 40 }], 'lay the pad back'); assert.ok(!g.r.done.some(d => /onto the beat/.test(d.title)));
});
test('a new part on the third triplet is on the beat; one beside every grid is moved, and that is said', async () => {
  const add = at => { const p = base(), [q0, id] = M.addTrack(p, { name: 'Pluck', role: 'chords', kind: 'notes', voices: p.tracks[2].voices }); return M.checked({ ...q0, patterns: [...q0.patterns, { id: 'w', track: id, name: 'w', len: 32, notes: line(at, 31, [69, 72]).map(([t, n, l], i) => ({ t, n, l: l / 2, i })) }], clips: [...q0.clips, { id: 'wc', p: 'w', t: 32, len: 32 }] }); };
  assert.ok(!(await ask(null, '', { q: add(2 / 3) })).r.done.some(d => /onto the beat/.test(d.title))); const late = await ask(null, '', { q: add(0.08) }); assert.ok(late.r.done.some(d => /onto the beat/.test(d.title))); assert.match(late.text.said, /put right/);
});
const halves = () => { const p = base(); return M.splitClips(p, p.clips.map(c => c.id), 32); };
test('a tune that was taken out on purpose is not lost', async () => { const [p] = halves(), id = p.tracks[0].id, gone = M.checked({ ...p, clips: p.clips.filter(c => !(c.t >= 32 && M.index(p).pats.get(c.p).track === id)) }); for (const q of [gone, M.setTrack(p, id, { mute: true })]) { const { r } = await ask(null, 'take the tune out of the chorus', { p, q }); assert.deepEqual([r.found, r.done], [[], []]); } });
test('an emptied section: only that nothing plays there', async () => { const [p] = halves(), q = M.checked({ ...p, clips: p.clips.filter(c => c.t < 32) }), { r, text } = await ask(null, '', { p, q }); assert.ok(r.silent, JSON.stringify(r.where)); assert.match(text.said, /^Nothing plays in Chorus 1 now/); });
test('what belongs to no single instrument makes the page listen to all of them', () => { const p = base(), solo = M.setTrack(p, p.tracks[0].id, { solo: true }), w = scope(p, solo); assert.ok(w && w.whole); assert.equal(lean(p, solo, w), null); const curve = { ...p, mix: { ...p.mix, lines: { vol: [[32, 0.05], [64, 0.05]] } } }, c = scope(p, curve); assert.ok(!c || lean(p, curve, c) === null); });
test('a section that is new is held against one of its kind, and never against nothing', () => { const p = base(), long = M.checked({ ...p, length: 96, sections: [...p.sections, { ...p.sections[1], i: 9, k: 0, name: 'Chorus 2', t: 64, len: 32 }], clips: [...p.clips, ...p.clips.filter(c => c.t >= 32).map(c => ({ ...c, id: `${c.id}b`, t: c.t + 32 }))] }), w = scope(p, long); assert.ok(w.isNew && w.same.name === 'Chorus 1' && w.same.to <= p.length && w.same.to > w.same.from, JSON.stringify([w.main, w.same])); assert.equal(lean(p, long, w), null); });
test('the second listening keeps its bars', () => { const p = base(), q = apply(p, [{ op: 'level', tracks: ['Pad'], bars: '1-8', db: 3 }]).project, w = scope(p, q), r = apply(q, [{ op: 'eq', tracks: ['Bass'], kind: 'low shelf', hz: 100, db: -3 }]).project; assert.deepEqual(scope(p, r, w).main, w.main); assert.deepEqual(scope(p, r, w).tracks.map(t => t.id).sort(), [p.tracks[1].id, p.tracks[2].id].sort()); });
test('drop is a word for less, too', () => { assert.deepEqual(wishOf('drop the hi-hats in the verse'), []); assert.deepEqual(wishOf('make the drop softer'), ['soft']); assert.deepEqual(wishOf('a bigger drop'), ['big']); });
test('the repairs by instrument: each switch is its own, and all of them together are the same song', () => {
  const p = base(), [tune, bass, pad] = p.tracks.map(t => t.id), one = apply(p, [{ op: 'level', tracks: ['Bass'], db: 1.5 }]).project, ops2 = [{ op: 'level', tracks: [bass], db: 1.5 }, { op: 'level', tracks: [tune], db: 1.5 }], two = apply(one, ops2).project, ops3 = [{ op: 'level', tracks: ['all'], bars: '9-16', db: 1 }], three = apply(two, ops3).project;
  const raw = { done: [{ for: 'x', title: 'Bass up', ops: [{ op: 'level', tracks: [bass], db: 1.5 }] }, { for: 'y', title: 'Both up', ops: ops2 }, { for: 'z', title: 'Chorus 1 dB louder as a whole', ops: ops3 }], steps: [one, two, three], project: three }, g = gather(p, raw);
  assert.deepEqual(g.done.map(d => [d.title, d.for, d.tracks]), [['Tune: 1.5 dB louder', 'y', [tune]], ['Bass: 3 dB louder', 'x; y', [bass]], ['Chorus 1 dB louder as a whole', 'z', []]]); assert.equal(g.steps.length, 3); assert.deepEqual(g.steps.at(-1), three); assert.equal(M.index(g.steps[0]).tracks.get(bass), M.index(p).tracks.get(bass)); assert.equal(M.index(g.steps[1]).tracks.get(pad), M.index(p).tracks.get(pad));
});
