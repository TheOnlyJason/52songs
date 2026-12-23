import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import { choices, guideOf, rekeyed, renamed, retimed } from '../../src/brain/guide.js';
import { study } from '../../src/brain/study.js';
import { Brain } from '../../src/brain/brain.js';

const RATE = 44100, one = M.prepare(JSON.parse(fs.readFileSync(new URL('../../songs/w01.json', import.meta.url))));
const CHORDS = { verse: [[57, 60, 64], [53, 57, 60]], hook: [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]] };
function play({ bpm, per, plan, swing = 0.5, spread = 0 }) {
  const beat = 60 / bpm, bars = plan.reduce((a, [, n]) => a + n, 0), n = Math.ceil((bars * per * beat + 0.5) * RATE), left = new Float32Array(n), right = new Float32Array(n); let seed = 7; const noise = () => (seed = seed * 16807 % 2147483647) / 1073741823 - 1;
  const put = (at, long, fn) => { const a = Math.round(at * RATE); for (let i = 0; i < long * RATE && a + i < n; i++) { const t = i / RATE, v = fn(t); left[a + i] += v; right[a + i] += v * (1 - spread); } };
  let bar = 0; for (const [kind, count] of plan) for (let k = 0; k < count; k++, bar++) {
    const t0 = bar * per * beat, loud = kind === 'hook' ? 1 : 0.5, chord = CHORDS[kind][k % CHORDS[kind].length]; for (const m of chord) { const f = 440 * 2 ** ((m - 69) / 12); put(t0, per * beat, t => 0.05 * loud * (Math.sin(2 * Math.PI * f * t) + (kind === 'hook' ? 0.5 : 0.1) * Math.sin(6 * Math.PI * f * t)) * Math.min(1, t * 50)); }
    put(t0, beat, t => 0.2 * loud * Math.sin(2 * Math.PI * 440 * 2 ** ((chord[0] - 93) / 12) * t) * Math.exp(-3 * t)); for (let b = 0; b < per; b++) { put(t0 + b * beat, 0.15, t => (b ? 0.12 : 0.4) * loud * Math.sin(2 * Math.PI * (b ? 190 : 55) * t) * Math.exp(-25 * t)); put(t0 + b * beat, 0.03, t => 0.1 * loud * noise() * Math.exp(-150 * t)); if (kind === 'hook') put(t0 + (b + swing) * beat, 0.03, t => 0.08 * noise() * Math.exp(-150 * t)); }
  } return [left, right];
}
const FORM = [['verse', 8], ['hook', 8], ['verse', 8], ['hook', 8]], shape = g => g.sections.map(s => `${s.kind} ${s.at}`);

test('a made-up song: tempo, bar, key, shape, energy', () => {
  const g = study(...play({ bpm: 120, per: 4, plan: FORM }), { name: 'Made up' }); assert.ok(guideOf({ brain: { guide: g } })); assert.ok(Math.abs(g.bpm - 120) < 0.1, String(g.bpm)); assert.equal(g.bar, 4); assert.ok(['C major', 'A minor'].includes(g.key), g.key); assert.deepEqual(shape(g), ['verse 1', 'hook 9', 'verse 17', 'hook 25']);
  const [v, h] = g.sections; assert.equal(h.energy, Math.max(...g.sections.map(s => s.energy))); assert.ok(h.loud - v.loud > 4.5 && h.loud - v.loud < 9, `${h.loud} ${v.loud}`); assert.equal(g.wide, 0); assert.equal(g.curve.length, g.sections.reduce((a, s) => a + s.bars, 0)); assert.ok(JSON.stringify(g).length < 6000);
});
test('three beats in a bar, and a swung off-beat', () => { assert.equal(study(...play({ bpm: 100, per: 3, plan: FORM })).bar, 3); const even = study(...play({ bpm: 100, per: 4, plan: FORM })).drums.swing, late = study(...play({ bpm: 100, per: 4, plan: FORM, swing: 0.66 })).drums.swing; assert.ok(Math.abs(even - 0.5) < 0.04, String(even)); assert.ok(late > 0.6, String(late)); });
test('width, silence, sound without a beat', () => {
  assert.ok(study(...play({ bpm: 120, per: 4, plan: [['hook', 8]], spread: 1 })).wide > 0.4); assert.throws(() => study(new Float32Array(RATE * 20), new Float32Array(RATE * 20)), /silent/);
  const hum = Float32Array.from({ length: RATE * 30 }, (_, i) => 0.2 * Math.sin(2 * Math.PI * 220 * i / RATE)), g = study(hum, hum); assert.ok(guideOf({ brain: { guide: g } })); assert.equal(g.drums.sure > 0.5, false);
});
test('a damaged guide counts as none', () => { const g = study(...play({ bpm: 120, per: 4, plan: FORM })); for (const bad of [null, 5, [], {}, { ...g, v: 2 }, { ...g, bands: [1] }, { ...g, sections: [] }, { ...g, hook: null }, { ...g, bpm: '120' }, { ...g, curve: [NaN] }]) assert.equal(guideOf({ brain: { guide: bad } }), null); assert.equal(guideOf(null), null); assert.deepEqual(guideOf({ brain: { guide: JSON.parse(JSON.stringify(g)) } }), g); });
test('what Mix Doctor heard counts for the sections that still sound like that', () => {
  let p = one; const b = new Brain({ get project() { return p; }, on() {}, edit(_, fn) { p = fn(p); return true; } }); b.heard.set('mix', { project: one, at: 5, sections: [{ key: 'hook', i: 3, loud: -14, tone: { low: 0.4 } }, { key: 'verse', i: 1, loud: -13.5, tone: {} }] }); assert.equal(b.measured(3).db, -14); assert.equal(b.measured(2), null); assert.match(b.outstanding[0].text, /0\.5 dB quieter|no louder than Verse 1 \(measured\)/);
  const quieter = { ...one, tracks: one.tracks.map(t => ({ ...t, vol: 0.5 })) }; p = quieter; assert.equal(b.measured(3), null); p = one; assert.equal(b.measured(3).db, -14); b.setGuide(null); assert.ok(M.same(p, one)); clearTimeout(b.diary.timer);
});
test('cut just after the first beat, or with silence in front: the same song', () => { const [l, r] = play({ bpm: 112, per: 4, plan: FORM }); for (const cut of [0.03, 0.045, 0.06]) { const g = study(l.slice(cut * RATE), r.slice(cut * RATE)); assert.ok(guideOf({ brain: { guide: g } }), String(cut)); assert.equal(g.sections.filter(s => s.kind === 'hook').length, 2); } const late = new Float32Array(l.length + 3 * RATE); late.set(l, 3 * RATE); const g = study(late, late); assert.ok(Math.abs(g.first - 3) < 0.1, String(g.first)); assert.deepEqual(shape(g), ['verse 1', 'hook 9', 'verse 17', 'hook 25']); });
test('the open song decides between half and double, and nothing else', () => { const [l, r] = play({ bpm: 90, per: 3, plan: FORM }); assert.ok(Math.abs(study(l, r, { like: 120 }).bpm - 90) < 0.1); const g = study(l, r, { like: 180 }); assert.ok(Math.abs(g.bpm - 180) < 0.2, String(g.bpm)); });
test('counted at half the tempo and back', () => { const g = study(...play({ bpm: 120, per: 4, plan: FORM })), half = retimed(g, choices(g).find(b => b < g.bpm)); assert.ok(guideOf({ brain: { guide: half } })); assert.deepEqual(half.sections.map(s => [s.at, s.bars]).slice(0, 3), [[1, 4], [5, 4], [9, 4]]); assert.ok(choices(half).includes(g.bpm)); assert.deepEqual(retimed(half, g.bpm).sections.map(s => s.at), g.sections.map(s => s.at)); });
test('what no tool could read is not kept', () => { let p = one; const b = new Brain({ get project() { return p; }, on() {}, edit(_, fn) { p = fn(p); return true; } }); assert.equal(b.setGuide({ v: 1, name: 'x' }), false); assert.equal(p, one); clearTimeout(b.diary.timer); });
test('the person knows better: key, and which part is the hook', () => {
  const g = study(...play({ bpm: 120, per: 4, plan: FORM })), was = g.hook.loud, other = renamed(g, 0, 'hook'); assert.deepEqual(other.sections.map(s => s.kind), ['hook', 'other', 'hook', 'other']); assert.ok(other.hook.loud < was - 4); assert.equal(other.sections[0].by, 'you'); assert.ok(guideOf({ brain: { guide: other } })); assert.equal(renamed(other, 1, 'hook').hook.loud, was); assert.equal(renamed(g, 0, 'intro').hook.loud, was);
  assert.deepEqual([rekeyed(g, 'D minor').key, rekeyed(g, 'D minor').keyOther], ['D minor', null]);
});
test('three quick beats are one slow one: 6/8, and back to the quick ones', () => { const sound = play({ bpm: 156, per: 6, plan: FORM }), g = study(...sound); assert.ok(Math.abs(g.bpm - 52) < 0.1, String(g.bpm)); assert.equal(g.bar, 2); assert.deepEqual(shape(g), ['verse 1', 'hook 9', 'verse 17', 'hook 25']); const quick = retimed(g, choices(g)[0]); assert.ok(guideOf({ brain: { guide: quick } })); assert.deepEqual([Math.round(quick.bpm), quick.bar, quick.sections[1].at], [156, 3, 17]); assert.deepEqual(retimed(quick, g.bpm).sections, g.sections); assert.equal(study(...sound, { like: 160 }).bar, 2); });
