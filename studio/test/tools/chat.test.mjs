// node --test studio/test/tools/chat.test.mjs   Claude in the panel, without a page: how the song is described, what "this" means, the tools, what becomes of a change
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import { HELP, OPS, apply } from '../../src/ops.js';
import * as sounds from '../../src/sounds/index.js';
import { toText } from '../../src/score.js';
import { aim, chordLine, exactNotes, meant, overview } from '../../src/chat/digest.js';
import { parted, situation, standing, turnsOf } from '../../src/chat/prompt.js';
import { worries } from '../../src/chat/check.js';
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
  assert.equal(names(one, 'make the second verse less busy'), 'Verse 2'); assert.equal(names(one, 'verse 2 and the last chorus'), 'Verse 2, Chorus 3'); assert.equal(names(one, 'it drags before the chorus'), 'Pre-Chorus 1, Chorus 1'); assert.equal(names(one, 'bars 52 to 60'), 'Verse 2'); assert.equal(names(one, 'make it sadder'), ''); assert.equal(names(one, 'pre-chorus 2'), 'Pre-Chorus 2'); assert.equal(names(one, 'verse 9'), '');
});
test('"this" is the selected notes, else the blocks, the marked part, the section of the playhead', () => {
  const c = one.clips.find(k => one.patterns.find(q => q.id === k.p).track === 'vocal' && k.t > 40), q = one.patterns.find(x => x.id === c.p), all = { clip: c.id, pattern: q.id, sel: [c.id], loop: [0, 40], spot: 300 };
  const a = aim(one, { ...all, notes: [q.notes[0].i, q.notes[1].i] }); assert.equal(a.kind, 'notes'); assert.match(a.label, /^2 notes of Lead vocal, bar/); assert.deepEqual(a.tracks, ['vocal']); assert.equal(aim(one, all).kind, 'blocks'); assert.equal(aim(one, { ...all, sel: [] }).kind, 'marked'); assert.match(aim(one, { spot: 300 }).label, /Chorus 1|Chorus 2|Pre-Chorus 2/); assert.equal(aim(one, { spot: 0 }).kind, 'song');
  assert.match(aim(one, { ...all, about: { section: 4 } }).label, /^Verse 2, bars 52–67$/); assert.equal(aim(one, { ...all, about: { track: 'bass' } }).kind, 'track'); assert.equal(aim(one, { ...all, about: { song: true } }).kind, 'song');
});
test('the instructions explain every operation there is', () => { const s = standing(); for (const k of Object.keys(OPS)) assert.ok(HELP[k] && s.includes(`- ${k} {`), k); assert.ok(s.length < 9000); });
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
  assert.equal(go({ op: 'key', by: -2 }), ''); assert.equal(go({ op: 'level', tracks: 'Bass', db: 3 }), ''); assert.equal(go({ op: 'remove_section', section: 'Bridge' }), ''); assert.equal(go({ op: 'write', track: 'Drums', notes: '52-67: Kick x--- ---- x--- ----' }), ''); assert.deepEqual(worries(twelve, twelve), []);
});
test('the tools: a change is made beside the song, mistakes are told, more calls go on from there', async () => {
  const seen = [], turn = new Turn(one, { on: (w, d) => seen.push(w), sounds: sounds.find, note: () => {} }), tool = n => turn.tools().find(t => t.name === n), run = (n, o) => tool(n).execute(o, {}); assert.deepEqual(turn.tools().map(t => t.name), ['look', 'change', 'find_sounds', 'remember']);
  for (const t of turn.tools()) { assert.ok(t.description.length < 1024 && JSON.stringify(t.inputSchema).length < 4096); assert.equal(t.inputSchema.type, 'object'); }
  const r = await run('change', { title: 'Two things', ops: [{ op: 'level', tracks: 'Bass', bars: 'Chorus 1', db: 2 }, { op: 'level', tracks: 'Tuba', db: 2 }] }); assert.match(r, /Done:\n1\. Bass[^]*Not done \(everything else is[^]*2\. level: There is no instrument "Tuba"/);
  await run('change', { ops: '[{"op":"clear","tracks":"Drums","bars":"Verse 2"}]' }); assert.match(await run('look', { bars: 'Verse 2', tracks: 'Drums' }), /silent there/); let [v] = turn.settle(); assert.equal(v.title, 'Two things'); assert.equal(v.lines.length, 2); assert.notEqual(v.project, one);
  await run('change', { title: 'Only this', again: true, ops: [{ op: 'clear', tracks: 'Bass', bars: 'Verse 2' }] }); [v] = turn.settle(); assert.deepEqual(v.lines, ['Bass: silent in Verse 2']); await assert.rejects(run('change', { title: 'x', ops: 'nonsense' }), /could not be read/); await assert.rejects(run('change', { title: 'x' }), /empty/); await assert.rejects(run('look', { bars: 'Verse 9' }), /The sections are/); assert.match(await run('find_sounds', { text: 'dark 808' }), /^808/m); await run('remember', { text: 'dark verses' }); assert.deepEqual(turn.kept, ['dark verses']); assert.ok(seen.includes('look') && seen.includes('change'));
  const hand = apply(one, [{ op: 'tempo', bpm: 150 }]).project; [v] = turn.settle(hand); assert.equal(v.project.bpm, 150); assert.match(M.changes(hand, v.project).join(), /Bass/); assert.equal(turn.settle(apply(one, [{ op: 'remove_section', section: 'Bridge' }]).project), null); assert.deepEqual(new Turn(one, { locked: true, sounds: sounds.find }).tools().map(t => t.name), ['look']); assert.deepEqual(new Turn(one).settle(), []);
  const whole = await new Turn(one).tools()[0].execute({ bars: 'all' }, {}); assert.ok(whole.length < 32000); assert.match(whole, /left out/);
});
