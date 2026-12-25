// node --test studio/test/tools/jam-hesitate.test.mjs   beginners' hands: pauses, a wrong chord put right, rushing. The band waits and comes back on their one
import test from 'node:test';
import assert from 'node:assert/strict';
import { meant, together } from './jam-try.mjs';
import { FIRST, PLACES } from './jam-players.mjs';
import { chapterOf, moments, songOf } from '../../src/jam/keep.js';
import { Jam } from '../../src/jam/jam.js';
const mod = (a, n) => ((a % n) + n) % n;
/** beats until the band is on the person's one for four beats running; null: not within 20 seconds */
function backs({ jam, P }) {
  const laid = jam.clock.laid.filter(l => l[0] % 1 === 0), good = t => { const i = laid.findIndex(l => l[1] > t); if (i < 1) return false; const [b, a] = laid[i - 1], m = meant(P, a); if (m === null) return false; const n = Math.round(m); return Math.abs(m - n) * P.p() < 0.075 && mod(b - jam.oneAt(b), 4) === mod(n, 4); };
  return P.late.map(([t]) => { for (let u = t; u < t + 20; u += P.p()) if ([0, 1, 2, 3].every(k => good(u + k * P.p()))) return (u - t) / P.p(); return null; });
}
const run = (hands, seeds = [1, 2, 3, 4]) => FIRST.flatMap(([, R, bpm]) => seeds.map(seed => { let cuts = 0; const x = together(R, { bpm, hands: hands(PLACES(R, seed)), seed, seconds: 75, loose: 0.018, listens: 0.15 }, { each(jam) { for (const e of jam.events.splice(0)) if (e.kind === 'moved') cuts++; } }); return { x, cuts, back: backs(x) }; }));
for (const [name, hands, least] of [['a third of a beat', p => ({ wait: p.map(b => [b, 0.3]) }), 0.95], ['half a beat', p => ({ wait: p.map(b => [b, 0.5]) }), 0.95], ['most of a beat', p => ({ wait: p.map(b => [b, 0.8]) }), 0.95], ['a beat and a half', p => ({ wait: p.map(b => [b, 1.5]) }), 0.85], ['a bar to think', p => ({ wait: p.map(b => [b, 4]) }), 0.95], ['a wrong chord put right at once', p => ({ fix: p }), 0.9]])
  test(`${name}: the band is back on their one, and it is still the same jam`, t => { const l = run(hands), all = l.flatMap(r => r.back), there = all.filter(b => b !== null).sort((a, b) => a - b); t.diagnostic(`${there.length} of ${all.length}, half of them after ${there[there.length >> 1].toFixed(0)} beats; begun anew ${l.reduce((n, r) => n + r.cuts, 0)} times`); assert.ok(there.length >= least * all.length); assert.ok(there[there.length >> 1] <= 5); assert.equal(l.reduce((n, r) => n + r.cuts, 0), 0); });
test('a song made of a jam with a pause in it: every chord on the bar line', () => {
  for (const wait of [0.5, 1.5]) { const [, R, bpm] = FIRST[2], { jam } = together(R, { bpm, hands: { wait: [[44, wait]] }, seed: 2, seconds: 50, loose: 0.01, listens: 0.15 }), c = chapterOf(jam); assert.equal(jam.slips.length > 0, true); const a = c.one + Math.ceil((c.came - c.one) / 4) * 4 + 8, s = songOf(c, { from: a, to: a + 40 }), you = s.tracks.find(t => t.id.startsWith('you')).id, at = s.clips.flatMap(k => { const q = s.patterns.find(x => x.id === k.p); return q.track === you ? q.notes.map(m => k.t + m.t) : []; }), off = at.filter(b => Math.abs(b / 4 - Math.round(b / 4)) * 4 > 0.25); assert.ok(at.length > 30); assert.ok(off.length <= 4, `${off}`); assert.ok(moments(c).length); }
});
test('Here is one: the band is on it from the next half beat on', () => {
  { const jam = new Jam(), p = 0.6; let one = null; for (let k = 0, next = 0; k < 1200; k++) { const now = k * 0.025; if (next < 34 && 0.5 + next * p <= now) { jam.down(0.5 + next * p, [45, 41, 48, 43][Math.floor(next / 4) % 4], next % 4 ? 0.6 : 0.9); next++; } jam.plan(now + 0.16, now); if (k === 900) { one = now; assert.ok(jam.here(one)); break; } } const b = jam.beatOf(one + 4 * p); assert.ok(Math.abs(mod(b - jam.one + 2, 4) - 2) < 0.1, `${b - jam.one}`); }
});
for (const [name, hands, beat, bar] of [['the left hand late', { left: 0.06 }, 0.97, 0.9], ['every fourth bar rushed by 6 %', { rush: 0.06 }, 0.74, 0.7], ['both', { rush: 0.06, left: 0.06 }, 0.7, 0.62]])
  test(`${name}: the band goes along`, t => { let on = 0, one = 0, n = 0, cuts = 0; for (const { x: { jam, P }, cuts: c } of run(() => hands)) { cuts += c; for (const [b, a] of jam.clock.laid) { const m = b % 1 || a < 20 || a > 74 ? null : meant(P, a); if (m === null) continue; const k = Math.round(m), ok = Math.abs(m - k) * P.p() < 0.075; n++; on += ok; one += ok && mod(b - jam.oneAt(b), 4) === mod(k, 4); } } t.diagnostic(`on the beat ${(100 * on / n).toFixed(0)} %, on the one ${(100 * one / n).toFixed(0)} %, begun anew ${cuts} times in 24 jams`); assert.ok(on / n >= beat && one / n >= bar, `${on / n} ${one / n}`); assert.ok(cuts <= 2); });
