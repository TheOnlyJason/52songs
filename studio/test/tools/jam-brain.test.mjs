// Live Jam: Claude's plan for the next bars, with a stand-in for Claude: in time, late, wrong, missing, and the person's own word against it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { slowly, together } from './jam-try.mjs';
import { RIFFS } from './jam-players.mjs';
import { Brain, readPlan, report } from '../../src/jam/brain.js';
const tell = () => { const said = [], states = []; return { said, states, onSay: x => said.push(x), onChange: s => states.push(s) }; }, turn = () => new Promise(r => setImmediate(r)), mod = (a, n) => ((a % n) + n) % n;
/** the jam runs faster than time, so an answer comes when the band has played `late` seconds */
function led(answer, { late = 3, seconds = 70, orders = [], riff = 'minorWalk' } = {}) {
  const t = tell(), asked = []; let now = 0, brain = null; const waiting = [], ask = (turns, o) => { const q = { at: now, turns, o }; asked.push(q); let ok, no; const p = { then(a, b) { ok = a; no = b; } }; q.due = now + late; o.signal.addEventListener('abort', () => { q.over = true; no?.(Object.assign(new Error('stopped'), { stopped: true })); }); waiting.push({ q, go: () => { if (q.over) return; q.over = true; const a = typeof answer === 'function' ? answer(asked.length) : answer; if (a instanceof Error) no(a); else ok(a); } }); return p; };
  brain = new Brain({ ask, ...t }); return { t, asked, run: async () => { const left = [...orders]; let started = false; const R = await slowly(riff, { loose: 0.012, seed: 3, seconds }, async (j, s) => { now = s; if (!started && j.on.keys) { started = true; brain.start(j, j.beatOf(s), s); } while (left.length && s >= left[0][0]) j.ask(left.shift()[1]); for (const w of waiting) if (!w.q.over && s >= w.q.due) w.go(); brain.tick(j, s); await turn(); }); return { ...R, brain }; } };
}
test('only known moves in reachable bars are taken from an answer', () => {
  const j = { bar: 4 }; assert.deepEqual(readPlan({ moves: [{ bar: 2, do: 'build' }, { bar: 6, do: 'explode' }, { bar: 8, do: 'build' }, { bar: 9, do: 'break' }, { bar: '13', do: 'solo' }, { bar: 40, do: 'solo' }], say: ' You dug in!\n Nice ' }, j, 100), { moves: [{ bar: 8, at: 132, kind: 'build' }, { bar: 13, at: 152, kind: 'solo' }], say: 'You dug in. Nice' });
  for (const a of [null, 'x', {}, { moves: 'no' }, { moves: [null, 3] }]) assert.deepEqual(readPlan(a, j, 0).moves, []);
});
test('a plan is played on its bars, announced, and the questions stay few', async t => {
  const L = led({ moves: [{ bar: 5, do: 'build' }, { bar: 10, do: 'solo' }], say: 'You push the last bar' }, { seconds: 110 }), R = await L.run(), { boss } = R.jam, first = L.asked[0]; t.diagnostic(`${L.asked.length} questions in 110 s, ${first.turns[0].content.length} letters each; ${boss.done.map(d => `${d.kind}@${d.b}`).join(' ')}`);
  assert.ok(boss.done.some(d => d.kind === 'build') && boss.done.some(d => d.kind === 'solo')); assert.ok(boss.done.every(d => mod(d.b - R.jam.one, R.jam.bar) === 0)); assert.ok(L.asked.length >= 2 && L.asked.length <= 4); for (let i = 1; i < L.asked.length; i++) assert.ok(L.asked[i].at - L.asked[i - 1].at >= 25); assert.ok(L.t.said.includes('Claude: You push the last bar')); assert.ok(first.turns[0].content.length < 6000);
});
test('without an answer the band goes on by its own rules, and nobody asks again after a failure', async () => {
  const none = led({ moves: [] }, { late: 999, seconds: 110 }), R = await none.run(); assert.ok(R.jam.boss.done.length >= 1); assert.ok(!R.brain.on && none.asked.length === 2 && /takes too long/.test(none.t.said.at(-1)));
  const bad = led(Object.assign(new Error('Your Claude usage limit is reached for now.'), { gone: false }), { seconds: 90 }), B = await bad.run(); assert.equal(bad.asked.length, 1); assert.ok(!B.brain.on && /usage limit.*goes on by itself/.test(bad.t.said.at(-1))); assert.ok(B.jam.boss.done.length >= 1);
});
test('what the person asks for wins over the plan', async () => { const L = led({ moves: [{ bar: 6, do: 'drums' }] }, { late: 1, seconds: 45, orders: [[24, 'solo']] }), R = await L.run(); assert.ok(R.jam.boss.done.some(d => d.kind === 'solo' && d.by === 'you')); assert.ok(!R.jam.boss.done.some(d => d.kind === 'drums')); });
test('the report holds music and nothing else', () => { const R = together('funk', { loose: 0.012, seed: 3, seconds: 40 }), r = JSON.parse(report(R.jam, Math.floor(R.jam.beatOf(40)))); assert.equal(r.key, 'E minor'); assert.deepEqual(Object.keys(r).sort(), ['beats_per_bar', 'bars_together', 'key', 'last_16_bars_of_the_person_in_fours', 'last_8_chords', 'moves_so_far', 'tempo', 'their_last_4_bars', 'they_said_nice_bars_ago'].sort()); assert.ok(r.their_last_4_bars.length > 5); });
test('after a new tempo Claude goes on being asked', async () => {
  const L = led({ moves: [] }, { seconds: 150, riff: (r => ({ ...r, len: 240, bpm: 120, notes: Array.from({ length: 30 }, (_, k) => r.notes.map(([b, n, l]) => { const at = b + 8 * k; return [at < 96 ? at : 96 + (at - 96) * 1.2, n, l]; })).flat().filter(m => m[0] < 240) }))(RIFFS.minorWalk) }); await L.run(); const gaps = L.asked.slice(1).map((q, i) => q.at - L.asked[i].at); assert.ok(L.asked.length >= 3 && Math.max(...gaps) < 72, L.asked.map(q => q.at.toFixed(0)).join());
});
