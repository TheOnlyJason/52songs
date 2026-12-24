// node --test studio/test/files.test.mjs   the files a song can be taken away in: MIDI and zip, read back by a small strict reader
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import * as M from '../src/model.js';
import { compile, isPitched } from '../src/compile.js';
import { isCompound } from '../src/theory.js';
import { midiFile } from '../src/export/midi.js';
import { zip } from '../src/export/zip.js';

const dir = new URL('../songs/', import.meta.url), songs = Object.fromEntries(fs.readdirSync(dir).filter(f => /^w\d+\.json$/.test(f)).map(f => [f.slice(1, 3), JSON.parse(fs.readFileSync(new URL(f, dir)))]));
const freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };
const utf8 = b => new TextDecoder('utf-8', { fatal: true }).decode(b);

/** MIDI file -> its tracks; fails on anything a workstation could stumble over */
function read(file) {
  assert.ok(file instanceof Uint8Array); const v = new DataView(file.buffer, file.byteOffset, file.length), id = at => utf8(file.subarray(at, at + 4));
  assert.equal(id(0), 'MThd'); assert.equal(v.getUint32(4), 6); assert.equal(v.getUint16(8), 1); assert.equal(v.getUint16(12), 480);
  const tracks = []; let at = 14;
  while (at < file.length) {
    assert.equal(id(at), 'MTrk'); const stop = at + 8 + v.getUint32(at + 4); at += 8; assert.ok(stop <= file.length);
    const varLen = () => { let n = 0, b, size = 0; do { b = file[at++]; n = n * 128 + (b & 127); assert.ok(++size <= 4); } while (b > 127); return n; };
    const x = { text: {}, control: [], program: [], notes: [], lyrics: [], markers: [], channels: new Set() }, on = new Map(); let t = 0;
    while (at < stop) {
      t += varLen(); const status = file[at++], kind = status >> 4, channel = status & 15; assert.ok(status > 127, 'every event has its status byte');
      if (status === 0xff) {
        const type = file[at++], size = varLen(), data = file.subarray(at, at += size);
        if (type === 0x2f) { assert.equal(at, stop, 'the end of the track is its last event'); x.end = t; }
        else if (type === 5) x.lyrics.push([t, utf8(data)]); else if (type === 6) x.markers.push([t, utf8(data)]);
        else { assert.equal(t, 0); assert.ok(!(type in x.text)); x.text[type] = type === 3 ? utf8(data) : [...data]; }
        continue;
      }
      const a = file[at++], b = kind === 12 ? 0 : file[at++]; assert.ok(a < 128 && b < 128); x.channels.add(channel);
      if (kind === 12) x.program.push(a); else if (kind === 11) x.control.push([a, b]);
      else if (kind === 9) { assert.ok(b > 0 && !on.has(a), `note ${a} at ${t} starts while it sounds`); on.set(a, x.notes[x.notes.push({ t, pitch: a, v: b, channel }) - 1]); }
      else { assert.equal(kind, 8); assert.ok(on.get(a)?.t < t, `note ${a} ends at ${t} without a beginning`); on.get(a).end = t; on.delete(a); }
    }
    assert.equal(at, stop); assert.equal(on.size, 0, 'no hanging notes'); assert.ok(x.end !== undefined); tracks.push(x);
  }
  assert.equal(tracks.length, v.getUint16(10)); assert.equal(new Set(tracks.map(x => x.end)).size, 1, 'all tracks end together');
  return { song: tracks[0], tracks: tracks.slice(1) };
}
const written = p => read(midiFile(freeze(p)));
const named = (p, name) => written(p).tracks.find(x => x.text[3] === name);

const same = (a, b) => Buffer.from(a).equals(b);

/** The file holds the notes that sound in the song, track by track, and nothing else. */
function sameNotes(p, midi = midiFile(freeze(p))) {
  const file = read(midi), tick = beats => Math.round(beats * (isCompound(p) ? 1.5 : 1) * 480), solo = p.tracks.some(t => t.solo), all = Map.groupBy(compile(p).notes, n => n.track);
  const sounding = p.tracks.filter(t => !t.mute && (!solo || t.solo) && all.has(t.id)); assert.deepEqual(file.tracks.map(x => x.text[3]), sounding.map(t => t.name));
  const next = new Map();   // note -> when the next one of its pitch and channel starts
  for (const ns of Map.groupBy(file.tracks.flatMap(x => x.notes), n => n.channel * 128 + n.pitch).values()) ns.sort((a, b) => b.t - a.t).forEach((n, i) => next.set(n, !i ? Infinity : ns[i - 1].t > n.t ? ns[i - 1].t : next.get(ns[i - 1])));
  sounding.forEach((t, i) => {
    const x = file.tracks[i], notes = all.get(t.id), row = n => M.rowOf(t, n.note); assert.equal(x.channels.size, 1); assert.equal(x.channels.has(9), t.kind === 'drums'); assert.deepEqual(x.control.map(c => c[0]), [7]);
    if (t.kind === 'drums') {   // each row has its drum: one that sounds at every hit of the row
      const at = Map.groupBy(x.notes, n => n.t), hits = Map.groupBy(notes, n => tick(n.t)), drums = n => (at.get(tick(n.t)) || []).map(m => m.pitch);
      const drum = new Map([...Map.groupBy(notes, row)].map(([r, ns]) => [r, ns.map(drums).reduce((a, b) => a.filter(d => b.includes(d)))])); for (const [r, d] of drum) assert.ok(d.length, `${t.name}: ${t.rows[r]}`);
      for (const n of x.notes) { assert.ok(hits.get(n.t)?.some(m => drum.get(row(m)).includes(n.pitch)), `${t.name}: ${n.pitch} at ${n.t} is not in the song`); assert.ok(n.end <= next.get(n)); }
      assert.deepEqual(x.program, []); return;
    }
    if (notes.some(n => t.voices[n.note.x || 0].layers[0].c?.some(c => c.a.dn))) { const at = new Set(x.notes.map(n => n.t)); for (const n of notes) assert.ok(at.has(tick(n.t)), `${t.name} at ${n.t}`); return; }   // glides: tested below
    const bare = n => !t.voices[n.note.x || 0].layers.some(isPitched), tuned = new Set(notes.filter(n => !bare(n)).map(n => tick(n.t))), want = new Map();
    for (const n of notes) if (!bare(n) || !tuned.has(tick(n.t))) { const k = `${tick(n.t)} ${Math.min(Math.max(Math.round(n.n), 0), 127)}`; want.set(k, Math.max(want.get(k) || 0, tick(n.t + n.note.l), tick(n.t) + 1)); }   // the pick attack of a chord is no note
    assert.equal(x.notes.length, want.size, t.name); assert.equal(x.program.length, 1);
    for (const n of x.notes) { const end = want.get(`${n.t} ${n.pitch}`); assert.ok(end, `${t.name}: ${n.pitch} at ${n.t} is not in the song`); assert.equal(n.end, Math.min(end, next.get(n)), `${t.name}: length of ${n.pitch} at ${n.t}`); }
  });
  return { ...file, tick };
}

for (const w of Object.keys(songs)) {
  const p = freeze(M.prepare(songs[w]));
  test(`week ${w}: the MIDI file has the notes and syllables of the song, its tempo, bars and sections`, () => {
    const { song, tracks, tick } = sameNotes(p), [, over, under] = /(\d+)\/(\d+)/.exec(p.meter).map(Number), bar = 480 * 4 * over / under, [a, b, c] = song.text[0x51], notes = compile(p).notes;
    assert.equal(song.text[3], p.title); assert.deepEqual(song.text[0x58].slice(0, 2), [over, Math.log2(under)]); assert.equal(bar, tick(p.bar)); assert.equal(song.end % bar, 0); assert.ok(song.end >= tick(p.length));
    assert.ok(Math.abs(6e7 / (a * 65536 + b * 256 + c) / (tick(1) / 480) - p.bpm) < 0.001); assert.deepEqual(song.markers, p.sections.map(s => [tick(s.t), s.name]));
    for (const x of tracks) { const t = p.tracks.find(t => t.name === x.text[3]), sung = notes.filter(n => n.track === t.id && n.note.w && n.note.w !== '~'); assert.deepEqual(x.lyrics, sung.map(({ t, note: { w } }) => [tick(t), w.endsWith('-') ? w.slice(0, -1) : `${w} `])); }
    const v = tracks.flatMap(x => x.notes.map(n => n.v)), mean = v.reduce((x, y) => x + y) / v.length; assert.ok(mean > 70 && mean < 110, `mean velocity ${mean}`);
  });
}
for (const w of ['01', '12']) {   // one song in 4/4 and one in 6/8
  const p = freeze(M.prepare(songs[w])), tunes = p.tracks.filter(t => t.kind === 'notes'), kits = p.tracks.filter(t => t.kind === 'drums'), some = k => p.clips.filter((_, i) => i % k === 0).map(c => c.id);
  test(`week ${w}: edits arrive in the MIDI file`, () => {
    const own = M.uniqueClips(p, some(8)), loops = own.patterns.filter(q => q.notes.length).slice(0, 12), track = (q, i, patch) => M.setTrack(q, tunes[i].id, patch), plain = midiFile(p);
    for (const q of [M.moveClips(p, some(5), 1.37), track(M.transposeClips(p, some(3), 5), 0, { tr: -7 }), track(M.transposeClips(p, some(2), 0.5), 1, { tr: 90 }), M.duplicateClips(p, some(4), 0.02)[0], M.setClips(p, some(3), { mute: true }), M.setSong(p, { bpm: 97.3 }),
      M.setTrack(track(p, 1, { mute: true }), kits[0].id, { mute: true }), M.setTrack(track(p, 0, { solo: true }), kits[0].id, { solo: true }), track(track(p, 0, { solo: true, mute: true }), 1, { solo: true }), M.repeatSection(p, 2), M.moveSection(p, 2, 1), M.removeSection(p, 1),
      loops.reduce((q, l, i) => M.moveNotes(q, l.id, l.notes.map(n => n.i), 0.1 * i, i % 5), own)]) { const file = midiFile(freeze(q)); assert.ok(!same(file, plain)); sameNotes(q, file); }
    for (const q of [M.splitClips(p, p.clips.map(c => c.id), p.length / 2 + 0.3)[0], M.duplicateClips(p, some(4), 0)[0]]) assert.ok(same(midiFile(freeze(q)), plain), 'cutting blocks and doubling them in place change nothing');
    assert.deepEqual(written({ ...p, tracks: p.tracks.map(t => ({ ...t, mute: true })) }).tracks, []);
  });
  test(`week ${w}: a softer block is softer, a track's volume is its controller`, () => {
    const c = M.index(p).lanes.get(tunes[0].id)[0], at = new Set(compile(p).notes.filter(n => n.clip === c.id).map(n => Math.round(n.t * (isCompound(p) ? 1.5 : 1) * 480))), level = q => named(q, tunes[0].name).notes.filter(n => at.has(n.t)).map(n => n.v);
    const a = level(p), b = level(M.setClips(p, c.id, { g: 0.25 })); assert.ok(a.length); a.forEach((v, i) => assert.ok(Math.abs(b[i] - v / 2) <= 1, `${v} -> ${b[i]}`));
    assert.deepEqual([undefined, 0.25, 1.6].map(vol => named(M.setTrack(p, tunes[0].id, { vol }), tunes[0].name).control[0][1]), [100, 50, 126]);
    for (const change of [x => M.setClips(p, some(3), x), x => M.setTrack(p, tunes[0].id, x)]) assert.ok(same(midiFile(change({ g: 0, vol: 0 })), midiFile(change({ mute: true }))), 'level 0 is as good as muted');
  });
}

/** a small song. tracks: [name, role, sound or names of drum rows, notes, more]; a kit without notes hits each row once */
const small = (tracks, more) => M.prepare({
  format: 1, week: '99', title: 'Grüße', bpm: 120, key: 'E minor', meter: '4/4', bar: 4, length: 8, sections: [{ name: 'Anfang', t: 0, len: 4 }, { name: 'Schluß', t: 4, len: 4 }], master: [], samples: {}, scale: {},
  tracks: tracks.map(([name, role, sound, , extra], i) => ({ id: `t${i}`, name, role, fx: [], ...(Array.isArray(sound) ? { kind: 'drums', rows: sound } : { kind: 'notes' }), voices: [sound].flat().map((y, row) => ({ len: 1, layers: [{ y: Array.isArray(sound) ? '*thing' : y, m: 'x', amp: 0.4, a: {} }], ...(Array.isArray(sound) && { row }) })), ...extra })),
  patterns: tracks.map(([, , sound, notes], i) => ({ id: `p${i}`, track: `t${i}`, name: '', len: 8, notes: notes || (Array.isArray(sound) ? sound.map((_, x) => ({ t: x / 8, n: 60, l: 0.1, x })) : [{ t: 0, n: 60, l: 1 }]) })),
  clips: tracks.map((_, i) => ({ id: `c${i}`, p: `p${i}`, t: 0, len: 8 })), ...more });

test('notes of one pitch never overlap, doubled ones become one, silent ones are left out, odd pitches are rounded', () => {
  const x = named(small([['Tune', 'lead', 'saw', [{ t: 0, n: 60, l: 2 }, { t: 1, n: 60, l: 1, v: 0.25 }, { t: 1, n: 67, l: 1 }, { t: 2, n: 60.4, l: 0 }, { t: 3, n: 64, l: 0.5, v: 0.25 }, { t: 3, n: 64, l: 1, v: 2 }, { t: 5, n: 61.5, l: 1, v: 0 }, { t: 6, n: 200, l: 1 }, { t: 7, n: -9, l: 4 }]]]), 'Tune');
  assert.deepEqual(x.notes.map(n => [n.t, n.end, n.pitch, n.v]), [[0, 480, 60, 90], [480, 960, 60, 45], [480, 960, 67, 90], [960, 961, 60, 90], [1440, 1920, 64, 127], [2880, 3360, 127, 90], [3360, 5280, 0, 90]].sort((a, b) => a[0] - b[0] || a[2] - b[2]));
});
test('90 is the usual level of a sound, others make room for what is more than twice as loud; a bare sample that starts with a chord is its attack, alone it is a note', () => {
  const layer = (y, amp, c) => ({ y, m: 'x', amp, a: {}, c }), voices = [[layer('dsaw', 0.2)], [layer('dsaw', 0.3), layer('*pick', 0.5)], [layer('*pick', 0.25)], [layer('dsaw', 0, [{ dt: 0.1, a: { amp: 0.2 } }])]].map(layers => ({ len: 1, layers }));
  const song = (...notes) => named(small([['Guitars', 'chords', 'dsaw', notes.map(([t, x, v, w], i) => ({ t, x, v, w, n: 60 + i, l: 1 })), { voices }]]), 'Guitars'), x = song([0, 0], [0, 2, 1, 'hey'], [1, 1], [2, 2], [3, 0, 0.25], [4, 3]);
  assert.deepEqual(x.notes.map(n => [n.pitch, n.v]), [[60, 90], [62, 110], [63, 90], [64, 45], [65, 90]]); assert.deepEqual(x.lyrics, [[0, 'hey ']]);   // the last one starts at level 0 and comes up later
  assert.deepEqual(song([0, 0], [1, 0, 0.5], [2, 1, 2], [3, 0, 4.5]).notes.map(n => n.v), [60, 42, 104, 127]);
});
test('a note that glides becomes the notes it arrives at', () => {
  const sung = (l, slide, ...c) => named(small([['Voice', 'vocal', 'saw', [{ t: 0, n: 60, l, w: 'oh' }], { voices: [{ len: 4, layers: [{ y: 'saw', m: 's', amp: 0.4, a: { note_slide: slide }, c: c.map(([dt, dn, own, amp]) => ({ dt, a: { dn, ...(own !== undefined && { note_slide: own }), ...(amp && { amp }) } })) }] }] }]]), 'Voice');
  const line = sung(4, 0.1, [1, 4], [2, 4.2], [3, -1], [3.9, 12]); assert.deepEqual(line.notes.map(n => [n.t, n.end, n.pitch]), [[0, 480, 60], [480, 1440, 64], [1440, 1920, 59]]); assert.deepEqual(line.lyrics, [[0, 'oh ']]);   // the last slide has no time to arrive
  assert.deepEqual(sung(1.5, 0.1, [1, 4], [2, 5]).notes.map(n => [n.t, n.end, n.pitch]), [[0, 480, 60], [480, 720, 64]]);   // shortened
  assert.deepEqual(sung(4, 0.1, [1, 0], [2, 0, 0, 0.9]).notes.map(n => [n.t, n.end, n.pitch]), [[0, 960, 60], [960, 1920, 60]]);   // the same pitch is the same note, unless it is struck again
  for (const [pitch, ...how] of [[62, 1, 0.05, [0, 2]], [60, 4, 0, [0, -3], [0, -0.05, 0.8]], [60, 4, 3.5, [0, -12]], [60, 2, 0.2, [1.8, 2]]]) assert.deepEqual(sung(...how).notes.map(n => n.pitch), [pitch]);   // a scoop, a scoop with its own slide, a long fall, a lead-in to the next note
});
test('syllables: joined over hyphens, held ones left out, each once and none lost where blocks lie on top of each other', () => {
  const song = words => small([['Voice', 'vocal', 'saw', words.map(([w, t, n = 60 + t]) => ({ t, n, l: 1, w }))]]), lyrics = p => named(p, 'Voice').lyrics, p = song([['Mon-', 0], ['day,', 1], ['~', 2], ['grün', 3]]), want = [[0, 'Mon'], [480, 'day, '], [1440, 'grün ']];
  assert.deepEqual(lyrics(p), want); assert.deepEqual(lyrics(M.transposeClips(M.duplicateClips(p, 'c0', 0)[0], 'c0', 7)), want);
  const x = named(song([['~', 0, 60], ["I'm", 0, 60], ['count', 0, 60]]), 'Voice'); assert.equal(x.notes.length, 1); assert.deepEqual(x.lyrics, [[0, "I'm "], [0, 'count ']]);
});
test('sounds of General MIDI are chosen by name, role and synth', () => {
  const want = [['Lead vocal', 'vocal', 'dsaw', 85], ['Harmony', 'backing', 'saw', 52], ['Hum', 'vocal', 'beep', 53], ['Bass', 'bass', 'tri', 38], ['Bass guitar', 'bass', 'saw', 33], ['Sub', 'bass', 'beep', 39], ['Upright', 'bass', 'pluck', 32], ['Guitars', 'chords', 'dsaw', 30], ['Nylon guitar', 'chords', 'pluck', 24], ['Piano', 'chords', 'piano', 0],
    ['E-piano', 'chords', 'fm', 4], ['Organ', 'chords', 'tri', 16], ['Strings', 'pad', 'saw', 48], ['Soft pad', 'pad', 'hollow', 89], ['Synth chords', 'chords', 'supersaw', 90], ['Music box', 'keys', 'pretty_bell', 10], ['Arps', 'keys', 'chiplead', 80]];
  assert.deepEqual(written(small(want.map(x => x.slice(0, 3)))).tracks.map(x => [x.text[3], x.program[0]]), want.map(x => [x[0], x[3]]));
});
test('drum rows get their General MIDI drums, two rows of a kit never the same if there is a second choice', () => {
  const want = { Kick: 36, Snare: 38, 'Ghost snare': 40, 'Closed hat': 42, 'Hat open': 46, Crash: 49, 'Crash 2': 57, Ride: 51, 'High tom': 50, 'Mid tom': 47, 'Low tom': 45, 'Floor tom': 43, 'Side stick': 37, Clap: 39, Shaker: 70, Tambourine: 54, Conga: 63, 'Tabla na': 62, 'Tabla ghe': 64, Cowbell: 56, 'Tape stop': 79, 'Tape start': 78 };
  const kit = rows => written(small([['Kit', 'drums', rows]])).tracks[0].notes.map(n => n.pitch); assert.deepEqual(kit(Object.keys(want)), Object.values(want));
  for (const [name, drum] of Object.entries({ 808: 36, '808 snare': 38, '808 open hat': 46, '808 cowbell': 56, 'Low conga': 64, 'Amen break': 70 })) assert.deepEqual(kit([name]), [drum], name);
  const bells = ['Dull bell', 'Chime', 'Triangle', 'Pretty bell', 'Coin', 'Glass', 'Hand bell', 'Ding']; assert.equal(new Set(kit(bells)).size, bells.length);
  const all = written(small([['Kit', 'drums', ['Kick', 'Snare']], ['More', 'perc', ['Snare', 'Shaker']]])).tracks; assert.deepEqual(all.map(x => [...x.channels]), [[9], [9]]);
});
test('one channel for each tune, never the tenth; more than 15 share, those with the same sound first', () => {
  const band = n => Array.from({ length: n }, (_, i) => [`Tune ${i}`, i % 2 ? 'bass' : 'lead', i % 3 ? 'saw' : 'tri']), use = n => written(small(band(n))).tracks.map(x => [...x.channels][0]);
  assert.deepEqual(use(15), [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15]); const c = use(20); assert.ok(!c.includes(9)); assert.equal(new Set(c).size, 15);
  const sounds = new Map(); written(small(band(20))).tracks.forEach((x, i) => sounds.set(c[i], (sounds.get(c[i]) || new Set()).add(x.program[0]))); assert.ok([...sounds.values()].every(s => s.size === 1));
  assert.deepEqual(written(M.setTrack(small(band(4)), 't1', { mute: true })).tracks.map(x => [...x.channels][0]), [0, 2, 3]);   // muting a track does not move the others
});
test('tempo, bars and key signature in other metres and modes', () => {
  const song = more => { const { song: { text, markers } } = written(small([['Tune', 'lead', 'saw']], more)); return { bpm: Math.round(6e7 / (text[0x51][0] * 65536 + text[0x51][1] * 256 + text[0x51][2])), bar: [text[0x58][0], 2 ** text[0x58][1]], second: markers[1][0] }; };
  assert.deepEqual(song({ meter: '6/8 (bar = 2 beats)', bar: 2, bpm: 52 }), { bpm: 78, bar: [6, 8], second: 2880 }); assert.deepEqual(song({ meter: '12/8 (bar = 4 beats)', bpm: 66 }), { bpm: 99, bar: [12, 8], second: 2880 });
  assert.deepEqual(song({ meter: '3/4 (bar = 3 beats)', bar: 3 }), { bpm: 120, bar: [3, 4], second: 1920 }); assert.deepEqual(song({ meter: '7/8 (bar = 3.5 beats)', bar: 3.5 }), { bpm: 120, bar: [7, 8], second: 1920 });
  const keys = { 'C major': [0, 0], 'A minor': [0, 1], 'E major': [4, 0], 'F# minor': [3, 1], 'B major': [5, 0], 'F# major': [6, 0], 'Gb major': [250, 0], 'F major': [255, 0], 'Db major': [251, 0], 'Eb minor': [250, 1], 'C minor': [253, 1], 'F# harmonic minor': [3, 1], 'E dorian': [1, 1], 'D mixolydian': [2, 0], 'F lydian': [255, 0], 'E phrygian': [1, 1] };
  for (const [key, bytes] of Object.entries(keys)) assert.deepEqual(written(small([['Tune', 'lead', 'saw']], { key })).song.text[0x59], bytes, key);
});

/** zip archive -> [{name, data}], read from the list of contents at its end */
function unpacked(z) {
  const v = new DataView(z.buffer, z.byteOffset, z.length), end = z.length - 22, out = []; assert.equal(v.getUint32(end, true), 0x06054b50);
  let at = v.getUint32(end + 16, true), used = 0; assert.equal(at + v.getUint32(end + 12, true), end); assert.equal(v.getUint16(end + 8, true), v.getUint16(end + 10, true));
  for (let i = v.getUint16(end + 10, true); i; i--) {
    assert.equal(v.getUint32(at, true), 0x02014b50); const from = v.getUint32(at + 42, true), size = v.getUint32(at + 20, true), n = v.getUint16(at + 28, true), data = z.subarray(from + 30 + n, from + 30 + n + size);
    assert.equal(from, used); assert.equal(v.getUint32(from, true), 0x04034b50); assert.deepEqual(z.subarray(from + 4, from + 30 + n), Uint8Array.from([...z.subarray(at + 6, at + 32), ...z.subarray(at + 46, at + 46 + n)]), 'both headers say the same');
    assert.equal(v.getUint16(at + 8, true), 0x800); assert.equal(v.getUint16(at + 10, true), 0); assert.equal(v.getUint32(at + 24, true), size); assert.equal(v.getUint32(at + 16, true), zlib.crc32(data));
    const date = v.getUint16(at + 14, true), time = v.getUint16(at + 12, true), made = new Date(1980 + (date >> 9), (date >> 5 & 15) - 1, date & 31, time >> 11, time >> 5 & 63, (time & 31) * 2); assert.ok(Math.abs(made - Date.now()) < 6e4, `${made}`);
    out.push({ name: utf8(z.subarray(at + 46, at + 46 + n)), data }); used += 30 + n + size; at += 46 + n;
  }
  assert.equal(at, end); return out;
}
const files = [{ name: 'Grüße aus Köln – 1.txt', data: 'Tschüß 🎹\n' }, { name: 'empty', data: '' }, { name: 'noise.bin', data: Uint8Array.from({ length: 300_000 }, (_, i) => i * 7919 >>> 5) }, { name: 'song.mid', data: midiFile(small([['Tune', 'lead', 'saw']])) }];
test('zip holds every file as it was given', () => {
  const back = unpacked(zip(files)); assert.deepEqual(back.map(f => f.name), files.map(f => f.name)); back.forEach((f, i) => assert.ok(Buffer.from(files[i].data).equals(f.data))); assert.deepEqual(unpacked(zip([])), []);
});
test('unzip opens it and finds the names and contents', { skip: spawnSync('unzip', ['-v']).error && 'unzip is not installed' }, () => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'zip-')), run = (...args) => spawnSync('unzip', args, { cwd: at, encoding: 'utf8', env: { ...process.env, LC_ALL: 'C.UTF-8' } });
  try {
    fs.writeFileSync(path.join(at, 'a.zip'), zip(files)); const r = run('-t', 'a.zip'); assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /No errors detected/); assert.equal(run('-q', 'a.zip', '-d', 'out').status, 0);
    assert.deepEqual(fs.readdirSync(path.join(at, 'out')).sort(), files.map(f => f.name).sort()); for (const f of files) assert.ok(same(f.data, fs.readFileSync(path.join(at, 'out', f.name))), f.name);
  } finally { fs.rmSync(at, { recursive: true }); }
});
