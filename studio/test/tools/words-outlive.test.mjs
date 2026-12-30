import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as M from '../../src/model.js'; import { apply } from '../../src/ops.js'; import { linesOf, sounding } from '../../src/score.js'; import { STYLES, build } from '../../src/rack/styles.js'; import { install } from '../../src/arrange/op.js'; import { emptied } from '../../src/ghost/next.js'; import { lay } from '../../src/ghost/compose.js'; import { five, hookOf } from '../../src/ghost/hooks.js'; import { versions } from '../../src/record/into.js'; import { checks } from '../../src/brain/checks.js';
import * as F from '../../src/words/fit.js'; import { chordsFor } from '../../src/ghost/compose.js'; import { parseKey } from '../../src/theory.js'; import { homeAt } from '../../src/arrange/home.js'; import { learn, spoken } from '../../src/words/sound.js'; import { outlive, settle, unsung, waiting } from '../../src/words/settle.js'; import { onto } from '../../src/words/onto.js'; import * as N from '../../src/words/notebook.js'; import { about } from '../../src/words/claude.js'; import { ASKED, answered, planOf, question } from '../../src/words/song.js';
const at = f => new URL(f, import.meta.url); learn(fs.readFileSync(at('../../src/words/table.txt'), 'utf8')); install(); const plain = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), lead = p => p.tracks.find(t => t.role === 'lead').id, texts = (p, i) => linesOf(p).filter(l => i === undefined || F.sectionOf(p, l) === i).map(l => plain(l.text)), week = n => M.prepare(M.unpack(JSON.parse(fs.readFileSync(at(`../../songs/w${n}.json`), 'utf8'))));
const VERSE = ['I still set two cups on the table', 'I still leave the hallway light on', 'The kettle sings to nobody', 'And the radio talks until dawn'], HOOK = ['Take the slow road home', 'Take it by the river', "I'll keep the porch lamp warm for you when it rains", "I'll be counting headlights in the windowpanes"], NOTEBOOK = `${VERSE.join('\n')}\n\n${HOOK.join('\n')}`;
const bare = M.prepare(apply(build({ style: 'folk', title: 'x' }), [{ op: 'arrange', form: 'pop' }]).project), id = lead(bare), v = bare.sections.findIndex(s => /Verse 1/.test(s.name)), S = bare.sections[v], span = s => ({ from: s.t, to: s.t + s.len }), hooks = bare.sections.filter(s => s.hook), sung = settle(settle(bare, id, [span(S)], VERSE).project, id, hooks.map(span), HOOK).project;
const hum = (n, step = 1) => Array.from({ length: n }, (_, i) => ({ t: i * step, l: step * 0.9, n: 61 + [0, 3, 5, 2, 7, 5, 3, 0][i % 8], v: 1 })).filter(m => m.t < S.len), retuned = (p, notes) => lay(emptied(p, id, S), id, notes, S.t, S.len, 'My tune')[0];

test('the lines of a tune are joined and cut to the text: every line whole, in every chorus', () => {
  M.checked(sung); assert.deepEqual(texts(sung, v), VERSE.map(plain)); for (const [i, s] of sung.sections.entries()) if (s.hook) assert.deepEqual(texts(sung, i), HOOK.map(plain)); const other = settle(bare, id, [span(S)], ['one line alone']); assert.deepEqual(texts(other.project, v), ['one line alone']);
});
test('words outlive the tune they were sung to; what finds no room waits, and a longer tune takes it up again', () => {
  const full = outlive(sung, retuned(sung, hum(32, 0.9))); M.checked(full.project); assert.deepEqual(texts(full.project, v), VERSE.map(plain)); assert.match(full.said, /^Your 4 lines are on the new tune/); assert.equal(waiting(full.project).length, 0);
  const short = outlive(sung, retuned(sung, hum(10))); M.checked(short.project); const on = texts(short.project, v); assert.ok(on.length >= 1 && on.length < 4); assert.deepEqual([...on, ...waiting(short.project).map(r => plain(r.text))], VERSE.map(plain)); assert.match(short.said, /wait in Words, under Verse 1/); const again = outlive(short.project, retuned(short.project, hum(32, 0.9))); assert.equal(texts(again.project, v).length + waiting(again.project).length, 4); assert.ok(texts(again.project, v).length > on.length);
  const gone = outlive(sung, emptied(sung, id, S)); assert.equal(waiting(gone.project).length, 4); assert.match(gone.said, /no tune now/); const back = outlive(gone.project, lay(gone.project, id, hum(32, 0.9), S.t, S.len, 'My tune')[0]); assert.deepEqual(texts(back.project, v), VERSE.map(plain)); assert.equal(waiting(back.project).length, 0); assert.deepEqual(texts(gone.project, bare.sections.findIndex(s => s.hook)), HOOK.map(plain));
});
test('every tool that brings a tune: hummed, five tunes, notes written by Claude, the same notes without their words', () => {
  const spb = 60 / sung.bpm, l = versions(sung, { kind: 'tune', hits: [], notes: hum(24).map(m => ({ at: 0.3 + m.t * spb, len: m.l * spb, n: m.n, v: 0.5 })) }, { t: S.t, len: S.len, name: S.name }, () => { throw new Error('no new instrument is needed'); }); assert.ok(l.length >= 3);
  for (const o of l) { const r = outlive(sung, M.prepare(o.project), { stripped: true }); const now = texts(r.project, v); assert.ok(o.title === 'Both' || r.said, o.title); assert.deepEqual([...now, ...waiting(r.project).map(x => plain(x.text))], VERSE.map(plain), o.title); }
  for (const c of five(sung, hookOf(sung))) { const r = outlive(sung, c.project, { stripped: true }); assert.ok(HOOK.every(t => [...texts(r.project), ...waiting(r.project).map(o => plain(o.text))].includes(plain(t))), c.title); }
  const bar = Math.round(S.t / sung.bar) + 1, w = apply(sung, [{ op: 'write', track: id, notes: Array.from({ length: S.len / sung.bar }, (_, b) => `${bar + b}: 1 E4 1, 2 G4 1, 3 A4 1, 4 G4 1`).join('\n') }]); assert.equal(w.failed.length, 0); const c = outlive(sung, w.project, { stripped: true }); assert.equal(texts(c.project, v).length + waiting(c.project).length, 4);
  const mute = { ...sung, patterns: sung.patterns.map(q => ({ ...q, notes: q.notes.map(({ w: _, br, sp, ...m }) => m) })) }; const s = outlive(sung, M.prepare(mute), { stripped: true }); assert.deepEqual(texts(s.project, v), VERSE.map(plain));
});
test('what somebody means to do stays done', () => {
  const same = q => assert.equal(outlive(sung, q).project, q), x = M.index(sung), own = x.lanes.get(id), c = own.find(k => k.t >= S.t - 1e-3); same({ ...sung, clips: sung.clips.map(k => k === c ? { ...k, mute: true } : k) }); same(M.setTrack(sung, id, { mute: true })); same(M.setTrack(sung, sung.tracks[0].id, { vol: 0.5 })); same(M.moveClips(sung, [c.id], 4)); same({ ...sung, bpm: 120 });
  const line = linesOf(sung).find(l => F.sectionOf(sung, l) === v); same(F.lay(sung, line, '', { where: 'here' }).project); same(F.lay(sung, line, 'something else for this line', { where: 'here' }).project); const q = M.patternOf(sung, line.c.id); same(M.setNotes(sung, q.id, q.notes.filter(m => m.i !== line.syl[2].i)));
  const taken = apply(sung, [{ op: 'remove_section', section: 'Verse 1' }]); if (!taken.failed.length) assert.equal(waiting(outlive(sung, taken.project).project).length, 0); assert.equal(outlive(bare, sung).project, sung);
});
test('it costs nothing where nothing is sung differently', () => {
  for (const w of ['01', '12']) { const p = week(w), a = M.setTrack(p, p.tracks[0].id, { vol: 0.7 }); outlive(p, a); const t = performance.now(); for (let i = 0; i < 100; i++) outlive(p, M.setTrack(p, p.tracks[0].id, { vol: 0.7 + i / 1000 })); assert.ok((performance.now() - t) / 100 < 2, `week ${w}: ${((performance.now() - t) / 100).toFixed(2)} ms`); }
});
test('a notebook is read: parts by blank lines and headings, the chorus where it can be guessed', () => {
  const say = t => N.order(N.read(t).parts).map(p => `${p.name} ${p.lines.length}`).join(', '); assert.equal(say(NOTEBOOK), 'Verse 4, Chorus 4'); assert.equal(say('a b\nc d\n\ne f\n\ng h\ni j\n\ne f'), 'Verse 1 2, Chorus 1 1, Verse 2 2, Chorus 2 1'); assert.equal(say('Slow Road\n\n[Verse 1]\na b\n\nChorus:\nc d\n\nVerse 2\ne f\n\nBridge\ng h\n\nChorus'), 'Verse 1 1, Chorus 1 1, Verse 2 1, Bridge 1, Chorus 2 1'); assert.equal(N.read('Slow Road\n\nVerse 1\na b').title, 'Slow Road'); assert.equal(say('Verse 1\na b\n\nHook\nc d\n\nVerse 2\ne f'), 'Verse 1 1, Chorus 1 1, Verse 2 1, Chorus 2 1'); assert.equal(say(''), ''); assert.equal(say('only one line'), 'Verse 1');
});
test('a song is made around the words in every style: a note for each syllable, nothing below A3 or above G5, no rub', () => {
  const parts = N.order(N.read(NOTEBOOK).parts); for (const s of STYLES.filter(x => x.id !== 'empty')) for (const seed of [1, 2]) {
    const p = N.songFrom(parts, { style: s.id, title: 'Slow Road', week: 'o1234567', seed }), l = linesOf(p), want = [...VERSE, ...HOOK]; M.checked(p); assert.deepEqual(l.map(x => plain(x.text)), want.map(plain), s.id); l.forEach((x, i) => { assert.equal(x.syl.length, spoken(want[i]).length); assert.ok(!F.fit(p, x, x.text).full, `${s.id}: ${x.text}`); }); const n = l.flatMap(x => x.syl.map(k => k.n)); assert.ok(Math.min(...n) >= 57 && Math.max(...n) <= 79, `${s.id}: ${Math.min(...n)} to ${Math.max(...n)}`); const lean = l.flatMap(x => F.fit(p, x, x.text).lean); assert.ok(lean.length < 2, `${s.id}: ${lean}`);
    const tops = Object.groupBy(l, x => p.sections[F.sectionOf(p, x)].name), high = k => Math.max(...tops[k].flatMap(x => x.syl.map(y => y.n))); assert.ok(high('Chorus') > high('Verse'), `${s.id}: the chorus lies higher`); assert.ok(!checks(p).some(k => /clash/.test(k.id || '')), s.id); assert.equal(linesOf(p).filter(x => x.title).length, 1);
  }
});
test('a whole text onto a song that is there: every chorus gets the chorus, and what has no place waits', () => {
  const r = onto(bare, id, N.read(NOTEBOOK).parts); M.checked(r.project); assert.deepEqual(texts(r.project, v), VERSE.map(plain)); for (const [i, s] of bare.sections.entries()) if (s.hook) assert.deepEqual(texts(r.project, i), HOOK.map(plain)); const many = onto(bare, id, N.read(`${NOTEBOOK}\n\nverse\nx y z\n\nverse\na b c\n\nverse\nd e f`).parts); assert.equal(waiting(many.project).length + linesOf(many.project).filter(l => /^(x y z|a b c|d e f)$/.test(l.text)).length, 3);
});
test('a voice that is taken out leaves the other instruments alone, and so does a tune that is only moved up', () => {
  const p = week('12'), notes = (q, id) => JSON.stringify(q.patterns.filter(x => x.track === id).map(x => x.notes)), box = p.tracks.find(t => t.name === 'Box melody').id; for (const bars of ['Pre-Chorus 1', 'Chorus 2', 'Chorus 3']) for (const stripped of [false, true]) {
    const q = M.prepare(apply(p, [{ op: 'clear', tracks: 'Hummed vocal', bars }]).project), r = outlive(p, q, { stripped }); assert.equal(notes(r.project, box), notes(q, box), `${bars}, ${stripped}`); assert.ok(waiting(r.project).length > 1, bars); const up = M.prepare(apply(r.project, [{ op: 'transpose', tracks: 'Box melody', bars, by: 12 }]).project); assert.equal(outlive(r.project, up).project, up, `${bars}: an octave up`);
  }
});
test('the sentence counts every line that waits, not those of the first part only', () => {
  const p = week('01'), r = outlive(p, M.prepare(apply(p, [{ op: 'remove_track', track: 'Lead vocal' }]).project)); assert.equal(waiting(r.project).length, 48); assert.equal(r.said, 'Your 48 lines have no tune now. They wait in Words');
});
test('whoever takes back the change that brought the words takes them back', () => {
  const p = week('01'), bare = M.prepare({ ...p, patterns: p.patterns.map(q => ({ ...q, notes: q.notes.map(({ w, br, sp, ...m }) => m) })) }); assert.equal(outlive(p, bare, { stripped: true, meant: linesOf(p).map(l => l.text) }).project, bare); assert.equal(texts(outlive(p, bare, { stripped: true }).project).length, texts(p).length);
});
test('texts as they are pasted: chords above the lines, headings in words, line ends of another program, numbers', () => {
  const of = t => N.read(t).parts.map(p => `${p.name}: ${p.lines.join(' / ')}`), want = ['Verse 1: I walked alone / The street was wet', 'Chorus: Hold on to me', 'Verse 2: Morning came']; assert.deepEqual(of('Verse One\nC   G/B  Am7\nI walked alone\nF#m  Bb  Csus4 |\nThe street was wet\n\nChorus x2\nHold on to me\n\n2nd Verse\nMorning came'), want);
  assert.deepEqual(of('[Verse 1: Me]\u2028I walked alone\u2028The street was wet\u2028[Chorus x2]\u2028Hold on to me\u2028[Verse 2]\u2028Morning came'), want); assert.deepEqual(of('1. A day in May\n2. Add me to the list\n3. A'), ['Verse: A day in May / Add me to the list / A']);
});
test('eighty lines do not hold the page up', () => {
  const cost = lines => { const o = N.order(N.read(Array.from({ length: lines }, (_, i) => `Line number ${i + 1} goes along the road${i % 8 === 7 ? '\n' : ''}`).join('\n')).parts), t = performance.now(); N.songFrom(o, { style: 'pop', week: 'o1234567' }); return performance.now() - t; };
  cost(8); const few = Math.min(cost(8), cost(8)), many = Math.min(cost(80), cost(80)); assert.ok(many < 35 * few, `${Math.round(many)} ms, eight lines ${Math.round(few)}`);   // against the same machine's own time: eight times the notes and longer sections, not every chord looked up anew
});
test('other tunes for words that were changed meanwhile: the words and the beat stay as they are', () => {
  const parts = N.order(N.read(NOTEBOOK).parts), make = nth => l => N.songFrom(l, { style: 'pop', week: 'o1234567', nth }), first = make(0)(parts), l = linesOf(first)[0], p = M.setTrack(F.lay(first, l, 'I still keep two cups on the table', { where: 'here' }).project, first.tracks.find(t => t.kind === 'drums').id, { vol: 0.3 }), r = N.retuned(p, parts, make(1)); M.checked(r);
  assert.deepEqual(texts(r), texts(p)); assert.equal(r.tracks, p.tracks); assert.notDeepEqual(r.patterns.map(q => q.notes.map(n => n.n)), p.patterns.map(q => q.notes.map(n => n.n)));
});
test('other tunes are other tunes', () => {
  for (const style of ['pop', 'folk', 'trap']) for (const text of [NOTEBOOK, 'Only one line about the sea']) {
    const parts = N.order(N.read(text).parts), l = [0, 1, 2].map(nth => N.songFrom(parts, { style, week: 'o1234567', nth }).patterns.filter(q => /^My words/.test(q.name)).map(q => q.notes.map(n => `${n.t}:${n.n}`))); for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) l[a].forEach((x, i) => assert.ok(x.filter((k, j) => k !== l[b][i][j]).length >= x.length * 0.2, `${style}, ${parts[i]?.name}: ${a} and ${b}`));
  }
});
const finished = n => M.prepare(JSON.parse(fs.readFileSync(at(`../../songs/w${n}.json`))));
test('a line of which some notes are written anew stays whole; words that came along, or notes that only went, stay as they are', () => {
  const p = finished('01'), say = q => linesOf(q, 40, 48).map(l => l.text)[0], run = (...ops) => M.prepare(apply(p, ops).project), line = say(p); assert.match(line, /January$/);
  const q = run({ op: 'write', track: 'Lead vocal', notes: '12: 1 E4 1, 2 G#4 1, 3 B4 1, 4 G#4 1' }), r = outlive(p, q, { stripped: true }); assert.equal(say(r.project), line); assert.ok(r.said); assert.deepEqual(waiting(r.project), []); assert.deepEqual(r.project.patterns.flatMap(x => x.notes.map(m => m.n)).length >= q.patterns.flatMap(x => x.notes).length, true);
  assert.equal(outlive(p, q).project, q, 'by hand it is meant'); const cut = run({ op: 'clear', tracks: ['Lead vocal'], bars: '12' }); assert.equal(outlive(p, cut, { stripped: true }).project, cut); const up = run({ op: 'transpose', tracks: ['Lead vocal'], bars: '12', by: 2 }); assert.equal(outlive(p, up, { stripped: true }).project, up);
});
test('a line on a tight tune ends before the next one begins', () => {
  const p = finished('12'), voice = p.tracks.find(t => t.role === 'vocal').id, text = Array.from({ length: 14 }, (_, i) => `This is the line of number ${i + 1}`), r = onto(p, voice, N.read(`Verse\n${text.join('\n')}`).parts), on = r.rows.filter(o => !o.lost).map(o => o.text); assert.ok(on.length > 5); assert.deepEqual(linesOf(r.project, 8, 24).map(l => l.text), on);
});
test('lines in brackets are the second voice, unless they only say how; what is left out is told', () => {
  const r = N.read('Verse\nHold me\n(hold me)\n(all night)\n(guitar solo)\n[softly]\n(x2)\nTonight'); assert.deepEqual(r.parts[0].lines, ['Hold me', 'hold me', 'all night', 'Tonight']); assert.deepEqual(r.skipped, ['(guitar solo)', '[softly]', '(x2)']);
});
test('the length told before is the length of the song', () => {
  const parts = N.order(N.read('Verse\nI walk home alone\nThe road is long\n\nChorus\nStay with me\nStay a while\n\nVerse\nOne more line here\nand another one').parts); for (const { id: style } of STYLES.filter(s => s.id !== 'empty')) { const p = N.songFrom(parts, { style, week: 'o1234567' }); assert.ok(Math.abs(N.lasts(parts, style) - p.length * 60 / p.bpm) < 0.5, style); }
});
test('a last note that is longer than its block takes no syllable behind the end', () => {
  const last = q => linesOf(q, 0, Infinity, { track: lead(q), tune: true }).at(-1), long = q => { const l = last(q), n = l?.notes.at(-1); return n && n.t + n.l > l.c.t + l.c.len + 1; };
  const arranged = M.prepare(apply(build({ style: 'pop', week: 'o1234567', title: 'Roof' }), [{ op: 'arrange', form: 'pop' }]).project), { c } = last(arranged), over = m => Math.max(...M.index(arranged).pats.get(c.p).notes.map(k => k.t)) === m.t;
  let p = M.prepare({ ...arranged, patterns: arranged.patterns.map(q => q.id === c.p ? { ...q, notes: q.notes.map(m => over(m) ? { ...m, l: c.len + 4 } : m) } : q) }); assert.ok(long(p), 'its last note is too long');
  for (const text of ['la', 'la la', 'la la la la']) { p = F.lay(p, last(p), text).project; assert.equal(last(p).text, text); }
});
test('a name that the page gave is never told to Claude as the title', () => { for (const [title, told] of [['My Pop song', false], ['My song 2', false], ['Roof', true]]) assert.equal(about({ ...bare, title }, []).includes(title), told, title); });
test('tunes for own words: a weak ending never rises and is never longer than its word, and the title has the highest note', () => {
  const text = 'Verse\nThe night bus smells of oranges\nLast ferry leaves at eleven\nShe is asleep on his shoulder\nTake it by the river\n\nChorus\nTake the slow road home\nTake it by the river\nHold up the lantern, look for the light\nTake the slow road tonight', parts = N.order(N.read(text).parts); for (const style of ['folk', 'ballad', 'rnb', 'pop', 'lofi']) {
    const p = N.songFrom(parts, { style, week: 'o1234567' }), l = linesOf(p); for (const x of l) { const syl = spoken(x.text).filter(s => s.w !== '~'), k = syl.findLastIndex(s => s.heavy === 2), z = x.syl.at(-1); if (syl.length !== x.syl.length || k < 0 || k === syl.length - 1 || syl.length - k > 3) continue; assert.ok(z.n <= x.syl[k].n, `${style}: ${x.text}`); assert.ok(z.l <= x.syl[k].l + 0.05, `${style}: ${x.text}`); }
    const hook = l.filter(x => F.sectionOf(p, x) === p.sections.findIndex(s => s.hook)), top = Math.max(...hook.flatMap(x => x.syl.map(s => s.n))); assert.equal(Math.max(...hook[0].syl.map(s => s.n)), top, style);
  }
});
test('where the band plays the last chorus higher, the tune goes along, with the same words and with others', () => {
  const two = last => N.order(N.read(`Verse\n${VERSE.join('\n')}\n\nChorus\n${HOOK.join('\n')}\n\nVerse\n${[...VERSE].reverse().join('\n')}\n\nChorus\n${last.join('\n')}`).parts), clash = (p, s) => { const l = linesOf(p, s.t, s.t + s.len).flatMap(x => x.syl), key = p.tracks.filter(t => /^(?:bass|chords|pad)$/.test(t.role)).flatMap(t => sounding(p, t.id, s.t, s.t + s.len)); return l.filter(m => key.some(h => Math.min(h.t + h.m.l, m.t + m.l) - Math.max(h.t, m.t) > 0.4 && [1, 11].includes(Math.abs(h.n - m.n) % 12))).length / l.length; }; let lifted = 0;
  for (const { id: style } of STYLES.filter(s => s.id !== 'empty')) for (const last of [HOOK, [...HOOK.slice(0, 3), 'Take the slow road home tonight']]) {
    const p = N.songFrom(two(last), { style, week: 'o1234567' }), hooks = p.sections.filter(s => s.hook), up = p.clips.some(c => c.tr && c.t >= hooks.at(-1).t); if (up) lifted++; assert.ok(Math.max(...linesOf(p).flatMap(l => l.syl.map(s => s.n))) <= 79, style);
    if (up && last === HOOK) assert.equal(linesOf(p, hooks.at(-1).t, hooks.at(-1).t + 1).at(-1).syl[0].n - linesOf(p, hooks[0].t, hooks[0].t + 1).at(-1).syl[0].n, p.clips.find(c => c.tr && c.t >= hooks.at(-1).t).tr, style); assert.ok(clash(p, hooks.at(-1)) <= clash(p, hooks[0]) + 0.15, `${style}: ${clash(p, hooks[0])} ${clash(p, hooks.at(-1))}`);
  }
  assert.ok(lifted > 1, 'some style still does it');
});
test('where the band brings the last chorus home, its last line ends on that chord, in the rhythm of the choruses before', () => {
  const parts = N.order(N.read(`Verse\n${VERSE.join('\n')}\n\nChorus\n${HOOK.join('\n')}\n\nVerse\n${[...VERSE].reverse().join('\n')}`).parts), own = [];
  for (const { id: style } of STYLES.filter(s => s.id !== 'empty')) for (const seed of [1, 2]) {
    const p = N.songFrom(parts, { style, week: 'o1234567', seed }), hooks = p.sections.filter(s => s.hook), S = hooks.at(-1), of = s => linesOf(p, s.t, s.t + s.len).filter(l => l.text).at(-1), end = S.t + S.len, up = Math.max(0, ...p.clips.filter(c => c.t === S.t).map(c => c.tr || 0)), home = (parseKey(p.key).tonic + up) % 12, chord = chordsFor(p, end - p.bar, end); assert.equal(chord(p.bar - 0.1)?.root, home, `${style}: the band comes home`);
    const l = of(S), z = l.syl.at(-1); assert.deepEqual(l.syl.map(x => [+(x.t - S.t).toFixed(3), x.w]), of(hooks[0]).syl.map(x => [+(x.t - hooks[0].t).toFixed(3), x.w]), style); if (z.t >= end - p.bar - 0.01) { const at = chord(z.t - end + p.bar); assert.ok(at.pcs.has(z.n % 12), `${style} ${seed}: ${z.n}`); own.push(z.n % 12 === home); }
    assert.ok(p.patterns.filter(q => /^My words/.test(q.name)).every(q => p.clips.some(c => c.p === q.id)), 'no loop lies about unused');
  }
  assert.ok(own.length > 20 && own.filter(Boolean).length > own.length * 0.75, `${own.filter(Boolean).length} of ${own.length}`);
});
test('a chorus that comes home: its rhythm stays, chords that somebody wrote stay, nothing outside its last bar changes', () => {
  let changed = 0; for (const style of ['lofi', 'rnb', 'ballad', 'house', 'afro']) {
    const p = M.prepare(apply(build({ style, title: 'x' }), [{ op: 'arrange', form: 'pop' }]).project), i = p.sections.findIndex(s => s.hook), s = p.sections[i], q = homeAt(p, s), end = s.t + s.len; if (q === p) continue; changed++; M.checked(q);
    assert.equal(chordsFor(q, end - q.bar, end)(q.bar - 0.1).root, parseKey(p.key).tonic, style); for (const t of p.tracks) { const of = x => sounding(x, t.id).filter(h => h.t < end - p.bar - 0.01 || h.t >= end).map(h => [+h.t.toFixed(3), h.n]); assert.deepEqual(of(q), of(p), `${style}, ${t.name}`); if (['lead', 'drums'].includes(t.role)) assert.deepEqual(sounding(q, t.id).map(h => h.n), sounding(p, t.id).map(h => h.n)); }
    assert.equal(homeAt({ ...p, brain: { ...p.brain, chords: [{ bar: 1, name: 'C' }] } }, s).patterns, p.patterns);
  }
  assert.ok(changed > 2, String(changed));
});
test('no note is held beside the chord on which a song comes to rest', () => {
  const parts = N.order(N.read('Verse\nMy father built a ladder\nAnd never told us why\n\nChorus\nOne more step, he said, one more step\nThe best ones grow where no one goes\nI\'ve got his boots and his bad left knee\nand one more step to go\n\nVerse\nHe held it from the bottom\nAnd never climbed himself').parts); let seen = 0;
  for (const style of ['pop', 'rnb', 'reggaeton', 'lofi']) for (const seed of [5, 6, 7]) {
    const p = N.songFrom(parts, { style, week: 'o1234567', seed }), S = p.sections.filter(s => s.hook).at(-1), end = S.t + S.len, home = (parseKey(p.key).tonic + Math.max(0, ...p.clips.filter(c => c.t === S.t).map(c => c.tr || 0))) % 12, scale = parseKey(p.key), minor = !scale.pcs.has((scale.tonic + 4) % 12), rest = [0, minor ? 3 : 4, 7, ...(minor ? [10] : [])], chord = chordsFor(p, end - p.bar, end);
    for (const m of linesOf(p, end - p.bar, end).flatMap(l => l.syl)) if (m.t >= end - p.bar - 0.01 && m.l * 60 / p.bpm >= 0.4 && chord(m.t - end + p.bar).root === home) { seen++; assert.ok(rest.includes((m.n - home + 120) % 12), `${style} ${seed}: ${m.w}`); }
  }
  assert.ok(seen > 10, String(seen));
});
test('a line is only called gone when nothing is sung in its place', () => {
  const p = finished('01'), run = (...ops) => M.prepare(apply(p, ops).project), none = { gone: [], other: [] }, first = linesOf(p, 40, 47)[0]; assert.deepEqual(unsung(p, p), none);
  const c = p.clips.find(c => c.t <= 40 && c.t + c.len > 40 && M.index(p).pats.get(c.p).notes.some(m => m.w)); assert.deepEqual(unsung(p, M.prepare(M.splitClips(p, [c.id], 44)[0])), none, 'a block that was cut');
  assert.deepEqual(unsung(p, F.lay(p, first, first.text.replace('January', 'December')).project), none, 'one word is another one'); assert.deepEqual(unsung(p, run({ op: 'transpose', tracks: ['Lead vocal'], bars: '11-14', by: 2 }, { op: 'level', tracks: ['Drums'], db: -3 })), none);
  const other = unsung(p, F.lay(p, first, 'Two streets away I parked and sat there').project); assert.deepEqual(other.gone, []); assert.equal(other.other[0].was, first.text); assert.match(other.other[0].is, /Two streets/);
  const cut = unsung(p, run({ op: 'remove_section', section: 'Bridge' })); assert.ok(cut.gone.length > 1 && !cut.other.length, JSON.stringify(cut)); const mute = unsung(p, run({ op: 'clear', tracks: ['Lead vocal'], bars: '11-12' })); assert.deepEqual(mute.gone, [first.text]);
});
test('what people really type into the two questions', () => {
  const of = (a, b) => answered([{ q: ASKED[0].q, a }, { q: ASKED[1].q, a: b }]).map(x => `${x.q} ${x.a}`); assert.deepEqual(of('idk', ''), []); assert.deepEqual(of(' ? ', 'keine Ahnung.'), []); assert.deepEqual(of('idk, she left', 'nothing'), ['They add: she left']); for (const said of ["I don't know if I still love you", 'No.', 'Nothing', 'none', "I don't know what you want"]) assert.deepEqual(of(said, ''), [`${ASKED[0].q} ${said}`]); for (const seen of ['nothing', 'No.', 'none']) assert.deepEqual(of('', seen), []); assert.deepEqual(of("I don't know, he hung up", ''), ['They add: he hung up']); assert.deepEqual(of('dunno: gone', 'keine Ahnung. Sein Hut'), ['They add: gone', 'They add: Sein Hut']); assert.deepEqual(of('idk she left', ''), ['They add: she left']); assert.deepEqual(of('no more', 'Nothing Compares'), [`${ASKED[0].q} no more`, `${ASKED[1].q} Nothing Compares`]);
  const slots = planOf(bare, id), ask = answers => question(bare, slots, 'my ex', { answers }); assert.doesNotMatch(ask([]), /WHAT ONLY THEY KNOW/); assert.match(ask([{ q: ASKED[0].q, a: 'fuck off then' }]), /"fuck off then"[^]*sung as it was said/); const left = ask([{ q: ASKED[0].q, a: 'idk, she left' }]); assert.match(left, /They add: "she left"/); assert.doesNotMatch(left, /sung as it was said|idk/);
  assert.doesNotMatch(slots.find(s => /VERSE 2/.test(s.id)).task, /an object found|a visit/);
});
