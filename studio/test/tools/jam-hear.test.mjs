// Live Jam without a page, part two: what the band makes of chords, rests, a new key, and of notes that leave no room.
import test from 'node:test';
import assert from 'node:assert/strict';
import { together } from './jam-try.mjs';
import { RIFFS } from './jam-players.mjs';
const mod = (a, n) => ((a % n) + n) % n, Am = [57, 60, 64], F = [53, 57, 60], C = [48, 52, 55], G = [55, 59, 62], Em = [52, 55, 59], D = [50, 54, 57], Bb = [46, 50, 53], Dm = [50, 53, 57];
const STRUMS = { quarters: [0, 1, 2, 3].map(b => [b, 1]), eighths: Array.from({ length: 8 }, (_, i) => [i / 2, 0.5]), pop: [[0, 1.5], [1.5, 1], [2.5, 1.5]], halves: [[0, 2], [2, 2]] };
const song = (chords, strum, bpm = 100) => ({ key: 'C major', bar: 4, len: chords.length * 4, bpm, notes: chords.flatMap((c, i) => STRUMS[strum].map(([b, l]) => [i * 4 + b, c, l])) });
/** the bass on every first beat of a bar: '.' the root, 'o' another note of the chord, 'x' something else, '-' nothing */
const downs = (chords, R) => { const { P, out } = R, s = []; for (const [b, t] of P.beats) { if (b % 4) continue; const e = out.find(m => m.who === 'bass' && Math.abs(m.t - t) < 0.1), c = chords[(b / 4) % chords.length]; if (e || s.length) s.push(!e ? '-' : mod(e.n - c[0], 12) === 0 ? '.' : c.some(x => mod(x - e.n, 12) === 0) ? 'o' : 'x'); } return s.join(''); };
/** the band's notes that sound half a step beside a note the person is holding */
const rubs = ({ out, you }, from = 0) => out.filter(e => e.who !== 'drums' && e.t > from).map(e => you.some(y => y.t < e.t + 0.05 && y.t + y.len > e.t + 0.1 && [1, 11].includes(mod(y.n - e.n, 12))));

test('strummed chords: the bass has the root on the one', t => {
  const all = []; for (const [i, chords] of [[Am, F, C, G], [C, G, Am, F], [Dm, Bb, F, C], [Em, C, G, D]].entries()) for (const strum in STRUMS) { const R = together(song(chords, strum), { loose: 0.012, seed: i + 1, seconds: 44 }), d = downs(chords, R), r = rubs(R); all.push(d); assert.ok(d.length > 8 && [...d].filter(x => x === '.').length >= 0.85 * d.length, `${i} ${strum}: ${d}`); assert.ok(r.filter(Boolean).length <= 0.06 * r.length, `${i} ${strum}: rubs ${r.filter(Boolean).length} of ${r.length}`); } t.diagnostic(all.join('  '));
});
test('twelve bars of blues: from the second round on every chord is right', t => { const A7 = [45, 49, 52], D7 = [50, 54, 57], E7 = [52, 56, 59], l = [A7, A7, A7, A7, D7, D7, A7, A7, E7, D7, A7, E7], d = downs(l, together(song(l, 'pop', 132), { loose: 0.012, seconds: 66 })); t.diagnostic(d); assert.ok([...d.slice(12)].filter(x => x === '.').length >= 0.9 * d.slice(12).length, d); });
test('who comes in, plays: the keys find a place in riffs without a gap', () => { for (const n of ['boogie', 'sixteenths']) { const R = together(n, { seconds: 36 }), at = R.jam.events.find(e => e.kind === 'in' && e.who === 'keys')?.t, l = R.out.filter(e => e.who === 'keys'); assert.ok(at && l.length > 10 && l[0].t < at + 3, `${n}: ${l.length} notes`); } });
test('nobody plays half a step beside a note that is being held', t => { const s = []; for (const n of ['minorWalk', 'funk', 'seven', 'longLine', 'offbeat', 'quarters']) { const r = rubs(together(n, { loose: 0.012, seconds: 40 }), 20), k = r.filter(Boolean).length; s.push(`${n} ${k} of ${r.length}`); assert.ok(k <= 0.03 * r.length, `${n}: ${k} of ${r.length}`); } t.diagnostic(s.join(', ')); });
test('a phrase, a rest, the phrase again: nothing changed, so the drums do not either', () => { const m = RIFFS.minorWalk, riff = { ...m, bpm: 92, len: 16 }, deg = [], R = together(riff, { seconds: 62, loose: 0.012 }, { each: (j, now) => { if (now > 20 && (deg.length < Math.floor(now))) deg.push(j.degree); } }); assert.ok(Math.max(...deg) <= 4, deg.join('')); assert.ok(R.out.filter(e => e.x === 'crash' && e.t > 20).length <= 3); });
test('another key halfway: the band stops guessing, listens, and goes there', t => {
  const m = RIFFS.minorWalk, s = []; for (const up of [1, 3, 5, 6]) { const riff = { key: 'A minor', bar: 4, bpm: 92, len: 96, notes: Array.from({ length: 12 }, (_, k) => m.notes.map(([b, n, l]) => [b + 8 * k, n + (k > 5 ? up : 0), l])).flat() }, R = together(riff, { bpm: 92, loose: 0.012, seconds: 58 }), at = R.P.time(48), own = new Set([0, 2, 3, 5, 7, 8, 10].map(x => (9 + up + x) % 12)), wrong = R.out.filter(e => e.t > at && (e.who === 'bass' || e.who === 'keys') && !own.has(mod(e.n, 12))), last = (wrong.at(-1)?.t ?? at) - at; s.push(`${up}: ${wrong.length} wrong, the last after ${last.toFixed(1)} s`); assert.ok(last < 5.5 && !R.jam.events.some(e => e.kind === 'accident' && e.t > at), s.at(-1)); assert.ok(R.out.some(e => e.who === 'bass' && e.t > at + 5)); }
  t.diagnostic(s.join(' · '));
});
