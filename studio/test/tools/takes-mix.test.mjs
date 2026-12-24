import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import { apply } from '../../src/ops.js';
import { compile } from '../../src/compile.js';
import * as sounds from '../../src/sounds/index.js';
import { blend, playing } from '../../src/takes/blend.js';
import { recall } from '../../src/takes/recall.js';

const file = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url))); sounds.load(file('../../src/sounds/library.json')); const one = M.prepare(file('../../songs/w01.json'));
const run = (p, ...ops) => { const r = apply(p, ops); assert.deepEqual(r.failed, []); return r.project; }, chorus = one.sections.find(s => s.hook), id = n => one.tracks.find(t => t.name === n).id, BASS = id('Bass'), DRUMS = id('Drums'), CHORDS = id('Synth chords'), GUITARS = id('Guitars');
const heard = (p, t, from = 0, to = Infinity, row) => compile(p).notes.filter(n => n.track === t && n.t >= from - 0.01 && n.t < to - 0.01 && (row === undefined || M.trackOf(p, n.clip).voices[n.note.x || 0].row === row)).map(n => `${Math.round(n.t * 200)} ${n.n} ${JSON.stringify(n.layers)}`).sort().join('\n'), same = (a, b, t, ...r) => assert.equal(heard(a, t, ...r), heard(b, t, ...r));
const strings = run(one, { op: 'add_track', name: 'Strings', sound: 'strings-synth' }, { op: 'write', track: 'Strings', notes: '36: 1 E4 4, 3 G#4 1' }), bars = 'Chorus 1';
const first = run(strings, { op: 'transpose', tracks: 'Bass', bars, by: 12 }, { op: 'clear', tracks: 'Synth chords', bars }, { op: 'level', tracks: 'Guitars', db: -4 }, { op: 'clear', tracks: 'Drums', bars: '37-40' }), second = run(strings, { op: 'transpose', tracks: 'Bass', bars, by: 5 }, { op: 'transpose', tracks: 'Synth chords', bars, by: 12 }, { op: 'clear', tracks: 'Drums', bars: '45-48' });
const take = (id, came, more = {}) => ({ id, week: '01', tool: 'chat', title: 't', versions: came.slice(1).map(() => ({ title: '' })), last: came.length - 2, shown: came.length - 2, state: 'open', came, ...more }), list = [take(1, [one, strings], { state: 'kept', last: 0 }), take(2, [strings, first, second])], faded = p => ({ ...p, tracks: p.tracks.map(t => t.id === DRUMS ? { ...t, vol: 0.5 } : t) });
const ask = (now, text) => recall({ model: { project: now }, state: { week: '01' }, readOnly: false }, { list, songs: t => t.came }, text);

test('sentences about versions: every named instrument has exactly the notes of the named version, all else stays, with a moved fader, too', () => {
  for (const now of [second, faded(second)]) {
    const all = now.tracks.map(t => t.id), check = (text, want) => { const t0 = performance.now(), r = ask(now, text), ms = performance.now() - t0; assert.ok(r, `not understood: ${text}`); assert.ok(ms < 400, `${text}: ${ms} ms`); assert.ok(r.lines.length && r.title); for (const t of all) { const v = want[t] || now; if (r.project.tracks.some(k => k.id === t) || v !== now) same(r.project, v, t); } assert.equal(r.project.tracks.find(t => t.id === DRUMS).vol, now.tracks.find(t => t.id === DRUMS).vol, 'the moved fader stays'); return r; };
    const whole = { [BASS]: first, [CHORDS]: first, [DRUMS]: first === now ? first : { ...first, tracks: now.tracks } }, bass = { [BASS]: first }; for (const k of [CHORDS, DRUMS, BASS]) if (whole[k]) whole[k] = { ...first, tracks: first.tracks.map(t => ({ ...t, vol: now.tracks.find(x => x.id === t.id).vol })) };
    const rest = { ...whole }; delete rest[BASS]; const r = check('The first one was better, but keep the bass', rest); assert.ok(Math.abs(r.project.tracks.find(t => t.id === GUITARS).vol - first.tracks.find(t => t.id === GUITARS).vol) < 1e-6, 'levels that the idea set come along');
    for (const s of ['the first one but keep the bass', 'I liked idea 1 better, but keep the bass as it is', 'keep the bass but use the first one', 'go back to the first one, but not the bass']) check(s, rest); for (const s of ['the first one was better', 'idea 1', 'go back to the first one please', 'use the other one']) check(s, whole);
    for (const s of ['the bass from the first one', 'use the bass of idea 1', 'only the bass from idea 1', 'give me the bass from the other one']) check(s, bass); check('the bass and the drums from idea 1', { [BASS]: whole[BASS], [DRUMS]: whole[DRUMS] });
    const plain = { ...strings, tracks: strings.tracks.map(t => ({ ...t, vol: now.tracks.find(x => x.id === t.id).vol })) }; check('the drums from before', { [DRUMS]: plain }); check('bring back the old bass', { [BASS]: plain }); check('the synth chords like before', { [CHORDS]: plain });
    const w = ask(now, 'without the strings again'); assert.ok(w && !w.project.tracks.some(t => t.name === 'Strings')); for (const t of all) if (t !== 'strings' && w.project.tracks.some(k => k.id === t)) same(w.project, now, t);
    const h = ask(now, 'idea 1 only in the second half'); assert.ok(h); const mid = +/bars (\d+)/.exec(h.title)[1] * 4 - 4; same(h.project, now, BASS, 0, mid); same(h.project, whole[BASS], BASS, mid);
  }
});
test('one drum of another version; what cannot be told is left to Claude', () => {
  const kick = one.tracks.find(t => t.id === DRUMS).rows.indexOf('Kick'), thin = f => ({ ...one, patterns: one.patterns.map(p => p.track === DRUMS ? { ...p, notes: p.notes.filter((n, k) => f(one.tracks.find(t => t.id === DRUMS).voices[n.x || 0].row, k)) } : p) }), a = thin((r, k) => k % 2), b = thin((r, k) => r !== kick || k % 3), r = recall({ model: { project: b }, state: { week: '01' } }, { list: [take(3, [one, a, b])], songs: t => t.came }, 'the first one but keep the kick'); assert.ok(r); for (let k = 0; k < 6; k++) same(r.project, k === kick ? b : a, DRUMS, 0, Infinity, k);
  assert.equal(ask(second, 'the first one but keep the kick'), null, 'other blocks: no guess');
  for (const s of ['the first chorus is too loud', 'make the bass louder', 'the first one but keep the tuba', 'the old man sings', 'keep the bass', 'is the first one better?', 'the bass from the first verse', 'without drums in the bridge', 'write a second one', 'before the chorus add a break', 'first', 'the second half is boring', 'the first one but faster', 'do not use the first one', "don't go back to idea 1", 'would the first one be better?', 'was the first one better?', 'should we use the bass from idea 1?', 'not the first one']) assert.equal(ask(second, s), null, s);
});
test('understood, but there is nothing to do: the reason', () => {
  for (const [now, text, re] of [[second, 'the third one', /only 2 ideas/], [second, 'the second one', /plays that already/], [second, 'the bass from idea 2', /plays that already/], [second, 'the strings from before', /There was no Strings before/]]) { const r = ask(now, text); assert.ok(r && !r.project && re.test(r.said), `${text}: ${JSON.stringify(r && r.said)}`); }
});
test('which version an instrument plays', () => { const songs = [strings, first, second], mix = blend(second, first, songs, { only: [BASS] }); assert.deepEqual([playing(mix, songs, BASS), playing(mix, songs, CHORDS), playing(mix, songs, GUITARS)], [[1], [2], [0, 2]]); assert.ok(M.same(blend(mix, second, songs, { only: [BASS] }), second)); });
