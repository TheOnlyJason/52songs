// node --test studio/test/tools/groove.test.mjs   ideas of the Channel Rack: random rows, a loop that varies itself, tapped tempo
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import * as R from '../../src/rack/steps.js';
import * as G from '../../src/rack/groove.js';
import { STYLES, METERS, build } from '../../src/rack/styles.js';
import { compile } from '../../src/compile.js';

const freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; }, song = (style, more) => freeze(build({ style, ...more })), kit = p => p.tracks.find(t => t.kind === 'drums'), bar = (p, n = 1) => ({ from: 0, step: G.gridOf(p).step, count: G.gridOf(p).bar * n });
const row = (p, r, v) => R.cells(p, kit(p).id, r, v.from, v.step, v.count).map(c => c.length ? R.loudness(Math.max(...c.map(h => h.m.v ?? 1))) : '-').join(''), sound = p => { M.checked(M.pack(p)); compile(p); };

test('rows are known by their names', () => { for (const [n, k] of [['Kick', 'kick'], ['Snare rim', 'snare'], ['Ghost snare', 'ghost'], ['Hat', 'hat'], ['Open hat', 'open'], ['Shaker', 'shaker'], ['Clap', 'snare'], ['Conga low', 'perc'], ['High tom', 'tom'], ['Crash', 'crash'], ['Rim', 'perc'], ['Side stick', 'snare'], ['Stick click', 'snare'], ['Hat tick', 'hat'],  ['Something', 'perc']]) assert.equal(G.kindOf(n), k, n); });
test('a surprise: something else each time, in the row alone, never on a loud snare, and the same for the same seed', () => {
  for (const s of STYLES.slice(1)) { const p = song(s.id), t = kit(p), v = bar(p, 2), snares = t.rows.map((n, r) => G.kindOf(n) === 'snare' ? r : -1).filter(r => r >= 0);
    t.rows.forEach((name, r) => { const seen = new Set(); for (let seed = 1; seed <= 12; seed++) { const q = G.surprise(p, t.id, r, v, seed); assert.notEqual(row(q, r, v), row(p, r, v), `${s.id} ${name}`); assert.equal(row(q, r, v), row(G.surprise(p, t.id, r, v, seed), r, v)); seen.add(row(q, r, v)); assert.match(row(q, r, v), /[xXo]/); t.rows.forEach((_, o) => { if (o !== r) assert.equal(row(q, o, v), row(p, o, v)); });
      if (G.kindOf(name) === 'kick') { assert.notEqual(row(q, r, v)[0], '-', 'the kick is on one'); for (const o of snares) [...row(p, o, bar(p))].forEach((c, k) => { if (k && s.id !== 'house' && s.id !== 'disco' && /[xX]/.test(c)) assert.equal(row(q, r, v)[k], '-', `${s.id}: kick on the snare at ${k}`); }); } }
      if (!['crash', 'snare'].includes(G.kindOf(name))) assert.ok(seen.size >= 3, `${s.id} ${name}: ${seen.size} ideas`); });
  }
});
test('a new beat has a kick on one, a snare at home and a hat, in every meter', () => {
  for (const m of METERS) for (const s of ['empty', 'trap', 'disco']) for (let seed = 1; seed < 20; seed++) { const p = song(s, { meter: m.id }), t = kit(p), g = G.gridOf(p), v = bar(p, 2), q = G.newBeat(p, t.id, v, seed), of = k => t.rows.findIndex(n => G.kindOf(n) === k); sound(q); assert.notEqual(row(q, of('kick'), v)[0], '-'); const was = [...row(p, of('snare'), bar(p))].flatMap((c, k) => /[xX]/.test(c) ? [k] : []); for (const b of was.length ? was : g.back) assert.notEqual(row(q, of('snare'), v)[b], '-', `${m.id} ${s}`); assert.match(row(q, of('hat'), v), /[xXo]/); }
});
test('the style stays: house keeps its four kicks, trap its late clap; and 6/8 sways: no loud hit between the 8ths', () => {
  for (let seed = 1; seed < 40; seed++) {
    const h = song('house'), a = G.newBeat(h, kit(h).id, G.loopView(h, kit(h).id, bar(h)), seed); for (const k of [0, 4, 8, 12, 16, 20, 24, 28]) assert.notEqual(row(a, 0, bar(a, 2))[k], '-', `kick at ${k}`);
    const t = song('trap'), b = row(G.newBeat(t, kit(t).id, bar(t), seed), 1, bar(t)); assert.match(b[8], /[xX]/); assert.doesNotMatch(b[4] + b[12], /[xX]/);
    for (const s of ['empty', 'ballad', 'trap', 'afro']) { const p = song(s, { meter: '6/8' }), q = G.newBeat(p, kit(p).id, bar(p, 2), seed); kit(p).rows.forEach((n, r) => { if (G.kindOf(n) !== 'tom' && G.kindOf(n) !== 'ghost' && !(G.kindOf(n) === 'snare')) [...row(q, r, bar(q, 2))].forEach((c, k) => assert.ok(!/[xX]/.test(c) || k % 2 === 0, `${s} ${n} at ${k}`)); }); }
  }
});
test('an idea fills the loop, not only what is in view; copies know where they come from', () => {
  const p = song('house'), t = kit(p), v = G.loopView(p, t.id, { ...bar(p), from: 4 }); assert.equal(v.from, 0); assert.equal(v.count, 32); const [q, id] = R.anotherLoop(p, t.id, 0), [z, id2] = R.anotherLoop(q, t.id, 0); assert.equal(R.rootOf(id2), R.rootOf(R.blockAt(p, t.id, 0).q.id)); assert.ok(id2 !== id && id2.length <= 60); M.checked(M.pack(z));
});
test('a loop varies itself: a loop of its own; first round, kick on one and loud snares stay; the rounds differ, a little', () => {
  for (const s of STYLES.slice(1)) for (const seed of [3, 4]) { const p = song(s.id), t = kit(p), g = G.gridOf(p), at = R.blockAt(p, t.id, 0), [q, id] = G.vary(p, t.id, 0, seed); assert.ok(id, s.id); sound(q); const now = R.blockAt(q, t.id, 0); assert.equal(now.q.id, id); assert.match(now.q.name, /, varied$/); assert.deepEqual(M.index(q).pats.get(at.q.id), at.q); assert.equal(now.c.len, at.c.len);
    const long = Math.round(at.c.len / g.step), all = r => R.cells(q, t.id, r, 0, g.step, long).map(c => c.length), was = r => R.cells(p, t.id, r, 0, g.step, long).map(c => c.length); let changed = 0, total = 0, first = Math.round(Math.min(at.q.len, at.c.len / 2) / g.step);
    t.rows.forEach((n, r) => { const a = all(r), b = was(r); assert.deepEqual(a.slice(0, first), b.slice(0, first), `${s.id} ${n}: the first round`); a.forEach((x, k) => { if (Boolean(x) !== Boolean(b[k])) changed++; if (b[k]) total++; if (b[k] && G.kindOf(n) === 'kick' && k % g.bar === 0) assert.ok(x, 'the kick on one'); }); }); assert.ok(changed >= 3 && changed < total * 0.3, `${s.id}: ${changed} of ${total} changed`);
    const [again, id2] = G.vary(q, t.id, 0, seed + 9); assert.equal(M.index(again).pats.get(id2).name.replace(/ \(\d\)$/, ''), now.q.name); }
});
test('a block of one bar has no rounds to vary', () => { const p = song('house'), t = kit(p), [q, id] = G.vary(p, t.id, p.length - 1, 1); assert.equal(id, null); assert.equal(q, p); });
test('the tempo from taps', () => { const tap = G.tapper(), at = [0, 500, 1010, 1495, 2000]; assert.deepEqual(at.map(tap).slice(0, 2), [null, null]); assert.equal(tap(2500), 120); assert.equal(tap(9000), null); tap(9600); assert.equal(tap(10200), 100); const late = G.tapper(); [0, 400, 800, 1600, 2000].forEach(late); assert.equal(late(2400), 150, 'a missed tap does not count'); });
