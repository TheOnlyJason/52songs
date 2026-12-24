import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import { whereIs } from '../../src/where.js';
import { toText } from '../../src/score.js';
import { chordsOf } from '../../src/brain/harmony.js';

const song = w => M.prepare(JSON.parse(fs.readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url)))), one = song('01'), twelve = song('12'), bars = (p, q) => whereIs(p, q)?.places.flatMap(({ bars: [a, b] }) => Array.from({ length: b - a + 1 }, (_, i) => a + i)), all = p => Array.from({ length: Math.round(p.length / p.bar) }, (_, i) => i + 1);
const written = (p, id, re) => all(p).filter(b => toText(p, id, [[(b - 1) * p.bar, b * p.bar]]).some(l => re.test(l)));

test('notes of an instrument, against the notes as Claude reads them', () => {
  assert.deepEqual(bars(one, 'where does the bass play Eb'), written(one, 'bass', / D#\d /)); assert.deepEqual(bars(one, 'Where does the bass play C#2?'), written(one, 'bass', / C#2 /)); const sub = twelve.tracks.find(t => t.name === 'Sub bass').id; assert.deepEqual(bars(twelve, 'where does the sub bass play Eb'), written(twelve, sub, / Eb\d /)); assert.deepEqual(bars(twelve, 'where does the bass play E'), []);
});
test('silence and playing add up to the whole song', () => {
  for (const [p, who] of [[one, 'kick'], [one, 'bass'], [twelve, 'piano'], [twelve, 'kick']]) { const on = bars(p, `where does the ${who} play`), off = bars(p, `where is the ${who} silent`); assert.deepEqual([...on, ...off].sort((a, b) => a - b), all(p), who); assert.ok(on.length && off.length); }
});
test('chords, however they are said, and sung words', () => {
  const of = (p, name) => [...new Set(chordsOf(p).filter(c => c.name === name).map(c => Math.floor(c.at / p.bar + 1e-3) + 1))]; for (const b of of(one, 'C#m')) assert.ok(bars(one, 'bars with C# minor').includes(b)); assert.deepEqual(bars(one, 'where is the chord A'), bars(one, 'bars with A major')); assert.match(whereIs(one, 'where is the chord A').title, /^Chord A$/); assert.deepEqual(bars(one, 'bars with F minor'), []);
  assert.ok(bars(one, 'where do we sing again').includes(7)); assert.deepEqual(bars(one, 'where is "zebra" sung'), []);
});
test('what is no such question is left alone', () => { for (const q of ['where is my car', 'where should I put the drop', 'where is the bass too loud', 'find the bass', 'bass', 'bar 35', 'mute drums', '']) assert.equal(whereIs(one, q), null, q); });
