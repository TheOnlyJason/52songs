import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import { sounding } from '../../src/score.js';
import { facts, kindOf } from '../../src/brain/facts.js';
import { chordAt, chordName, chordsOf, readChord } from '../../src/brain/harmony.js';
import { hearKey, parseKey, readKey, scaleOf, spell } from '../../src/brain/keys.js';
import { checks } from '../../src/brain/checks.js';
import * as fix from '../../src/brain/corrections.js';
import { Brain } from '../../src/brain/brain.js';
import { band, song } from './brain-songs.mjs';

const freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
const load = w => freeze(M.prepare(JSON.parse(fs.readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url))))), one = load('01'), twelve = load('12');
const names = (p, a = 1, z = 999) => chordsOf(p).filter(c => c.at >= (a - 1) * p.bar - 1e-4 && c.at < z * p.bar - 1e-4).map(c => c.name || '-').join(' '), PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, pcOf = n => (PC[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' ? -1 : 0) + 12) % 12;
const S = { '': [0, 4, 7], m: [0, 3, 7], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], m7b5: [0, 3, 6, 10] }, on = (tonic, row) => row.map(([d, k]) => ({ root: (tonic + d) % 12, steps: S[k], kind: k }));

test('week 12: the chords of its chord book, by their right names', () => {
  const verse = 'Gb Db7/Ab Gb/Bb Db7', hook = 'Ebm7 Ab7 Cbmaj7 Gb/Bb Abm7 Db7sus4 Gb Gb', pre = 'Cb/Db Gb/Db Cb/Db Db7'; assert.equal(names(twelve, 5, 12), `${verse} ${verse}`); assert.equal(names(twelve, 13, 16), pre); assert.equal(names(twelve, 27, 34), `${verse} ${verse}`); assert.equal(names(twelve, 35, 38), pre);
  for (const b of [17, 39, 55]) assert.equal(names(twelve, b, b + 7), hook); assert.equal(names(twelve, 47, 54), `Cbmaj7 Gb/Bb ${verse} Gb/Bb Db7`); assert.equal(names(twelve, 26, 26), '-'); assert.deepEqual(facts(twelve).scale, ['Gb', 'Ab', 'Bb', 'Cb', 'Db', 'Eb', 'F']);
});
test('week 1: power chords, a bass alone, silence', () => {
  const lap = 'E A C#m B'; assert.equal(names(one, 7, 10), lap); assert.equal(names(one, 11, 18), 'E5 E5 A5 A5 E5 E5 B5 B5'); assert.equal(names(one, 27, 34), 'A A B B C#m G#m A5 B5'); assert.equal(names(one, 36, 47), `${lap} ${lap} ${lap}`); assert.equal(names(one, 52, 55), 'E E A A'); assert.equal(names(one, 93, 106), 'C#m C#m A A E E B B C#m C#m A A B B'); assert.equal(names(one, 110, 121), `${lap} ${lap} ${lap}`); assert.equal(names(one, 3, 6), '- - - -');
  const c = chordAt(one, 40); assert.equal(c.name, 'E5'); assert.deepEqual([[...c.pcs], c.full.has(8)], [[4, 11], true], 'the third that the key gives a chord without one');
});
test('chords in every key, meter and way of playing', () => {
  const rows = { major: [[0, ''], [9, 'm'], [5, ''], [7, ''], [2, 'm7'], [7, '7'], [0, 'maj7'], [5, 'm'], [10, ''], [0, '']], minor: [[0, 'm'], [8, ''], [3, ''], [10, ''], [5, 'm'], [7, '7'], [0, 'm7'], [8, 'maj7'], [2, 'm7b5'], [0, 'm']] }, tonics = { major: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], minor: ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'] };
  for (const mode in rows) for (const k of tonics[mode]) for (const [meter, bar] of [['4/4', 4], ['3/4', 3], ['6/8', 2], ['12/8', 4], ['7/8', 3.5]]) for (let way = 0; way < 4; way++) {
    if (bar % 1 && way) continue; const want = on(pcOf(k), rows[mode]), p = song({ key: `${k} ${mode}`, meter, bar, bars: want.length, tracks: band(want, { bar, way, melody: way % 2 === 0 }) }), got = chordsOf(p), where = `${k} ${mode} ${meter} way ${way}: ${got.map(c => c.name).join(' ')}`;
    assert.equal(got.length, want.length, where); want.forEach((c, i) => assert.deepEqual([got[i].root, got[i].kind], [c.root, c.kind], where)); const f = facts(p); assert.ok(f.heard.agrees && f.heard.key.endsWith(mode) && pcOf(f.heard.key) === pcOf(k), `${where} | ${JSON.stringify(f.heard)}`); assert.deepEqual(checks(p).filter(c => c.kind !== 'key' && c.weight > 0.7 && way !== 0 && way !== 2), [], where);
  }
  const inKey = (key, row) => names(song({ key, bars: row.length, tracks: band(on(pcOf(key), row)) })); assert.equal(inKey('Gb major', [[0, ''], [5, 'maj7'], [2, 'm7'], [3, 'm']]).split(' ').slice(0, 3).join(' '), 'Gb Cbmaj7 Abm7'); assert.equal(inKey('F# major', [[0, ''], [5, 'maj7'], [11, 'm7b5']]), 'F# Bmaj7 E#m7b5'); assert.equal(inKey('Ab major', [[0, ''], [5, ''], [5, 'm'], [10, '']]), 'Ab Db Dbm Gb');
});
test('slash chords, suspended ones, two chords in a bar', () => {
  const pad = l => ({ name: 'Pad', role: 'pad', notes: l.flatMap((c, i) => c.map(n => [i * 4, n, 4])) }), bass = l => ({ name: 'Bass', role: 'bass', notes: l.map((n, i) => [i * 4, n, 4]) });
  assert.equal(names(song({ bars: 4, tracks: [pad([[60, 64, 67], [62, 67, 71], [60, 65, 69], [61, 64, 69]]), bass([40, 47, 43, 37])] })), 'C/E G/B F/G A/C#'); assert.equal(names(song({ bars: 4, tracks: [pad([[60, 62, 67], [62, 67, 72], [65, 67, 72, 74], [60, 62, 64, 67]]), bass([36, 43, 43, 36])] })), 'Csus2 Gsus4 G7sus4 Cadd9');
  const two = song({ bars: 1, tracks: [{ name: 'Keys', role: 'chords', notes: [[0, 60, 2], [0, 64, 2], [0, 67, 2], [2, 62, 2], [2, 67, 2], [2, 71, 2]] }] }); assert.deepEqual(chordsOf(two).map(c => [c.at, c.len, c.name]), [[0, 2, 'C'], [2, 2, 'G/D']].map(x => x)); assert.equal(chordAt(two, 3).root, 7);
});
test('a melody alone, gaps, nothing at all', () => {
  const tune = song({ bars: 4, tracks: [{ name: 'Tune', role: 'vocal', notes: [[0, 60], [1, 60], [2, 67], [3, 67], [4, 69], [5, 69], [6, 67, 2], [8, 65], [9, 65], [10, 64], [11, 64], [12, 62], [13, 62], [14, 60, 2]] }] }), f = facts(tune); assert.equal(f.heard.key, 'C major'); assert.ok(f.chords.every(c => c.sure < 0.4), 'only a guess'); assert.equal(f.drums, null);
  const none = facts(song({ bars: 4 })); assert.equal(none.chords.length, 4); assert.ok(none.chords.every(c => c.name === null)); assert.equal(none.heard, null); assert.equal(none.sections.length, 1); assert.deepEqual(checks(song({ bars: 4 })), []); assert.doesNotThrow(() => facts({ ...M.emptySong(), sections: [] }));
  assert.equal(names(song({ bars: 3, tracks: band([on(0, [[0, '']])[0], null, on(0, [[7, '']])[0]]) })), 'C - G');
});
test('a chord that is cut in two blocks is still held', () => { const p = song({ bars: 2, tracks: [{ name: 'Pad', role: 'pad', notes: [60, 64, 67].map(n => [0, n, 8]) }] }), [q] = M.splitClips(p, ['pad-block'], 4); assert.equal(q.clips.length, 2); assert.equal(names(q), 'C C'); });
test('the key: what the notes say against what is written, and a last chorus that goes up', () => {
  const wrong = facts(song({ key: 'C minor', bars: 8, tracks: band(on(2, [[0, ''], [9, 'm'], [5, ''], [7, ''], [0, ''], [9, 'm'], [5, ''], [0, '']])) })); assert.equal(wrong.heard.key, 'D major'); assert.equal(wrong.heard.agrees, false);
  const row = [[0, ''], [7, ''], [9, 'm'], [5, '']], up = facts(song({ bars: 12, sections: [['Verse', 1, 4], ['Chorus', 5, 4, 1], ['Chorus 2', 9, 4, 1]], tracks: band([...on(0, row), ...on(0, row), ...on(2, row)]) })); assert.deepEqual(up.sections.map(s => s.key || ''), ['', '', 'D major']);
  assert.ok(facts(one).heard.agrees && facts(twelve).heard.agrees && ![one, twelve].some(p => facts(p).sections.some(s => s.key))); assert.equal(readKey(' f# m'), 'F# minor'); assert.equal(readKey('Bb'), 'Bb major'); assert.equal(readKey('H major'), null); assert.equal(hearKey(new Float64Array(12)), null); assert.equal(spell(11, parseKey('Gb major')), 'Cb'); assert.deepEqual(scaleOf(parseKey('F# major')), ['F#', 'G#', 'A#', 'B', 'C#', 'D#', 'E#']);
});
test('sections, energy, instruments, drums', () => {
  for (const [n, k] of [['Pre-Chorus 1', 'pre'], ['Chorus 1 (TIKTOK HOOK)', 'hook'], ['Drop', 'hook'], ['Breakdown (ring-back tone)', 'break'], ['Intro (false start, take two)', 'intro'], ['Build', 'pre'], ['Song', 'other'], ['Middle 8', 'bridge'], ['Fade out', 'outro']]) assert.equal(kindOf(n), k, n);
  for (const p of [one, twelve]) { const f = facts(p), e = k => f.sections.filter(s => s.kind === k).map(s => s.energy); assert.ok(Math.max(...e('verse'), ...e('intro'), ...e('outro')) < Math.min(...e('hook')) - 0.1, 'the hook is the fullest'); assert.equal(Math.max(...f.sections.map(s => s.energy)), f.sections.findLast(s => s.hook).energy); }
  const d = facts(twelve).drums; assert.deepEqual([d.track, d.kick, d.snare, d.hat], ['drums', 0, 1, 2], 'a tick on the back beat stands for the snare, a shaker for the hat'); const k = facts(one).drums; assert.deepEqual([k.kick, k.snare, k.hat, k.open], [0, 1, 2, 3]);
  const four = [0, 1, 2, 3], apart = facts(song({ bars: 1, tracks: [{ name: 'Boom', role: 'drums', rows: ['Deep one'], notes: four.map(t => [t, 60]) }, { name: 'Clap', role: 'drums', rows: ['Clap'], notes: [[1, 60], [3, 60]] }, { name: 'Hats', role: 'drums', rows: ['Open hat', 'Closed hat'], notes: [[0.5, 60, 1, 1, 0], ...[0, 0.5, 1, 1.5].map(t => [t, 60, 1, 1, 1])] }, { name: 'My sound', role: 'keys', notes: four.map(t => [t, 33, 0.5]) }, { name: 'New 808', role: 'keys', notes: [[0, 60]] }] }));
  assert.deepEqual(apart.drums.parts, { open: { track: 'hats', row: 0 }, kick: { track: 'boom', row: 0 }, snare: { track: 'clap', row: 0 }, hat: { track: 'hats', row: 1 } }); assert.deepEqual(apart.tracks.map(t => t.part), ['drums', 'drums', 'drums', 'bass', 'bass']);
  const q = { ...one, tracks: one.tracks.map(t => t.id === 'bass' ? { ...t, duck: { by: 'drums', row: 0, db: 6, ms: 150 }, rack: [{ i: 0, fx: 'reverb', a: {} }, { i: 1, fx: 'echo', a: {}, off: 1 }] } : t) }, f = facts(q); assert.deepEqual(f.ducks, [{ track: 'bass', by: 'drums', row: 0, db: 6, ms: 150 }]); assert.deepEqual(f.tracks.find(t => t.id === 'bass').effects, ['reverb']);
});
test('reading and writing chord names', () => {
  const says = t => { const c = readChord(t); return c && `${c.name} ${[...c.pcs].sort((a, b) => a - b).join()}`; }; assert.equal(says('f#m7'), 'F#m7 1,4,6,9'); assert.equal(says('C maj7'), 'Cmaj7 0,4,7,11'); assert.equal(says('CM7'), 'Cmaj7 0,4,7,11'); assert.equal(says('A min'), 'Am 0,4,9'); assert.equal(says('Bb/D'), 'Bb/D 2,5,10'); assert.equal(says('G7sus'), 'G7sus4 0,2,5,7'); assert.equal(says('C♯°'), 'C#dim 1,4,7'); for (const t of ['', 'H7', 'Cxyz', null]) assert.equal(readChord(t), null); assert.equal(chordName({ root: 11, kind: 'maj7', bass: 3 }, parseKey('Gb major')), 'Cbmaj7/Eb');
});
test('corrections win, are seen everywhere, follow their section and can be taken back', () => {
  let p = fix.setChord(one, [36, 40], 'e maj7'); assert.equal(names(p, 36, 36), 'Emaj7'); assert.equal(chordAt(p, 35 * 4 + 1).by, 'you'); assert.equal(names(p, 37, 39), names(one, 37, 39)); M.checked(JSON.parse(JSON.stringify(p))); assert.throws(() => fix.setChord(one, 3, 'nonsense'), /no chord/);
  const at = one.sections.findIndex(s => s.name.startsWith('Chorus 1')), moved = M.repeatSection(M.moveSection(p, at, -1), at - 1), bar = moved.sections[at - 1].t / 4 + 2; assert.equal(names(moved, bar, bar), 'Emaj7', 'moved with its section'); assert.equal(names(moved, bar + 17, bar + 17), 'Emaj7', 'also in a copy of it');
  p = fix.setKind(p, 1, 'hook'); p = fix.setPart(p, 'pad', 'lead'); p = fix.setKey(p, 'c# minor'); const f = facts(p); assert.deepEqual([f.sections[1].kind, f.sections[1].hook, f.sections[1].by, f.tracks.find(t => t.id === 'pad').part, f.key], ['hook', true, 'you', 'lead', 'C# minor']);
  const l = fix.corrections(p); assert.deepEqual(l.map(c => [c.what, c.where, c.now, c.was]), [['key', 'The song', 'C# minor', 'E major'], ['kind', 'Verse 1', 'Chorus', 'Verse'], ['part', 'Synth chords', 'Lead', 'Pad'], ['chord', 'Bars 36, 40', 'Emaj7', 'E']]); const back = l.reduce((q, c) => c.undo(q), p); assert.ok(M.same(back, one)); assert.equal(back.brain, undefined); assert.ok(fix.likeBar(one, 36).includes(40));
  for (const brain of [{ chords: 'x', kinds: [1], parts: 3, notes: 'no' }, { chords: { '3/0:1': 5 }, kinds: { '0/0': 'constructor' }, parts: { bass: 'toString' }, notes: [null, 7] }]) { const q = { ...one, brain }; assert.equal(names(q), names(one)); assert.deepEqual(facts(q).sections.map(s => s.kind), facts(one).sections.map(s => s.kind)); assert.deepEqual(new Brain({ project: q }).notes, []); }
});
test('checks: quiet on the finished songs, loud on wrong notes', () => {
  for (const p of [one, twelve]) assert.deepEqual(checks(p).map(c => c.text), []); const rate = (p, id, pick, change) => { const l = pick(p, id); let n = 0; const some = l.filter((_, i) => i % Math.max(1, Math.floor(l.length / 15)) === 0); for (const s of some) if (checks(change(p, s)).length) n++; return n / some.length; };
  const held = (p, id) => sounding(p, id).filter(s => (s.t + 1e-3) % p.bar < 0.02 && s.m.l >= 0.8), blocks = (p, id) => p.clips.filter(c => p.patterns.find(q => q.id === c.p).track === id), off = d => (p, s) => M.pitchNotes(p, s.q.id, [s.m.i], n => n + d), up = (p, c) => M.transposeClips(p, [c.id], 1);
  for (const p of [one, twelve]) for (const d of [1, -1]) assert.ok(rate(p, 'vocal', held, off(d)) > 0.7, `${p.week}: a held note of the voice ${d}`); assert.ok(rate(one, 'bass', blocks, up) > 0.8); assert.ok(rate(twelve, 'sub', blocks, up) > 0.6); assert.ok(rate(one, 'pad', blocks, up) > 0.9); assert.ok(rate(twelve, 'pad', blocks, up) > 0.9);
  const [two] = M.addTrack(one, { name: 'Second bass', role: 'bass', kind: 'notes', voices: one.tracks.find(t => t.id === 'bass').voices }), [q, pat] = M.addPattern(two, 'second-bass', 8, 'x'), r = M.addClip({ ...q, patterns: q.patterns.map(x => x.id === pat ? { ...x, notes: [{ t: 0, n: 38, l: 6, i: 0 }] } : x) }, pat, 160, 8)[0], said = checks(r); assert.ok(said.some(c => c.kind === 'bass' && /Bass and Second bass|Second bass and Bass/.test(c.text) && c.bars.includes(41)), said.map(c => c.text).join('; '));
  const s = held(one, 'vocal').find(x => x.t > 140 && checks(off(1)(one, x)).length), bad = off(1)(one, s); assert.ok(checks(bad, [[s.t - 0.1, s.t + 1]]).length); assert.deepEqual(checks(bad, [[0, 8]]), []);
});
test('fast: an edit costs a fraction of the first reading', () => { const fresh = key => { const p = { ...M.setSong(one, { key }) }, t = performance.now(); chordsOf(p); return performance.now() - t; }, edit = i => { const p = M.setTrack(one, 'bass', { vol: 0.9 + i / 1000 }), t = performance.now(); chordsOf(p); return performance.now() - t; }; chordsOf(one); fresh('A major'); const first = ['B major', 'D major', 'G major', 'F# major', 'C# minor'].map(fresh).sort((a, b) => a - b)[2], again = Array.from({ length: 11 }, (_, i) => edit(i)).sort((a, b) => a - b)[5]; assert.ok(again < first * 0.8, `${again} against ${first} ms`); });
test('corrections when the song is rearranged or transposed', async () => {
  const { OPS } = await import('../../src/ops.js'), at = (p, b) => names(p, b, b), list = p => fix.corrections(p).map(c => `${c.where}: ${c.now}`);
  let p = fix.setChord(fix.setKey(one, 'E mixolydian'), 36, 'Emaj7'); p = OPS.key(p, { by: 2 }).p; assert.equal(at(p, 36), 'F#maj7'); assert.equal(fix.corrections(p)[0].was, 'F# major'); p = OPS.key(one, { by: 2 }).p; assert.deepEqual(fix.corrections(p), [], 'a transposition is no correction'); assert.equal(p.brain, undefined);
  p = OPS.insert_bars(fix.setChord(one, 40, 'Emaj7'), { at: 37, count: 2 }).p; assert.equal(at(p, 42), 'Emaj7'); assert.deepEqual(list(p), ['Bar 42: Emaj7']); p = OPS.remove_bars(p, { bars: '37-38' }).p; assert.deepEqual(list(p), ['Bar 40: Emaj7']); assert.deepEqual(list(OPS.remove_bars(p, { bars: '40' }).p), []);
  p = OPS.insert_bars(one, { at: 27, count: 4, name: 'Extra' }).p; assert.equal(new Set(facts(p).sections.map(s => s.id)).size, p.sections.length); assert.doesNotThrow(() => M.checked(p));
  p = M.repeatSection(fix.setChord(one, 37, 'Amaj7'), 3); assert.deepEqual(list(p), ['Bars 37, 54: Amaj7']); p = fix.setChord(p, 54, null); assert.deepEqual(list(p), ['Bar 37: Amaj7'], 'only the copy'); assert.ok(M.same(fix.corrections(p)[0].undo(p), M.repeatSection(one, 3)));
  p = M.repeatSection(fix.setKind(one, 3, 'verse'), 3); p = fix.setKind(p, 4, null); assert.deepEqual(facts(p).sections.slice(3, 5).map(s => s.kind), ['verse', 'hook']); const [undo] = fix.corrections(p); assert.equal(fix.corrections(undo.undo(M.moveSection(p, 3, -1))).length, 0, 'taken back after a move');
  p = fix.setChord(one, 36, 'C G/B'); assert.equal(at(p, 36), 'C G/B'); assert.deepEqual(list(p), ['Bar 36: C G/B']); assert.equal(fix.setKey(one, 'G# major').key, 'Ab major'); for (const [a, b] of [['E7#9', 'E7'], ['A7b9', 'A7'], ['Cmaj13', 'Cmaj9'], ['A(add9)', 'Aadd9'], ['Am(maj7)', 'Ammaj7']]) assert.equal(readChord(a)?.name, b);
});
test('the Arranger keeps what was corrected, in the bars it lays out anew', async () => {
  const { asPlan } = await import('../../src/arrange/again.js'), { build } = await import('../../src/arrange/build.js'), p = fix.setKind(fix.setChord(one, 37, 'Amaj7'), 1, 'bridge'), a = asPlan(p); assert.deepEqual(fix.corrections(build(p, a)).map(c => `${c.where}: ${c.now}`), ['Verse 1: Bridge', 'Bar 37: Amaj7']);
  const less = build(p, { ...a, sections: a.sections.slice(1) }), l = fix.corrections(less).filter(c => c.what === 'chord').map(c => `${c.where}: ${c.now}`); assert.deepEqual(l, ['Bar 27: Amaj7']);
});
