// Live Jam without a page: made-up people play loosely, drift, dig in, stop, slip; does the band hear them? The numbers the jam is judged by are printed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { together, judge, mid } from './jam-try.mjs';
import { NAMES, TEMPO, anyRiff } from './jam-players.mjs';
import { STEADY } from './jam-tables.mjs';
const share = (l, f) => l.filter(f).length / l.length, say = (t, s) => t.diagnostic(s), n1 = x => x?.toFixed(1);
const beatOk = r => r.on > 0.9 && Math.abs(r.ratio - 1) < 0.07;

test('they find you: riffs of every kind, played loosely, some drifting', t => {
  const l = NAMES.flatMap((n, i) => STEADY.map((o, k) => ({ n, k, ...judge(together(n, { ...o, seed: k + 1 + i, seconds: 30 })) })));
  say(t, `${l.length} jams: hi-hat after ${n1(mid(l.map(r => r.hat)))} s, at the latest ${n1(Math.max(...l.map(r => r.hat ?? 99)))} s; right ${share(l, r => r.hatRight)}; beat within ${n1(mid(l.map(r => r.err)))} ms; the person's own beat ${share(l, beatOk).toFixed(2)}, their bar ${share(l, r => r.one > 0.9).toFixed(2)}; bass after ${n1(mid(l.map(r => r.bass)))} s, in key ${share(l, r => r.bassRight !== false).toFixed(2)}`);
  assert.ok(mid(l.map(r => r.hat)) < 6); assert.ok(share(l, r => r.hatRight) > 0.96, l.filter(r => !r.hatRight).map(r => r.n + r.k).join()); assert.ok(mid(l.map(r => r.err)) < 20); assert.ok(share(l, beatOk) > 0.8); assert.ok(share(l, r => r.one > 0.9) > 0.75); assert.ok(share(l, r => r.bassRight !== false) > 0.96); assert.ok(share(l, r => r.wrong < 0.08) > 0.95);
});
test('riffs nobody tuned the band on', t => {
  const l = Array.from({ length: 40 }, (_, i) => judge(together(anyRiff(500 + i), { loose: 0.018, drift: ['none', 'wander', 'faster', 'slower'][i % 4], seed: i, seconds: 26 })));
  say(t, `hi-hat after ${n1(mid(l.map(r => r.hat)))} s, right ${share(l, r => r.hatRight)}; the person's own beat ${share(l, beatOk).toFixed(2)}, bar ${share(l, r => r.one > 0.9).toFixed(2)}; error ${n1(mid(l.map(r => r.err)))} ms; bass there ${share(l, r => r.bass !== null).toFixed(2)}, in key ${share(l, r => r.bassRight !== false).toFixed(2)}`);
  assert.ok(share(l, r => r.hatRight) >= 0.95); assert.ok(share(l, beatOk) > 0.85); assert.ok(share(l, r => r.one > 0.9) > 0.8); assert.ok(share(l, r => r.bassRight !== false) > 0.95);
});
/** how open the drums are, beat by beat (the person's) */
const watch = (n, o, beats) => { const deg = [], more = { each(jam, now, P) { const b = P.beats.findLast(x => x[1] <= now)?.[0]; if (b !== undefined) while (deg.length <= b) deg.push(jam.degree); } }; const r = together(n, { loose: 0.018, ...o, seconds: beats * 60 / TEMPO[n] }, more); return { deg, r }; };
const FEW = ['minorWalk', 'funk', 'sixteenths', 'boogie', 'tresillo', 'chordsPop'];
test('you dig in and the drums open up; you play less and they calm down', t => {
  const up = [], down = []; for (const [i, n] of FEW.entries()) { const { deg: a } = watch(n, { seed: i, level: b => b >= 40 ? 1.45 : 1 }, 60), { deg: b } = watch(n, { seed: i, thin: x => x >= 40 ? 0.6 : 0 }, 60); up.push(a.findIndex((d, k) => k >= 40 && d > a[39]) - 40); down.push(b.findIndex((d, k) => k >= 40 && d < b[39]) - 40); assert.ok(a[56] >= a[39] + 1, `${n}: stays open`); }
  say(t, `louder is answered after ${up.join(', ')} beats, thinner after ${down.join(', ')}`); assert.ok(up.every(x => x >= 0 && x <= 5) && mid(up) <= 3); assert.ok(down.every(x => x >= 0 && x <= 12) && mid(down) <= 6);
});
test('steady playing keeps the groove steady', () => { for (const [i, n] of FEW.entries()) { const { deg } = watch(n, { seed: i }, 72), late = deg.slice(36); let changes = 0; for (let k = 1; k < late.length; k++) if (late[k] !== late[k - 1]) changes++; assert.ok(changes <= 5, `${n}: ${late.join('')}`); } });
test('a pause does not lose the beat; a long silence ends the jam', () => {
  const { r } = watch('minorWalk', { seed: 2, rest: [[32, 44]] }, 72), j = judge(r); assert.ok(beatOk(j) && j.p90 < 60, JSON.stringify(j)); const { r: q } = watch('funk', { seed: 2, rest: [[32, 999]] }, 90); assert.ok(q.jam.events.some(e => e.kind === 'over')); const last = q.out.at(-1).t; assert.ok(last < q.end - 4);
});
test('a wrong note once is overheard, twice it belongs to the music', () => {
  const base = { key: 'A minor', len: 8, bar: 4, notes: [[0, 57, 1], [1, 60, 0.5], [1.5, 62, 0.5], [2, 64, 1.5], [4, 60, 1], [5, 57, 0.5], [5.5, 55, 0.5], [6, 57, 1.5]] }, odd = (...rounds) => ({ ...base, len: 48, notes: Array.from({ length: 6 }, (_, k) => base.notes.map(([b, n, l]) => [b + 8 * k, rounds.includes(k) && b === 2 ? 63 : n, l])).flat() });
  const once = together({ ...odd(3), bpm: 96 }, { loose: 0.012, bpm: 96, seconds: 28 }), twice = together({ ...odd(3, 4), bpm: 96 }, { loose: 0.012, bpm: 96, seconds: 28 }); assert.equal(once.jam.liked.has(3), false); assert.equal(twice.jam.liked.has(3), true); assert.ok(twice.jam.events.some(e => e.kind === 'accident')); assert.ok(!once.out.some(e => e.who !== 'drums' && e.n % 12 === 3), 'nobody plays the slip');
});
test('the band goes with a person who changes the tempo for good', () => {
  const two = { key: 'A minor', bar: 4, len: 64, bpm: 92, notes: Array.from({ length: 8 }, (_, k) => [[0, 57, 1], [1, 60, 0.5], [1.5, 62, 0.5], [2, 64, 1.5], [3.5, 62, 0.5], [4, 60, 1], [5, 57, 0.5], [5.5, 55, 0.5], [6, 57, 1.5]].map(([b, n, l]) => [k < 4 ? b + 8 * k : 32 + ((k - 4) * 8 + b) * 0.8, n, l])).flat() }, r = together(two, { bpm: 92, loose: 0.012, seconds: 36 }); const bpm = 60 / r.jam.clock.p; assert.ok(Math.abs(bpm - 115) < 5, `${bpm}`);
});
