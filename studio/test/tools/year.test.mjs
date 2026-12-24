import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../../src/model.js';
import * as sounds from '../../src/sounds/library.js';
import { songOf } from '../../src/year/make.js';
import { chordOf } from '../../src/rack/voicing.js';
import { reminds } from '../../src/fresh/known.js';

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
/** how much two weeks have in common at the first press, 0 to 1: beat, chords, tune, sounds, tempo */
const look = w => { const p = plans[w], root = c => chordOf(c), row = p.seeds.turns[0].chords.split(/[\s|]+/).map(root), first = row[0].root, parts = p.seeds.parts; return { bpm: p.bpm, beat: p.kit.flatMap(([n, , t]) => [...t.split('|')[0]].flatMap((c, i) => /[xXort]/.test(c) ? [`${sounds.get(p.kit.find(r => r[0] === n)[1])?.kind || n} ${i}`] : [])), chords: row.map(c => `${(c.root - first + 12) % 12}${c.pcs.includes((c.root + 3) % 12) ? 'm' : ''}`), tune: p.seeds.turns[0].hook.replace(/[A-G][#b]?\d/g, 'x').split(' | '), sounds: [...p.kit.map(r => r[1]), ...parts.map(x => x.voice)] }; };
const shared = (a, b) => { const x = new Set(a), y = new Set(b); return [...x].filter(k => y.has(k)).length / new Set([...x, ...y]).size; }, along = (a, b) => a.filter((x, i) => x === b[i]).length / Math.max(a.length, b.length), alike = (a, b) => 0.3 * shared(a.beat, b.beat) + 0.25 * along(a.chords, b.chords) + 0.2 * along(a.tune, b.tune) + 0.15 * shared(a.sounds, b.sounds) + 0.1 * Math.max(1 - Math.abs(Math.log2(a.bpm / b.bpm)) * 4, 0);
test('no two weeks sound alike at the first press', () => {
  const l = all.map(w => [w, look(w)]), pairs = l.flatMap(([a, x], i) => l.slice(i + 1).map(([b, y]) => [alike(x, y), a, b])).sort((p, q) => q[0] - p[0]); if (process.env.LOOK) console.log(pairs.slice(0, 12).map(([n, a, b]) => `${n.toFixed(2)} ${a} ${b}`).join('\n')); assert.ok(pairs[0][0] < 0.6, `weeks ${pairs[0].slice(1)}: ${pairs[0][0].toFixed(2)}`); const leads = l.map(([w]) => plans[w].seeds.parts.find(p => p.tune).voice); assert.ok(new Set(leads).size > 32, `${new Set(leads).size} leads`);
});
