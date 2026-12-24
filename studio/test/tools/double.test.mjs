import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../src/model.js';
import { build } from '../../src/rack/styles.js';

const loop = (notes, len = 8, clips = [{ t: 0, len }]) => { const p = M.prepare(build({ style: 'pop', title: 'x', week: 'otestdouble' })), t = p.tracks.find(k => k.kind === 'notes'); return { ...p, patterns: [...p.patterns, { id: 'pp', track: t.id, name: 'Bell', len, notes: notes.map(([t, l, n = 60], i) => ({ t, l, n, i })) }], clips: [...clips.map((c, i) => ({ id: `cc${i}`, p: 'pp', ...c })), ...p.clips.filter(c => M.index(p).pats.get(c.p).track !== t.id)] }; };
const at = p => M.index(p).pats.get('pp').notes.map(n => n.t), len = p => M.index(p).pats.get('pp').len, all = p => M.index(p).pats.get('pp').notes.map(n => n.i), TWO = [[0, 0.75], [0.75, 0.75], [1.5, 0.5], [2, 1], [4, 0.75], [4.75, 0.75], [5.5, 0.5], [6, 1.5]], double = (p, which = all(p), o = {}) => M.doubleNotes(p, 'pp', which, o);
test('two bars come again as bars 3 and 4: the loop and its block grow, every note arrives', () => {
  const p = loop(TWO), [q, made] = double(p); assert.equal(len(q), 16); assert.equal(made.length, 8); assert.deepEqual(at(q), [...TWO, ...TWO.map(([t]) => [t + 8])].map(x => x[0])); assert.equal(M.index(q).clips.get('cc0').len, 16);
});
test('a loop with room behind its notes keeps its length', () => { const [q] = double(loop(TWO, 16)); assert.equal(len(q), 16); assert.equal(at(q).length, 16); assert.equal(at(q)[8], 8); });
test('a last note that rings a little over the bar line does not cost a bar, a late beginning stays late', () => {
  const [q] = double(loop([[0.5, 0.5], [3, 1.4]], 16)); assert.deepEqual(at(q), [0.5, 3, 4.5, 7]); const [r] = double(loop([[1, 1], [2, 4]], 16)); assert.deepEqual(at(r), [1, 2, 9, 10]);
});
test('a riff of less than a bar comes right behind itself, and grows the loop where it has to', () => {
  const p = loop([[0, 0.5], [0.5, 0.5], [1, 0.5], [6, 1]]), [q, made] = double(p, [0, 1, 2]); assert.deepEqual(at(q), [0, 0.5, 1, 1.5, 2, 2.5, 6]); assert.equal(made.length, 3); const [r] = double(p, [3]); assert.deepEqual(at(r), [0, 0.5, 1, 6, 7]); const [s, one] = double(loop([[0, 1], [7.5, 0.5]]), [1]); assert.equal(len(s), 12); assert.equal(one.length, 1); assert.deepEqual(at(s), [0, 7.5, 8]);
});
test('short hits last until the next one would come: four kicks are a bar', () => {
  const again = ts => { const [q, made] = double(loop([...ts.map(t => [t, 0.25]), [12, 1]], 16), ts.map((_, i) => i)); return made.map(i => M.index(q).pats.get('pp').notes.find(n => n.i === i).t); };
  assert.deepEqual(again([0, 1, 2, 3]), [4, 5, 6, 7]); assert.deepEqual(again([0, 2]), [4, 6]); assert.deepEqual(again([0, 0.5, 1, 1.5]), [2, 2.5, 3, 3.5]); assert.deepEqual(again([0, 0.25, 2]), [4, 4.25, 6]); assert.deepEqual(again([0]), [0.25]);
});
test('when every copy stands there already nothing has been changed', () => { const p = loop([[0, 4], [4, 4]]), [q, made] = double(p, [0]); assert.equal(q, p); assert.equal(made.length, 1); });
test('a loop shorter than a bar doubles to twice its length', () => { const [q] = double(loop([[0, 0.5], [1, 0.5]], 2)); assert.equal(len(q), 4); assert.deepEqual(at(q), [0, 1, 2, 3]); });
test('where the same note stands already there are not two', () => { const [q, made] = double(loop([[0, 1], [4, 1], [5, 1]]), [0, 1]); assert.equal(at(q).filter(t => t === 4).length, 1); assert.equal(made.length, 2); });
test('nothing is ever lost, whatever is chosen', () => {
  let seed = 7; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647; for (let k = 0; k < 400; k++) { const l = [0.5, 2, 3, 4, 6, 8, 16][Math.floor(r() * 7)], p = loop(Array.from({ length: 1 + Math.floor(r() * 9) }, (_, i) => [Math.floor(r() * l * 4) / 4, 0.25 + r() * 3, 50 + i]), l), which = all(p).filter(() => r() < 0.6); if (!which.length) continue; const [q, made] = double(p, which, { grid: [0.25, 0.5, 1 / 3][k % 3] }), notes = M.index(q).pats.get('pp').notes; assert.equal(notes.length, all(p).length + which.length); assert.equal(new Set(made).size, which.length); assert.ok(notes.every(n => n.t < len(q) && n.t >= 0)); }
});
test('a short block comes right behind itself, a long one at a bar, an odd recording at a beat', () => { const span = (a, b) => M.spanOf(loop(TWO, 8, [{ t: a, len: b }]), ['cc0']); assert.equal(span(0, 2), 2); assert.equal(span(3, 1.5), 1.5); assert.equal(span(0, 3.7), 4); assert.equal(span(0, 4), 4); assert.equal(span(0, 5), 8); });
test('a block that plays only a part of its loop gets that part for itself: only this block grows', () => {
  const p = loop(TWO, 8, [{ t: 0, len: 4 }, { t: 8, len: 8 }, { t: 16, len: 4, off: 4 }]); assert.deepEqual(['cc0', 'cc1', 'cc2'].map(c => M.cutShort(p, c)), [true, false, true]); const [q, id, off] = M.playedAlone(p, 'cc2'), own = M.index(q).pats.get(id); assert.equal(off, 4); assert.equal(own.len, 4); assert.deepEqual(own.notes.map(n => [n.i, n.t]), [[4, 0], [5, 0.75], [6, 1.5], [7, 2]]);
  const [r, made] = M.doubleNotes(q, id, own.notes.map(n => n.i), { before: q }), x = M.index(r); assert.equal(made.length, 4); assert.deepEqual(['cc0', 'cc1', 'cc2'].map(c => x.clips.get(c).len), [4, 8, 8]); assert.equal(x.pats.get('pp').len, 8); assert.equal(x.pats.get('pp').notes.length, 8); assert.equal(x.pats.get(id).len, 8);
});
