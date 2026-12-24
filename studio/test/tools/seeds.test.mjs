import test from 'node:test';
import assert from 'node:assert/strict';
import { SEEDS } from '../../src/rack/seeds.js';
import { build, styleOf } from '../../src/rack/styles.js';
import { chordOf, voicings, timeline } from '../../src/rack/voicing.js';
import { look } from './seeds-look.mjs';

const all = Object.entries(SEEDS).flatMap(([id, s]) => s.turns.map((_, turn) => [id, turn]));
test('every tune fits its chords, breathes, has one summit, stays above its answer and within what its instrument plays', () => { for (const [id, turn] of all) assert.deepEqual(look(id, turn).faults, [], `${id} ${turn}`); });
test('two songs of a style do not share their tune', () => {
  const like = (a, b) => { const n = Math.min(a.length, b.length); return a.slice(0, n).filter((x, i) => x === b[i]).length / n; };
  for (const id of Object.keys(SEEDS)) { const l = SEEDS[id].turns.map((_, t) => look(id, t)); for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) { assert.ok(l[i].rhythms.filter(r => l[k].rhythms.includes(r)).length <= 4, `${id} ${i} and ${k}: the rhythm`); assert.ok(like(l[i].contour, l[k].contour) < 0.75, `${id} ${i} and ${k}: the line`); assert.notEqual(SEEDS[id].turns[i].chords, SEEDS[id].turns[k].chords); } }
});
test('what lies ready is marked with where it belongs, and plays nowhere yet', () => {
  for (const [id, turn] of all) { const p = build({ style: id, turn }), parts = p.patterns.map(q => ({ ...q, part: q.part?.replace(/ ?\blike\d+/, '') })).filter(q => q.part), placed = new Set(p.clips.map(c => c.p)); for (const word of ['verse', 'verse2', 'pre', 'pre2', 'build pre2', 'bridge break', 'last', 'answer hook2', 'ornament hook2', 'build pre']) assert.ok(parts.some(q => q.part === word), `${id} ${turn}: ${word}`); assert.ok(parts.every(q => !placed.has(q.id)));
    for (const word of ['verse', 'verse2']) assert.deepEqual([...new Set(parts.filter(q => q.part === word).map(q => q.track))].sort(), p.tracks.filter(t => !['backing'].includes(t.role) && parts.some(q => q.track === t.id && /verse|build/.test(q.part))).map(t => t.id).sort(), `${id}: everybody who plays in the verse has it in its chords`); }
});
test('chords are voiced close to one another', () => { for (const [id, turn] of all) { const v = voicings(timeline(SEEDS[id].turns[turn].chords), { low: 53, high: 70, voices: 3 }); v.slice(1).forEach((x, i) => assert.ok(x.every((n, k) => Math.abs(n - v[i][k]) <= 9), `${id} ${turn} ${v[i]} ${x}`)); } assert.deepEqual(chordOf('Eb/G').bass, 7); assert.throws(() => chordOf('Hm')); assert.ok(styleOf('pop').parts.length); });
