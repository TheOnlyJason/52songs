import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import { HELP, OPS, apply } from '../../src/ops.js';
import * as sounds from '../../src/sounds/index.js';
import { sounding, toText } from '../../src/score.js';
import { oddNotes } from '../../src/chat/check.js';
import { aim, chordLine, exactNotes, meant, overview } from '../../src/chat/digest.js';
import { parted, situation, standing, turnsOf, wantsOf } from '../../src/chat/prompt.js';
import { rubs, uneven, worries } from '../../src/chat/check.js';
import { offered } from '../../src/chat/mention.js';
import { Turn } from '../../src/chat/turn.js';

const file = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url))), one = M.prepare(file('../../songs/w01.json')), twelve = M.prepare(file('../../songs/w12.json')); sounds.load(file('../../src/sounds/library.json'));
const names = (p, w) => meant(p, w).map(i => p.sections[i].name).join(', ');

test('the overview names every section and instrument, with bars, and stays short', () => {
  for (const p of [one, twelve]) { const o = overview(p); for (const s of p.sections) assert.ok(o.includes(`- ${s.name}`), s.name); for (const t of p.tracks) assert.ok(o.includes(`- ${t.name}: `), t.name); assert.ok(o.length < 4000 && o.split('\n').length < 90); }
  assert.match(overview(one), /Verse 2: 52-67/); assert.match(overview(twelve), /6 counts in a bar/); const q = apply(one, [{ op: 'level', tracks: 'Bass', db: -6 }, { op: 'duck', tracks: 'Bass', by: 'Drums: Kick', db: 5 }, { op: 'mute', tracks: 'Guitars' }]).project; assert.match(overview(q), /Bass: .*fader -6 dB.*steps back 5 dB for Drums/); assert.match(overview(q), /Guitars: .*MUTED/);
  assert.match(overview(one, { notes: [{ text: 'the hook should hit hardest' }], habits: () => ['Keeps sparse ideas: 8 of 9'] }), /hit hardest[^]*Keeps sparse ideas/); const e = M.emptySong({ title: 'New' }); assert.match(overview(e), /song is empty/); assert.equal(exactNotes(e).text, '');
});
test('chords that repeat are written once', () => { const chord = (at, name) => ({ at, len: 4, name }), f = { bar: 4, chords: ['E', 'A', 'C', 'B', 'E', 'A', 'C', 'B', 'E'].map((n, i) => chord(i * 4, n)) }; assert.equal(chordLine(f, [1, 9]), '(E | A | C | B) x2 | E'); assert.equal(chordLine(f, [10, 11]), ''); });
test('the notes of the place come first, whole, and what is missing is told', () => {
  const s = one.sections[4], { text, left } = exactNotes(one, { focus: [[s.t, s.t + s.len]], limit: 12000 }); assert.ok(text.length < 13000); for (const t of one.tracks) for (const l of toText(one, t.id, [[s.t, s.t + s.len]])) assert.ok(text.includes(l.replace(/^[^:]*: /, '')), `${t.name} ${l}`); assert.match(left, /Drums.*other bars than 52-67/);
  assert.equal(exactNotes(one, { limit: 1e6 }).left, ''); const small = exactNotes(one, { focus: [[s.t, s.t + s.len]], tracks: ['drums'], limit: 1500 }); assert.match(small.text, /^Drums/m); assert.match(small.left, /everything/);
});
test('sections as people name them', () => {
  assert.equal(names(one, 'make the second verse less busy'), 'Verse 2'); assert.equal(names(one, 'verse 2 and the last chorus'), 'Verse 2, Chorus 3'); assert.equal(names(one, 'it drags before the chorus'), 'Pre-Chorus 1, Chorus 1, Pre-Chorus 2, Chorus 2, Bridge, Chorus 3'); assert.equal(names(one, 'bars 52 to 60'), 'Verse 2'); assert.equal(names(one, 'make it sadder'), ''); assert.equal(names(one, 'pre-chorus 2'), 'Pre-Chorus 2'); assert.equal(names(one, 'verse 9'), ''); assert.equal(names(one, 'the hook'), 'Chorus 1, Chorus 2, Chorus 3');
});
test('"this" is the selected notes, else the blocks, the marked part, the section of the playhead', () => {
  const c = one.clips.find(k => one.patterns.find(q => q.id === k.p).track === 'vocal' && k.t > 40), q = one.patterns.find(x => x.id === c.p), all = { clip: c.id, pattern: q.id, sel: [c.id], loop: [0, 40], spot: 300 };
  const a = aim(one, { ...all, notes: [q.notes[0].i, q.notes[1].i] }); assert.equal(a.kind, 'notes'); assert.match(a.label, /^2 notes of Lead vocal, bar/); assert.deepEqual(a.tracks, ['vocal']); assert.equal(aim(one, all).kind, 'blocks'); assert.equal(aim(one, { ...all, sel: [] }).kind, 'marked'); assert.match(aim(one, { spot: 300 }).label, /Chorus 1|Chorus 2|Pre-Chorus 2/); assert.equal(aim(one, { spot: 0 }).kind, 'song');
  assert.match(aim(one, { ...all, about: { section: 4 } }).label, /^Verse 2, bars 52–67$/); assert.equal(aim(one, { ...all, about: { track: 'bass' } }).kind, 'track'); assert.equal(aim(one, { ...all, about: { song: true } }).kind, 'song');
});
test('the instructions explain every operation there is', () => { const s = standing(); for (const k of Object.keys(OPS)) assert.ok(HELP[k] && s.includes(`- ${k} {`), k); assert.ok(s.length < 11300); assert.ok(standing({ full: new Set(), corrects: false }).length < 10500); });
test('the last turn holds the place that was named, and what cannot be done now', () => {
  const { text, spans } = situation(one, { words: 'less drums in verse 2', aim: aim(one, {}), locked: 'The person looks at the original.' }); assert.ok(text.trim().endsWith('less drums in verse 2')); assert.deepEqual(spans, [[one.sections[4].t, one.sections[4].t + one.sections[4].len]]); assert.match(text, /looks at the original/); assert.match(text, /52,60: Kick/);
});
test('the answer is parted from what to say next, also while it is being written', () => {
  assert.deepEqual(parted('Fewer hits now.\n\nNext: Emptier | "Same in Verse 1" |'), { text: 'Fewer hits now.', next: ['Emptier', 'Same in Verse 1'] }); assert.deepEqual(parted('Fewer hits.\nNex'), { text: 'Fewer hits.', next: [] }); assert.deepEqual(parted('**Bass** first.\n**Next:** Go on'), { text: 'Bass first.', next: ['Go on'] }); assert.deepEqual(parted('The next bar is fine.'), { text: 'The next bar is fine.', next: [] });
});
test('the conversation as turns: begins with the person, tells what became of a change', () => {
  const log = [{ who: 'claude', text: 'old' }, { who: 'you', text: 'less', about: 'Verse 2' }, { who: 'claude', text: 'Done.', change: { title: 'Fewer hits', lines: ['Drums'], fate: 'out' } }, { who: 'you', text: 'hm' }], t = turnsOf(log); assert.deepEqual(t.map(x => x.role), ['user', 'assistant', 'user']); assert.match(t[0].content, /selected: Verse 2/); assert.match(t[2].content, /taken back by the person[^]*hm$/); assert.equal(turnsOf(log.slice(0, 3)).at(-1).role, 'user'); assert.deepEqual(turnsOf([]), []);
});
test('a change made worse is told, one that fits is not', () => {
  const go = (...ops) => { const r = apply(one, ops); assert.deepEqual(r.failed, []); return worries(one, r.project, { moved: r.moved }).join('\n'); };
  assert.match(go({ op: 'write', track: 'Bass', notes: '37: 1 F2+G2 4' }), /not in E major[^]*at once/); assert.match(go({ op: 'transpose', tracks: 'Lead vocal', bars: 'Chorus 1', by: 7 }), /hard to sing/); assert.match(go({ op: 'write', track: 'Lead vocal', notes: '36: 1 E4 1, 2 G#4 1, 3 B4 2' }), /without a syllable in bar 36/); assert.match(go({ op: 'write', track: 'Lead vocal', notes: '37: 1 G#4 4 (gain!)' }), /rubs against A/);
  assert.equal(go({ op: 'key', by: -2 }), ''); assert.equal(go({ op: 'level', tracks: 'Bass', db: 3 }), ''); assert.equal(go({ op: 'remove_section', section: 'Bridge' }), ''); assert.equal(go({ op: 'write', track: 'Drums', notes: '52-67: Kick x--- ---- x--- ----' }), ''); assert.deepEqual([...worries(twelve, twelve)], []);
});
test('the tools: a change is made beside the song, mistakes are told, more calls go on from there', async () => {
  const seen = [], turn = new Turn(one, { on: (w, d) => seen.push(w), sounds: sounds.find, note: () => {} }), tool = n => turn.tools().find(t => t.name === n), run = (n, o) => tool(n).execute(o, {}); assert.deepEqual(turn.tools().map(t => t.name), ['look', 'change', 'find_sounds', 'remember']);
  for (const t of turn.tools()) { assert.ok(t.description.length < 1024 && JSON.stringify(t.inputSchema).length < 4096); assert.equal(t.inputSchema.type, 'object'); }
  const r = await run('change', { title: 'Two things', ops: [{ op: 'level', tracks: 'Bass', bars: 'Chorus 1', db: 2 }, { op: 'level', tracks: 'Tuba', db: 2 }] }); assert.match(r, /Done:\n1\. Bass[^]*Not done \(everything else is[^]*2\. level: There is no instrument "Tuba"/);
  await run('change', { ops: '[{"op":"clear","tracks":"Drums","bars":"Verse 2"}]' }); assert.match(await run('look', { bars: 'Verse 2', tracks: 'Drums' }), /silent there/); let [v] = turn.settle(); assert.equal(v.title, 'Two things'); assert.equal(v.lines.length, 2); assert.notEqual(v.project, one);
  await run('change', { title: 'Only this', again: true, ops: [{ op: 'clear', tracks: 'Bass', bars: 'Verse 2' }] }); [v] = turn.settle(); assert.deepEqual(v.lines, ['Bass: silent in Verse 2']); await assert.rejects(run('change', { title: 'x', ops: 'nonsense' }), /could not be read/); await assert.rejects(run('change', { title: 'x' }), /empty/); await assert.rejects(run('look', { bars: 'Verse 9' }), /The sections are/); assert.match(await run('find_sounds', { text: 'dark 808' }), /^808/m); await run('remember', { text: 'dark verses' }); assert.deepEqual(turn.kept, ['dark verses']); assert.ok(seen.includes('look') && seen.includes('change'));
  const hand = apply(one, [{ op: 'tempo', bpm: 150 }]).project; [v] = turn.settle(hand); assert.equal(v.project.bpm, 150); assert.match(M.changes(hand, v.project).join(), /Bass/); assert.equal(turn.settle(apply(one, [{ op: 'remove_section', section: 'Bridge' }]).project).length, 1); assert.equal(turn.settle(apply(one, [{ op: 'remove_section', section: 'Verse 2' }]).project), null); assert.deepEqual(new Turn(one, { locked: true, sounds: sounds.find }).tools().map(t => t.name), ['look']); assert.deepEqual(new Turn(one).settle(), []);
  const whole = await new Turn(one).tools()[0].execute({ bars: 'all' }, {}); assert.ok(whole.length < 32000); assert.match(whole, /left out/);
});
test('two versions stand side by side, each from the song as it is', async () => {
  const turn = new Turn(one), run = o => turn.tools().find(t => t.name === 'change').execute(o, {}); await Promise.all([run({ title: 'Emptier', version: 1, ops: [{ op: 'clear', tracks: 'Drums', bars: 'Verse 2' }] }), run({ title: 'Fuller', version: 2, ops: [{ op: 'level', tracks: 'Drums', bars: 'Verse 2', db: 3 }] })]);
  const l = turn.settle(); assert.deepEqual(l.map(v => v.title), ['Emptier', 'Fuller']); assert.equal(l[1].lines.length, 1); await run({ title: 'Fuller', version: 2, again: true, ops: [{ op: 'level', tracks: 'Bass', bars: 'Verse 2', db: 3 }] }); assert.match(turn.settle()[1].lines.join(), /^Bass/); assert.match(turn.settle()[0].lines.join(), /^Drums: silent/);
});
test('an instrument in the wrong key stands out; the finished songs are quiet', () => {
  assert.deepEqual(rubs(one), []); assert.deepEqual(rubs(twelve), []); const q = apply(one, [{ op: 'transpose', tracks: 'Bass', bars: 'Chorus 2', by: 1 }]).project; assert.ok(rubs(q).some(r => r.section === 'Chorus 2' && [r.a, r.b].includes('Bass'))); assert.match(situation(q, { words: 'why is chorus 2 not working?', aim: aim(q, {}) }).text, /STANDS OUT[^]*Bass/); assert.doesNotMatch(situation(one, { words: 'chorus 2?', aim: aim(one, {}) }).text, /STANDS OUT/);
});
test('words that went with a cut are told', async () => { const t = new Turn(one), r = await t.tools().find(x => x.name === 'change').execute({ title: 'x', ops: [{ op: 'remove_section', section: 'Bridge' }] }, {}); assert.match(r, /No longer sung: /); });
test('measuring: a quiet tune and an instrument that is gone are seen', async () => {
  const rate = 44100, tone = (hz, a) => { const x = Float32Array.from({ length: rate * 6 }, (_, i) => a * Math.sin(2 * Math.PI * hz * i / rate)); return [x, x]; }, mix = (...l) => [0, 1].map(c => l[0][c].map((_, i) => l.reduce((s, x) => s + x[c][i], 0))), v = tone(1000, 0.02), g = tone(500, 0.2), b = tone(60, 0.3);
  const render = async (p, { from, to }) => ({ rate, from, to, mix: from ? mix(v, g, b) : mix(v, g), tracks: from ? { vocal: v, guitar: g, bass: b } : { vocal: v, guitar: g } }), r = await new Turn(one, { render }).tools()[1].execute({ bars: '35-36', against: '1-2' }, {});
  assert.match(r, /Lead vocal: -\d[\d.]* dB against all instruments together, -20 dB against all others/); assert.match(r, /Bass: .*100 % below 120 Hz/); assert.match(r, /Bass silent here/); await assert.rejects(new Turn(one, { render: async () => { throw new DOMException('x', 'NotSupportedError'); } }).tools()[1].execute({ bars: '1-2' }, {}), /cannot measure/);
});

test('found by fresh eyes: long lists, signs, levels, the last line', async () => {
  const drums = one.tracks.find(t => t.kind === 'drums'), many = Array.from({ length: 70 }, (_, i) => ({ op: 'level', tracks: 'Drums', bars: String(i + 20), db: -1 })), t = new Turn(one, {}), [, change] = t.tools(), said = await change.execute({ title: 'Many', ops: many }, {}); assert.match(said, /60\. /); assert.match(said, /10 operations more than fit/);
  await change.execute({ title: 'Many', ops: many.slice(60) }, {}); const hand = M.setTrack(one, 'bass', { vol: 0.9 }), [v] = t.settle(hand); assert.equal(v.lines.length, 70); assert.equal(v.project.clips.filter(c => (c.g ?? 1) < 0.95).length, t.now.clips.filter(c => (c.g ?? 1) < 0.95).length);   // all of them again, on top of the change by hand
  const soft = Array.from({ length: 30 }, (_, i) => `${i + 11}: ${drums.rows[0]} oooooooooooooooo`).join('\n'), q = apply(one, [{ op: 'write', track: drums.name, notes: soft }]).project; assert.deepEqual(toText(q, drums.id, [[70 * one.bar, 74 * one.bar]]), toText(one, drums.id, [[70 * one.bar, 74 * one.bar]]));   // many soft hits elsewhere do not change what "usual" means
  const loud = apply(one, [{ op: 'level', tracks: 'Bass', db: 20 }]).done[0].text; assert.match(loud, /20 dB louder \(only [\d.]+ dB in places that have no more room: the fader ends there\)/);
  assert.deepEqual(parted('Next to the bass, the kick is the loudest.'), { text: 'Next to the bass, the kick is the loudest.', next: [] }); assert.deepEqual(parted('Done.\nNext: A | B\nOne more thing.'), { text: 'Done.\nOne more thing.', next: ['A', 'B'] });
  const two = turnsOf([{ who: 'you', text: 'x' }, { who: 'claude', text: 'y', change: { title: 'A', lines: ['a'], fate: 'out', all: [{ title: 'A' }, { title: 'B' }] } }]).at(-1).content; assert.match(two, /1: "A" and 2: "B"; neither is in the song now/);
});
test('a section where an instrument is much softer than in its sisters stands out in the question', () => {
  const p = apply(one, [{ op: 'level', tracks: 'Lead vocal', bars: 'Chorus 2', db: -9 }]).project, ask = q => situation(q, { words: "why isn't Chorus 2 working?", aim: aim(q, {}) }).text; assert.match(ask(p), /Chorus 2: Lead vocal is written 9 dB softer than in Chorus 1, Chorus 3/); assert.doesNotMatch(ask(one), /STANDS OUT/); assert.deepEqual(uneven(one), []); assert.deepEqual(uneven(twelve), []);
  assert.match(ask(apply(one, [{ op: 'clear', tracks: 'Drums', bars: '84-92' }]).project), /Chorus 2: Drums plays in only 8 of 17 bars/);
});
test('levels of whole blocks, sounds and "the chorus" are in the question', () => {
  const p = apply(one, [{ op: 'level', tracks: 'Bass', bars: 'Chorus 1', db: 3 }]).project, ask = situation(p, { words: 'is the bass equally loud in all choruses?', aim: aim(p, {}) }).text; assert.match(ask, /Bass[^\n]*\n\(on top of the notes, whole blocks: [^\n]*\+3 dB in bars 3[56]/); assert.match(standing(), /unless one is selected or they say "this chorus"/); assert.match(overview(M.setTrack(one, 'bass', { sound: 'reese' })), /- Bass: .*sound reese/);
});
test('a recording is there although its block begins after the count-in, or was cut in two', () => {
  const add = more => M.addAudio(one, { src: 'own:x', dur: 20, t: 40, name: 'My voice', more }), [p, id] = add({ off: 4.2, len: 40 }), clip = q => q.clips.find(c => M.index(q).pats.get(c.p).track === id), [h] = sounding(p, id); assert.equal(h.t, 40); assert.equal(h.m.l, 51.8); assert.match(overview(p), /- My voice: vocal, a recording[^;]*; 11-20/);
  const [two] = M.splitClips(p, [clip(p).id], 60); assert.deepEqual(sounding(two, id).map(k => k.t), [40, 60]); assert.equal(sounding(add({ off: 4.2, len: 40, mute: true })[0], id).length, 0);
  const cut = M.setClips(one, [M.index(one).lanes.get('bass')[2].id], c => ({ ...c, off: 0.1 })), notes = sounding(cut, 'bass').filter(k => k.c.id === M.index(one).lanes.get('bass')[2].id); assert.ok(notes.every(k => k.t > k.c.t - 1e-6 && k.k * k.q.len - 0.1 + k.m.t >= -1e-6));
});
test('"@" offers sections, instruments and bars', () => {
  const names = t => offered(one, t)?.list.map(o => o.name); assert.deepEqual(names('make @ver'), ['Verse 1', 'Verse 2']); assert.ok(names('@bas').includes('Bass')); assert.deepEqual(names('in @12'), ['bar 12']); assert.equal(names('mail me a@b'), undefined); assert.equal(names('Verse 2 is'), undefined); assert.deepEqual(names('@nothing like it'), []);
});

test('the service takes a tool only with a description of at most 1 KB and a schema of at most 4 KB', () => {
  const bytes = x => new TextEncoder().encode(typeof x === 'string' ? x : JSON.stringify(x)).length, yes = () => ({}); for (const program of [true, false]) for (const within of [[], [{ id: 'a', title: 'x', state: 'open', project: one }]]) for (const before of [null, one]) for (const locked of [true, false]) for (const t of new Turn(one, { program, within, before, locked, press: yes, render: yes, sounds: yes, note: yes, full: new Set() }).tools()) {
    assert.ok(bytes(t.description) <= 1000, `${t.name}: ${bytes(t.description)} bytes`); assert.ok(bytes(t.inputSchema) <= 4000, `${t.name}: schema ${bytes(t.inputSchema)}`); }
});

test('Claude reads what is switched off, turned down or lies on the whole mix; and nothing is done where nobody plays', () => {
  const read = (...l) => overview(apply(one, l).project); assert.match(read({ op: 'mute', tracks: 'Drums: Closed hat' }), /Closed hat \(OFF\)/); assert.match(read({ op: 'level', tracks: 'Drums: Kick', db: -20 }), /Kick \(-20 dB\)/); assert.match(overview({ ...one, mix: { vol: 0.2, lines: { vol: [[0, 1], [40, 0]], tone: [[0, 0.1]] } } }), /The whole mix, on top of all instruments: fader -14 dB, volume curve, 0 to 100 %, filter curve/);
  const why = o => apply(one, [o]).failed[0]?.why || ''; for (const o of [{ op: 'level', db: 6 }, { op: 'transpose', by: 2 }, { op: 'groove', swing: 40 }]) assert.match(why({ ...o, tracks: 'Harmony', bars: 'Verse 1' }), /does not play in Verse 1/); const r = apply(one, [{ op: 'mute', tracks: 'Bass', bars: 'Verse 1' }, { op: 'mute', tracks: 'Bass', on: false }]); assert.deepEqual(toText(r.project, 'bass', [[0, 600]]), toText(one, 'bass', [[0, 600]]));
});

test('worries go by the harmony of the place, and only a heavy one holds an answer back', async () => {
  const up = apply(one, [{ op: 'transpose', tracks: one.tracks.filter(t => t.kind === 'notes').map(t => t.name), bars: 'Chorus 3', by: 1 }]).project, told = (p, ...ops) => { const r = apply(p, ops); assert.deepEqual(r.failed, []); return worries(p, r.project); };
  assert.deepEqual([...told(up, { op: 'write', track: 'Synth answer', notes: '110: 1 F5 2, 3 A5 2' })], [], 'the last chorus stands a semitone higher'); assert.equal(told(one, { op: 'write', track: 'Bass', notes: '36: 1 E2 3, 4 E2 .5, 4.5 G#1 .5\n37: 1 A1 4' }).length, 0);
  const slide = told(one, { op: 'write', track: 'Bass', notes: '36: 1 E2 3, 4 G#1 .5, 4.5 A#1 .5\n37: 1 A1 4' }); assert.equal(slide.length, 0, 'a note between two that slides into the next is meant'); const seven = told(one, ...['Bass', 'Synth chords', 'Guitars'].map((track, i) => ({ op: 'write', track, notes: `37: 1 ${['A1', 'E4+G#4+C#5', 'C#3+E3'][i]} 4` }))); assert.ok(!seven.some(x => /semitone apart/.test(x)), seven.join());
  assert.ok(told(one, { op: 'write', track: 'Bass', notes: '37: 1 F2+G2 4' }).heavy.length); const run = async (ops, ended = []) => { const t = new Turn(one, { on: (w, d) => { if (w === 'finished') { ended.push(d.text); return false; } } }); return [await t.tools().find(x => x.name === 'change').execute({ title: 'x', ops, answer: 'Done.' }, {}), ended.length]; };
  const [text, n] = await run([{ op: 'write', track: 'Lead vocal', notes: '37: 1 G#4 4 (gain!)' }]); assert.match(text, /not been shown yet.*answer again as plain text/s); assert.equal(n, 0); const [slip, k] = await run([{ op: 'write', track: 'Bass', notes: '37: 1 F2 4' }]); assert.match(slip, /F2 rubs against E\d in [^]*not been shown yet/); assert.equal(k, 0); const [light, m] = await run([{ op: 'write', track: 'Bass', notes: '37: 1 A1 3, 4 F2 .5' }]); assert.match(light, /not in E major/); assert.equal(m, 1); assert.ok(oddNotes(apply(one, [{ op: 'write', track: 'Bass', notes: '37: 1 F2 4' }]).project, one.sections).some(o => /bar 37/.test(o.text)));
});
test('found by real answers: bars beside the notes, words for sounds, lost hits, syllables, a named place before a selected one', () => {
  const r = apply(one, [{ op: 'write', track: 'Bass', bars: '37', notes: '37: 1 A1 4' }]); assert.equal(r.failed.length, 0); assert.match(apply(one, [{ op: 'write', track: 'Bass', bars: '40', notes: '37: 1 A1 4' }]).failed[0].why, /the notes are for bar 37/); assert.match(apply(one, [{ op: 'write', track: 'Drums', notes: '52: Kick x--- ---- ---- ----' }]).done[0].text, /fewer: .*Closed hat/);
  const t = new Turn(one, { sounds: sounds.find }); assert.match(t.find({ text: 'big wide supersaw festival lead' }).split('\n').find(l => /^[a-z0-9-]+: /.test(l)), /^lead-super/); const l = t.find({ text: 'warm lead for a counter melody: strings, french horn, saxophone or flute' }); for (const w of ['(strings', '(brass', '(wind']) assert.ok(l.includes(w), w);
  const ask = (words, a) => { const x = aim(one, a), w = wantsOf(one, words, x); return situation(one, { words, aim: x, wants: w }).text; }; assert.match(ask('new words for the first verse', {}), /Notes to sing on, Lead vocal, bar: how many: 11: 8, 12: 4/); assert.match(ask('make the bass groove more', {}), /\nDrums/); const v = ask('why does the second verse not work', { sel: [one.clips.find(c => c.t >= 140).id], clip: null }); assert.match(v, /11,15|11:/); assert.match(v, /52/);
});

test('what the critics of real answers missed: repeats, gaps, stumbles, what else plays a loop, words that nobody sings', async () => {
  const { gaps, repeats } = await import('../../src/chat/check.js'), { build, STYLES } = await import('../../src/rack/styles.js'), F = await import('../../src/arrange/forms.js'), B = await import('../../src/arrange/build.js'), loop = M.prepare(build({ style: 'pop', week: 'oabcdef12' })), shape = F.plan(loop, { take: [0, loop.length] }), built = M.prepare(B.build(loop, { ...shape, sections: shape.sections.map(({ early, ...s }) => early ? { ...s, bars: s.bars + 1 } : s) }));
  const [v1, v2] = ['Verse 1', 'Verse 2'].map(n => built.sections.find(s => s.name === n)), split = [v1.t, v1.t + v1.len, v2.t, v2.t + v2.len].reduce((q, at) => M.splitClips(q, q.clips.filter(c => c.t < at && c.t + c.len > at).map(c => c.id), at)[0], built), within = (c, s) => c.t >= s.t - 1e-6 && c.t < s.t + s.len - 1e-6;
  const pop = M.prepare({ ...split, clips: [...split.clips.filter(c => !within(c, v2)), ...split.clips.filter(c => within(c, v1)).map(c => ({ ...c, id: `${c.id}-again`.slice(-60), t: c.t + v2.t - v1.t }))] }); assert.deepEqual(repeats(built, built.sections.filter(s => s.name === 'Verse 2')).filter(r => r.who === 'every instrument'), []);
  assert.ok(STYLES.length > 5); const two = pop.sections.filter(s => s.name === 'Verse 2'); assert.deepEqual(repeats(pop, two).map(r => [r.as, r.who]), [['5-12', 'every instrument']]); assert.ok(gaps(pop, pop.sections).length > 0); const say = w => { const a = aim(pop, {}); return situation(pop, { words: w, aim: a, wants: wantsOf(pop, w, a) }).text; }; assert.match(say("I don't like verse 2"), /Verse 2 \(bars 25-32\) plays the same notes as bars 5-12/); assert.doesNotMatch(say('verse 2 a little brighter in sound'), /plays the same notes/);
  const drums = one.tracks.find(t => t.kind === 'drums'), swung = apply(one, [{ op: 'write', track: 'Drums', notes: '52-67: Kick at 1 2.79 3 / Snare at 3' }]).project, r = apply(swung, [{ op: 'write', track: 'Drums', notes: '52-67: Kick at 1 2.79 3 / Snare at 3 / Closed hat at 1 2.7 3' }]); assert.ok(worries(swung, r.project).some(w => /strikes just before .*in 16 places/.test(w)), worries(swung, r.project).join()); assert.ok(drums);
  const t = new Turn(one, {}), change = o => t.tools().find(x => x.name === 'change').execute(o, {}); assert.match(await change({ title: 'x', ops: [{ op: 'write', track: 'Bass', notes: '27: 1 A1 4' }] }), /still stands in bars 28, 68, 69, 103, 104/); assert.match(await change({ title: 'y', ops: [{ op: 'words', bars: '12', text: 'one two three four' }] }), /Nobody sings the words/);
});

test('a drum row without a sound of its own is refused, not played by its neighbour', async () => {
  const { build } = await import('../../src/rack/styles.js'), F = await import('../../src/arrange/forms.js'), B = await import('../../src/arrange/build.js'), loop = M.prepare(build({ style: 'trap', week: 'oabcdef12' })), song = JSON.parse(JSON.stringify(B.build(loop, F.plan(loop, { take: [0, loop.length] })))), t = song.tracks.find(t => t.name === 'Transitions');
  assert.equal(t.voices.at(-1).row, t.rows.indexOf('Riser')); const mute = t.voices.length - 1; t.voices.pop(); for (const p of song.patterns) if (p.track === t.id) p.notes = p.notes.filter(n => (n.x || 0) !== mute);
  const r = apply(M.prepare(song), [{ op: 'write', track: 'Transitions', notes: '27: Riser at 1' }]); assert.equal(r.done.length, 0); assert.match(r.failed[0].why, /Riser in Transitions has no sound yet\. There are Reverse cymbal, Crash, Falling noise/);
});

test('a place that is not there means the only one of its kind; lines that are sung less often are named', async () => {
  const { meant } = await import('../../src/chat/digest.js'), { build } = await import('../../src/rack/styles.js'), F = await import('../../src/arrange/forms.js'), B = await import('../../src/arrange/build.js'), loop = M.prepare(build({ style: 'folk', week: 'oabcdef12' })), folk = B.build(loop, F.plan(loop, { take: [0, loop.length] })), verses = folk.sections.filter(s => /^Verse/.test(s.name));
  if (verses.length === 1) assert.deepEqual(meant(folk, 'make the second verse sadder').map(i => folk.sections[i].name), [verses[0].name]);
  const hooks = one.sections.filter(s => /^Chorus/.test(s.name)); assert.ok(hooks.length > 1); assert.deepEqual(meant(one, 'the third verse'), []);
  const t = new Turn(one, {}), r = await t.tools().find(x => x.name === 'change').execute({ title: 'x', ops: [{ op: 'remove_section', section: hooks[1].name }] }, {}); assert.match(r, /Sung less often than before: "/);
});
test('two descriptions and one kind are one wish: no sound of another kind is offered', () => {
  const { commas: c } = JSON.parse(fs.readFileSync(new URL('./sounds-wishes.json', import.meta.url))), t = new Turn(one, { sounds: sounds.find }), kindOf = new Map(sounds.library().map(s => [s.id, s.kind])), bad = []; for (const [a, b] of c.pairs) for (const [k, is] of Object.entries(c.kinds)) for (const way of c.ways) { const say = way.replace('KIND', k).replace('A', a).replace('B', b), ids = t.find({ text: say }).split('\n').map(l => l.split(':')[0]).filter(id => kindOf.has(id)); if (!ids.length || ids.some(id => kindOf.get(id) !== is)) bad.push(`${say}: ${ids.join(' ')}`); } assert.deepEqual(bad, []);
});

test('the balance is measured after a change: what is told, what holds the answer back, and only once', async () => {
  const quiet = new Set(['Bass']), RATE = 8000, render = async (p, { from, to }) => { const n = Math.round((to - from) * 60 / p.bpm * RATE), wave = a => Float32Array.from({ length: n }, (_, i) => a * Math.sin(i * 0.5)), tracks = {}; let sum = 0; for (const t of p.tracks) { const a = (t.name === 'Bass' && p !== one && quiet.has('Bass') ? 0.0001 : 0.05) * (t.vol ?? 1); sum += a; tracks[t.id] = [wave(a), wave(a)]; } return { rate: RATE, from, to, mix: [wave(sum), wave(sum)], tracks }; };
  const said = [], t = new Turn(one, { render, on: (what, d) => { said.push([what, d]); return what === 'finished'; } }), change = o => Promise.race([t.tools().find(x => x.name === 'change').execute(o, {}), new Promise(ok => setTimeout(() => ok('ENDED'), 3000))]), ops = [{ op: 'write', track: 'Bass', notes: '27: 1 A1 4' }];
  const first = await change({ title: 'x', ops, answer: 'Deeper bass.' }); assert.match(first, /MEASURED after the change:/); assert.match(first, /What Bass plays in bar 27 is more than 30 dB under the rest/); assert.match(first, /Your answer has not been shown yet/);
  assert.equal(said.findIndex(x => x[0] === 'ready') < said.findIndex(x => x[0] === 'weighed'), true); assert.match([...t.versions.values()][0].heard.join(), /Bass too quiet to be heard in bar 27/); await new Promise(ok => setTimeout(ok, 300)); assert.equal(await change({ title: 'x', ops: [{ op: 'write', track: 'Bass', notes: '28: 1 A1 3' }], answer: 'Deeper bass.' }), 'ENDED');
  quiet.clear(); const u = new Turn(one, { render, on: what => what === 'finished' }); assert.equal(await Promise.race([u.tools().find(x => x.name === 'change').execute({ title: 'x', ops, answer: 'Deeper bass.' }, {}), new Promise(ok => setTimeout(() => ok('ENDED'), 3000))]), 'ENDED'); assert.deepEqual([...u.versions.values()][0].heard, []);
  const off = new Turn(one, { render: () => { throw new Error('no engine'); } }); assert.match(await off.tools().find(x => x.name === 'change').execute({ title: 'x', ops }, {}), /^Done:/);
});

test('the card says first what one hears most, without counting notes', async () => {
  const t = new Turn(one, {}), tune = one.tracks.find(t => t.role === 'vocal').name; await t.tools().find(x => x.name === 'change').execute({ title: 'x', ops: [{ op: 'level', tracks: 'Bass', bars: '27', db: 2 }, { op: 'write', track: 'Bass', notes: '27: 1 A1 4' }, { op: 'write', track: tune, notes: '36: 1 E4 4 (day)' }, { op: 'tempo', bpm: 150 }] }, {});
  const { lines } = [...t.versions.values()][0]; assert.match(lines[0], /^Tempo/); assert.match(lines[1], new RegExp(`^${tune}, bar 36: new notes`)); assert.match(lines[2], /^Bass, bar 27: new notes/); assert.ok(!lines.some(l => /\d+ (?:notes changed|new|gone)/.test(l)), lines.join()); const more = new Turn(one, {}); await more.tools().find(x => x.name === 'change').execute({ title: 'x', ops: [{ op: 'write', track: 'Bass', notes: '27: 1.13 E3 .1', add: true }] }, {}); assert.match([...more.versions.values()][0].lines[0], /^Bass, bar 27: more notes$/);
});

test('a follow-up: the words of the song, a selection that is old, what lies between two places, what the page did by itself', async () => {
  const { lyrics } = await import('../../src/chat/digest.js'), { fresher, turnsOf } = await import('../../src/chat/prompt.js'), say = (w, a) => situation(one, { words: w, aim: a, wants: wantsOf(one, w, a) }).text, block = one.clips.find(c => one.patterns.find(q => q.id === c.p).track === one.tracks.find(t => t.name === 'Effects').id), a = aim(one, { sel: [block.id] });
  assert.match(lyrics(one), /^Chorus 1.*: \[Lead vocal\] It's day one a-?gain/m); assert.match(say('what is this song about?', aim(one, {})), /THE WORDS\nIntro/); assert.doesNotMatch(say('less drums', aim(one, {})), /THE WORDS/); const t = new Turn(one, {}); assert.match(await t.tools().find(x => x.name === 'look').execute({ bars: 'all', words: true }, {}), /day one/);
  const verse = one.sections.find(s => s.name === 'Verse 2'), o = { stale: true, spans: [[verse.t, verse.t + verse.len]], title: 'Emptier' }, w = 'No, not like that. Give me a little guitar back, the rest is good', b = fresher(one, w, a, o); assert.equal(b.kind, 'last'); assert.match(say(w, b), /NOTES[^]*Guitars \(here only bars/); assert.match(say(w, b), /SELECTED: nothing new is selected; the last change, "Emptier", was in Verse 2/);
  assert.equal(fresher(one, w, a, { ...o, stale: false }), a); assert.equal(fresher(one, 'make this louder', a, o), a); assert.equal(fresher(one, 'the effects a bit louder', a, o), a);
  const l = say('make verse 2 much emptier so that chorus 2 hits', aim(one, {})); assert.match(l, /Bass \(here only bars 52-92\)/); assert.doesNotMatch(say('make every chorus louder in the notes', aim(one, {})), /here only bars 35-92/);
  const log = [{ who: 'you', text: 'x' }, { who: 'claude', text: 'y', change: { title: 'T', lines: ['a'], fate: 'in', page: 'Guitars 8 dB quieter' } }, { who: 'you', text: 'why?' }]; assert.match(turnsOf(log).map(m => m.content).join(), /By itself the page did this afterwards: Guitars 8 dB quieter/);
});

test('an effect that a finished song has in its loops can be taken away, and one that is not there is no failure', async () => {
  const { effect } = await import('../../src/mixer/op.js'), { register } = await import('../../src/ops.js'), { overview } = await import('../../src/chat/digest.js'); register('effect', effect, 'effect {tracks, fx, amount?, remove?, named?, set?, off?, group?}: x'); const line = p => overview(p).split('\n').find(l => l.startsWith('- Lead vocal')); assert.match(line(one), /distortion/);
  const r = apply(one, [{ op: 'effect', tracks: 'Lead vocal', fx: 'distortion', remove: true }]); assert.equal(r.failed.length, 0); assert.doesNotMatch(line(r.project), /distortion/); assert.match(line(r.project), /reverb/); const n = apply(one, [{ op: 'effect', tracks: 'Bass', fx: 'chorus', remove: true }]); assert.equal(n.failed.length, 0); assert.equal(n.project, one);
  assert.match(line(apply(one, [{ op: 'level', tracks: 'Lead vocal', to: -6 }]).project), /fader -6 dB/);
});

test('what fresh readers found: cuts that count on, a beat that is moved or loosened, the selected place in a comparison, notes that stay elsewhere', async () => {
  const cuts = apply(one, [{ op: 'remove_bars', bars: '3-6' }, { op: 'remove_bars', bars: '93-100' }]).done.map(d => d.text); assert.ok(cuts.every(t => /counted before this cut/.test(t)));
  const loose = apply(one, [{ op: 'groove', tracks: 'Drums', loosen: 16 }, { op: 'copy', tracks: 'Drums', bars: 'Chorus 3', to: 'Chorus 1' }]); assert.equal(loose.failed.length, 0, JSON.stringify(loose.failed)); assert.ok(!worries(one, loose.project).some(w => /strikes just before/.test(w)));
  const verse = one.sections.find(s => s.name === 'Verse 2'), sel = one.clips.filter(c => c.t >= verse.t && c.t < verse.t + verse.len && one.patterns.find(q => q.id === c.p).track === one.tracks.find(t => t.name === 'Bass').id).map(c => c.id), a = aim(one, { sel }), w = 'make it more like in chorus 1'; assert.match(situation(one, { words: w, aim: a, wants: wantsOf(one, w, a) }).text, /Bass \(here only bars [\d,-]*35-67/);
  const t = new Turn(one, {}); await t.tools().find(x => x.name === 'change').execute({ title: 'x', ops: [{ op: 'words', bars: '12', text: 'one two three four' }] }, {}); assert.match([...t.versions.values()][0].heard.join(' '), /nobody sings the words yet/); assert.ok(!/No longer sung/.test([...t.versions.values()][0].heard.join(' ')), 'other words in their place are what was asked for');
  const out = new Turn(one, {}); await out.tools().find(x => x.name === 'change').execute({ title: 'x', ops: [{ op: 'remove_section', section: 'Bridge' }] }, {}); assert.match([...out.versions.values()][0].heard.join(' '), /No longer sung: /);
});

test('found by the second count and by conversations: long offers, the feel, a title of the page, a correction is no taking back, what is added keeps accents', async () => {
  const { parted, turnsOf } = await import('../../src/chat/prompt.js'), { overview } = await import('../../src/chat/digest.js'), long = 'Bring the beat and bass in from bar 23, let the guitar answer in every bar and give the piano a second chord';
  assert.deepEqual(parted(`Yes.\nNext: ${long} | Only the bass`).next, [long, 'Only the bass']); const live = { ...one, feel: { style: 'pop', by: 2 }, title: 'My Pop song', tracks: one.tracks.map((t, i) => i ? t : { ...t, exact: 1 }) }; assert.match(overview(live), /^A song without a title yet/); assert.match(overview(live), new RegExp(`Feel of the band: .* already .*, but not ${one.tracks[0].name}\\.`)); assert.match(overview(one), /^"Day One/); assert.doesNotMatch(overview(one), /Feel of the band/);
  const log = fate => [{ who: 'you', text: 'x' }, { who: 'claude', text: 'y', change: { title: 'T', lines: ['a'], fate: 'out', ...fate } }, { who: 'you', text: 'z' }], said = l => turnsOf(l).map(m => m.content).join(); assert.match(said(log({ replaced: true })), /was replaced by your next one/); assert.match(said(log({})), /was taken back by the person/);
  const loud = apply(one, [{ op: 'write', track: 'Drums', notes: '52: Kick X--- ---- x--- ----' }]).project, more = apply(loud, [{ op: 'write', track: 'Drums', notes: '52: Kick x--- x--- x--- x---', add: true }]).project, { toText } = await import('../../src/score.js'), d = one.tracks.find(t => t.kind === 'drums').id; assert.match(toText(more, d, [[51 * one.bar, 52 * one.bar]]).join(), /Kick X--- x--- x--- x---/);
  const strings = apply(one, [{ op: 'transpose', tracks: 'Synth answer', bars: 'Chorus 3', by: 12 }]); assert.ok(!worries(one, strings.project).some(w => /hard to sing/.test(w)));
});

test('what is theirs stays: a tune of the person and the words that are sung, unless they ask for just that', async () => {
  const { signed } = await import('../../src/maker.js'), { leave } = await import('../../src/chat/theirs.js'), { toText } = await import('../../src/score.js'), v = one.tracks.find(t => t.role === 'vocal'), mine = M.prepare({ ...one, patterns: one.patterns.map(q => q.track === v.id ? signed(q, 'me') : q) }), bar = p => toText(p, v.id, [[35 * p.bar, 36 * p.bar]]).join(), old = bar(one);
  const go = async (song, words, ops, selected = []) => { const t = new Turn(song, { may: leave(words, selected) }), text = await t.tools().find(x => x.name === 'change').execute({ title: 'x', ops, answer: 'A new tune.' }, {}); return { text, bar: bar(t.now), lines: [...t.versions.values()][0]?.lines || [] }; }, other = { op: 'write', track: v.name, notes: '36: 1 E4 4 (night)' }, soft = { op: 'level', tracks: 'Bass', bars: '36', db: -2 };
  let r = await go(mine, 'make the last chorus sadder', [other, soft]); assert.equal(r.bar, old); assert.match(r.text, /Put back by the page[^]*Lead vocal, bars 36 \(their own tune\)[^]*not been shown yet/); assert.deepEqual(r.lines, ['Bass, bar 36: 2 dB quieter']);
  r = await go(one, 'make the last chorus sadder', [other, soft]); assert.equal(r.bar, old, 'the words that are sung stay too'); assert.match(r.text, /the words that are sung there/); r = await go(mine, 'keep my tune, but make it sadder', [other, soft]); assert.equal(r.bar, old);
  assert.match((await go(mine, 'another tune in chorus 1', [other])).bar, /1 E4 4 \(night\)/); assert.match((await go(mine, 'make this calmer', [other], [v.id])).bar, /1 E4 4 \(night\)/); assert.equal((await go(mine, 'almost nothing in this bar', [{ op: 'clear', tracks: v.name, bars: '36' }])).bar, '');
  r = await go(mine, 'tell another story there', [{ op: 'write', track: v.name, notes: '36: 1 E4 2 (night), 3 G4 1.5 (goes), 4.5 A4 .5 (by)' }]); assert.match(r.bar, /1 G#4 2 \(night\), 3 B4 1.5 \(goes\), 4.5 C#5 .5 \(by\)/); assert.match((await go(mine, 'the whole song two steps lower', [{ op: 'transpose', tracks: 'all', bars: 'all', by: -2 }])).bar, /1 F#4 2 \(day\)/);
  assert.equal((await go(mine, 'sadder', [other])).lines.length, 0);
});

test('Claude reads what Project Brain has measured, too, before it speaks; a broken ear costs nothing', async () => {
  const RATE = 8000, render = async (p, { from, to }) => { const n = Math.round((to - from) * 60 / p.bpm * RATE), w = a => Float32Array.from({ length: n }, (_, i) => a * Math.sin(i * 0.5)), tracks = {}; for (const t of p.tracks) tracks[t.id] = [w(0.05), w(0.05)]; return { rate: RATE, from, to, mix: [w(0.4), w(0.4)], tracks }; }, ops = [{ op: 'write', track: 'Bass', notes: '27: 1 A1 4' }], go = ear => new Turn(one, { render, ear, on: w => w === 'finished' }), change = t => Promise.race([t.tools().find(x => x.name === 'change').execute({ title: 'x', ops, answer: 'Deeper.' }, {}), new Promise(ok => setTimeout(() => ok('ENDED'), 3000))]);
  const found = { key: 'lost Guitars', in: 'Chorus 1', text: 'Guitars was heard before and nobody can hear it now', plain: 'Guitars not to be heard any more', heavy: true }, t = go(async () => [found]); assert.match(await change(t), /Guitars was heard before[^]*not been shown yet/); assert.deepEqual([...t.versions.values()][0].heard, ['Measured in Chorus 1: Guitars not to be heard any more.']);
  await new Promise(ok => setTimeout(ok, 300)); const again = await Promise.race([t.tools().find(x => x.name === 'change').execute({ title: 'x', ops: [{ op: 'write', track: 'Bass', notes: '28: 1 A1 4' }], answer: 'Deeper.' }, {}), new Promise(ok => setTimeout(() => ok('ENDED'), 3000))]); assert.equal(again, 'ENDED', 'held back once, not twice');
  assert.equal(await change(go(async () => [{ ...found, heavy: false, in: undefined }])), 'ENDED'); for (const ear of [async () => { throw new Error('x'); }, () => null, null]) assert.equal(await change(go(ear)), 'ENDED');
});

test('their last songs are told where something new comes in, and not for the snare', () => {
  const known = 'Their last songs: pop ballad, major, 77 BPM.', say = (w, brain) => { const a = aim(one, {}); return situation(one, { words: w, aim: a, wants: wantsOf(one, w, a), brain }).text; }; assert.match(say('another sound for the guitars', { known }), /THIS PERSON\nTheir last songs/); assert.doesNotMatch(say('turn the snare down', { known }), /THIS PERSON/); assert.doesNotMatch(say('another sound for the guitars', { known: '' }), /THIS PERSON/);
});
