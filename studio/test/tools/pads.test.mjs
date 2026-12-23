import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../src/model.js';
import * as R from '../../src/rack/steps.js';
import { Lag, lagOf, placed, tapInto } from '../../src/rack/tap.js';
import { feelOf, guideFeel, kitOf, withFeel } from '../../src/rack/feel.js';
import { dice } from '../../src/rack/groove.js';
import { STYLES, build } from '../../src/rack/styles.js';
import { compile } from '../../src/compile.js';

const song = (style, more) => build({ style, ...more }), near = (a, b, e = 1e-3) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`), hits = (p, row) => { const t = kitOf(p); return R.blockAt(p, t.id, 0).q.notes.filter(n => M.rowOf(t, n) === row).sort((a, b) => a.t - b.t); };

test('a tap goes to the nearest step, with as much feel as was asked for', () => {
  const p = song('empty'); near(placed(p, 8, 1.03, 'grid').t, 1); near(placed(p, 8, 1.03, 'feel').t, 1.015); near(placed(p, 8, 1.03, 'free').t, 1.03); near(placed(p, 8, 1.12, 'feel').t, 1.05); near(placed(p, 8, 0.9, 'feel').t, 0.95);
});
test('a tap just before the loop begins again is its first beat', () => { const p = song('empty'); for (const feel of ['grid', 'feel', 'free']) { const r = placed(p, 8, 7.95, feel); assert.equal(r.step, 0); assert.equal(r.t, 0); near(r.off, -0.05); } });
test('in a song with swing the off-beats are where the swing puts them', () => { const p = song('lofi'), at = R.swung(p, 0.25); assert.ok(at > 0.28); near(placed(p, 8, at, 'grid').t, at); near(placed(p, 8, at + 0.02, 'feel').t, at + 0.01); near(placed(p, 8, at, 'feel').off, 0); });
test('triplets, 3/4 and 6/8', () => { near(placed(song('empty'), 4, 0.35, 'grid', 1 / 3).t, 1 / 3); near(placed(song('empty', { meter: '3/4' }), 3, 2.98, 'grid').t, 0); near(placed(song('empty', { meter: '6/8' }), 2, 0.68, 'grid').t, 4 / 6); });
test('tapped twice on one step it is one hit, the later one; other rows stay', () => {
  let p = song('house'), t = kitOf(p), before = hits(p, 1).length; [p] = tapInto(p, t.id, 0, 1.51, 1); [p] = tapInto(p, t.id, 0, 1.49, R.LOUD.X); const own = hits(p, 0).filter(n => Math.abs(n.t - 1.5) < 0.05); assert.equal(own.length, 1); assert.equal(own[0].v, R.LOUD.X); assert.equal(hits(p, 1).length, before); M.checked(M.pack(p)); compile(p);
});
test('where nothing plays yet a tap makes the loop', () => { let p = song('empty'); const t = kitOf(p); p = { ...p, clips: [], patterns: [] }; [p] = tapInto(p, t.id, 0, 5, 1, { len: 8 }); const at = R.blockAt(p, t.id, 5); assert.equal(at.q.len, 8); near(at.q.notes[0].t, 5); });
test('a delay that all taps share is noticed once, a feel is not', () => {
  const rnd = dice(3), late = new Lag(); let told = 0; for (let i = 0; i < 14; i++) if (late.add(0.12 + (rnd() - 0.5) * 0.02)) told++; assert.equal(told, 1); assert.equal(late.seconds, 0); const lazy = new Lag(); for (let i = 0; i < 40; i++) assert.equal(lazy.add(0.022 + (rnd() - 0.5) * 0.02), false); const wild = new Lag(); for (let i = 0; i < 40; i++) assert.equal(wild.add((rnd() - 0.3) * 0.2), false);
});
test('the feel of a style: its swing is found again', () => { for (const s of STYLES.slice(1)) { const p = song(s.id), f = feelOf(p, 0, p.length); assert.ok(f, s.id); if (f.swing !== null) near(f.swing, s.swing || 0, 0.02); assert.ok(Object.values(f.at).every(x => Math.abs(x) < 0.05), s.id); } });
test('groove like: steps stay, swing and accents come over, timing too', () => {
  const p = song('house'), t = kitOf(p), rows = q => t.rows.map((_, r) => R.cells(q, t.id, r, 0, 0.25, 32).map(c => c.length ? 1 : 0).join('')).join('|'), from = song('boombap'), q = withFeel(p, t.id, { from: 0, step: 0.25, count: 16 }, feelOf(from, 0, from.length)); assert.equal(rows(q), rows(p)); near(q.swing, 0.45, 0.02); M.checked(M.pack(q));
  const pushed = M.setNotes(p, R.blockAt(p, t.id, 0).q.id, R.blockAt(p, t.id, 0).q.notes.map(n => Math.abs(n.t % 2 - 1) < 0.01 ? { ...n, t: n.t + 0.03 } : n)), f = feelOf(pushed, 0, 28), z = withFeel(p, t.id, { from: 0, step: 0.25, count: 16 }, f); near(hits(z, 1)[0].t, 1.03, 0.002); assert.equal(rows(z), rows(p));
  const soft = hits(p, 3).filter(n => (n.v ?? 1) < 0.6).length; assert.ok(soft && hits(withFeel(p, t.id, { from: 0, step: 0.25, count: 16 }, f), 3).filter(n => (n.v ?? 1) <= 0.7).length >= soft);
});
test('a groove in another division of the beat is not offered', () => { assert.equal(feelOf(song('house', { meter: '6/8' }), 0, 8, song('house')), null); assert.equal(feelOf(song('empty'), 0, 8), null); });
test('tapping to clicks tells how late the sound is, also when it is very late', () => {
  const rnd = dice(5), taps = (late, wide) => Array.from({ length: 12 }, () => late + (rnd() - 0.5) * wide); near(lagOf(taps(0.21, 0.05)), 0.21, 0.015); assert.equal(lagOf(taps(-0.01, 0.04)), 0); assert.equal(lagOf(taps(0.1, 0.5)), null); assert.equal(lagOf([0.1, 0.1]), null);
});
test('a loop that is longer than the part that is repeated: a tap at its end is on the first beat', () => { const p = song('empty'), t = kitOf(p), q = R.loopLength(p, R.blockAt(p, t.id, 0).q.id, 8), [z, off] = tapInto(q, t.id, 0, 3.93, 1, { feel: 'free', region: [0, 4] }); assert.equal(hits(z, 0)[0].t, 0); near(off, -0.07); const [y] = tapInto(q, t.id, 0, 3.5, 1, { feel: 'grid', region: [0, 4] }); near(hits(y, 0)[0].t, 3.5); });
test('groove like, twice, is the same as once', () => { for (const a of ['afro', 'house', 'lofi', 'drill']) for (const b of STYLES.slice(1)) { const p = song(a), t = kitOf(p), from = song(b.id), f = feelOf(from, 0, from.length, p), v = { from: 0, step: 0.25, count: 16 }, one = withFeel(p, t.id, v, f), two = withFeel(one, t.id, v, f); assert.deepEqual(R.blockAt(two, t.id, 0).q.notes, R.blockAt(one, t.id, 0).q.notes, `${a} like ${b.id}`); } });
test('a guide song gives its swing and touches nothing else', () => { const p = song('house'), t = kitOf(p), v = { from: 0, step: 0.25, count: 16 }; near(guideFeel({ drums: { swing: 0.5, sure: 0.8 } }).swing, 0); near(guideFeel({ drums: { swing: 0.66, sure: 0.8 } }).swing, 1); for (const g of [null, {}, { drums: { swing: null, sure: 1 } }, { drums: { swing: 0.6, sure: 0.1 } }]) assert.equal(guideFeel(g), null); const q = withFeel(p, t.id, v, guideFeel({ drums: { swing: 0.58, sure: 0.8 } })); near(q.swing, 0.5); assert.deepEqual(hits(q, 0).map(n => n.v), hits(p, 0).map(n => n.v)); });
