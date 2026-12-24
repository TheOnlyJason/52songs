import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../../src/model.js';
import * as F from '../../src/mixer/effects.js';
import * as K from '../../src/mixer/knobs.js';
import * as L from '../../src/mixer/lines.js';
import * as ops from '../../src/ops.js';
import { effect, move } from '../../src/mixer/op.js';
import { rowOut } from '../../src/mixer/apart.js';
import * as R from '../../src/rack/steps.js';
import { Session } from '../../src/session.js';
import { compile } from '../../src/compile.js';
import { missing } from '../../src/export/leftout.js';
import { hunks, mixed } from '../../src/takes/pieces.js';
import { adopt } from '../../src/takes/sections.js';

ops.register('effect', effect, ''); ops.register('move', move, ''); const load = w => M.prepare(JSON.parse(readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url)))), one = load('01'), twelve = load('12'), whole = p => M.checked(JSON.parse(JSON.stringify(M.pack(p)))), near = (a, b, d = 1e-3) => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b}`), of = (p, id) => F.channelOf(p, id), go = (p, ...l) => ops.apply(p, l);
const [wet, I] = F.addEffect(one, 'bass', F.effectNamed('delay'), { mix: 0.18 }), KEY = `fx${I}.mix`, at = (p, b, id = 'bass', k = KEY) => L.pathOf(p, id, k).at(b);

test('songs without moving knobs are asked for nothing', () => { for (const p of [one, twelve]) assert.equal(compile(p).lines, undefined); });
test('every knob: what it reads is what it was set to, and saving keeps it', () => {
  let p = F.setStrip(M.setTrack(one, 'bass', { duck: { by: 'drums', db: 6, ms: 200 } }), 'bass', { comp: [-20, 4, 10, 100, 0] }); for (const e of F.EFFECTS.slice(0, 9)) [p] = F.addEffect(p, 'bass', e); const keys = [...of(p, 'bass').rack.flatMap(u => F.effectOf(u).knobs.filter(n => !n.beats && !n.choices).map(n => `fx${u.i}.${n.k}`)), 'eq.hp', 'eq.lp', 'eq.a.hz', 'eq.a.q', 'eq.b.db', 'eq.high.db', 'comp.0', 'comp.3', 'comp', 'drive', 'duck.db', 'duck.ms', 'send'];
  for (const k of keys) for (const x of [0.2, 0.5, 0.83]) near(K.placeOf(K.turned(of(p, 'bass'), k, x), k), x, 0.004); for (const k of keys) p = L.setLine(p, 'bass', [[0, 0.1], [16, 0.9]], k); whole(p); assert.ok(compile(p).lines.length > 100);
});
test('curves of knobs go along with the bars, and what lies around a pasted stretch is where the knob stands', () => {
  const p = L.setLine(wet, 'bass', [[16, 0.2], [32, 1]], KEY), q = M.insertTime(p, 0, 16); near(at(q, 40), at(p, 24)); const all = L.setLine(wet, 'bass', [[0, 1]], KEY); near(L.lineAt(L.lineOf(M.insertTime(all, 8, 16), 'bass', KEY), 100), 1); const i = 3, s = p.sections[i], z = M.repeatSection(L.setLine(wet, 'bass', [[s.t, 0.2], [s.t + s.len, 0.9]], KEY), i); near(at(z, s.t + s.len + s.len / 2), 0.55, 0.01); near(at(z, s.t + s.len / 2), 0.55, 0.01);
});
test('an effect that goes takes its curves along, and its number means nothing for the next one', () => {
  const p = F.setChannel(L.setLine(wet, 'bass', [[0, 0], [16, 1]], KEY), 'bass', { moves: { [KEY]: { by: 0.2, every: 1 } } }), q = F.removeEffect(p, 'bass', I); assert.ok(!of(q, 'bass').lines && !of(q, 'bass').moves); const [z, j] = F.addEffect(q, 'bass', F.effectNamed('reverb')); assert.equal(j, I); assert.equal(L.goes(z, 'bass', `fx${j}.mix`), false);
  const eq = L.setLine(F.setStrip(one, 'bass', { a: [300, 3, 1] }), 'bass', [[0, 0], [16, 1]], 'eq.a.db'); assert.ok(!of(F.setStrip(eq, 'bass', { a: undefined }), 'bass').lines); assert.ok(of(F.setStrip(eq, 'bass', { hp: undefined }), 'bass').lines);
});
test('in time, by chance, and at every hit', () => {
  const put = m => F.setChannel(wet, 'bass', { moves: { [KEY]: m } }), rest = K.placeOf(of(wet, 'bass'), KEY); near(at(put({ by: 0.1, every: 4 }), 1), rest + 0.1); near(at(put({ by: 0.1, every: 4, form: 'steps' }), 3), rest - 0.1); const c = put({ by: 0.1, every: 1, form: 'chance' }); near(at(c, 5.1), at(c, 5.9)); assert.equal(at(c, 5.1), at(whole(c), 5.1)); assert.ok(new Set([1, 2, 3, 4, 5, 6].map(b => at(c, b + 0.5).toFixed(4))).size > 4);
  const k = put({ by: 0.4, of: 'drums', row: 0, ms: 200 }), l = compile(k).lines, hits = compile(one).notes.filter(n => n.track === 'drums' && one.tracks.find(t => t.id === 'drums').voices[n.note.x || 0].row === 0).map(n => n.t); for (const h of hits.slice(0, 20)) assert.ok(l.some(x => Math.abs(x.t - h) < 0.03 && x.v > rest + 0.3), `${h}`); assert.ok(!M.removeTrack(k, 'drums').tracks.find(t => t.id === 'bass').moves);
});
test('in words', () => {
  let r = go(one, { op: 'effect', tracks: 'Bass', fx: 'delay', amount: 20 }, { op: 'move', tracks: 'Bass', knob: 'Delay: Amount', from: 5, to: 8, start: 10, end: 90 }, { op: 'move', tracks: 'Bass', knob: 'high middle: louder or quieter', every: 2, by: 20, form: 'steps' }, { op: 'move', tracks: 'Bass', knob: 'shared reverb', follow: 'Drums: Snare', by: 40 }); assert.equal(r.failed.length, 0, JSON.stringify(r.failed)); const c = of(r.project, 'bass'), k = Object.keys(c.lines)[0]; near(L.lineAt(c.lines[k], 24), 0.5); near(L.lineAt(c.lines[k], 33), 0.2, 0.01); assert.deepEqual(Object.keys(c.moves).sort(), ['eq.b.db', 'send']); whole(r.project);
  r = go(r.project, { op: 'move', tracks: 'Bass', knob: 'delay', remove: true }, { op: 'move', tracks: 'Bass', knob: 'Flux', from: 1, to: 2, start: 0, end: 1 }); assert.equal(r.failed.length, 1); assert.match(JSON.stringify(r.failed), /Delay: Amount/); assert.ok(!of(r.project, 'bass').lines);
});
test('the exports say what they leave out, and Take Diff takes or leaves it', () => {
  const p = F.setChannel(L.setLine(wet, 'bass', [[16, 0.2], [32, 1]], KEY), 'bass', { moves: { 'eq.a.db': { by: 0.2, every: 1 } } }); for (const l of Object.values(missing(p))) assert.ok(l.some(s => /Bass: .*knobs that move over the song \(Delay: Amount; Low middle: louder or quieter\)/.test(s)), l.join());
  const l = hunks(wet, p); assert.deepEqual(l.map(h => h.kind).sort(), ['lines', 'moves']); const none = mixed(wet, p, new Set(l.map(h => h.id))); assert.ok(M.same(none, wet), JSON.stringify([of(none, 'bass').lines, of(none, 'bass').moves])); whole(mixed(wet, p, new Set([l[0].id]))); assert.ok(M.same(mixed(wet, p, new Set()), p));
  const i = 2, s = wet.sections[i], other = L.setLine(wet, 'bass', [[s.t, 0], [s.t + s.len, 1]], KEY), { project: q } = adopt(wet, i, other, i); near(L.lineAt(L.lineOf(q, 'bass', KEY), s.t + s.len / 2), 0.5, 0.01); near(L.lineAt(L.lineOf(q, 'bass', KEY), s.t + s.len + 8), 0.2, 0.01);
});
const rests = (p, k = KEY) => K.placeOf(of(p, 'bass'), k), moving = (p, k, m) => F.setChannel(p, 'bass', { moves: { [k]: m } });
test('taking settings away takes what moved them, too, and a knob turned down to nothing keeps its curve', () => {
  const p = L.setLine(L.setLine(wet, 'bass', [[0, 0], [16, 1]], 'drive'), 'bass', [[0, 0], [16, 1]], 'eq.a.db'); for (const q of [F.bareChannel(p, 'bass'), F.plain(p, 'bass'), F.plain(p, F.MIX)]) assert.ok(!of(q, 'bass').lines, JSON.stringify(of(q, 'bass').lines)); assert.ok(of(F.setChannel(p, 'bass', { strip: { drive: undefined } }), 'bass').lines.drive);
});
test('a knob that follows goes along when the kit changes, and a muted one moves nothing', () => {
  const p = moving(wet, KEY, { by: 0.4, of: 'drums', row: 1, ms: 200 }), kit = p.tracks.find(t => t.id === 'drums'), [q, own] = rowOut(p, 'drums', 1); assert.equal(of(q, 'bass').moves[KEY].of, own); assert.equal(compile(q).lines.length, compile(p).lines.length); const all = moving(wet, KEY, { by: 0.4, of: 'drums', ms: 200 }), [z] = rowOut(all, 'drums', 0); whole(z); assert.equal(compile(z).lines.length, compile(all).lines.length);
  const name = kit.rows[1], less = R.removeRow(p, 'drums', 0); assert.equal(less.tracks.find(t => t.id === 'drums').rows[of(less, 'bass').moves[KEY].row], name); assert.equal(R.removeRow(p, 'drums', 1).tracks.find(t => t.id === 'bass').moves, undefined); assert.ok(compile(M.setTrack(p, 'drums', { mute: true })).lines.length < 3);
});
test('begun in the middle of the way back from a hit, a knob is where it would be', () => {
  const p = moving(wet, KEY, { by: 0.4, of: 'drums', row: 0, ms: 300 }), full = compile(p).lines, hit = full.find(x => x.v > rests(p) + 0.3 && x.t > 40).t; near(compile(p, { from: hit + 0.1 }).lines[0].v, full.filter(x => x.t <= hit + 0.1).at(-1).v, 0.02);
});
test('the shared reverb is there for a send that only a curve or a movement opens', () => { for (const p of [L.setLine(one, 'bass', [[0, 0], [16, 1]], 'send'), moving(one, 'send', { by: 0.3, every: 4 })]) { assert.ok(p.scale.fx_studio_reverb); const s = new Session(p); s.open(); assert.ok(s.room); } });
test('a knob goes back to exactly what was set, also a compressor made by hand', () => {
  const own = F.setStrip(wet, 'bass', { comp: [-20, 4, 3, 50, 5] }), q = F.setChannel(own, 'bass', K.restored(of(F.setStrip(own, 'bass', { comp: F.squeeze(0.9) }), 'bass'), of(own, 'bass'), 'comp')); assert.deepEqual(of(q, 'bass').strip.comp, [-20, 4, 3, 50, 5]); const r = F.setChannel(own, 'bass', K.restored(of(own, 'bass'), of(wet, 'bass'), 'comp')); assert.equal(of(r, 'bass').strip, undefined); assert.equal(K.turned(of(wet, 'bass'), 'comp', 0).strip.comp[1], 1);
});
test('knobs that a channel does not have, and nonsense, are refused with a reason', () => {
  for (const o of [{ tracks: 'mix', knob: 'shared reverb', every: 1 }, { tracks: 'Bass', knob: 'room size', every: 1 }, { tracks: 'Bass', knob: 'Warmth', every: 1, form: 'constructor' }]) { const r = go(one, { op: 'move', ...o }); assert.equal(r.failed.length, 1, JSON.stringify(o)); assert.match(JSON.stringify(r.failed), /There are|There is no knob|one of wave/); }
});
