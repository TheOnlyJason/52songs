import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import { facts } from '../../src/brain/facts.js';
import { aimOf, AIMS, rowOf, since, snapshot, soundMark, standsOut } from '../../src/brain/insight.js';
import * as fix from '../../src/brain/corrections.js';
import { mend } from '../../src/brain/mend.js';
import { apply } from '../../src/ops.js';
import { Brain } from '../../src/brain/brain.js';
import { parseKey } from '../../src/brain/keys.js';
import { band, song } from './brain-songs.mjs';

const load = w => M.prepare(JSON.parse(fs.readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url)))), one = load('01'), twelve = load('12'), look = (p, l) => standsOut(p, l).filter(x => x.kind === 'look').map(x => x.text), row = (p, i) => { const f = facts(p), r = rowOf(f, f.sections[i]); return `${r.row.join(' ')} x${r.times}${r.each > 1 ? ` /${r.each}` : ''}`; };
const major = [0, 4, 7], minor = [0, 3, 7], four = [{ root: 0, steps: major }, { root: 7, steps: major }, { root: 9, steps: minor }, { root: 5, steps: major }], vol = (p, id, v) => ({ ...p, tracks: p.tracks.map(t => t.id === id ? { ...t, vol: v } : t) });
const made = (edit = t => t) => song({ bars: 16, sections: [['Verse', 1, 8], ['Chorus', 9, 8, true]], tracks: edit([...band([...four, ...four, ...four, ...four], { melody: true }), { name: 'Drums', role: 'drums', rows: ['Kick', 'Snare'], notes: Array.from({ length: 64 }, (_, i) => [i, 60, 0.2, i < 32 ? 0.5 : 1, i % 2]) }, { name: 'Strings', role: 'pad', notes: four.concat(four).flatMap((c, b) => c.steps.map(s => [32 + b * 4, 72 + (c.root + s) % 12, 4])) }]) });

test('the rows of chords', () => { assert.equal(row(one, 3), 'E A C#m B x4'); assert.equal(row(one, 8), 'E A C#m B x4', 'without the count-in bar'); assert.equal(row(one, 1), 'E5 A5 E5 B5 x2 /2'); assert.equal(row(twelve, 1), 'Gb Db7/Ab Gb/Bb Db7 x2'); assert.equal(row(made(), 0), 'C G Am F x2'); });
test('the finished songs: nothing to look at, and what they are made of', () => { assert.deepEqual(look(one), []); assert.deepEqual(look(twelve), []); const l = standsOut(one).map(x => x.text).join('; '); assert.match(l, /The chorus goes round E, A, C#m, B/); assert.deepEqual(standsOut(M.emptySong({ week: 'oaaaaaa' })), []); });
test('what is worth a look', () => {
  assert.deepEqual(look(made()), []); const not = made(l => l.filter(t => t.name !== 'Strings').map(t => t.role === 'drums' ? { ...t, notes: t.notes.map(([t0, n, len, , r]) => [t0, n, len, 1, r]) } : t)); assert.match(look(not).join(), /Chorus is not fuller than Verse/);
  assert.match(look(made(l => l.map(t => t.role === 'bass' ? { ...t, notes: t.notes.filter(n => n[0] >= 32) } : t))).join(), /No bass in Verse/); assert.match(look(made(l => l.map(t => t.role === 'drums' ? { ...t, notes: t.notes.filter(n => n[0] < 32) } : t))).join(), /No drums in Chorus/); assert.match(look(made(l => l.map(t => ({ ...t, notes: t.notes.filter(n => n[0] < 20 || n[0] >= 28) })))).join(), /Nothing plays in bars 6 to 7/);
  const key = standsOut({ ...made(), key: 'F# major' })[0]; assert.match(key.text, /sound like C major, but the song says F# major/); assert.equal(key.do.key, 'C major'); const p = made(); assert.match(look({ ...p, tracks: p.tracks.map((t, i) => i ? t : { ...t, solo: true }) })[0], /^Only Chords can be heard/);
});
test('measured levels win over reckoned ones, and count only for the sound that was measured', () => {
  let p = one; const app = { get project() { return p; }, on() {}, edit(_, fn) { p = fn(p); } }, b = new Brain(app), f = b.facts; f.sections.forEach((s, i) => b.hear(p, i, { db: s.hook ? -16 : -14 })); assert.match(b.outstanding[0].text, /2\.0 dB quieter than Verse 1 \(measured\)/); assert.equal(b.measured(3).db, -16);
  p = { ...p, title: 'Other' }; assert.equal(b.measured(3).db, -16); const was = p; p = vol(p, p.tracks.find(t => t.role === 'bass').id, 0.5); assert.equal(b.measured(3), null); p = was; assert.equal(b.measured(3).db, -16, 'after Undo it is there again'); assert.notEqual(soundMark(p, 1), soundMark(p, 3)); clearTimeout(b.diary.timer);
});
test('aims in the person\'s words', () => { for (const [id, text] of AIMS) assert.ok(aimOf(text).includes(id), id); assert.deepEqual(aimOf('the chorus must be the biggest moment, really loud'), ['hook']); assert.deepEqual(aimOf('I want to understand every word'), ['vocal']); assert.deepEqual(aimOf('buy milk'), []); for (const t of ['The bass should not be too loud', 'The vocal should not be so loud', "The drop shouldn't be loud", 'Do not make it dark', 'No empty bars', 'the bass is too loud']) assert.deepEqual(aimOf(t), [], t); assert.deepEqual(aimOf('Not dark, but the hook has to be big'), ['hook']); });
test('what is different, in sentences', () => {
  const a = snapshot(JSON.parse(JSON.stringify(one))); assert.deepEqual(since(a, snapshot(one)), [], 'the same song, loaded again'); const id = one.tracks.find(t => t.role === 'bass').id; assert.deepEqual(since(a, snapshot(vol(one, id, (one.tracks.find(t => t.id === id).vol ?? 1) / 2))), ['Bass: 6.0 dB quieter']);
  assert.deepEqual(since(a, snapshot({ ...one, bpm: 160, key: 'E minor' })), ['Tempo 168 to 160 BPM', 'Key E major to E minor']); assert.deepEqual(since(a, snapshot({ ...one, tracks: one.tracks.filter(t => t.id !== id) })), ['Bass: taken out']); const kept = since(JSON.parse(JSON.stringify(a)), snapshot({ ...one, tracks: one.tracks.map(t => t.id === id ? { ...t, mute: true } : t) })); assert.deepEqual(kept, ['Bass: muted']);
});
test('a row of chords never hides what the person named', () => { let p = fix.setChord(one, [13, 14], 'F#m7'); assert.match(row(p, 1), /F#m7.* A .*x1$/); p = fix.setChord(one, [21, 22], 'F#m7'); assert.match(row(p, 1), /A5.*F#m7.*x1$/); p = fix.setChord(one, [13, 14, 21, 22], 'F#m7'); assert.equal(row(p, 1), 'E5 F#m7 E5 B5 x2 /2'); });
test('three long notes are no key', () => { assert.ok(!look(song({ key: 'C minor', bars: 3, tracks: [{ name: 'Lead', role: 'lead', notes: [[0, 57, 4], [4, 60, 4], [8, 64, 4]] }] })).some(t => /sound like/.test(t))); });
test('what stands out comes with a change that puts it right', () => {
  const name = (p, role) => p.tracks.find(t => t.role === role).name, after = (p, ops) => apply(p, ops).project, first = p => standsOut(p)[0], put = (p, text) => { const x = first(p); assert.match(x.text, text); const r = mend(p, x); assert.ok(r, x.text); assert.doesNotThrow(() => M.checked(r.project)); assert.ok(!standsOut(r.project).some(y => y.id === x.id), x.text); assert.ok(r.to > r.from); return r; };
  for (const p of [one, twelve]) { put(after(p, [{ op: 'clear', tracks: name(p, 'bass'), bars: 'Verse 2' }]), /No bass in Verse 2/); put(after(p, [{ op: 'clear', tracks: name(p, 'drums'), bars: 'Chorus 2' }]), /No drums in Chorus 2/); assert.ok(M.same(put(after(p, [{ op: 'insert_bars', at: 27, count: 2 }]), /Nothing plays in bars 27 to 28/).project, p)); put({ ...p, tracks: p.tracks.map((t, i) => i === 2 ? { ...t, solo: true } : t) }, /^Only/); }
  const q = twelve.patterns.find(x => x.track === twelve.tracks.find(t => t.role === 'pad').id && x.notes.length > 2), wrong = { ...twelve, patterns: twelve.patterns.map(x => x === q ? { ...x, notes: x.notes.map((m, i) => i === 1 ? { ...m, n: m.n + 1 } : m) } : x) }; if (standsOut(wrong)[0].kind === 'look') put(wrong, /./); assert.equal(mend(one, standsOut(one)[0]), null);
});
test('heard first, said first', () => { const p = { ...apply(one, [{ op: 'insert_bars', at: 27, count: 2 }]).project, key: 'F major' }, l = standsOut({ ...p, tracks: p.tracks.map((t, i) => i ? t : { ...t, solo: true }) }).filter(x => x.kind === 'look').map(x => x.id.split(':')[0]); assert.equal(l[0], 'solo'); assert.ok(l.indexOf('silent') < l.indexOf('key'), l.join()); });
test('a song of one part: what is there and what is missing', () => { const p = song({ bars: 8, tracks: band([...four, ...four]) }), l = standsOut(p).map(x => x.text); assert.deepEqual(l.slice(0, 4), ['So far 8 bars with chords and a bass', 'Still without a melody', 'Still without a beat', 'Only one part: no verse and chorus yet']); assert.ok(standsOut(one).every(x => x.kind !== 'next')); });
test('a key that is written wrongly is said, with the right one, for every kind of loop', () => {
  const N = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], rows = { major: four, minor: [{ root: 0, steps: minor }, { root: 8, steps: major }, { root: 3, steps: major }, { root: 10, steps: major }] };
  for (const mode in rows) for (const k of [0, 3, 7, 10]) for (const off of [0, 1, 2, 6, 7]) { const p = song({ key: `${N[(k + off) % 12]} ${mode}`, bars: 8, tracks: band([...rows[mode], ...rows[mode]].map(c => ({ ...c, root: (c.root + k) % 12 })), { melody: true }) }), said = standsOut(p).find(x => x.id === 'key')?.do.key; if (!off) assert.equal(said, undefined, p.key); else assert.equal(said && parseKey(said).tonic, k, `${p.key} for ${N[k]} ${mode}: ${said}`); }
});
test('a new instrument that plays one note at a time is the tune, unless it breaks chords or lies low', () => {
  const part = (notes, more = []) => facts(song({ bars: 8, tracks: [{ name: 'Music box', role: 'keys', notes }, ...more] })).tracks[0].part, line = (N, l) => Array.from({ length: 32 / l }, (_, i) => [i * l, N[i % N.length], l * 0.9]), tune = line([72, 74, 76, 79, 76, 74, 72, 71], 1);
  assert.equal(part(tune), 'lead'); assert.equal(part(line([60, 64, 67, 72, 67, 64], 0.5)), 'keys'); assert.equal(part(line([36, 38, 40, 36], 1)), 'bass'); assert.equal(part(tune, [{ name: 'Voice', role: 'vocal', notes: tune }]), 'keys'); assert.match(standsOut(song({ bars: 8, tracks: [{ name: 'Music box', role: 'keys', notes: tune }] })).map(x => x.text).join(), /So far 8 bars with a melody,Still without chords/);
});
