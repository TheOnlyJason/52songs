// node --test studio/test/tools/ghost.test.mjs   what Ghostwriter writes: in the key and the chords, in reach, three different ideas, in time, and a loop that stays whole
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { checked, emptySong, index, pack, prepare, addTrack, addPattern, addClip, addNote, rowOf, setTrack } from '../../src/model.js';
import { inKey, parseKey } from '../../src/theory.js'; import { keep, place, stretch, suggest } from '../../src/ghost/suggest.js';
const song = w => prepare(JSON.parse(readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url)))), songs = ['01', '12'].map(song), sig = r => r.notes.map(n => `${n.t}/${n.row ?? n.n}`).join();
const loops = p => p.patterns.filter(q => index(p).tracks.get(q.track).role !== 'fx' && q.notes.length > 3 && q.len >= p.bar * 2);
/** the loop with only its first bars */
export const cut = (p, q, beats) => ({ ...p, patterns: p.patterns.map(x => x === q ? { ...x, notes: x.notes.filter(n => n.t < beats - 1e-3) } : x) });

test('every loop of both songs gets ideas that fit in: inside the new bars, in reach, in the loop as it was, saved and opened again', () => {
  for (const p of songs) for (const q of loops(p)) for (let idea = 0; idea < 3; idea++) {
    const t = index(p).tracks.get(q.track), clip = index(p).uses.get(q.id)[0].id, r = suggest(p, { pattern: q.id, clip, idea }); assert.ok(r, `${t.id} ${q.name}`); assert.ok(r.title && r.bars >= 1 && r.bars <= 4);
    for (const n of r.notes) { assert.ok(n.t >= r.at - 1e-3 && n.t < r.at + r.len - 1e-3 && n.l > 0 && n.v > 0, `${t.id} ${q.name} ${JSON.stringify(n)}`); if (t.kind === 'drums') assert.ok(t.rows[n.row]); else assert.ok(n.n > 20 && n.n < 108); }
    const k = keep(p, q.id, r), now = index(k).pats.get(q.id); assert.equal(now.notes.length, q.notes.length + r.notes.length); assert.equal(new Set(now.notes.map(n => n.i)).size, now.notes.length); assert.ok(now.len >= r.at + r.len - 1e-3); for (const n of q.notes) assert.ok(now.notes.includes(n)); checked(JSON.parse(JSON.stringify(pack(k))));
  }
});
test('three ideas are three ideas', () => { let same = 0, all = 0; for (const p of songs) for (const q of loops(p)) { const l = [0, 1, 2].map(idea => sig(suggest(p, { pattern: q.id, idea }))); all++; if (new Set(l).size < 3) same++; } assert.ok(same / all < 0.05, `${same} of ${all} loops get the same idea twice`); });
test('the same place gives the same idea, at once', () => { for (const p of songs) for (const q of loops(p).slice(0, 12)) assert.equal(sig(suggest(p, { pattern: q.id, idea: 1 })), sig(suggest(p, { pattern: q.id, idea: 1 }))); const p = song('01'), q = loops(p)[5], t0 = performance.now(); for (let i = 0; i < 10; i++) suggest(p, { pattern: q.id, idea: i % 3 }); assert.ok((performance.now() - t0) / 10 < 90); });
test('up to the next full phrase', () => { assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(stretch), [1, 2, 1, 4, 3, 2, 1, 4]); });

/** a new song with one instrument and these notes: [[beat, pitch, length], ...] */
const fresh = (role, notes, { key = 'A minor', bars = 2, bar = 4, meter } = {}) => { let p = emptySong({ key, bar, ...(meter ? { meter } : {}) }), id, q, i; [p, id] = addTrack(p, { name: 'One', role, kind: 'notes', voices: [{ len: 1, layers: [{ y: 'tri', m: 's', amp: 1, a: { sustain: 1 } }] }], scale: { tri: [] } }); [p, q] = addPattern(p, id, bars * bar); [p] = addClip(p, q, 0); for (const [t, n, l] of notes) [p, i] = addNote(p, q, { t, n, l }); return [p, q]; };
test('a new song without anything else: two bars become eight, in the key', () => {
  for (const [role, key, notes] of [['lead', 'A minor', [[0, 69, 1], [1, 72, 0.5], [1.5, 71, 0.5], [2, 69, 1], [4, 67, 1], [5, 69, 0.5], [5.5, 71, 0.5], [6, 72, 2]]], ['bass', 'A minor', [[0, 45, 1.5], [1.5, 45, 0.5], [2, 45, 1], [4, 41, 1.5], [5.5, 41, 0.5], [6, 41, 1]]], ['chords', 'A minor', [[0, 57, 4], [0, 60, 4], [0, 64, 4], [4, 57, 4], [4, 60, 4], [4, 65, 4]]]]) for (const idea of [0, 1, 2]) {
    let [p, q] = fresh(role, notes, { key }); for (let k = 0; k < 2; k++) p = keep(p, q, suggest(p, { pattern: q, idea })); const now = index(p).pats.get(q), k = parseKey(key); assert.equal(now.len, 32); assert.ok(now.notes.every(n => inKey(n.n, k)), `${role} ${idea}`); const starts = l => new Set(l.map(n => Math.floor(n.t / 4))); assert.ok(starts(now.notes).size >= 7, `${role} ${idea}: bars with notes ${[...starts(now.notes)]}`);
  }
});
test('a line ends where a phrase of eight bars ends: at home, and with room to breathe', () => { const notes = []; for (let b = 0; b < 4; b++) for (const [t, n, l] of [[0, 69, 1], [1, 71, 0.5], [1.5, 72, 0.5], [2, 74, 1], [3, 72, 1]]) notes.push([b * 4 + t, n, l]); const [p, q] = fresh('lead', notes, { bars: 4 }), r = suggest(p, { pattern: q }), last = r.notes.at(-1); assert.ok([9, 0].includes(last.n % 12), `ends on ${last.n}`); assert.ok(last.t + last.l <= 31.8 && last.l >= 1); });
test('what is heard counts: a loop that a block or its instrument plays higher', () => { const p = song('01'), q = p.patterns.find(x => x.track === 'bass' && x.name === 'Chorus A'), clip = index(p).uses.get(q.id)[0].id, key = parseKey(p.key), up = setTrack(p, 'bass', { tr: 2 }), r = suggest(up, { pattern: q.id, clip, at: 16 }); assert.ok(r.notes.every(n => inKey(n.n + 2, key))); });
test('free bars inside the loop come first, then the room behind the block', () => {
  const [p, q] = fresh('lead', [[0, 69, 1], [1, 72, 1], [2, 71, 1]], { bars: 4 }); assert.deepEqual([place(p, { pattern: q }).at, place(p, { pattern: q }).bars], [4, 1]); assert.equal(index(keep(p, q, suggest(p, { pattern: q }))).pats.get(q).len, 16);
  const w = song('01'), l = w.patterns.find(x => x.track === 'bass' && x.name === 'Chorus A'); assert.equal(place(w, { pattern: l.id }), null); assert.ok(place(w, { pattern: l.id }, true));
});
test('drums: only rows that are there, and a fill at the end of a phrase', () => { const p = song('01'), q = p.patterns.find(x => x.track === 'drums' && x.name === 'Chorus B'), t = index(p).tracks.get('drums'), r = suggest(cut(p, q, 16), { pattern: q.id, at: 16, bars: 4 }), last = r.notes.filter(n => n.t >= 28); assert.ok(last.some(n => /tom/i.test(t.rows[n.row]))); assert.ok(q.notes.every(n => rowOf(t, n) >= 0)); });
