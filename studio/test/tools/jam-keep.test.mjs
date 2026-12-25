import test from 'node:test';
import assert from 'node:assert/strict';
import { together } from './jam-try.mjs';
import { again, chapterOf, moments, songOf } from '../../src/jam/keep.js';
import { checked, pack } from '../../src/model.js';
import { compile } from '../../src/compile.js';
import { midiFile } from '../../src/export/midi.js';
import { DRUMS } from '../../src/jam/kit.js';
const jam = (n, asks, seconds, o = {}) => { const left = [...asks], got = [], R = together(n, { loose: 0.015, seed: 3, seconds, ...o }, { each(j, now) { while (left.length && now >= left[0][0]) { const at = j.ask(left.shift()[1]); got.push(at); } o.more?.(j, now); } }); return { ...R, got }; };
const near = (a, b, d = 0.02) => Math.abs(a - b) < d;

test('the moment the person said was nice comes first; the drop and the loud part are there, too', t => {
  const R = jam('minorWalk', [[60, 'nod'], [75, 'build']], 140, { level: b => b >= 150 ? 1.5 : 1 }), c = chapterOf(R.jam), l = moments(c); t.diagnostic(l.map(m => `${m.from}-${m.to} ${m.why.join(' + ')}`).join(' · ')); assert.match(l[0].why.join(), /nice/); assert.ok(l[0].from < R.got[0] && l[0].to >= R.got[0] - 4); assert.ok(l.some(m => m.why.includes('The drop'))); assert.ok(l.some(m => m.why.includes('You played hardest here'))); for (const [i, a] of l.entries()) { assert.equal((a.from - c.one) % c.bar, 0); for (const b of l.slice(i + 1)) assert.ok(Math.min(a.to, b.to) - Math.max(a.from, b.from) <= 8, 'they hardly overlap'); }
});
test('a song made of a moment plays exactly what was played, and is a valid song', () => {
  for (const n of ['minorWalk', 'shuffle', 'waltz', 'seven', 'chordsPop']) {
    const R = jam(n, [[45, 'solo']], 80), c = chapterOf(R.jam, [[-1, 'piano']]), m = moments(c)[0], s = songOf(c, { ...m, title: 'A jam' }), back = checked(JSON.parse(JSON.stringify(pack(s)))); assert.equal(back.tracks.length, s.tracks.length); assert.equal(s.length, m.to - m.from, n); assert.ok(near(s.sections.reduce((a, x) => a + x.len, 0), s.length));
    const all = id => s.clips.flatMap(k => { const q = s.patterns.find(p => p.id === k.p); return q.track === id ? q.notes.map(x => ({ ...x, b: k.t + x.t })) : []; }), you = c.you.filter(x => x.b >= m.from - 0.12 && x.b < m.to - 0.12), mine = all('you-piano'); assert.equal(mine.length, you.length, n); for (const x of you) assert.ok(mine.some(y => y.n === x.n && near(y.b, Math.max(x.b - m.from, 0))), `${n} ${x.b}`);
    for (const who of ['drums', 'bass', 'keys', 'lead']) { const want = c.band.filter(x => x.who === who && x.b >= m.from - 0.01 && x.b < m.to - 0.01), got = all(who); assert.equal(got.length, want.length, `${n} ${who}`); for (const x of want) assert.ok(got.some(y => near(y.b, Math.max(x.b - m.from, 0)) && y.n === x.n && (who !== 'drums' || y.x === undefined && x.x === DRUMS[0] || y.x === DRUMS.indexOf(x.x))), `${n} ${who} ${x.b}`); }
    const k = compile(s); assert.ok(k.notes.length >= mine.length); assert.ok(midiFile(s).length > 500); assert.equal(again(c, m.from, m.to).length, you.length + c.band.filter(x => x.b >= m.from - 0.01 && x.b < m.to - 0.01).length);
  }
});
test('tidy puts the notes on the grid', () => { const c = chapterOf(jam('funk', [], 40).jam), m = moments(c)[0], s = songOf(c, { ...m, tidy: 1 }), l = s.patterns.filter(p => p.track.startsWith('you')).flatMap(p => p.notes); assert.ok(l.length > 10 && l.every(x => near(x.t * 4, Math.round(x.t * 4), 0.01))); });
test('when the tempo changes for good, what came before is kept as a chapter of its own', () => {
  const kept = [], a = [[0, 57, 1], [1, 60, 0.5], [1.5, 62, 0.5], [2, 64, 1.5], [3.5, 62, 0.5], [4, 60, 1], [5, 57, 0.5], [5.5, 55, 0.5], [6, 57, 1.5]], two = { key: 'A minor', bar: 4, len: 160, bpm: 92, notes: Array.from({ length: 20 }, (_, k) => a.map(([b, n, l]) => [k < 8 ? b + 8 * k : 64 + ((k - 8) * 8 + b) * 0.8, n, l])).flat() }, R = jam(two, [], 88, { bpm: 92, more: j => { j.onChapter ||= () => kept.push(chapterOf(j)); } }); kept.push(chapterOf(R.jam)); assert.equal(kept.length, 2); assert.ok(near(kept[0].bpm, 92, 3) && near(kept[1].bpm, 115, 4), kept.map(k => k.bpm).join()); assert.ok(kept[0].you.at(-1).t < kept[1].band[0].t + 1 && moments(kept[0]).length && moments(kept[1]).length);
});
test('nothing much was played: nothing is offered', () => { const { jam: j } = jam('minorWalk', [], 6); const c = chapterOf(j); assert.ok(!c || !moments(c).length); });

test('the band has recorded drums: harder means another recording, the same one never twice in a row, and a song made of it has the room too', async () => {
  const { stage, DRUMS, MIX } = await import('../../src/jam/kit.js'), { noteLayers } = await import('../../src/compile.js'), p = stage(), t = p.tracks.find(t => t.id === 'drums'), zone = (x, v, turn) => noteLayers({ ...p, bpm: 60 }, t, { t: 0, n: 60, l: 0.25, v, x: DRUMS.indexOf(x) }, { turn }).layers.find(l => /sampler/.test(l.def)).buf;
  for (const x of DRUMS) { assert.notEqual(zone(x, 0.6, 0), zone(x, 0.6, 1), x); } for (const x of ['kick', 'snare']) assert.equal(new Set([0.3, 0.7, 1.05].map(v => zone(x, v, 0))).size >= (x === 'kick' ? 3 : 3), true, x); assert.ok(p.mix === MIX && p.tracks.every(t => t.id === 'bass' || t.send > 0));
});
