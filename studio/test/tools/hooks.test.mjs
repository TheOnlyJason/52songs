import test from 'node:test';
import assert from 'node:assert/strict';
import { all } from './hooks-measure.mjs';
import { songs } from './ripple-measure.mjs';
import { answered, five, hookOf, joined, question } from '../../src/ghost/hooks.js';
import { addAudio, emptySong, index, prepare } from '../../src/model.js';
import { nextSteps } from '../../src/ghost/next.js';
import { checks } from '../../src/brain/checks.js';
import { sounding } from '../../src/score.js';

const trap = songs().find(s => s[0] === 'Trap')[1];
test('five tunes in every song: other beginnings, other places of the highest note, singable, nothing new wrong, also mixed', () => { const r = all([0, 1]); assert.deepEqual([r.empty, r.dirty, r.close, r.wide, r.peaks], [[], [], [], [], []]); assert.ok(r.tunes === r.sets * 5 && r.sets >= 34); assert.ok(r.broken.length <= r.halves * 0.02, r.broken.join()); });
test('the tune goes into every hook, nothing else changes, and the halves meet at the bar line', () => {
  const H = hookOf(trap), l = five(trap, H), q = l[1].project, at = s => sounding(q, H.track, s.t, s.t + 32).filter(m => m.t >= s.t - 0.01).map(m => `${(m.t - s.t).toFixed(2)}`).filter((x, i, a) => a.indexOf(x) === i).join(); for (const s of H.spans.slice(1)) assert.equal(at(s), at(H.spans[0])); for (const t of trap.tracks) if (t.id !== H.track && t.role !== 'backing') assert.deepEqual(index(q).lanes.get(t.id), index(trap).lanes.get(t.id)); const outside = p => sounding(p, H.track).filter(m => !H.spans.some(s => m.t >= s.t - 0.01 && m.t < s.t + s.len - 0.01)).map(m => [m.t, m.n]); assert.deepEqual(outside(q), outside(trap));
  const h = joined(l[0].notes, l[3].notes, 16); assert.deepEqual(h.filter(m => m.t >= 16).map(m => m.n), l[3].notes.filter(m => m.t >= 16).map(m => m.n)); assert.ok(h.every((m, i) => !i || h[i - 1].t + h[i - 1].l <= m.t + 1e-3)); });
test('more like one: five of its kind, none twice', () => { const H = hookOf(trap), l = five(trap, H, { seed: 5, kind: 'leap' }); assert.ok(l.length >= 4, `${l.length}`); assert.equal(new Set(l.map(x => JSON.stringify(x.notes.map(m => [m.t, m.n])))).size, l.length); });
test('a loop without sections, a song in three, one without a tune, one with a sung hook', () => {
  const base = emptySong({ key: 'G major', bpm: 100, week: 'ohooks01' }), l = five(base, hookOf(base)); assert.equal(l.length, 5); assert.ok(l.every(x => x.project.tracks.length === 1)); const three = emptySong({ key: 'D minor', bpm: 120, bar: 3, meter: '3/4 (bar = 3 beats)', week: 'ohooks02' }); assert.equal(five(three, hookOf(three)).length, 5);
  const none = prepare({ ...trap, clips: trap.clips.filter(c => index(trap).pats.get(c.p).track !== hookOf(trap).track) }); assert.equal(nextSteps(none)[0].id, 'tunes'); assert.ok(!nextSteps(trap).some(s => s.id === 'tunes')); const [sung] = addAudio(none, { src: 'own:v', dur: 10, name: 'Voice', t: hookOf(trap).from }); assert.equal(hookOf(prepare(sung)).why, 'Voice'); });
test('a tune by Claude: a small question, and only what fits is taken', () => {
  const H = hookOf(trap), had = five(trap, H), q = question(trap, H, had); assert.ok(q.length < 2600, `${q.length} letters`); const fine = { title: 'Again', notes: had[4].notes.map(m => [Math.floor(m.t / 4) + 1, +(m.t % 4 + 1).toFixed(2), `${['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][m.n % 12]}${Math.floor(m.n / 12) - 1}`, m.l]) }; const c = answered(trap, H, fine, []); assert.ok(c && c.by === 'claude' && checks(c.project).length <= checks(trap).length); assert.equal(answered(trap, H, fine, had), null); assert.equal(answered(trap, H, { notes: 'x' }), null); assert.equal(answered(trap, H, null), null); });
