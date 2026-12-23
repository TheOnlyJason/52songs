// Live Jam without a page, part three: what the person asks for, what the band dares by itself, and what the lead makes of the person's phrase.
import test from 'node:test';
import assert from 'node:assert/strict';
import { together } from './jam-try.mjs';
import { NAMES, TEMPO, RIFFS } from './jam-players.mjs';
import { ORDERS, understood } from '../../src/jam/leader.js';
import { TWISTS, answer, solo } from '../../src/jam/solo.js';
const mod = (a, n) => ((a % n) + n) % n;
/** play, and ask for things: [[seconds, what]]; returns the asks with the beat they were made and the beat they happen */
const steer = (n, asks, seconds, o = {}) => { const got = [], ups = [], left = [...asks], R = together(n, { loose: 0.015, seed: 3, seconds, ...o }, { each(j, now) { while (left.length && now >= left[0][0]) { const [t, what] = left.shift(); got.push({ what, t, b: j.beatOf(now), at: j.ask(what) }); } for (const l of j.looks) if (!ups.includes(l)) ups.push(l); } }); return { ...R, got, ups }; };
const count = (R, who, a, z, f = () => true) => R.out.filter(e => e.who === who && e.b >= a - 0.01 && e.b < z - 0.01 && f(e)).length;

test('what is asked for happens on the next bar, and everybody looks up before', t => {
  const waits = []; for (const n of ['minorWalk', 'funk', 'boogie', 'waltz', 'chordsPop', 'shuffle']) for (const what of Object.keys(ORDERS)) { const R = steer(n, [[27 + 0.37 * waits.length % 3, what]], 40), [g] = R.got, { jam } = R; assert.ok(g.at - g.b >= 0.7 && g.at - g.b <= jam.bar + 1.01, `${n} ${what}: ${g.at - g.b}`); assert.equal(mod(g.at - jam.one, jam.bar), 0, `${n} ${what}: on the one`); assert.ok(R.ups.some(l => l.at === g.at && l.what === what && l.from <= g.b), `${n} ${what}: nobody looked up`); assert.ok(jam.boss.done.some(d => d.kind === what && d.b === g.at), `${n} ${what}: not done`); waits.push((g.at - g.b) * jam.clock.p); } waits.sort((a, b) => a - b); t.diagnostic(`${waits.length} orders: carried out after ${waits[waits.length >> 1].toFixed(1)} s, at the latest ${waits.at(-1).toFixed(1)} s`);
});
test('each order sounds like what it says', () => {
  for (const n of ['minorWalk', 'funk', 'chordsPop']) {
    const one = what => { const R = steer(n, [[27, what]], 48), at = R.got[0].at, { bar } = R.jam; return { R, at, bar }; };
    { const { R, at, bar } = one('down'); assert.ok(!count(R, 'drums', at, at + 4 * bar) && !count(R, 'keys', at, at + 4 * bar) && count(R, 'bass', at, at + 4 * bar) > 4, `${n} down`); }
    { const { R, at, bar } = one('drums'); assert.ok(count(R, 'drums', at, at + 4 * bar) > 20 && !count(R, 'keys', at, at + 4 * bar) && !count(R, 'bass', at, at + 4 * bar), `${n} drums`); }
    { const { R, at, bar } = one('build'), s = k => R.out.filter(e => e.x === 'snare' && e.b >= at + k * bar && e.b < at + (k + 1) * bar); assert.ok(s(2).length > 1.5 * s(0).length && s(2).at(-1).v > s(0)[0].v, `${n} build rises`); assert.ok(!count(R, 'drums', at + 4 * bar - 0.45, at + 4 * bar), `${n}: a breath before it lands`); assert.ok(count(R, 'drums', at + 4 * bar, at + 4 * bar + 0.1, e => e.x === 'crash') === 1, `${n}: lands`); }
    { const { R, at, bar } = one('drop'); for (const w of ['drums', 'bass', 'keys']) assert.ok(count(R, w, at, at + 0.3) && !count(R, w, at + 0.45, at + bar - 1), `${n} drop: ${w}`); assert.ok(count(R, 'drums', at + bar, at + bar + 0.1, e => e.x === 'crash'), `${n}: drops`); }
    { const { R, at, bar } = one('solo'), l = R.out.filter(e => e.who === 'lead' && e.b >= at && e.b < at + 4 * bar); assert.ok(l.length > 8, `${n} solo ${l.length}`); assert.ok(l.every(e => e.n >= 60 && e.n <= 86)); }
    { const { R, at, bar } = one('stop'); assert.ok(R.out.some(e => e.x === 'crash' && Math.abs(e.b - at) < 0.05) && !R.out.some(e => e.b > at + 0.3 && e.b < at + bar), `${n} stop`); assert.ok(R.jam.events.some(e => e.kind === 'end')); }
  }
});
test('a new wish replaces the one before; the nod keeps the groove and marks the moment', () => {
  const R = steer('minorWalk', [[27, 'down'], [27.1, 'solo']], 32); assert.deepEqual(R.jam.boss.done.map(d => d.kind).filter(k => k !== 'trade'), ['solo']);
  const N = steer('minorWalk', [[33.5, 'nod'], [43, 'nod'], [52, 'nod']], 62), b = N.got[0].b; assert.ok(N.jam.marks.filter(m => m.kind === 'nod').length === 3); assert.ok(!N.jam.boss.done.some(d => d.by === 'band' && d.b > b + 1 && d.b < b + 16), 'no surprise while the groove is kept');
});
test('the band leads now and then, always announced two to four beats ahead', t => {
  const s = []; for (const [i, n] of NAMES.entries()) { const R = steer(n, [], 80, { seed: i + 1 }), l = R.jam.boss.done.filter(d => d.by === 'band'), kinds = l.map(d => d.kind); s.push(`${n} ${kinds.join('+') || '-'}`); for (const d of l) { const up = R.ups.find(u => u.at === d.b && u.what === d.kind); assert.ok(up && d.b - up.from >= 2 && d.b - up.from <= 4, `${n} ${d.kind}`); } for (let k = 1; k < l.length; k++) assert.ok(l[k].b - l[k - 1].b >= 7 * R.jam.bar, `${n}: too often`); } t.diagnostic(s.join(' · ')); assert.ok(s.filter(x => !x.endsWith(' -')).length >= 12);
});
test('the lead answers with the person\'s own phrase, changed but not beyond recognition, in the notes of the key', t => {
  const same = []; for (const n of NAMES) { const r = RIFFS[n], per = n === 'shuffle' ? 3 : 4, p = r.notes.filter(x => x[0] < 8).map(([q, m, l, v = 0.75]) => ({ q, n: Array.isArray(m) ? Math.max(...m) : m, l, v })); for (const kind in TWISTS) { const notes = new Set(p.map(m => mod(m.n, 12))), c = { len: 8, per, notes, chord: () => ({ pcs: [...notes].slice(0, 3) }), seed: 5, kind }, a = answer(p, c); assert.ok(a.length > 1 && a.every(m => notes.has(mod(m.n, 12)) && m.n >= 60 && m.n <= 86 && m.q >= 0 && m.q < 8 && m.l > 0), `${n} ${kind}`); assert.ok(JSON.stringify(a.map(m => [m.q, m.n])) !== JSON.stringify(p.map(m => [m.q, m.n + a[0].n - p[0].n])) || kind === 'ending' || kind === 'turns' || kind === 'higher', `${n} ${kind}: nothing new`); same.push(a.filter(m => p.some(x => Math.abs(x.q - m.q) < 0.05)).length / a.length); } for (let k = 0; k < 4; k++) assert.ok(solo(p, k, 4, { len: 8, per, notes: new Set([0, 2, 4, 5, 7, 9, 11]), chord: () => ({ pcs: [0, 4, 7] }), seed: 2 }).length > 1); } same.sort((a, b) => a - b); t.diagnostic(`places in time taken from the person: ${Math.round(100 * same[same.length >> 1])} % in the middle of ${same.length} answers`); assert.ok(same[same.length >> 1] > 0.6);
});
test('while the person listens to a solo, the band keeps their chords', () => { const R = steer('offbeat', [[27, 'solo']], 44, { rest: [[27 * TEMPO.offbeat / 60, 999]] }), at = R.got[0].at, roots = new Set(R.out.filter(e => e.who === 'bass' && e.b >= at + 8 && e.b < at + 24).map(e => mod(e.n, 12))); assert.ok(R.jam.on.drums && roots.has(9) && roots.has(5), [...roots].join()); });
test('spoken words', () => { for (const [w, x] of [['ok break it down', 'down'], ['let\'s build', 'build'], ['and drop it now', 'drop'], ['just the drums', 'drums'], ['only drums please', 'drums'], ['everybody', 'all'], ['take a solo', 'solo'], ['stop', 'stop'], ['yeah that\'s nice', 'nod'], ['what a lovely day', null], ['', null], ['build it up then drop', 'drop']]) assert.equal(understood(w), x, w); });
