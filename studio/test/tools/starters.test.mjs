import { BEATS } from '../../src/fresh/beats.js'; import { PLAYERS } from '../../src/fresh/players.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import { SEEDS } from '../../src/rack/seeds.js';
import { STYLES, METERS, build, line, turnsOf } from '../../src/rack/styles.js';
import { SCALE, SAMPLES } from '../../src/rack/voices.js';
import { KITS } from '../../src/rack/kits.js';
import { parseKey } from '../../src/theory.js';
import { sounding } from '../../src/score.js';
import { compile } from '../../src/compile.js';

const file = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url)));

test('bars are full: 16 steps, 4 beats, 1, 2, 4 or 8 of them', () => {
  for (const s of STYLES) {
    for (const [name, , text] of s.kit) { const bars = text.split('|'); assert.ok([1, 2, 4, 8].includes(bars.length)); for (const b of bars) assert.equal(b.length, 16, `${s.id} ${name}`); }
    for (const [name, b] of Object.entries(s.fill || {})) { assert.equal(b.length, 16, `${s.id} fill ${name}`); assert.ok(s.kit.some(r => r[0] === name), `${s.id}: ${name} is in the kit`); }
    for (const p of s.parts) for (const what of ['line', 'verse', 'verse2', 'pre', 'pre2', 'bridge', 'last', 'harmony', 'ornament']) if (p[what]) { let sum = 0; for (const b of p[what].split('|')) { const { len } = line(b); assert.equal(len % 4, 0, `${s.id} ${p.name}: ${b}`); sum += len; } assert.ok([4, 8, 16, 32].includes(sum), `${s.id} ${p.name}: ${sum} beats`); }
  }
});
const each = fn => { for (const s of STYLES) for (let turn = 0; turn < turnsOf(s.id); turn++) fn(s, turn); };
test('every style in every meter, major and minor, is a sound project of 8 bars (6/8: 16 short ones)', () => {
  each((s, turn) => { for (const m of METERS) for (const key of [undefined, 'E major', 'B minor']) { const p = build({ style: s.id, turn, meter: m.id, key }); M.checked(M.pack(p)); compile(p); assert.equal(p.length, (m.id === '6/8' ? 16 : 8) * p.bar); assert.equal(p.key, key || s.key); assert.ok(M.isOwn(p.week)); assert.equal(p.sections.length, 1); } });
});
test('notes stay in the key: one in ten may be a colour', () => {
  each((s, turn) => { const p = build({ style: s.id, turn }), k = parseKey(p.key), all = p.tracks.filter(t => t.kind === 'notes').flatMap(t => sounding(p, t.id)); if (!all.length) return; const out = all.filter(h => !k.pcs.has(h.n % 12)).length / all.length; assert.ok(out <= 0.1, `${s.id}: ${Math.round(out * 100)} % outside`); });
});
test('the bass never holds a semitone against the chords', () => {
  each((s, turn) => { const p = build({ style: s.id, turn }), of = roles => p.tracks.filter(t => roles.includes(t.role)).flatMap(t => sounding(p, t.id).map(h => ({ a: h.t, b: h.t + h.m.l, n: h.n }))), bass = of(['bass']); for (const c of of(['chords', 'pad'])) for (const b of bass) { const held = Math.min(b.b, c.b) - Math.max(b.a, c.a); assert.ok(!((c.n - b.n) % 12 === 1 && held > 0.55), `${s.id} beat ${Math.max(b.a, c.a)}: ${b.n} under ${c.n}`); } });
});
test('no two styles share tempo, kick, snare or bass line', () => {
  const seen = { kit: new Map(), bass: new Map(), bpm: new Map() }, once = (kind, key, id) => { assert.ok(!seen[kind].has(key), `${id} and ${seen[kind].get(key)}: same ${kind}`); seen[kind].set(key, id); };
  for (const s of STYLES.slice(1)) { once('kit', s.kit.slice(0, 2).map(r => r[2]).join(' / '), s.id); once('bass', s.parts.find(p => p.role === 'bass').line, s.id); once('bpm', s.bpm, s.id); }
});
test('what the page has to load for them is listed, and the scales are the engine\'s', () => {
  const needs = file('../../src/rack/needs.json'), info = file('../../data/synthinfo.json'); const kits = Object.values(KITS), all = (k, own) => [...new Set([...Object.keys(own), ...kits.flatMap(x => Object.keys(x[k]).filter(n => !x[k][n].src))])].sort(); assert.deepEqual(needs, { defs: all('scale', SCALE), samples: all('samples', SAMPLES) }); for (const k in SCALE) assert.deepEqual([...SCALE[k]].sort(), [...info[k].scale].sort(), k);
});
const names = x => typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(names) : [];
test('the library sounds among them are the ones of the library: else run node tools/studio_kits.mjs', () => {
  const lib = new Map(file('../../src/sounds/library.json').sounds.map(s => [s.id, s])), used = new Set([...STYLES.flatMap(s => [...s.kit.map(r => r[1]), ...s.parts.map(p => p.voice)]), ...Object.values(SEEDS).flatMap(s => s.turns.flatMap(t => [t.lead, t.echo, t.keys])), ...[BEATS, PLAYERS].flatMap(names), 'live-pop-ride'].filter(id => lib.has(id))); assert.deepEqual(Object.keys(KITS).sort(), [...used].sort()); for (const id in KITS) assert.deepEqual(KITS[id].voice, lib.get(id).voice, id); const p = build({ style: 'trap', bpm: 60 }), t = p.tracks.find(k => k.kind === 'drums'); assert.equal(t.sounds[0], 'kick-trap'); const a = lib.get('kick-trap').voice.layers[0].a.release, b = t.voices[0].layers[0].a.release; assert.ok(b === a || Math.abs(b * 2 - a) < 1e-3);
});
test('the start page and New song get the desk that was measured: a written tune is the same by both ways', async () => {
  const { fresh } = await import('../../src/fresh/index.js'), { LEVELS } = await import('../../src/fresh/levels.js'), { gainOf } = await import('../../src/rack/styles.js');
  for (const s of STYLES.slice(1)) for (let turn = 0; turn < SEEDS[s.id].turns.length; turn++) { const [a, b] = [build({ style: s.id, turn }), build({ style: s.id, own: fresh(s, 1, { turn, asWritten: true }) })].map(p => JSON.stringify([p.mix, p.tracks])); assert.ok(a === b, `${s.id} ${turn}`); }
  for (const id in LEVELS) SEEDS[id].parts.forEach((p, i) => { const l = LEVELS[id][p.name]?.[p.voice], g = gainOf(id, 0)[i + 1]; assert.ok(!l || Math.abs(20 * Math.log10(l / g)) < 0.3, `${id} ${p.name}: run node test/tools/fresh-levels.cjs all`); });
});
