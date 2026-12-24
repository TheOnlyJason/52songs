import test from 'node:test';
import assert from 'node:assert/strict';
import { parseKey } from '../../src/brain/keys.js';
import { triad } from '../../src/ghost/context.js';
import { alikeStarts } from '../../src/ghost/hooks.js';
import { writeTune } from '../../src/ghost/write.js';

const top = l => Math.max(...l.map(m => m.n)), SETS = [['A minor', [1, 6, 3, 7]], ['C major', [1, 5, 6, 4]], ['F# minor', [1, 4, 6, 5]], ['Eb major', [4, 1, 5, 6]]];
test('a tune for every part: in range, singable, below the hook, in a rhythm of its own, the same again for the same seed', () => {
  const none = {}, starts = {}; for (const [name, degrees] of SETS) for (const bar of [4, 3, 2]) for (let seed = 0; seed < 20; seed++) {
    const key = parseKey(name), song = bars => ({ key, bar, bars, seed, chords: Array.from({ length: bars }, (_, i) => ({ at: i * bar, len: bar, ...triad(key, degrees[i % 4]) })) }), hook = writeTune({ ...song(8), part: 'hook' }), who = `${name} ${bar} ${seed}`; assert.ok(hook, who); for (const part of ['hook', 'verse', 'verse2', 'pre', 'bridge', 'last', 'answer']) {
      const ask = { ...song(part === 'pre' ? 4 : 8), part, hook }, l = writeTune(ask); none[part] ??= 0; if (!l) { none[part]++; continue; } assert.deepEqual(writeTune(ask), l, who); assert.ok(l.every(m => m.n >= 57 && m.n <= 77 && m.t >= 0 && m.t + m.l <= ask.bars * bar + 0.01 && m.l > 0), `${who} ${part}`); assert.ok(l.every((m, i) => !i || m.t > l[i - 1].t), `${who} ${part}: one voice`);
      if (['verse', 'verse2', 'pre', 'bridge'].includes(part)) { assert.ok(top(l) < top(hook), `${who} ${part}: below the hook`); assert.ok(alikeStarts(l, hook.filter(m => m.t < ask.bars * bar)) < 0.6, `${who} ${part}`); } if (part === 'last') { assert.ok(top(l) > top(hook)); assert.equal(l.length, hook.length); } if (part === 'answer') assert.ok(l.every(m => !hook.some(h => Math.abs(h.t - m.t) < 0.05)), `${who}: between the notes of the hook`); (starts[part] ??= new Set()).add(`${bar} ${l.filter(m => m.t < 2 * bar).map(m => m.t.toFixed(2))}`); } }
  assert.ok(['hook', 'verse', 'verse2', 'pre', 'bridge'].every(p => none[p] <= 24), JSON.stringify(none)); assert.ok(none.answer < 60, JSON.stringify(none)); assert.ok(starts.verse.size > 60 && starts.hook.size > 30, `${starts.verse.size} ${starts.hook.size}`); assert.equal(writeTune({ part: 'hook', key: parseKey('C major'), bar: 5, bars: 8, chords: [] }), null); });
