import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../../src/model.js';
import * as F from '../../src/mixer/effects.js';
import { compile } from '../../src/compile.js';
import { rowOut } from '../../src/mixer/apart.js';

const load = w => M.prepare(JSON.parse(readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url)))), one = load('01'), twelve = load('12'), knob = (fx, k) => F.effectNamed(fx).knobs.find(n => n.k === k);
const heard = (p, ids) => compile(p).notes.filter(n => ids.includes(n.track)).map(n => JSON.stringify([+n.t.toFixed(4), +n.end.toFixed(4), n.note.n, n.note.v ?? 1, n.layers.map(l => [l.y, l.a])])).sort();

test('numbers as people type them', () => {
  const eq = { lo: -18, hi: 18 }, hz = { lo: 20, hi: 20000, unit: 'Hz' }; for (const [n, t, v] of [[eq, '-4.5', -4.5], [eq, '−4,5 dB', -4.5], [eq, '99', 18], [eq, 'abc', null], [eq, '', null], [hz, '180', 180], [hz, '1.2k', 1200], [hz, '1.2 kHz', 1200], [hz, '252 Hz', 252], [knob('reverb', 'mix'), '35 %', 0.35], [knob('reverb', 'pre'), '40 ms', 0.04], [knob('width', 'mix'), '30 % narrower', -0.3], [knob('limiter', 'top'), '-1', 9.46]]) assert.equal(F.typed(n, t) === null ? null : Math.round(F.typed(n, t) * 1e4) / 1e4, v, t);
  assert.equal(F.typed(knob('lowpass', 'hz'), '900'), 900);
});
test('the effects a sound was made with can be turned down, off and back', () => {
  const g = F.builtIn(one, 'vocal'); assert.deepEqual(g.map(o => o.fx), ['reverb', 'distortion']); assert.equal(g[0].v, 0.18); const q = F.setBuilt(one, 'vocal', 'reverb', 0.5); M.checked(M.pack(q)); assert.equal(F.builtIn(q, 'vocal')[0].v, 0.5); assert.equal(F.builtIn(q, 'vocal')[1].v, 1);
  const off = F.setBuilt(q, 'vocal', 'distortion', 0); assert.equal(F.builtIn(off, 'vocal')[1].v, 0); assert.equal(F.builtIn(F.setBuilt(off, 'vocal', 'distortion', 1), 'vocal')[1].v, 1); assert.ok(!F.builtIn(one, 'mix').some(o => o.fx === 'level'));
});
test('a drum with a channel of its own: every hit once, as it was, and those that make room for it still do', () => {
  for (const p0 of [one, twelve]) for (const kit of p0.tracks.filter(t => t.kind === 'drums')) kit.rows.forEach((name, row) => {
    const other = p0.tracks.find(t => t.id !== kit.id && t.kind === 'notes'), p = M.setTrack(p0, other.id, { duck: { by: kit.id, row, db: 6, ms: 200 } }), [q, own] = rowOut(p, kit.id, row); M.checked(M.pack(q)); assert.deepEqual(heard(q, [kit.id, own]), heard(p, [kit.id]), `${p.week} ${name}`); assert.equal(q.tracks.find(t => t.id === other.id).duck.by, own);
    assert.equal(compile(q).dips?.length, compile(p).dips?.length); assert.ok(q.tracks.findIndex(t => t.id === own) === q.tracks.findIndex(t => t.id === kit.id) + 1);
  });
});
test('hear without: only what the mixer added goes', () => {
  let q = F.setStrip(M.setTrack(one, 'bass', { vol: 0.7, duck: { by: 'drums', db: 6, ms: 200 } }), 'bass', { hp: 90 }); [q] = F.addEffect(q, 'mix', F.effectNamed('limiter')); [q] = F.addEffect(q, 'vocal', F.effectNamed('reverb')); const a = F.plain(q, 'bass'), b = F.plain(q, 'mix');
  assert.ok(!a.tracks.find(t => t.id === 'bass').strip && a.tracks.find(t => t.id === 'vocal').rack && a.mix.rack); assert.equal(a.tracks.find(t => t.id === 'bass').vol, 0.7); assert.ok(!b.mix && b.tracks.every(t => !t.rack && !t.strip && !t.duck));
});

test('a "make room" for nobody is never written, and a song that has one opens without it', () => {
  assert.ok(!F.setChannel(one, 'guitar', { duck: { db: 12 } }).tracks.find(t => t.id === 'guitar').duck); const hurt = { ...M.setTrack(one, 'guitar', { duck: { db: 12 }, vol: 0.5 }) }, p = M.checked(JSON.parse(JSON.stringify(M.pack(hurt)))), g = p.tracks.find(t => t.id === 'guitar'); assert.ok(!g.duck); assert.equal(g.vol, 0.5);
});
test('who makes room for every hit of a kit still does when one drum has its own channel', () => {
  const p = M.setTrack(one, 'bass', { duck: { by: 'drums', db: 6, ms: 200 } }), [q] = rowOut(p, 'drums', 1); M.checked(M.pack(q)); { const kit = one.tracks.find(t => t.id === 'drums'), named = M.setTrack(one, 'drums', { sounds: { 0: 'kick-trap', 1: 'clap-808' } }), [z, own] = rowOut(named, 'drums', 1); assert.deepEqual(z.tracks.find(t => t.id === own).sounds, { 0: 'clap-808' }); assert.equal(rowOut(named, 'drums', kit.rows.length - 1)[0].tracks.find(t => t.id === rowOut(named, 'drums', kit.rows.length - 1)[1]).sounds, undefined); } assert.equal(compile(q).dips.length, compile(p).dips.length);
});
