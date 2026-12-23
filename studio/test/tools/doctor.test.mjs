// node --test studio/test/tools/doctor.test.mjs   the Mix Doctor without a browser: its ear against sounds that are known, what it foretells against sound that is computed, its judgement and its words on both songs
import assert from 'node:assert/strict'; import fs from 'node:fs'; import test from 'node:test';
import { apply } from '../../src/ops.js'; import { prepare } from '../../src/model.js'; import { facts } from '../../src/brain/facts.js';
import { BANDS, LOUD, bandOf, course, db, hear, loudness, spread } from '../../src/doctor/ear.js'; import { foretell, through } from '../../src/doctor/change.js'; import { KICK, beside, heardFrom, hits, stretches, wayOut } from '../../src/doctor/stretch.js';
import { hardest, examine, weigh } from '../../src/doctor/examine.js'; import { better, remedy, words } from '../../src/doctor/remedy.js'; import { jumps, medley, settle } from '../../src/doctor/survey.js'; import { measure } from '../../src/doctor/measure.js';
const RATE = 44100, song = w => prepare(JSON.parse(fs.readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url)))), near = (a, b, d, m) => assert.ok(Math.abs(a - b) <= d, `${m}: ${a} instead of ${b}`), sine = (hz, amp, secs = 1) => Float32Array.from({ length: secs * RATE }, (_, i) => amp * Math.sin(2 * Math.PI * hz * i / RATE)), sum = l => l.reduce((a, b) => a + b, 0);

test('the ear: level and place of a tone, both sides, silence, loudness', () => {
  for (const hz of [30, 55, 100, 440, 3000, 12000]) { const x = sine(hz, 0.5), h = hear([x, x]), s = spread(h, Uint8Array.from({ length: h.frames }, (_, i) => i > 1 && i < h.frames - 6)), top = s.indexOf(Math.max(...s)); near(db(sum(s)), db(0.25), 0.4, `level of ${hz} Hz`); assert.ok(Math.abs(top - bandOf(hz)) <= 1, `${hz} Hz lands in band ${top}, not ${bandOf(hz)}`); assert.ok(sum([...s].filter((_, k) => Math.abs(k - top) <= (hz < 60 ? 3 : 1))) / sum(s) > 0.9, `${hz} Hz is not smeared`); }
  const a = sine(440, 0.5), none = new Float32Array(a.length), l = hear([a, none]), anti = hear([a, a.map(x => -x)]); assert.ok(sum(l.rr) < sum(l.ll) * 1e-6); assert.ok(sum(anti.lr) < 0); assert.equal(hear([none, none]).peak, 0); assert.equal(sum(hear([none, none]).ll), 0);
  const t = sine(997, 1, 3); near(loudness(course(hear([t, none]), LOUD), 0, 50), -3.01, 0.5, 'the reference tone of the loudness standard');
});
test('the stretches: a hook and a verse of both songs, and something sensible in a song without sections of these kinds', () => {
  for (const w of ['01', '12']) { const p = song(w), s = stretches(p); assert.deepEqual(s.map(x => x.key), ['hook', 'verse']); assert.match(s[0].name, /Chorus/); assert.match(s[1].name, /Verse/); for (const x of s) { assert.ok((x.to - x.from) * 60 / p.bpm < 24); assert.equal(x.bars[0], x.from / p.bar + 1); } }
  const p = song('01'), plain = prepare({ ...p, sections: p.sections.map((s, i) => ({ ...s, name: `Part ${i + 1}` })) }); assert.ok(stretches(plain).length >= 1); assert.deepEqual(stretches(prepare({ ...p, clips: [] })), []);
});
test('a copy of the kick beside the song plays exactly the hits of the kick', () => {
  for (const w of ['01', '12']) { const p = song(w), f = facts(p), q = beside(p, p, f.drums.track, KICK, f.drums.kick), s = stretches(p)[0], a = hits(p, f.drums.track, f.drums.kick, s.from, s.to), b = hits(q, KICK, undefined, s.from, s.to); assert.ok(a.length > 4); assert.deepEqual(b, a); assert.equal(q.tracks.length, p.tracks.length + 1); }
});
/** a made-up sound for every instrument: noise that lives where the instrument lives */
const noise = seed => () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 1073741824 - 1;
function fake(p, levels = {}) {
  const f = facts(p), l = 3 * RATE, s = { ...stretches(p, f)[0] }; s.to = s.from + 3 * p.bpm / 60; const parts = { rate: RATE, tracks: {}, mix: [new Float32Array(l), new Float32Array(l)] }; f.tracks.forEach((t, i) => { const r = noise(i + 7), hz = { bass: 65, lead: 900, drums: 3000 }[t.part] || 400, x = new Float32Array(l), w = 2 * Math.PI * hz / RATE, rad = 0.985, g = 0.005 * 10 ** ((levels[t.id] || 0) / 20); let a = 0, b = 0; for (let k = 0; k < l; k++) { const y = r() + 2 * rad * Math.cos(w) * a - rad * rad * b; b = a; a = y; x[k] = y * g; } parts.tracks[t.id] = [x, x.slice()]; for (const c of [0, 1]) for (let k = 0; k < l; k++) parts.mix[c][k] += x[k] * wayOut(p); });
  const hit = new Float32Array(l), at = hits(p, f.drums.track, f.drums.kick, s.from, s.to); for (const t of at) for (let k = 0, o = Math.round(t * RATE); k < 9000 && o + k < l; k++) hit[o + k] += 0.4 * Math.sin(2 * Math.PI * 60 * k / RATE) * Math.exp(-k / 3000); parts.tracks[KICK] = [hit, hit]; return heardFrom(p, s, parts, f);
}
test('a change of level, tone and balance is foretold as it would be heard', () => {
  const p = song('01'), h = fake(p), go = (...ops) => { const r = apply(p, ops); assert.deepEqual(r.failed, []); return foretell(h, p, r.project); }, power = (x, id) => sum(x.tracks[id].ll) + sum(x.tracks[id].rr);
  near(db(power(go({ op: 'level', tracks: 'Bass', db: -6 }), 'bass') / power(h, 'bass')), -6, 0.05, 'level'); assert.equal(go({ op: 'level', tracks: 'Bass', db: -6 }).tracks.guitar, h.tracks.guitar, 'the others are shared');
  near(db(through({ a: [1000, 6, 1] }, 1000)), 6, 0.05, 'middle of a bell'); near(db(through({ hp: 100 }, 25)), -48, 3, 'low cut'); near(db(through({ hp: 100 }, 1000)), 0, 0.1, 'low cut far away'); const lean = spread(go({ op: 'eq', tracks: 'Bass', kind: 'low cut', hz: 300 }).tracks.bass), full = spread(h.tracks.bass), k = bandOf(70); assert.ok(db(lean[k] / full[k]) < -40); near(db(lean[BANDS - 5] / full[BANDS - 5]), 0, 0.1, 'high above the cut');
  const left = go({ op: 'pan', tracks: 'Guitars', to: -100 }).tracks.guitar; assert.ok(sum(left.rr) < sum(left.ll) * 0.02); const duck = go({ op: 'duck', tracks: 'Guitars', by: 'Drums: Kick', db: 12, ms: 200 }); assert.ok(power(duck, 'guitar') < power(h, 'guitar') * 0.95);
});
test('faults are found where they are, and the fix that is offered removes them', async () => {
  const p = song('01'), h = [fake(p, { vocal: 0 })], notes = [], l = weigh(p, h, notes), lost = l.find(x => x.kind === 'masked'); assert.ok(lost, 'a lead that nobody can follow'); assert.equal(lost.tracks[0], 'vocal');
  const said = examine(p, h, notes); assert.deepEqual(said.map(x => x.id), l.map(x => x.id)); for (const x of said) { assert.ok(x.title && !/undefined|NaN|null/.test(x.title + x.text), x.title + x.text); assert.ok(x.bars[0] >= 1); assert.ok(!/!/.test(x.title + x.text)); }
  const r = await remedy(p, h, lost, notes); assert.ok(r); assert.ok(apply(p, r.ops).project !== p); assert.ok(better(lost.id, l, r.after) !== null); assert.ok(measure(r.heards[0], r.project).lead.margin > measure(h[0], p).lead.margin);
});
test('what counts as better, and aims in words', () => {
  const x = (id, score) => ({ id, score }); assert.equal(better('a', [x('a', 1)], [x('a', 0.8)]), null, 'not even halved'); assert.equal(better('a', [x('a', 1)], [x('b', 0.5)]), null, 'something else gets worse'); assert.equal(better('a', [x('a', 1), x('b', 0.5)], []), 1.5);
  assert.ok(hardest([{ text: 'The hook should hit hardest' }])); assert.ok(!hardest([{ text: 'The hook should not be loud' }])); assert.ok(!hardest([{ text: 'Loud guitars' }])); assert.ok(!hardest([]));
});
test('sections beside each other: pieces of all of them, and which one falls out of line', () => {
  for (const w of ['01', '12']) {
    const p = song(w), { project, places } = medley(p), n = places.length, loud = places.map(s => s.hook ? -13 : s.kind === 'verse' ? -17 : -15); assert.ok(n >= 9); assert.ok(places.at(-1).to * 60 / p.bpm < 100); for (const c of project.clips) assert.ok(places.some(s => c.t >= s.from - 1e-3 && c.t + c.len <= s.to + 1e-3), 'no block sticks out of its piece'); assert.deepEqual(jumps(p, places, loud), []);
    const k = places.findIndex(s => /Verse 2/.test(s.name)), out = jumps(p, places, loud.map((x, i) => i === k ? x + 6 : x)); assert.equal(out.length, 1); assert.match(out[0].title, /^Verse 2 is \d/); const fix = settle(p, out[0]); assert.match(fix.title, /down .* dB in Verse 2$/); assert.ok(fix.project !== p); const c = places.findIndex(s => /Chorus 2/.test(s.name) && s.hook); assert.match(jumps(p, places, loud.map((x, i) => i === c ? x - 5 : x))[0].title, /^Chorus 2 is 5 dB quieter/); const z = places.findLastIndex(s => s.hook); assert.deepEqual(jumps(p, places, loud.map((x, i) => i === z ? x + 3 : x)), [], 'the last chorus may be bigger');
  }
});
test('every fix has words that a person understands', () => {
  const p = song('01'), w = (...o) => words(p, o); assert.equal(w({ op: 'level', tracks: ['Bass'], db: -4 }), 'Turn Bass down 4 dB'); assert.equal(w({ op: 'level', tracks: ['all'], db: 2, bars: 'Chorus 1, Chorus 2, Chorus 3' }), 'Turn everything up 2 dB in Chorus 1, Chorus 2 and Chorus 3'); assert.equal(w({ op: 'duck', tracks: ['Bass'], by: 'Drums: Kick', db: 6, ms: 160 }), 'Bass: 6 dB quieter for a moment at every kick');
  assert.equal(w({ op: 'eq', tracks: ['Guitars'], kind: 'bell', hz: 300, db: -5 }), 'Take 5 dB out of Guitars around 300 Hz'); assert.equal(w({ op: 'pan', tracks: ['Bass'], to: 0 }, { op: 'level', tracks: ['Guitars'], db: 3 }), 'Put Bass in the middle, and turn Guitars up 3 dB');
  const had = apply(p, [{ op: 'eq', tracks: ['Guitars'], kind: 'bell', hz: 300, db: 9 }]).project; assert.equal(words(had, [{ op: 'eq', tracks: ['Guitars'], kind: 'bell', hz: 300, db: 0 }]), 'Take 9 dB out of Guitars around 300 Hz');
});
