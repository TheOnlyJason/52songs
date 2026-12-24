import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../src/model.js';
import { STYLES, build } from '../../src/rack/styles.js';
import { nextSteps } from '../../src/ghost/next.js';
import { cleared, empty, found, forgotten, mended, merged, noted } from '../../src/brain/habits.js';
import { shapeOf } from '../../src/arrange/shape.js';
import { chosen, continued, coursesOf, familyOf, knownOf, leaning, likeness, likings, mendedSongs, recordOf } from '../../src/brain/songs.js';

const song = (style, k = 1) => M.prepare(nextSteps(M.prepare(build({ style, week: `osong${String(k).padStart(4, '0')}` })), {}).find(x => x.id === 'song').make(0).project), CASTS = ['strings', 'voices', 'organ', 'guitar'].map(f => ({ id: f, band: ['tune:synth', 'chords:piano', `pad:${f}`], bpm: 70 }));
const rec = (k, more) => ({ w: `osong${String(k).padStart(4, '0')}`, at: k, style: 'R&B', key: 'F', mode: 'major', bpm: 70, meter: '4/4', band: ['tune:synth', 'chords:piano', 'pad:voices'], kit: [], hook: '5 4 9m 7', verse: '', form: 'V8 C8', began: 'style', given: ['piano', 'synth', 'voices'], n: 4, ...more }), diary = (...l) => ({ ...empty(), songs: Object.fromEntries(l.map(r => [r.w, r])) });

test('what is written down of a song: what it is made of, no word of theirs', () => {
  const p = song('rnb'), r = recordOf({ ...p, title: 'Secret', brain: { ...p.brain, notes: [{ text: 'my diary' }] } }); assert.equal(r.mode, 'major'); assert.equal(r.bpm, p.bpm); assert.ok(r.band.includes('chords:electric piano') && r.band.includes('keys:harp') && r.kit.includes('live-deep-kick') && !r.kit.includes('riser')); assert.match(r.hook, /^\d+m?( \d+m?)+$/); assert.match(r.form, /C\d/); assert.equal(r.began, 'style'); assert.ok(!/Secret|diary/.test(JSON.stringify(r))); assert.ok(JSON.stringify(continued(null, r)).length < 1000);
  for (const s of STYLES.filter(s => s.id !== 'empty')) { const q = continued(null, recordOf(song(s.id)), { byPage: true }); assert.deepEqual(mendedSongs({ [q.w]: q }), { [q.w]: q }, s.id); assert.ok(q.band.length >= 4, s.id); }
  assert.equal(familyOf({ kind: 'notes', role: 'pad', name: 'Soft voices', sound: 'real-strings', voices: [] }), 'strings', 'the sound counts, not what the row is still called'); for (const [sound, f] of [['real-english-horn', 'wind'], ['real-french-horn', 'brass'], ['real-alto-sax', 'wind'], ['wind-sax', 'wind'], ['wind-flute', 'wind']]) assert.equal(familyOf({ kind: 'notes', role: 'lead', name: 'Melody', sound, voices: [] }), f, sound);
});
test('what the page put in and the person took out, and what they put in themselves', () => {
  const a = { ...rec(1), given: undefined, n: undefined }, one = continued(null, a, { byPage: true }), cut = continued(one, { ...a, band: ['tune:synth', 'chords:piano', 'keys:guitar'] }); assert.deepEqual([cut.out, cut.mine], [['voices'], ['guitar']]);
  const back = continued(cut, { ...a, band: a.band }); assert.equal(back.out, undefined); const tool = continued(one, { ...a, band: [...a.band, 'backing:strings'] }, { byPage: true }); assert.ok(tool.given.includes('strings') && !tool.mine); assert.deepEqual(continued(tool, a).out, ['strings'], 'brought by a tool and taken out by hand');
  assert.equal(continued(tool, a, { byPage: true }).out, undefined, 'a tool that leaves something out is not the person');
});
test('the courses of the other songs, the latest last, in the words of the Arranger', () => {
  const p = song('pop'), r = recordOf(p); assert.equal(r.course, shapeOf(p)); assert.match(r.course, /^(intro|verse|hook) \d+ /); assert.equal(recordOf(M.prepare(build({ style: 'pop', week: 'osong0009' }))).course, undefined, 'a beat of one part has none');
  const d = diary(...Array.from({ length: 14 }, (_, k) => rec(k + 1, { course: `intro ${k + 1} full long outro 3 165` })), rec(20)); const l = coursesOf(d, rec(14).w); assert.equal(l.length, 12); assert.match(l.at(-1), /^intro 13 /); assert.deepEqual(mendedSongs({ [r.w]: { ...continued(null, r), course: 7 } }), {}); assert.deepEqual(coursesOf(empty()), []);
});
test('the next one is not like the last ones', () => {
  const d = diary(rec(1), rec(2), rec(3)); assert.equal(chosen(d, CASTS).at(-1).option.id, 'voices'); const keys = chosen(d, [{ id: 'same', mode: 'major', hook: '5 4 9m 7' }, { id: 'other', mode: 'minor', hook: '0m 8 3 10' }]); assert.equal(keys[0].option.id, 'other'); assert.ok(keys[0].like < 0.1 && keys[1].like > 0.9);
  assert.deepEqual(chosen(empty(), CASTS).map(x => x.option.id), CASTS.map(c => c.id), 'nobody known: as they came'); assert.equal(likeness(rec(1), rec(2)), 1); assert.equal(likeness({ mode: 'major' }, rec(1)), 1, 'an option says as much as it knows'); const wrapped = chosen(d, [{ project: 1, traits: CASTS[1] }, { project: 2, traits: CASTS[2] }]); assert.equal(wrapped[0].option.project, 2);
});
test('ten tries of an evening are not ten songs, but the next try is still another one', () => {
  const tries = Array.from({ length: 10 }, (_, k) => rec(20 + k, { n: 0, band: ['tune:synth', 'chords:piano', 'pad:organ'], given: ['synth', 'piano', 'organ'] })), d = diary(rec(1), rec(2), ...tries), of = l => Object.fromEntries(l.map(x => [x.option.id, x.like])), both = of(chosen(d, CASTS)); assert.ok(both.voices > both.guitar && both.organ > both.guitar, JSON.stringify(both));
  assert.ok(of(chosen(diary(rec(1), rec(2)), CASTS)).voices - both.voices < 0.35, 'the songs before them still count'); assert.ok(!/organ/.test(knownOf(d)) && /voices/.test(knownOf(d)), knownOf(d)); assert.equal(knownOf(diary(...tries)), '', 'only tries: nothing to tell');
});
test('ten songs one after the other take turns', () => {
  let d = empty(); const had = []; for (let k = 1; k <= 12; k++) { const best = chosen(d, CASTS.flatMap(c => ['major', 'minor'].map(mode => ({ ...c, mode })))) [0].option; had.push(`${best.id} ${best.mode}`); d = { ...d, songs: { ...d.songs, [rec(k).w]: rec(k, { band: best.band, mode: best.mode, given: [], hook: '' }) } }; }
  assert.equal(new Set(had.slice(0, 4).map(h => h.split(' ')[0])).size, 4, had.join()); assert.ok(had.every((h, i) => h !== had[i - 1]), had.join()); const minor = had.filter(h => /minor/.test(h)).length; assert.ok(minor >= 4 && minor <= 8, had.join());
});
test('somebody who always takes the strings out gets them less and less, and then hardly ever', () => {
  let d = empty(); const had = []; for (let k = 1; k <= 12; k++) { const { option } = chosen(d, CASTS)[0]; had.push(option.id); const strings = option.id === 'strings'; d = { ...d, songs: { ...d.songs, [rec(k).w]: rec(k, { band: strings ? option.band.slice(0, 2) : option.band, given: ['synth', 'piano', option.id], ...(strings ? { out: ['strings'] } : {}), hook: '' }) } }; }
  assert.ok(had.filter(x => x === 'strings').length <= 2, had.join()); assert.ok(!had.slice(4).includes('strings') || had.slice(4).filter(x => x === 'strings').length <= 1, had.join()); assert.ok(new Set(had.slice(-6)).size >= 3, 'the others still take turns');
  const three = diary(...[1, 2, 3].map(k => rec(k, { given: ['strings', 'piano'], band: ['chords:piano'], out: ['strings'] }))); assert.ok(likings(three).strings.like < -0.6); assert.match(knownOf(three), /They take out strings/); const h = found(three).find(x => x.id === 'songs.not.strings'); assert.equal(h.text, 'Takes strings out');
  const free = forgotten(three, 'songs.not.strings', { at: 99 }); assert.equal(likings(free).strings, undefined, 'the person can say that it is forgotten'); assert.ok(knownOf(free) && !/take out/.test(knownOf(free))); const never = forgotten(three, 'songs.not.strings', { never: true, at: 99 }); never.songs[rec(120).w] = rec(120, { given: ['strings'], out: ['strings'] }); assert.equal(likings(never).strings, undefined, 'or that it is not true');
});
test('a change that was turned down counts, too', () => { let d = empty(); for (let k = 0; k < 3; k++) d = noted(d, 'refuse', { what: 'organ', tool: 'chat' }); assert.ok(likings(d).organ.like < -0.5); });
test('minor or major: only their own tunes tell what they like', () => { assert.equal(leaning(diary(rec(1), rec(2), rec(3))), 0); assert.ok(leaning(diary(rec(1, { began: 'tune', mode: 'minor' }), rec(2, { began: 'tune', mode: 'minor' }), rec(3, { mine_key: true, mode: 'minor' }))) >= 0.6); });
test('five lines for Claude, nothing while there is nothing', () => {
  assert.equal(knownOf(empty()), ''); assert.equal(knownOf(diary(rec(1)), rec(1).w), '', 'the open song is not one of the last'); const text = knownOf(diary(...[1, 2, 3, 4, 5].map(k => rec(k, { began: 'tune', out: k > 2 ? ['strings'] : undefined, given: ['strings', 'voices'], mine: ['guitar'] })))); assert.ok(text.split('\n').length <= 5, text); assert.match(text, /R&B, major, 70 BPM/); assert.match(text, /Most of these had .*voices.*major key.*same chords/); assert.match(text, /begin with their own tune/); assert.match(text, /like to add guitars/); assert.ok(text.length < 700, String(text.length));
});
test('two devices: the later record of a song wins, a wiped memory stays wiped, damage is left out', () => {
  const a = diary(rec(1), rec(2, { bpm: 80 })), b = diary({ ...rec(2, { bpm: 90 }), at: 50 }, rec(3)), m = merged(a, b); assert.deepEqual(Object.values(m.songs).map(r => [r.w, r.bpm]).sort(), [[rec(1).w, 70], [rec(2).w, 90], [rec(3).w, 70]]); const gone = merged(cleared(m, 1000), m); assert.deepEqual(gone.songs, {}); assert.deepEqual(mended({ songs: { x: 1, [rec(1).w]: { at: 'soon' }, week01: rec(1), [rec(2).w]: { ...rec(2), band: ['x'.repeat(99)] } } }).songs, {});
  const year = diary(...Array.from({ length: 200 }, (_, k) => rec(k))); assert.ok(JSON.stringify(mended(year)).length < 120000, 'four years of songs still fit');
});
