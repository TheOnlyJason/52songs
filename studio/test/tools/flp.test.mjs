import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import * as M from '../../src/model.js';
import * as sounds from '../../src/sounds/library.js';
import { find } from '../../src/sounds/find.js';
import { NoProject, readFlp } from '../../src/flp/read.js';
import { scoreOf, songOf } from '../../src/flp/song.js';
import { unzip } from '../../src/flp/unzip.js';
import { zip } from '../../src/export/zip.js';
import { compile } from '../../src/compile.js';
import { sounding } from '../../src/score.js';
import { flp } from './flp-write.mjs';
import { midiFile } from '../../src/export/midi.js';
import { readMidi } from '../../src/loop/midi.js';

sounds.load(JSON.parse(readFileSync(new URL('../../src/sounds/library.json', import.meta.url)))); const open = (o, more = {}) => songOf(readFlp(flp(o).buffer), { find: (t, o) => find(t, { ...o, limit: 1 }), put: sounds.put, week: 'otestflp', ...more }), whole = p => M.checked(JSON.parse(JSON.stringify(M.pack(p))));
const four = (ch, n = 60, more = {}) => [0, 1, 2, 3].map(t => ({ t, l: 0, n, ch, ...more }));
export const BEAT = { bpm: 142.5, title: 'Night drive', channels: [{ id: 0, name: 'Kick', sample: '%FLStudioFactoryData%\\Packs\\808 Kick.wav', insert: 1 }, { id: 1, name: 'Clap', sample: 'C:\\Samples\\Clap 2.wav', vol: 5000 }, { id: 2, name: '808', sample: 'My 808.wav' }, { id: 3, name: 'FLEX: Soft piano', plugin: 'FLEX', kind: 2, color: 0x3366cc, pan: 9600 }, { id: 4, name: 'Vox', sample: 'vox.wav' }, { id: 5, name: 'Filter', kind: 5 }],
  patterns: [{ id: 1, name: 'Drums', notes: [...four(0), { t: 1, l: 0, n: 60, ch: 1, v: 0.5, p: -0.5 }, { t: 3, l: 0, n: 60, ch: 1 }] }, { id: 2, name: 'Bass', notes: [{ t: 0, l: 2, n: 33, ch: 2 }, { t: 1, l: 0.5, n: 45, ch: 2, slide: true }, { t: 2, l: 2, n: 36, ch: 2, fine: 125 }] }, { id: 3, name: 'Chords', notes: [60, 63, 67].map(n => ({ t: 0, l: 4, n, ch: 3 })) }, { id: 4, notes: four(0) }],
  blocks: [{ t: 0, len: 8, pattern: 1, row: 0 }, { t: 0, len: 4, pattern: 2, row: 1 }, { t: 4, len: 4, pattern: 2, row: 1, mute: true }, { t: 4, len: 2, from: 2, pattern: 3, row: 2 }, { t: 2, len: 6, channel: 4, row: 3 }, { t: 0, len: 8, channel: 5, row: 4 }], inserts: [{ name: 'Master' }, { name: 'Drums', vol: 6400, pan: -3200 }], markers: [{ t: 0, name: 'Intro' }, { t: 4, name: 'Drop' }], tracks: ['Beat', '', 'Keys'] };

test('what stands in the file is read: old and new versions, both kinds of letters, every length of block', () => {
  for (const o of [{}, { old: true, version: '10.0.9', top: 198 }, { version: '12.9.1.123', top: 198 }, { version: '21.2.3.4004', size: 60 }, { version: '24.1.1.4234', size: 80 }]) {
    const f = readFlp(flp({ ...BEAT, ...(o.old ? { bpm: 142 } : {}), ...o }).buffer); assert.equal(f.bpm, o.old ? 142 : 142.5); assert.equal(f.title, 'Night drive'); assert.equal(f.version, o.version || '20.8.3.2304'); assert.deepEqual(f.channels.map(c => c.name), BEAT.channels.map(c => c.name)); assert.equal(f.channels[3].color, '#cc6633'); assert.equal(f.channels[3].pan, 0.5); assert.equal(f.channels[1].vol, 0.5); assert.equal(f.channels[0].insert, 1); assert.equal(f.channels[5].kind, 'automation');
    assert.deepEqual(f.patterns.map(q => [q.name, q.notes.length]), [['Drums', 6], ['Bass', 3], ['Chords', 3], ['', 4]]); assert.deepEqual(f.patterns[0].notes[4], { t: 1, l: 0, n: 60, v: 0.5, p: -0.5, channel: 1, slide: false, color: 0, fine: 0 }); assert.equal(f.patterns[1].notes[1].slide, true); assert.equal(f.patterns[1].notes[2].fine, 0.5);
    assert.deepEqual(f.blocks.map(b => [b.t, b.len, b.row, b.pattern ?? `c${b.channel}`, b.from, b.mute]).sort(), BEAT.blocks.map(b => [b.t, b.len, b.row, b.pattern ?? `c${b.channel}`, b.from || 0, Boolean(b.mute)]).sort()); assert.equal(f.blocks.find(b => b.row === 2).track, 'Keys'); assert.deepEqual(f.markers.map(m => [m.t, m.name]), [[0, 'Intro'], [4, 'Drop']]); assert.deepEqual(f.inserts.map(i => [i.name, i.vol, i.pan]), [['Master', 1, 0], ['Drums', 0.5, -0.5]]); assert.equal(f.cut, false); assert.deepEqual([...f.unknown.keys()].sort(), [172, 230]);
  }
});
test('it becomes a song: every note at its place, a kit of the drums, the slide as a line, the sections', () => {
  const { project: p, rows, audio } = open(BEAT); whole(p); assert.equal(p.title, 'Night drive'); assert.equal(p.bpm, 142.5); assert.deepEqual(p.sections.map(s => [s.name, s.t, s.len]), [['Intro', 0, 4], ['Drop', 4, 4]]); const by = n => p.tracks.find(t => t.name === n), kit = by('Drums'); assert.deepEqual(kit.rows, ['Kick', 'Clap']); assert.equal(p.tracks.length, 3); assert.equal(by('FLEX: Soft piano').color, '#cc6633'); assert.equal(by('FLEX: Soft piano').pan, 0.5);
  const at = t => sounding(p, t.id).map(h => [h.t, h.row ?? h.n]); assert.deepEqual(at(kit).filter(([, r]) => !r).map(x => x[0]), [0, 1, 2, 3]); const bass = sounding(p, by('808').id); assert.deepEqual(bass.map(h => [h.t, h.n]), [[0, 33], [2, 36.5]]); assert.deepEqual(bass[0].m.s.p.at(-1).slice(0, 2), [1.5, 12]); const clap = M.index(p).pats.get('flp.1.' + kit.id).notes.find(n => n.x && n.t === 1); assert.equal(clap.v, 0.5); assert.equal(clap.p, -0.5);
  assert.deepEqual(audio, [{ channel: 4, name: 'Vox', file: 'vox.wav', path: 'vox.wav', at: [{ t: 2, len: 6, from: 0, mute: false }] }]); assert.ok(rows.some(r => r.state === 'other' && r.name === 'Kick' && /instead of 808 Kick.wav/.test(r.text))); { const r = rows.find(r => r.name === 'Pattern 4'), q = p.patterns.filter(q => r.loops.includes(q.id)); assert.equal(q.length, 1); assert.equal(q[0].notes.length, 4); assert.ok(!p.clips.some(c => r.loops.includes(c.p)), 'it lies ready and does not play'); } assert.ok(rows.some(r => r.name === 'Automation')); const kinds = n => sounds.get(by(n).sound).kind; assert.ok(['808', 'bass', 'sub'].includes(kinds('808'))); assert.equal(sounds.get(kit.sounds[0]).kind, 'kick'); assert.equal(sounds.get(kit.sounds[1]).kind, 'clap'); assert.ok(['piano', 'keys'].includes(kinds('FLEX: Soft piano')));
});
test('without a playlist the patterns stand one after the other; an empty project opens; a beat of three', () => {
  const a = open({ ...BEAT, blocks: [] }); whole(a.project); assert.equal(a.project.length, 16); assert.equal(compile(a.project).notes.length, 6 + 2 + 3 + 4); const none = open({}); whole(none.project); assert.equal(none.project.clips.length, 0);
});
test('its own samples: a channel whose file came along plays it', () => {
  const kick = sounds.library().find(s => s.kind === 'kick'), { rows } = open(BEAT, { own: new Map([[0, kick]]) }); assert.equal(rows.find(r => r.name === 'Kick').state, 'same');
});
test('a score file: notes for an instrument', () => { const s = scoreOf(readFlp(flp({ score: true, patterns: [{ id: 1, notes: BEAT.patterns[1].notes }] }).buffer)); assert.equal(s.notes.length, 2); assert.equal(s.slides, 1); });
test('damaged and foreign files: a clear word or what could be saved, never a hang or a song the page cannot open', () => {
  for (const x of [new ArrayBuffer(0), new TextEncoder().encode('RIFF....WAVEfmt and so on and on').buffer, flp(BEAT).slice(0, 14).buffer]) assert.throws(() => readFlp(x), NoProject); const half = open({ ...BEAT, end: false }); whole(half.project); assert.ok(half.rows.some(r => /breaks off/.test(r.text)));
  const good = flp(BEAT); let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n; let opened = 0; for (let k = 0; k < 1500; k++) { const b = good.slice(); for (let j = 0; j <= rnd(12); j++) b[22 + rnd(b.length - 22)] = rnd(256); let f; try { f = readFlp(b.buffer); } catch (e) { assert.ok(e instanceof NoProject, e.stack); continue; } try { whole(songOf(f, { find: (t, o) => find(t, { ...o, limit: 1 }), put: sounds.put, week: 'otestflp' }).project); opened++; } catch (e) { assert.fail(`${k}: ${e.stack}`); } } assert.ok(opened > 1400, `${opened}`);
});
test('files out of a ZIP: stored and deflated', async () => {
  const data = new TextEncoder().encode('kick kick kick kick kick'), l = unzip(zip([{ name: 'a/Kick.wav', data }, { name: 'b.flp', data: flp(BEAT) }]).buffer); assert.deepEqual(l.map(f => f.name), ['a/Kick.wav', 'b.flp']); assert.deepEqual(await l[0].bytes(), data); assert.equal(readFlp(await l[1].bytes()).title, 'Night drive');
  const z = zip([{ name: 'x', data }]), packed = deflateRawSync(data), v = new DataView(z.buffer), le = (n, k) => Array.from({ length: k }, (_, i) => n >>> 8 * i & 255), head = z.slice(0, 31), dir = z.slice(31 + data.length, z.length - 22), tail = z.slice(z.length - 22); head.set(le(8, 2), 8); head.set(le(packed.length, 4), 18); dir.set(le(8, 2), 10); dir.set(le(packed.length, 4), 20); tail.set(le(31 + packed.length, 4), 16); assert.ok(v); assert.deepEqual(await unzip(Uint8Array.from([...head, ...packed, ...dir, ...tail]).buffer)[0].bytes(), data); assert.throws(() => unzip(data.buffer), /damaged/);
});
test('written to MIDI and read again: the same notes', () => {
  for (const p of [open({ ...BEAT, patterns: BEAT.patterns.map(q => ({ ...q, notes: q.notes.filter(n => !n.slide).map(n => ({ ...n, fine: 120 })) })) }).project, M.prepare(JSON.parse(readFileSync(new URL('../../songs/w01.json', import.meta.url))))]) {
    const key = l => l.map(([t, n]) => `${(Math.round(t * 48) / 48).toFixed(3)} ${n}`).sort(), back = readMidi(midiFile(p).buffer), heard = compile(p).notes; assert.equal(back.bpm.toFixed(2), p.bpm.toFixed(2)); for (const t of p.tracks.filter(t => t.kind === 'notes' && t.voices.every(v => v.layers.length === 1 && !v.layers[0].dt && !v.layers[0].dn && !v.layers[0].c))) { const part = back.parts.find(x => x.name === t.name), own = heard.filter(n => n.track === t.id && (n.note.v ?? 1) > 0.05); if (!own.length) continue; const a = new Set(key(own.map(n => [n.t, Math.round(n.n)]))), b = new Set(key(part.notes.map(n => [n.t, n.n]))); assert.deepEqual([...b].filter(x => !a.has(x)), [], t.name); assert.ok(b.size >= a.size * 0.98, `${t.name}: ${b.size} of ${a.size}`); }
  }
});
test('clicked steps, a drum machine on the keys, several playlists', () => {
  const o = { channels: [{ id: 0, name: 'Hat' }, { id: 1, name: 'FPC', plugin: 'FPC', kind: 2 }], patterns: [{ id: 1, notes: [36, 38, 42, 42].map((n, t) => ({ t, l: 0.2, n, ch: 1 })), steps: { 0: [0, 2, 4, 62] } }], blocks: [{ t: 0, len: 16, pattern: 1, row: 0 }] }, { project: p } = open(o); whole(p); assert.deepEqual(p.tracks[0].rows, ['Hat', 'FPC: Kick', 'FPC: Snare', 'FPC: Hat']); const at = r => sounding(p, p.tracks[0].id).filter(h => h.row === r).map(h => h.t); assert.deepEqual(at(0), [0, 0.5, 1, 15.5]); assert.deepEqual([at(1), at(2), at(3)], [[0], [1], [2, 3]]); assert.ok(p.patterns[0].notes.every(n => n.n === 60));
  const a = flp(o), empty = [233, 0], b = Uint8Array.from([...a, ...empty]); b.set([(b.length - 22) & 255, (b.length - 22) >> 8], 18); assert.equal(readFlp(b.buffer).blocks.length, 1);
});
test('which effect sat where is told channel by channel, by the names in the file', () => {
  for (const how of [{}, { version: '9.0.4', old: true }]) { const { rows } = open({ ...BEAT, ...how, inserts: [{ name: 'Master', effects: ['Fruity Limiter'] }, { name: 'Drums', effects: ['Fruity Parametric EQ 2', ['Fruity Wrapper', 'OTT'], 'Fruity Wrapper'] }, { name: 'Echo', effects: ['Fruity Delay 3'] }] }), l = rows.filter(r => r.state === 'fx').map(r => [r.name, r.text]); assert.deepEqual(l, [['The whole song', 'Fruity Limiter'], ['Kick', 'Fruity Parametric EQ 2, OTT, a plugin of another maker'], ['Echo', 'Fruity Delay 3']]); assert.ok(rows.some(r => r.name === 'Kick' && r.state !== 'fx' && r.channel === 0), 'the names of the channels stay their own'); }
});
