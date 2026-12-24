import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../../src/model.js';
import * as F from '../../src/mixer/effects.js';
import * as L from '../../src/mixer/lines.js';
import * as ops from '../../src/ops.js';
import { colour, effect, fade, solo } from '../../src/mixer/op.js';
import { compile } from '../../src/compile.js';
import { midiFile } from '../../src/export/midi.js';
import { missing } from '../../src/export/leftout.js';
import { Session, timeline } from '../../src/session.js';
import { setLine } from '../../src/mixer/lines.js';
import { adopt } from '../../src/takes/sections.js';

ops.register('effect', effect, ''); ops.register('fade', fade, ''); ops.register('solo', solo, ''); ops.register('colour', colour, ''); const load = w => M.prepare(JSON.parse(readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url)))), one = load('01'), track = (p, id) => p.tracks.find(t => t.id === id), go = (p, ...l) => ops.apply(p, l);
const played = p => { const s = new Session(p); return timeline(p, compile(p), s).flatMap(x => x[1]); };

test('a song without the shared reverb has none, one with it has one, in front of the effects of the whole mix', () => {
  assert.ok(!played(one).some(m => m[1] === 'studio_reverb')); const p = F.setSend(F.setSend(one, 'bass', 0.3), 'pad', 0.2); M.checked(M.pack(p)); const m = played(p), rooms = m.filter(x => x[1] === 'studio_reverb'); assert.equal(rooms.length, 1); const at = (x, k) => x[x.indexOf(k) + 1], bus = at(rooms[0], 'in_bus');
  assert.deepEqual(m.filter(x => x[1] === 'studio_channel').map(x => [at(x, 'send'), at(x, 'send_bus')]).sort(), [[0.2, bus], [0.3, bus]]); assert.equal(track(F.setSend(p, 'bass', 0), 'bass').send, undefined);
});
test('balance and filter curves go along with the bars and stay apart from the volume', () => {
  let p = setLine(setLine(setLine(one, 'bass', [[16, 0.2], [32, 1]], 'tone'), 'bass', [[16, 0], [32, 2]], 'pan'), 'bass', [[0, 9]]); M.checked(M.pack(p)); assert.deepEqual(L.lineOf(p, 'bass'), [[0, 1.5]]); const q = M.insertTime(p, 0, 16); assert.deepEqual(L.lineOf(q, 'bass', 'tone').at(-1), [48, 1]); assert.deepEqual(L.lineOf(q, 'bass', 'pan').at(-1), [48, 2]);
  const c = compile(p).lines; assert.deepEqual([...new Set(c.map(l => l.track))].sort(), ['bass', 'bass|pan', 'bass|tone']); assert.ok(c.filter(l => l.track === 'bass|pan').every(l => l.v >= -1 && l.v <= 1)); p = setLine(setLine(setLine(p, 'bass', []), 'bass', [], 'pan'), 'bass', [], 'tone'); assert.ok(!track(p, 'bass').lines);
});
test('asked for in words', () => {
  let r = go(one, { op: 'effect', tracks: ['Bass', 'Synth chords'], fx: 'shared reverb', amount: 25 }, { op: 'fade', tracks: 'Bass', what: 'filter', from: 5, to: 8, start: -80, end: 0 }, { op: 'fade', tracks: 'Bass', what: 'balance', from: 5, to: 8, start: -100, end: 100 }); assert.equal(r.failed.length, 0, JSON.stringify(r.failed)); assert.equal(track(r.project, 'bass').send, 0.25);
  assert.ok(Math.abs(L.lineAt(L.lineOf(r.project, 'bass', 'tone'), 16) - 0.2) < 1e-6 && L.lineAt(L.lineOf(r.project, 'bass', 'pan'), 31.9) > 1.9); r = go(r.project, { op: 'effect', tracks: 'Bass', fx: 'shared reverb', off: true }, { op: 'fade', tracks: 'Bass', what: 'filter', remove: true }); assert.equal(r.failed.length, 0); assert.equal(track(r.project, 'bass').send, undefined); assert.ok(track(r.project, 'bass').lines.pan && !track(r.project, 'bass').lines.tone);
  assert.equal(go(one, { op: 'effect', tracks: 'mix', fx: 'shared reverb' }).failed.length, 1);
});
test('MIDI: a drum turned down is played softer; the text names what the files leave out', () => {
  const kit = track(one, 'drums'), quiet = M.setTrack(one, 'drums', { voices: kit.voices.map(v => v.row === 0 ? { ...v, vol: 0.2, layers: v.layers.map(l => ({ ...l, amp: l.amp * 0.2 })) } : v) }), hits = p => { const b = midiFile({ ...p, tracks: p.tracks.map(t => ({ ...t, mute: t.id !== 'drums' })) }), out = []; for (let i = 0; i < b.length - 2; i++) if (b[i] === 0x99 && (b[i + 1] === 36 || b[i + 1] === 35) && b[i + 2] < 128) out.push(b[i + 2]); return out.reduce((a, v) => a + v, 0) / out.length; };
  assert.ok(Math.abs(hits(quiet) / hits(one) - Math.sqrt(0.2)) < 0.05, `${hits(quiet)} ${hits(one)}`); assert.deepEqual(missing(one), { midi: [], script: [] });
  const [p, id] = M.addAudio(F.setSend(one, 'bass', 0.3), { src: 'own:abc', dur: 4, name: 'Singing' }), x = missing(setLine(p, 'bass', [[0, 0.5]], 'tone')), sung = track(p, id).name; for (const l of [x.midi, x.script]) { assert.ok(l.some(s => s.startsWith(`${sung}: a recording`))); assert.ok(l.some(s => /Bass: .*shared reverb.*filter curve/.test(s)), l.join()); }
});

test('MIDI: two kits share a channel and do not disturb each other', () => {
  const p = L.setLine(M.setTrack(M.setTrack(one, 'fx', { vol: 0.25, pan: 0.8 }), 'drums', { pan: 0 }), 'fx', [[0, 0.5]]), b = midiFile(p), told = []; for (let i = 0; i < b.length - 2; i++) if (b[i] === 0xb9 && [7, 10, 11].includes(b[i + 1]) && b[i + 2] < 128) told.push(`${b[i + 1]} ${b[i + 2]}`); assert.deepEqual([...new Set(told)], ['7 100']); assert.ok(missing(p).midi.some(s => /Effects: .*balance.*volume curve/.test(s)), missing(p).midi.join());
});

test('a section taken from another version brings the shared reverb and the effects it needs', () => {
  const other = F.addEffect(F.setSend(one, 'bass', 0.8), 'bass', F.effectNamed('delay'))[0], into = M.removeTrack(one, 'bass'), i = one.sections.findIndex((_, k) => M.blocksOf(one, k).some(c => M.trackOf(one, c.id).id === 'bass')), { project: p } = adopt(into, i, other, i); M.checked(M.pack(p)); assert.equal(track(p, 'bass').send, 0.8); assert.ok(p.scale.fx_studio_reverb && p.scale.fx_studio_delay);
});

test('solo and colour in words', () => {
  let r = go(one, { op: 'solo', tracks: ['Bass', 'Drums'] }, { op: 'solo', tracks: 'Bass', on: false }, { op: 'colour', tracks: ['Bass', 'Drums'], to: 'Green' }); assert.equal(r.failed.length, 0, JSON.stringify(r.failed)); assert.deepEqual(r.project.tracks.filter(t => t.solo).map(t => t.id), ['drums']); assert.equal(track(r.project, 'drums').color, track(one, 'bass').color); assert.equal(go(one, { op: 'colour', tracks: 'Bass', to: 'plaid' }).failed.length, 1);
});
