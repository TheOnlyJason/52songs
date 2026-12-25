import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../../src/model.js';
import * as sounds from '../../src/sounds/library.js';
import { songOf } from '../../src/year/make.js';
import { chordOf } from '../../src/rack/voicing.js';
import { reminds } from '../../src/fresh/known.js';

import { sorted, yearly } from '../../src/year/count.js';

const file = f => JSON.parse(readFileSync(new URL(f, import.meta.url))); sounds.load(file('../../src/sounds/library.json')); const plans = file('../../src/year/songs.json'), cards = file('../../src/year/cards.json'), slate = file('../../../slate.json').songs, all = Object.keys(plans).map(Number), song = w => songOf(plans[w], { title: 'x', week: 'otestyear' });
test('the wall has all 52 weeks as slate.json has them, in few words', () => {
  assert.deepEqual(cards.map(c => [c.week, c.title]), slate.map(s => [s.week, s.title]), 'after a change to slate.json: node tools/studio_year.mjs'); assert.equal(all.length, 50); for (const c of cards) { assert.ok(c.say.length > 40 && c.say.length < 230, `${c.week}: ${c.say.length}`); assert.ok(c.say.split(/[.?!](?:\s|$)/).filter(Boolean).length <= 3, `${c.week}`); assert.ok(c.done || c.stand.every(p => p.length === 2)); }
});
test('every week is a song the page can open, in the tempo, key and meter of its idea', () => {
  for (const w of all) { const p = song(w), s = slate.find(x => x.week === w); M.checked(JSON.parse(JSON.stringify(M.pack(p)))); assert.ok([1, 2, 0.5].some(k => Math.abs(p.bpm - s.bpm * k) < 1), `${w}: ${p.bpm}`); assert.equal(p.key.split(' ')[0], s.key.split(' ')[w === 18 || w === 44 ? 3 : 0], `${w}: ${p.key}`); assert.equal(p.bar, w === 49 ? 3 : 4); assert.equal(/12\/8/.test(p.meter), /^12\/8/.test(s.feel)); for (const part of ['verse', 'verse2', 'pre', 'bridge', 'last']) assert.ok(p.patterns.some(q => q.part?.split(' ').includes(part)), `${w} ${part}`); assert.ok(new Set(p.tracks.map(t => t.name)).size === p.tracks.length); }
});
test('its tunes run along with no known one', () => { for (const w of all) for (const q of song(w).patterns) if (/^(Melody|Lead)/.test(q.name)) assert.equal(reminds([...q.notes].sort((a, b) => a.t - b.t)), null, `${w} ${q.name}`); });
test('no two weeks share a figure of bass, chords or keys', () => {
  const figures = w => plans[w].seeds.parts.filter(p => ['bass', 'chords', 'keys'].includes(p.role) && !p.ornament && !p.tune && !p.answer && p.hook?.some(b => !/^(-:4|c'?:4|r!?:4)$/.test(b))).map(p => `${p.role} ${p.hook}`), all_ = all.map(w => [w, figures(w)]); for (const [a, x] of all_) for (const [b, y] of all_) if (a < b) assert.ok(x.filter(f => y.includes(f)).length === 0, `weeks ${a} and ${b}: ${x.filter(f => y.includes(f))}`);
});
const look = w => { const p = plans[w], root = c => chordOf(c), row = p.seeds.turns[0].chords.split(/[\s|]+/).map(root), first = row[0].root, parts = p.seeds.parts; return { bpm: p.bpm, beat: p.kit.flatMap(([n, , t]) => [...t.split('|')[0]].flatMap((c, i) => /[xXort]/.test(c) ? [`${sounds.get(p.kit.find(r => r[0] === n)[1])?.kind || n} ${i}`] : [])), chords: row.map(c => `${(c.root - first + 12) % 12}${c.pcs.includes((c.root + 3) % 12) ? 'm' : ''}`), tune: p.seeds.turns[0].hook.replace(/[A-G][#b]?\d/g, 'x').split(' | '), sounds: [...p.kit.map(r => r[1]), ...parts.map(x => x.voice)] }; };
const shared = (a, b) => { const x = new Set(a), y = new Set(b); return [...x].filter(k => y.has(k)).length / new Set([...x, ...y]).size; }, along = (a, b) => a.filter((x, i) => x === b[i]).length / Math.max(a.length, b.length), alike = (a, b) => 0.3 * shared(a.beat, b.beat) + 0.25 * along(a.chords, b.chords) + 0.2 * along(a.tune, b.tune) + 0.15 * shared(a.sounds, b.sounds) + 0.1 * Math.max(1 - Math.abs(Math.log2(a.bpm / b.bpm)) * 4, 0);
test('no two weeks sound alike at the first press', () => {
  const l = all.map(w => [w, look(w)]), pairs = l.flatMap(([a, x], i) => l.slice(i + 1).map(([b, y]) => [alike(x, y), a, b])).sort((p, q) => q[0] - p[0]); if (process.env.LOOK) console.log(pairs.slice(0, 12).map(([n, a, b]) => `${n.toFixed(2)} ${a} ${b}`).join('\n')); assert.ok(pairs[0][0] < 0.6, `weeks ${pairs[0].slice(1)}: ${pairs[0][0].toFixed(2)}`); const leads = l.map(([w]) => plans[w].seeds.parts.find(p => p.tune).voice); assert.ok(new Set(leads).size > 32, `${new Set(leads).size} leads`);
});
const C = await import('../../src/year/count.js'), day = (m, d, h = 12) => new Date(2026, m - 1, d, h).getTime(), id = at => `o${at.toString(36)}a0`;
test('the weeks are those of the person: seven days each from the day of the first song', () => {
  assert.equal(C.born(id(day(8, 19))), day(8, 19)); assert.equal(C.born('12'), null); for (const song of [M.emptySong(), { week: `o${Date.now().toString(36)}` }]) assert.ok(Math.abs(C.born(song.week) - Date.now()) < 5000, `${song.week}: a hummed song has its day, too`); const first = day(8, 19, 23); for (const [at, w] of [[day(8, 19, 23), 1], [day(8, 25, 23), 1], [day(8, 26, 1), 2], [day(10, 28, 0), 11], [day(8, 10), 1]]) assert.equal(C.weekOf(first, at), w, new Date(at).toString()); assert.equal(C.weekOf(null), 0); assert.equal(C.weekOf(C.beginning(3, day(8, 19)), day(8, 19)), 3); assert.equal(C.weekOf(C.beginning(3, day(8, 19)), day(8, 26)), 4);
  const a = { week: id(day(8, 19)), real: true, gone: 1 }, b = { week: id(day(9, 1)), real: true }, tried = { week: id(day(2, 1)) }; assert.equal(C.beganAt([b, a, tried]), day(8, 19), 'a deleted song counts, a try does not'); assert.equal(C.beganAt([b, { ...a, year: 0 }]), day(9, 1)); assert.equal(C.beganAt([]), null); assert.equal(C.beganAt([a, { ...b, zero: [5e11, 2] }], [6e11, 1]), 5e11, 'what was said last'); assert.equal(C.beganAt([a], [6e11, 1]), 6e11);
});
test('a song belongs to the week it was begun in; one more of that week stands behind it', () => {
  const began = day(8, 19), a = { week: id(day(8, 20)), real: true }, b = { week: id(day(8, 22)), real: true }, c = { week: id(day(8, 27)), real: true }, tried = { week: id(day(8, 28)) }, own = { week: id(day(8, 28)), year: 5 }, none = { week: id(day(8, 28)), real: true, year: 0 }, order = l => l.map(s => s.week);
  const w = C.sorted([c, b, a, tried, own, none], began); assert.deepEqual([...w.keys()].sort(), [1, 2, 5]); assert.deepEqual(order(w.get(1)), order([a, b])); assert.deepEqual(order(C.ranked([a, { ...b, done: 1 }])), order([b, a])); assert.deepEqual(order(C.ranked([{ ...a, counts: 5 }, { ...b, done: 1 }])), order([a, b])); assert.deepEqual(C.tally(C.sorted([a, b, { ...c, done: 1 }], began)), { done: 1, begun: 1 }); assert.equal(C.said({ done: 1, begun: 2 }), 'One done, two begun');
});
test('a try of ten seconds is no song yet', async () => {
  const { build } = await import('../../src/rack/styles.js'), p = build({ style: 'rnb', title: 'My R&B song', week: 'oabcdefg' }), idea = { ...song(7), title: 'Signed For 2', given: 'Signed For 2', idea: 7 }, word = q => M.setNotes(q, q.patterns[0].id, q.patterns[0].notes.map((n, i) => i ? n : { ...n, w: 'home' })); for (const q of [p, idea, { ...p, title: 'My R&B song 3' }, { ...p, title: 'Tune, 24 Dec 18:05' }, { ...p, title: 'Like Long Way Home' }]) { assert.equal(C.real(q), false, q.title); assert.equal(C.real(M.pack(q)), false); }
  for (const q of [{ ...p, title: 'Long Way Home' }, { ...idea, title: 'Yellow Chalk' }, word(p), { ...p, sections: [...p.sections, p.sections[0]] }, { ...p, out: { mp3: 1 } }, { ...p, done: 1 }]) { assert.equal(C.real(q), true); assert.equal(C.real(M.pack(q)), true); } const hummed = { ...p, tracks: p.tracks.map((t, i) => i ? t : { ...t, aside: 1 }) }; assert.equal(C.real(hummed), true, 'a tune that was hummed and kept in a style'); assert.equal(C.real({ ...hummed, sketch: 1 }), false, 'the bare hum');
});
test('done is saved, told and part of the song', () => { const p = song(7), q = { ...p, done: 1e12 }; assert.ok(!M.same(p, q)); assert.deepEqual(M.changes(p, q), ['It is done']); assert.deepEqual(M.changes(p, { ...p, year: 0 }), ['It belongs to no week']); assert.equal(M.checked(JSON.parse(JSON.stringify(M.pack(q)))).done, 1e12); });
test('songs of the version before: the number of an idea is no week, a week the person gave is one', () => {
  const at = Date.now() - 864e5, id = `o${at.toString(36)}ab`, p = more => ({ week: id, ...yearly({ title: 'Signed For', patterns: [{ notes: [] }], sections: [{}, {}], tracks: [], ...more }) }), week = more => [...sorted([p(more)], at).keys()][0];
  assert.equal(week({ year: 7, idea: 7 }), 1); assert.equal(week({ year: 3, title: 'My week 3', sections: [{}] }), 1); assert.equal(week({ year: 5, since: at }), 5); assert.equal(week({ year: 5, idea: 7, since: 0 }), 5); assert.equal(week({ year: 7, idea: 7, zero: [at, at] }), 7); assert.equal(week({ year: 0, idea: 7 }), undefined);
});
