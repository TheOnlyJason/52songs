// node --test studio/test/tools/tune.test.mjs     pitch lines of notes: the lines themselves, edits, notes as text, the operation "slide", MIDI and Sonic Pi
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import * as M from '../../src/model.js';
import * as B from '../../src/bend.js';
import * as W from '../../src/times.js';
import * as O from '../../src/ops.js';
import * as T from '../../src/score.js';
import '../../src/tune/ops.js';
import { compile, glides } from '../../src/compile.js';
import { SOON } from '../../src/session.js';
import { midiFile } from '../../src/export/midi.js';
import { sonicPi } from '../../src/export/sonicpi.js';

const freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
const load = w => freeze(M.prepare(JSON.parse(fs.readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url))))), songs = { '01': load('01'), 12: load('12') };
const LINES = { slide: { p: [[0, 0], [1, 0], [1.5, 7], [2, 7], [2.4, -5, 0], [3, 0, 4]] }, scoop: { p: [[0, -3], [0.4, 0, -3]] }, shake: { v: [0.5, 0.5, 5.5, 0.5] }, both: { p: [[0, -2], [1, 0], [2, 3]], v: [0.75, 0.3, 6, 0] }, plain: { v: [0, 0.4, 5, 0] } };
/** what an EnvGen makes of ramps [{t, to, take, shape, curve}] in seconds, at time x */
function engine(start, steps, x) {
  let y = start, from = start, on = null; const at = (s, a, x) => { const k = Math.min((x - s.t) / s.take, 1), d = s.to - a; return s.shape === 1 ? a + d * k : s.shape === 3 ? a + d * (0.5 - 0.5 * Math.cos(Math.PI * k)) : s.shape === 4 ? d >= 0 ? a + d * Math.sin(Math.PI / 2 * k) : s.to - d * Math.cos(Math.PI / 2 * k) : a + d * (Math.abs(s.curve) < 1e-3 ? k : (1 - Math.exp(s.curve * k)) / (1 - Math.exp(s.curve))); };
  for (const s of steps) { if (s.t > x) break; if (on) from = at(on, from, s.t); on = s; } return on ? at(on, from, x) : y;
}
const worst = (f, g, a, b, n = 400) => Math.max(...Array.from({ length: n }, (_, i) => { const x = a + (b - a) * i / n; return Math.abs(f(x) - g(x)); }));
/** the loop of a track with the most different single notes */
const tune = (p, id) => p.patterns.filter(q => q.track === id).map(q => [q, new Set(q.notes.map(n => n.n)).size]).sort((a, b) => b[1] - a[1])[0][0];

test('the ramps for the engine are the line that was drawn', () => {
  for (const [name, s] of Object.entries(LINES)) for (const from of [0, 0.8, 1.2]) {
    const spb = 0.6, r = B.ramps(s, 4, spb, from), off = worst(t => engine(r.start, r.steps.map(x => ({ ...x, t: x.at })), t), t => B.at(s, t, spb), from, 4); assert.ok(off < 0.04, `${name} from ${from}: ${off.toFixed(3)} semitones off`); assert.ok(r.steps.length < 120);
  }
});
test('lines: in order, nothing superfluous, and they go along with the length of the note', () => {
  assert.equal(B.tidy({ p: [[0, 0], [2, 0]] }, 2), undefined); assert.deepEqual(B.tidy({ p: [[1, 5], [0, 0], [9, 3]] }, 2).p, [[0, 0], [1, 5], [2, 3]]); assert.ok(B.valid(LINES.both)); for (const bad of [null, {}, { p: [] }, { p: [[0, 99]] }, { p: [[1, 0], [0, 0]] }, { p: [[0, NaN]] }, { v: [0, 0, 5, 0] }, { v: [0, 1, 99, 0] }, { x: 1 }, 'a']) assert.ok(!B.valid(bad), JSON.stringify(bad));
  assert.deepEqual(B.refit({ p: [[0, 0], [1.5, 0], [2, 7]] }, 2, 4).p, [[0, 0], [3.5, 0], [4, 7]]); const short = B.refit(LINES.slide, 4, 0.3); assert.ok(B.valid(short) && short.p.at(-1)[0] <= 0.3);
  const s = B.through({ p: [[0, 0], [3, 0], [4, 7]] }, 4, 1, 2, 3); assert.deepEqual(s.p, [[0, 0], [1, 0], [2, 3], [3, 0], [4, 7]]);
});
test('slides into the next note, joined notes, saving, undoing, what is said about it', () => {
  for (const [w, id] of [['01', 'bass'], ['01', 'vocal'], ['12', 'vocal']]) {
    const p = songs[w], q = tune(p, id), all = q.notes.map(n => n.i), a = M.slideNotes(p, q.id, all), qa = M.index(a).pats.get(q.id); let k = 0;
    for (const n of qa.notes) { const m = M.nextNote(q, n); if (n.s) { k++; assert.ok(Math.abs(n.n + n.s.p.at(-1)[1] - m.n) < 1e-3); assert.equal(n.s.p.at(-1)[0], M.round(n.l)); } } assert.ok(k > 1, `${w} ${id}: ${k} slides`);
    assert.deepEqual(M.unpack(JSON.parse(JSON.stringify(M.pack(a)))).patterns, JSON.parse(JSON.stringify(a.patterns))); assert.ok(!M.same(a, p)); M.checked(JSON.parse(JSON.stringify(M.unpack(M.pack(a))))); assert.match(JSON.stringify(M.changes(p, a)), /pitch line of \d+ notes? changed/);
    const run = q.notes.filter((n, i, l) => !l.some(m => m !== n && Math.abs(m.t - n.t) < 0.03)).slice(0, 3); if (run.length === 3) { const [j, i] = M.joinNotes(p, q.id, run.map(n => n.i)), one = M.index(j).pats.get(q.id).notes.find(n => n.i === i); assert.equal(M.index(j).pats.get(q.id).notes.length, q.notes.length - 2); for (const n of run) assert.ok(Math.abs(one.n + B.line(one.s, n.t - run[0].t + 0.01) - n.n) < 1e-3, 'every pitch is reached when its note began'); }
  }
  assert.throws(() => M.checked({ ...songs['01'], patterns: songs['01'].patterns.map((q, i) => i ? q : { ...q, notes: q.notes.map(n => ({ ...n, s: { p: [[0, 1e9]] } })) }) }));
});
test('songs without lines play the sounds they always played', () => { for (const p of Object.values(songs)) for (const n of compile(p).notes) for (const la of n.layers) assert.ok(!/studio_(glide|pluck)/.test(la.def)); });
test('what is sent to the engine follows the line, also when playing begins in the middle of a note', () => {
  const p = songs['01'], q = tune(p, 'bass'), n = q.notes[0], a = M.setNotes(p, q.id, [{ ...n, t: 0, l: 3, s: LINES.slide }]), spb = 60 / p.bpm, clip = a.clips.find(c => c.p === q.id);
  for (const from of [0, 1.25]) { const { notes } = compile(a, { pattern: q.id, clip: clip.id, from, chase: from > 0 }), x = notes[0]; assert.ok(x); for (const la of x.layers) { const base = p.tracks.find(t => t.id === 'bass').tr || 0, steps = la.ctl.filter(c => c.a.note !== undefined).map(c => ({ t: Math.max(c.dt, 0) + SOON, to: c.a.note, take: c.a.note_slide, shape: c.a.note_slide_shape, curve: c.a.note_slide_curve }));
    const zero = la.a.note - B.at(LINES.slide, from, spb), off = worst(t => engine(la.a.note, steps, t), t => zero + B.at(LINES.slide, from + t / spb, spb), 0.02, (2.9 - from) * spb); assert.ok(off < 0.06 + base * 0, `from ${from}: ${off.toFixed(3)} semitones off`); } }
});
test('notes as text keep their lines and can be written with new ones', () => {
  const p = songs['01'], q = tune(p, 'bass'), c = p.clips.find(k => k.p === q.id), bar = Math.floor(c.t / p.bar) + 1, spans = [[c.t, c.t + p.bar]], b = O.places(p, `${bar}`)[0];
  const r = O.apply(p, { op: 'write', track: 'Bass', notes: `${bar}: 1 E2 2 [E2@0 E2@1.5 G2@2:late], 3 A2 1 80% [~.4@.25x5.5+.5], 4 E2 1` }); assert.deepEqual(r.failed, []); const heard = T.sounding(r.project, 'bass', b.from, b.to); assert.equal(heard.length, 3);
  assert.deepEqual(heard[0].m.s.p.map(x => x[1]), [0, 0, 3]); assert.equal(heard[0].m.s.p.at(-1)[2], 4); assert.deepEqual(heard[1].m.s, { v: [0.25, 0.4, 5.5, 0.5] }); assert.equal(heard[2].m.s, undefined);
  const text = T.toText(r.project, 'bass', spans).join('\n'); assert.match(text, /\[E2@0 E2@1\.5 G2@2:late\]/); assert.match(text, /\[~\.4@\.25x5\.5\+\.5\]/); const back = O.apply(r.project, { op: 'write', track: 'Bass', notes: text }); assert.match(back.done[0].text, /nothing changed/); assert.ok(M.same(back.project, r.project));
  const away = O.apply(r.project, { op: 'write', track: 'Bass', notes: `${bar}: 1 E2 2 [], 3 A2 1, 4 E2 1` }); assert.deepEqual(T.sounding(away.project, 'bass', b.from, b.to).map(h => Boolean(h.m.s)), [false, true, false], 'what is not said stays');
  assert.match(O.apply(p, { op: 'write', track: 'Bass', notes: `${bar}: 1 E2 2 [E2 G2]` }).failed[0].why, /pitch line/);
});
test('the operation "slide"', () => {
  for (const [kind, track, more] of [['next', 'Bass'], ['scoop', 'Lead vocal', { by: -1.5, take: 0.2 }], ['vibrato', 'Lead vocal', { rate: 6 }], ['fall', 'Bass'], ['bend', 'Bass', { by: 1 }], ['join', 'Bass']]) {
    const p = songs['01'], name = p.tracks.find(t => t.name === track) ? track : p.tracks.find(t => t.id === (track === 'Bass' ? 'bass' : 'vocal')).name, r = O.apply(p, { op: 'slide', track: name, bars: 'Verse 1', kind, ...more }); assert.deepEqual(r.failed, [], kind); assert.ok(r.project.patterns.some(q => q.notes.some(n => n.s)), kind); M.checked(r.project);
    if (kind !== 'join') { const s = O.apply(r.project, { op: 'slide', track: name, bars: 'Verse 1', kind: 'straight' }); assert.ok(!s.project.patterns.some(q => q.notes.some(n => n.s)), `${kind}, straight again`); }
    const [f, t] = [M.lengthOf(p) - 2 * p.bar, M.lengthOf(p)]; assert.equal(T.toText(r.project, name === 'Bass' ? 'bass' : 'vocal', [[f, t]]).join(), T.toText(p, name === 'Bass' ? 'bass' : 'vocal', [[f, t]]).join(), 'elsewhere nothing changed');
  }
  assert.match(O.apply(songs['12'], { op: 'slide', track: 'piano', bars: '1-8' }).failed[0].why, /cannot slide/);
});

/** wheel and notes of every channel of a MIDI file: [{channel, range, wheel: [[tick, value]], notes: [{t, end, pitch}]}] */
function midi(file) {
  const v = new DataView(file.buffer, file.byteOffset, file.length), out = new Map(), get = c => out.get(c) || out.set(c, { channel: c, wheel: [], notes: [], cc: {}, program: new Set() }).get(c); let at = 14;
  while (at < file.length) { const stop = at + 8 + v.getUint32(at + 4); at += 8; let t = 0; const len = () => { let n = 0, b; do { b = file[at++]; n = n * 128 + (b & 127); } while (b > 127); return n; }; while (at < stop) { t += len(); const s = file[at++]; if (s === 0xff) { at++; const n = len(); at += n; continue; } const c = get(s & 15), k = s >> 4, a = file[at++], b = k === 12 ? 0 : file[at++]; assert.ok(a < 128 && b < 128); if (k === 14) c.wheel.push([t, a + b * 128]); else if (k === 11) { if (a === 6) c.range = b; } else if (k === 12) c.program.add(a); else if (k === 9) c.notes.push({ t, pitch: a }); else if (k === 8) c.notes.findLast(n => n.pitch === a && n.end === undefined).end = t; } }
  return [...out.values()];
}
test('MIDI: the wheel follows the line, chords bend one by one, straight notes stay straight', () => {
  const p = songs['01'], q = tune(p, 'bass'), n = q.notes[0], [a] = [M.setNotes(p, q.id, [{ ...n, i: 0, t: 0, n: 40, l: 2, s: LINES.slide }, { ...n, i: 1, t: 2, n: 43, l: 1 }, { ...n, i: 2, t: 3, n: 45, l: 0.9 }, { ...n, i: 3, t: 3, n: 52, l: 0.9, s: LINES.scoop }])], tr = (p.tracks.find(t => t.id === 'bass').tr || 0), clip = a.clips.find(c => c.p === q.id && !c.mute), t0 = clip.t * 480, spb = 60 / p.bpm, base = tr + (clip.tr || 0);
  const all = midi(midiFile(a)), sound = (c, t) => c.wheel.findLast(x => x[0] <= t)?.[1] ?? 8192, up = (c, t) => (sound(c, t) - 8192) / 8192 * c.range, first = all.find(c => c.notes.some(m => m.t === t0 && m.pitch === 40 + base) && c.wheel.length); assert.ok(first, 'a channel with a wheel'); assert.equal(first.range, 12);
  const off = Math.max(...Array.from({ length: 90 }, (_, i) => Math.abs(up(first, t0 + 960 * i / 90) - B.at(LINES.slide, 2 * i / 90, spb)))); assert.ok(off < 0.45, `${off.toFixed(2)} semitones off in steps of 5 ms, at 84 semitones a second`); assert.ok(Math.abs(up(first, t0 + 950) - 7) < 0.02); assert.equal(sound(first, t0 + 2 * 480 + 10), 8192, 'the next note is straight');
  const other = all.find(c => c !== first && c.notes.some(m => m.t === t0 + 1440 && m.pitch === 52 + base) && c.wheel.length); assert.ok(other, 'the bent note of the chord has its own channel'); assert.deepEqual([...other.program], [...first.program]); assert.equal(sound(first, t0 + 1450), 8192); assert.ok(Math.abs(up(other, t0 + 1440) + 3) < 0.02);
});

const installed = ['/opt/sp52/VERSION', '/usr/lib/sonic-pi'].some(f => fs.existsSync(f));
test('Sonic Pi slides as the page does', { skip: !installed && 'no Sonic Pi here: bash tools/setup_audio.sh' }, () => {
  const p = songs['01'], bend = (q0, id, ls) => { const q = tune(q0, id); return M.setNotes(q0, q.id, q.notes.map((n, i) => ls[i % ls.length] ? { ...n, s: B.tidy(B.refit(ls[i % ls.length], 4, n.l), n.l) } : n)); };
  let a = bend(bend(p, 'bass', [LINES.slide, null, LINES.shake]), 'vocal', [LINES.scoop, LINES.both, null]); { const q = a.patterns.find(k => k.track === 'drums'), kick = q.notes.find(n => glides(a, a.tracks.find(t => t.id === 'drums').voices[n.x || 0].layers[0])); a = M.setNotes(a, q.id, q.notes.map(n => n === kick ? { ...n, s: LINES.scoop } : n)); } a = freeze(a);
  const text = sonicPi(a), dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tune-')), 'week-01'); fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'song.rb'), text); const { stdout, stderr } = spawnSync('ruby', [fileURLToPath(new URL('../../../tools/check.rb', import.meta.url)), path.join(dir, 'song.rb')], { encoding: 'utf8' }); assert.match(stdout, /^ERRORS: none|^ERRORS:\n  - song.rb is \d+ bytes.*\n(?! )/m, stdout.slice(stdout.indexOf('ERRORS'), stdout.indexOf('ERRORS') + 900) + stderr.slice(-400));
  const trace = JSON.parse(fs.readFileSync(path.join(dir, 'trace.json'))), nodes = new Map(trace.filter(e => e.k === 's' || e.k === 'p').map(e => [e.node, { ...e, steps: [] }])); for (const e of trace) if (e.k === 'c') { const x = nodes.get(e.node), k = x?.k === 'p' ? 'pitch' : 'note'; if (x && e.a[k] !== undefined) x.steps.push({ t: e.t - x.t, to: e.a[k], take: e.a[`${k}_slide`], shape: e.a[`${k}_slide_shape`], curve: e.a[`${k}_slide_curve`] }); }
  const spb = 60 / a.bpm; let k = 0, samples = 0; for (const n of compile(a).notes) if (n.note.s) for (const la of n.layers) { if (!la.line) continue; const sample = Boolean(la.buf), t = n.t * spb + la.dt, zero = sample ? 0 : la.line.base, s = la.line.s;
    const near = [...nodes.values()].filter(x => Math.abs(x.t - t) < 2e-3 && (sample ? x.a.pitch !== undefined : x.a.note !== undefined && Math.abs(x.a.note - zero - B.at(s, 0, spb)) < 0.01)), end = la.line.len * spb * 0.98; assert.ok(near.length, `${n.track} at beat ${n.t}`);
    const f = x => u => engine(sample ? x.a.pitch : x.a.note, x.steps, u), off = Math.min(...near.map(x => worst(u => { const y = f(x)(u), l = [-0.005, 0, 0.005].map(d => zero + B.at(s, (u + d) / spb, spb)); return Math.max(y - Math.max(...l), Math.min(...l) - y, 0); }, () => 0, 0.02, end, 120)));   /* up to 5 ms early or late */ assert.ok(off < 0.08, `${n.track} at beat ${n.t}: ${off.toFixed(3)} semitones off`); k++; samples += sample; }
  assert.ok(k > 10 && samples > 0, `${k} sounds with lines, ${samples} samples`);
});

test('joining: slides that are there already, overlapping notes, words, many notes', () => {
  const p = songs['01'], q = tune(p, 'bass'), n = q.notes[0], note = (i, t, m, more = {}) => ({ ...n, i, t, n: m, l: 1, ...more }), four = [40, 47, 45, 40].map((m, i) => note(i, i, m)), all = new Set([0, 1, 2, 3]);
  const join = (notes, which = all) => { const [r, i] = M.joinNotes(M.setNotes(p, q.id, notes), q.id, which); return i === null ? null : M.index(r).pats.get(q.id).notes[0]; }, plain = join(four).s.p;
  assert.deepEqual(plain, [[0, 0], [0.75, 0], [1, 7], [1.75, 7], [2, 5], [2.75, 5], [3, 0]]);
  const slid = M.index(M.slideNotes(M.setNotes(p, q.id, four), q.id, all)).pats.get(q.id).notes; assert.deepEqual(join(slid).s.p, plain); assert.deepEqual(join(M.index(M.slideNotes(M.setNotes(p, q.id, four.map(n => ({ ...n, l: 1.1 }))), q.id, all)).pats.get(q.id).notes).s.p.slice(0, 7), plain);
  assert.equal(join(["It's", 'day', 'one,', 'a-'].map((w, i) => ({ ...four[i], w }))).w, "It's day one, a-"); assert.equal(join(['to-', 'day'].map((w, i) => ({ ...four[i], w })), new Set([0, 1])).w, 'today');
  const row = k => Array.from({ length: k }, (_, i) => note(i, i / 4, 40 + i % 2 * 5, { l: 0.25 })), ids = k => new Set(row(k).map(n => n.i)); { const s = join(row(40), ids(40)).s; for (let i = 0; i < 40; i++) assert.ok(Math.abs(B.line(s, i / 4 + 0.03) - i % 2 * 5) < 0.01, `note ${i}`); } assert.equal(join(row(150), ids(150)), null);
});
test('a sweep of the sound goes on when playing begins in the middle of a sliding note', () => {
  const p = songs['01'], t = p.tracks.find(t => t.id === 'fx'), x = t.voices.findIndex(v => v.len > 3 && v.layers.some(l => l.y === 'dsaw' && l.c?.some(c => c.a.cutoff !== undefined))), q = p.patterns.find(q => q.track === t.id);
  const s = { p: [[0, 0], [1.5, 3], [2, 3]] }, r = M.setNotes(p, q.id, [{ t: 0, n: 60, l: t.voices[x].len, x, i: 0, s }]), at = r.clips.find(c => c.p === q.id).t, late = compile(r, { from: at + 1, chase: true }).notes.find(n => n.note.s && n.t === at + 1); assert.ok(late); assert.ok(late.layers.some(l => l.ctl.some(c => c.a.cutoff !== undefined || c.a.cutoff_slide !== undefined)));
});
test('"use my changes" sees slides', () => {
  const p = songs['01'], q = tune(p, 'vocal'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tune-')), run = r => { const f = path.join(dir, 'x.json'); fs.writeFileSync(f, JSON.stringify(M.pack(r))); return spawnSync('node', [fileURLToPath(new URL('../../../tools/studio_changes.mjs', import.meta.url)), f, '--check'], { encoding: 'utf8' }); };
  assert.equal(run(p).status, 0); const r = run(M.bendNotes(p, q.id, new Set([q.notes[0].i]), (s, n) => B.SHAPES.end(s, n.l, { by: -7 }))); assert.equal(r.status, 1); assert.match(r.stdout, /slides \(semitones/); fs.rmSync(dir, { recursive: true });
});

// ---------------------------------------------------------------- time effects
const near = (a, b, d = 1e-6) => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b}`), w01 = songs['01'], E = await import('../../src/times.js'), timesOf = p => (p.times || []).map(e => [e.k, e.t, e.len]);
test('time effects: never what has not been played yet, and what they are named for', () => {
  for (const k of Object.keys(E.KINDS)) for (const len of [0.5, 1, 3.7, 8]) { const e = { k, t: 0, len }; for (let x = 0; x < len; x += 0.013) { const h = E.heard(e, x); assert.ok(h.beat <= x + 1e-6 && h.level >= 0 && h.level <= 1, `${k} at ${x}: ${JSON.stringify(h)}`); } for (const q of E.pieces(e)) assert.ok(q.d0 >= 0 && q.d1 >= 0 && q.len > 0, k); near(E.pieces(e).reduce((s, q) => s + q.len, 0), len, 0.003); }
  near(E.heard({ k: 'half', t: 0, len: 4 }, 3).beat, 1.5); near(E.heard({ k: 'stutter', d: 0.25, t: 0, len: 2 }, 1.1).beat, 0.1); near(E.heard({ k: 'back', d: 1, t: 0, len: 2 }, 1.25).beat, 0.75); const v = (x, w) => (E.heard({ k: 'stop', t: 0, len: 4 }, x + w).beat - E.heard({ k: 'stop', t: 0, len: 4 }, x).beat) / w; assert.ok(v(0, 0.01) > 0.98 && v(3.98, 0.01) < 0.02);
});
test('time effects: a change of the song moves them along', () => {
  const { bar } = w01, [a] = E.put(w01, { t: 40, len: 4, k: 'stop' }), s = M.insertTime(a, 20, 8); assert.deepEqual(timesOf(s), [['stop', 48, 4]]); assert.deepEqual(timesOf(M.removeTime(s, 20, 8)), [['stop', 40, 4]]); assert.deepEqual(timesOf(M.removeTime(a, 42, 8)), [['stop', 40, 2]]); assert.equal(M.removeTime(a, 36, 12).times?.length || 0, 0);
  const i = a.sections.findIndex(k => k.t <= 40 && k.t + k.len > 40), twice = M.repeatSection(a, i), len = a.sections[i].len; assert.deepEqual(timesOf(twice), [['stop', 40, 4], ['stop', 40 + len, 4]]); assert.equal(new Set(twice.times.map(e => e.id)).size, 2); assert.deepEqual(M.changes(w01, a), [`Whole song at bar ${40 / bar + 1}: tape stop for 4 beats`]);
  const id = w01.tracks[4].id, [g] = E.put(w01, { t: 40, len: 4, k: 'gate', track: id }); assert.equal(M.removeTrack(g, id).times, undefined); assert.ok(M.valid?.(g) ?? true); assert.equal(E.remove(a, a.times[0].id).times, undefined); assert.deepEqual(M.changes(a, twice).filter(l => /tape stop/.test(l)), []); assert.deepEqual(M.changes(a, w01), [`Whole song at bar ${40 / bar + 1}: tape stop taken away`]);
});
test('time effects of a block: moved, cut, joined and resized with it', () => {
  const c = w01.clips.find(k => k.len >= 8), [p, key] = E.putOn(w01, c.id, { t: c.len - 2, len: 2, k: 'stop' }), of = (q, id = c.id) => q.clips.find(k => k.id === id)?.e?.map(e => [e.k, e.t, e.len]); near(E.find(p, key).t, c.t + c.len - 2); near(E.find(M.moveClips(p, [c.id], 4), key).t, c.t + c.len + 2); assert.deepEqual(of(M.resizeClip(p, c.id, 'r', c.t + c.len + 4)), [['stop', c.len + 2, 2]]); assert.deepEqual(of(M.resizeClip(p, c.id, 'l', c.t + 2)), [['stop', c.len - 4, 2]]);
  const [all] = E.putOn(w01, c.id, { t: 0, len: c.len, k: 'gate' }), [cut] = M.splitClips(all, [c.id], c.t + 3), parts = cut.clips.filter(k => k.e); assert.deepEqual(parts.map(k => k.e.map(e => [e.t, e.len])[0]).sort((x, y) => x[1] - y[1]), [[0, 3], [0, c.len - 3]]); near(E.all(cut).reduce((s, o) => s + o.len, 0), c.len);
  const other = E.change(p, key, e => ({ ...e, len: 1 })); assert.deepEqual(of(other), [['stop', c.len - 2, 1]]); assert.equal(E.change(p, key, () => null).clips.find(k => k.id === c.id).e, undefined); assert.ok(M.changes(w01, p)[0].includes('tape stop'));
});
test('time effects of a block stay in their place in it when something other than a hand moves its edges', () => {
  let [p, tr, id] = M.addAudio(w01, { src: 'own:voice', dur: 20, name: 'My voice', t: 40 }); const of = q => (q.clips.find(k => k.id === id).e || []).map(e => [e.k, e.t, e.len]), at = q => q.clips.find(k => k.id === id), len = at(p).len; [p] = E.putOn(p, id, { t: M.round(len - 4), len: 4, k: 'stop' });
  for (const bpm of [120, 150, 190]) { const q = M.setSong(p, { bpm }), [[k, t, l]] = of(q); assert.equal(k, 'stop'); near(t + l, at(q).len, 0.01); } near(of(M.setSong(M.setSong(p, { bpm: 120 }), { bpm: p.bpm }))[0][1], len - 4, 0.01);
  const c = w01.clips.find(k => M.trackOf(w01, k.id).id === 'guitar' && k.t === 24), [g] = E.putOn(w01, c.id, { t: 0, len: 1, k: 'stutter' }), r = O.apply(g, [{ op: 'write', track: 'Guitars', notes: `6: 4 E3 1\n${T.toText(w01, 'guitar', [[24, 28]]).join('\n')}` }]);
  assert.equal(r.failed.length, 0); assert.equal(r.project.clips.find(k => k.id === c.id).t, 23, 'an upbeat widens the block'); assert.deepEqual(E.all(r.project).map(e => e.t), [24]);
});
test('time effects: the later one wins, and what is told to the engine is whole', () => {
  let [p] = E.put(w01, { t: 40, len: 8, k: 'gate' }); [p] = E.put(p, { t: 42, len: 2, k: 'stop' }); assert.deepEqual(timesOf(p), [['gate', 40, 2], ['stop', 42, 2], ['gate', 44, 4]]); const l = E.timed(p, 0, 400); assert.equal(l.filter(x => x.last).length, 1); assert.ok(l.every((x, i) => !i || x.t >= l[i - 1].t)); near(l.at(-1).at, 48);
  assert.deepEqual(E.timed(w01), []); const mid = E.timed(p, 43, 400); assert.ok(mid[0].first && mid[0].t === 43 && mid[0].at === 42); near(mid[0].set.d0, 0);   // begun in the middle: what was before is not known
  const drawn = { t: 0, len: 4, k: 'half', cy: 4, p: [[0, 0], [4, 2]] }, wide = E.sized(drawn, 8); assert.deepEqual(wide.p, [[0, 0], [8, 4]]); assert.ok(E.valid({ ...wide }) && !E.valid({ ...wide, p: [[2, 0], [1, 0]] }) && !E.valid({ ...wide, k: 'constructor' }));
});
test('time effects: Claude puts them there and takes them away', async () => {
  const { apply } = await import('../../src/ops.js'), sec = w01.sections.find(s => s.hook), at = sec.t / w01.bar, r = apply(w01, [{ op: 'time_effect', kind: 'tape_stop', bars: String(at), last: 2 }, { op: 'time_effect', kind: 'gate', tracks: 'Guitars', bars: `${at + 1}-${at + 4}`, strength: 80 }]), q = r.p || r.project; assert.deepEqual(timesOf(q), [['stop', sec.t - 2, 2], ['gate', sec.t, 4 * w01.bar]]); assert.equal(q.times[1].a, 0.8);
  const n = apply(q, [{ op: 'time_effect', kind: 'none', bars: `1-${at + 8}` }, { op: 'time_effect', kind: 'none', tracks: 'all', bars: String(at) , }]), o = n.p || n.project; assert.ok(!timesOf(o).some(e => e[0] === 'stop')); const { overview } = await import('../../src/chat/digest.js'); assert.match(overview(q), /whole song, from .*: tape stop/);
});
test('time effects: a cut piece is heard as before, and pieces that meet are one again', () => {
  const heard = (p, a, b) => { const out = []; for (const w of E.lanes(p).get(E.WHOLE) || []) for (let x = 0.05; x < w.len; x += 0.1) if (w.t + x > a && w.t + x < b) { const h = E.heard(w.e, x); out.push([w.t + x, w.t + h.beat, h.level]); } return out.sort((x, y) => x[0] - y[0]); }, like = (a, b) => { assert.equal(a.length, b.length); a.forEach((q, i) => q.forEach((v, k) => near(v, b[i][k], 0.002))); };
  for (const k of Object.keys(E.KINDS)) { const [p] = E.put(w01, { t: 40, len: 8, k }), [q] = E.put(p, { t: 42, len: 2, k: 'hole' }), was = heard(p, 44, 48), is = heard(q, 44, 48); like(is, was); const back = E.grown(E.clear(p.times, 43, 43)); assert.deepEqual(back.map(e => [e.t, e.len, e.off, e.full]), [[40, 8, undefined, undefined]], k);
    const pieces = l => l.flatMap(e => E.pieces(e).map(x => [e.t + x.x, x.len, x.d0, x.d1, x.g0])), whole = pieces(p.times), parts = pieces(E.clear(p.times, 43, 43)); assert.ok(parts.length >= whole.length); near(parts.reduce((n, x) => n + x[1], 0), whole.reduce((n, x) => n + x[1], 0), 0.01); }
  // sections: an effect across a border is cut like the blocks and whole again when everything is back
  const i = w01.sections.findIndex(s => s.name.startsWith('Verse 1')), v = w01.sections[i], end = v.t + v.len, [p] = E.put(w01, { t: end - 2, len: 4, k: 'stop' }), twice = M.repeatSection(p, i); assert.deepEqual(twice.times.map(e => [e.t, e.len]), [[end - 2, 2], [end - 2 + v.len, 4]]);
  const again = M.moveSection(M.moveSection(p, i, -1), i - 1, 1); assert.deepEqual(again.times.map(e => [e.t, e.len]), [[end - 2, 4]]);
  // a short one on the instrument does not end a longer one on its block
  const c = w01.clips.find(k => k.len >= 8), track = w01.patterns.find(q => q.id === c.p).track, [g] = E.putOn(w01, c.id, { t: 0, len: c.len, k: 'gate' }), [s] = E.put(g, { t: c.t + 2, len: 1, k: 'stutter', track }); assert.deepEqual(E.lanes(s).get(track).map(w => [w.e.k, w.t - c.t, w.len]), [['gate', 0, 2], ['stutter', 2, 1], ['gate', 3, c.len - 3]]);
});
test('time effects: crumbs, loops of another length, damaged songs, edits that change nothing', () => {
  let [p] = E.put(w01, { t: 8, len: 4, k: 'gate' }); [p] = E.put(p, { t: 8.005, len: 2, k: 'stop' }); M.checked(p); assert.equal(p.times.length, 2);
  const id = w01.patterns.find(q => q.len >= 8 && w01.clips.some(c => c.p === q.id && c.len === q.len && !c.off)).id, len = w01.patterns.find(q => q.id === id).len, c = w01.clips.find(k => k.p === id && k.len === len && !k.off), [e] = E.putOn(w01, c.id, { t: len - 2, len: 2, k: 'stop' }), of = q => q.clips.find(k => k.id === c.id).e?.map(x => [x.t, x.len]);
  const short = M.setPatternLength(e, id, len / 2, e); assert.deepEqual(of(short), [[len / 2 - 2, 2]]); assert.deepEqual(of(M.setPatternLength(short, id, len * 2, e)), [[len * 2 - 2, 2]]); assert.deepEqual(of(M.setPatternLength(short, id, len, e)), [[len - 2, 2]]);
  const bad = { ...p, times: [...p.times, { id: 'x', t: 1, len: 0, k: 'stop' }, { id: 'y', t: 1, len: 1, k: 'half', p: [[2, 0], [1, 0]] }] }; assert.equal(M.checked(bad).times.length, 2);
  assert.equal(E.change(p, p.times[0].id, x => ({ ...x })), p); const T0 = performance.now(); E.pieces({ t: 0, len: 300, k: 'stutter', d: 0.0625 }); assert.ok(performance.now() - T0 < 400);
});
test('new time effects go with the meter: every step lies on an eighth or sixteenth, patterns come round with the bar', () => {
  const songs = [['4/4 (bar = 4 beats)', 4, 1 / 4], ['3/4 (bar = 3 beats)', 3, 1 / 4], ['6/8 (bar = 2 beats)', 2, 1 / 6], ['12/8 (bar = 4 beats)', 4, 1 / 6]]; for (const [meter, bar, fine] of songs) {
    const p = { meter, bar }; for (const k of ['stutter', 'roll', 'gate']) { const { d } = W.settings({ k, ...W.fitting(k, p) }); assert.ok(Math.abs(d / fine - Math.round(d / fine)) < 1e-3, `${meter} ${k} ${d}`); }
    for (const k of ['trance', 'half']) { const { cy } = W.curves({ t: 0, len: 2 * bar, k, ...W.fitting(k, p) }); assert.ok(Math.abs(cy - bar) < 1e-3, `${meter} ${k} comes round after ${cy}`); } assert.ok(W.valid({ t: 0, len: 4, k: 'trance', ...W.fitting('trance', p) }));
  }
  for (const k of Object.keys(W.KINDS)) assert.deepEqual(W.fitting(k, { meter: '4/4 (bar = 4 beats)', bar: 4 }), {}, 'in 4/4 nothing changes'); assert.equal(W.curves({ t: 0, len: 4, k: 'trance' }).v.length, 32); assert.deepEqual(W.stepsOf('stutter', { meter: '6/8', bar: 2 }).map(x => +x.toFixed(3)), [0.167, 1, 0.333, 0.083, 0.042]);
});
test('Claude puts a stutter on the beat of a song in 6/8', () => {
  const p = M.prepare(M.unpack(JSON.parse(fs.readFileSync(new URL('../../songs/w12.json', import.meta.url))))), r = O.apply(p, [{ op: 'time_effect', kind: 'stutter', bars: 16 }]); assert.deepEqual(r.failed, []); assert.ok(Math.abs(r.project.times.at(-1).d - 1 / 6) < 1e-3); const own = O.apply(p, [{ op: 'time_effect', kind: 'stutter', bars: 16, step: 3 }]); assert.ok(Math.abs(own.project.times.at(-1).d - 1) < 1e-3);
});
