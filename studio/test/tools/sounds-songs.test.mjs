import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import { compile } from '../../src/compile.js';
import { without } from '../../src/players/feel.js';
import { build } from '../../src/rack/styles.js';
import { addEffect, effectNamed, setSend, setStrip } from '../../src/mixer/effects.js';
import * as S from '../../src/sounds/index.js';
import * as B from '../../src/sounds/bag.js';
import { find } from '../../src/sounds/find.js';
import { keepSongs } from '../../src/sounds/library.js';
import { asSound } from '../../src/sounds/shelf.js';
import { rowSettings, setRow } from '../../src/rack/steps.js';
import { hearLoop } from '../../src/loop/ear.js';
import { lasts, target } from '../../src/loop/follow.js';
import { RATE, chordLoop } from './loop-sounds.mjs';
import { setChannel } from '../../src/mixer/effects.js';
import { setKnob } from '../../src/sounds/shape.js';

const file = p => JSON.parse(fs.readFileSync(new URL(p, import.meta.url))); S.load(file('../../src/sounds/library.json'));
const weeks = ['01', '12'].map(w => M.prepare(file(`../../songs/w${w}.json`))), track = (p, id) => M.index(p).tracks.get(id), ok = p => { M.checked(JSON.parse(JSON.stringify(M.pack(p)))); compile(p); return p; };
const trap = build({ style: 'trap', turn: 0, bpm: 142, key: 'C minor', meter: '4/4', title: 'My Trap song', week: 'otrap001' }), house = build({ style: 'house', turn: 0, bpm: 124, key: 'A minor', meter: '4/4', title: 'My House song', week: 'ohouse01' });
const lead = trap.tracks.find(t => t.role === 'lead').id, kit = trap.tracks.find(t => t.kind === 'drums').id;
const made = (() => { let p = setKnob(trap, lead, 'bright', 0.4); [p] = addEffect(p, lead, effectNamed('delay')); p = setStrip(p, lead, { hp: 200, b: [3000, 2, 1] }); return setSend(p, lead, 0.3); })();
const secs = (p, id) => { const n = compile(without(p)).notes.find(n => n.track === id && n.layers.length); return n.layers.map(la => [la.def, ...['attack', 'decay', 'sustain', 'release', 'cutoff', 'amp'].map(k => Math.round((la.a[k] ?? -1) * 1000) / 1000)]); };

test('an instrument comes along as it was, at another tempo and in another key', () => {
  const piece = JSON.parse(JSON.stringify(B.pieceOf(made, lead))); let [q, id] = B.bring(house, piece), pat; const a = track(made, lead), b = track(q, id); for (const k of ['strip', 'rack', 'send', 'vol', 'pan']) assert.deepEqual(b[k], a[k], k); assert.equal(b.sound, a.sound);
  const one = (p, t) => { let r = { ...p, clips: [] }, k; [r, k] = M.addPattern(r, t, 4, 'one'); return M.addClip(M.setNotes(r, k, [{ t: 0, n: 64, l: p.bpm / 100, i: 0 }]), k, 0)[0]; }; const x = secs(one(made, lead), lead), y = secs(one(q, id), id); assert.deepEqual(y.map(l => l[0]), x.map(l => l[0])); y.forEach((l, i) => l.forEach((v, k) => k && assert.ok(Math.abs(v - x[i][k]) < 0.004, `${v} ${x[i][k]}`))); ok(q);
});
test('every instrument of every song fits into every other: as a new one, on one that is there, only its settings', () => {
  const all = [...weeks, made, house]; for (const a of all) for (const b of all) if (a !== b) for (const t of a.tracks) {
    const piece = B.pieceOf(a, t.id); if (!piece) continue; const [q, id] = B.bring(b, piece); ok(q); assert.ok(track(q, id).voices.length === t.voices.length); const there = b.tracks.find(k => k.kind === t.kind && k.role === t.role); if (!there) continue; const count = p => p.patterns.filter(k => k.track === there.id).reduce((n, k) => n + k.notes.length, 0);
    const w = ok((t.kind === 'drums' ? B.wearKit : B.wear)(b, there.id, piece)); assert.equal(count(w), count(b), `${a.title} ${t.name} on ${b.title} ${there.name}`); ok(B.settings(b, there.id, piece));
  }
});
test('a kit under another beat: each hit goes to the drum of its kind', () => {
  const at = house.tracks.find(t => t.kind === 'drums'), q = B.wearKit(house, at.id, B.pieceOf(trap, kit)), t = track(q, at.id), kinds = (p, k) => compile(without(p)).notes.filter(n => n.track === at.id).map(n => `${n.t.toFixed(2)} ${/kick/i.test(k.rows[k.voices[n.note.x || 0].row]) ? 'kick' : ''}`).sort(); assert.deepEqual(t.rows.slice(0, track(trap, kit).rows.length), track(trap, kit).rows); assert.deepEqual(kinds(q, t), kinds(house, at));
});
test('its own part is in the key of this song', () => { const piece = B.pieceOf(made, lead), part = B.ownPart({ ...house, key: 'D minor' }, piece, 16); assert.ok(part.length); part.slice(0, piece.loops[0].notes.length).forEach((n, i) => assert.equal(n.n - piece.loops[0].notes[i].n, 2)); });
test('blocks go into another song and find their instruments; those it lacks come along', () => {
  const clips = made.clips.filter(c => c.t < 8), box = JSON.parse(JSON.stringify(B.parcel(made, clips))); let [q, ids, came] = B.unpackIn(house, box, 16); ok(q); assert.equal(ids.length, clips.length); const x = M.index(q); assert.equal(Math.min(...ids.map(i => x.clips.get(i).t)), 16); const n = l => l.reduce((a, c) => a + c.notes.length, 0); assert.equal(n(ids.map(i => x.pats.get(x.clips.get(i).p))), n(clips.map(c => M.index(made).pats.get(c.p))));
  const empty = M.emptySong({ bpm: 90, key: 'F major' }); [q, ids, came] = B.unpackIn(empty, box, 0); ok(q); assert.equal(came.length, new Set(clips.map(c => M.index(made).pats.get(c.p).track)).size); for (const w of weeks) ok(B.unpackIn(empty, B.parcel(w, w.clips.slice(0, 40)), 0)[0]);
});
test('a song like another one: its instruments, mixer, tempo and key, empty or with the beat', () => {
  for (const p of [...weeks, made]) for (const beat of [false, true]) { const q = ok(B.likeSong(p, { week: 'olike001', title: 'Like it', beat })); assert.equal(q.bpm, p.bpm); assert.equal(q.key, p.key); assert.deepEqual(q.tracks.map(t => [t.name, t.voices.length, t.strip, t.rack, t.send]), p.tracks.filter(t => t.kind !== 'audio').map(t => [t.name, t.voices.length, t.strip, t.rack, t.send])); assert.equal(q.clips.length > 0, beat); }
});
test('the original song is not touched', () => { const before = JSON.stringify(made); B.pieceOf(made, lead); B.parcel(made, made.clips); B.likeSong(made, { week: 'olike001', title: 'x', beat: true }); assert.equal(JSON.stringify(made), before); });

const sounding = (p, id) => compile(p).notes.filter(n => n.track === id).map(n => n.layers[0].a.note ?? n.n);
test('what counts is what was heard: instruments and blocks that were moved', () => {
  const up = M.setTrack(made, lead, { tr: 5 }), base = { ...house, key: made.key }, first = (p, id) => M.index(p).lanes.get(id)[0], paste = (a, b) => { const [q, ids] = B.unpackIn({ ...b, clips: [] }, B.parcel(a, [first(a, lead)]), 0), c = M.index(q).clips.get(ids[0]); return sounding(q, M.index(q).pats.get(c.p).track); }, heard = (p, id) => sounding({ ...p, clips: [{ ...first(p, id), t: 0 }] }, id);
  assert.deepEqual(paste(up, base), heard(up, lead)); const there = base.tracks.find(t => t.role === 'lead').id; assert.deepEqual(paste(made, M.setTrack(base, there, { tr: -7 })), heard(made, lead));
  const high = { ...made, clips: made.clips.map(c => ({ ...c, tr: 12 })) }, a = B.pieceOf(high, lead).loops[0].notes, b = B.pieceOf(made, lead).loops[0].notes; assert.deepEqual(a.map(n => n.n - 12), b.map(n => n.n));
});
test('slides stay when an instrument of another song takes over', () => { const low = trap.tracks.find(t => t.role === 'bass').id, glides = p => track(p, low).voices.filter(v => v.layers.some(la => la.c?.some(c => c.a.dn !== undefined))).length; assert.ok(glides(trap)); assert.equal(glides(B.wear(trap, low, B.pieceOf(house, house.tracks.find(t => t.role === 'bass').id))), glides(trap)); });
test('a drum that is muted or turned down stays so under another kit; a kit does not arrive with muted drums', () => {
  const at = house.tracks.find(t => t.kind === 'drums'), k = r => at.rows.findIndex(n => r.test(n)), hat = k(/open/i), clap = k(/clap/i); let p = setRow(house, at.id, hat, { mute: true }); p = setRow(p, at.id, clap, { vol: 0.3 }); const q = B.wearKit(p, at.id, B.pieceOf(trap, kit)), t = track(ok(q), at.id), row = re => t.rows.findIndex(n => re.test(n)); assert.ok(rowSettings(t, row(/open/i)).mute); assert.equal(rowSettings(t, row(/clap/i)).vol, 0.3);
  const quiet = B.pieceOf(setRow(trap, kit, 0, { mute: true }), kit); assert.ok(!quiet.track.voices.some(v => v.mute));
});
test('a recording pasted twice stays on one row', () => { const [a] = M.addAudio(M.emptySong({ bpm: 100 }), { src: 'own:abc123', dur: 2, name: 'My voice' }), box = B.parcel(a, a.clips); let [q] = B.unpackIn(house, box, 0); [q] = B.unpackIn(q, box, 8); ok(q); assert.equal(q.tracks.filter(t => t.kind === 'audio').length, 1); });
test('songs are found by any name', () => {
  for (const song of ['My song', 'Other one', 'No return', 'More like this', 'Été', 'Песня', 'Waiting for you', 'Night Ride', '24/7']) { const id = 'song-x-lead'; keepSongs([asSound(id, { ...B.pieceOf(made, lead), song })]); for (const w of [song, song.toLowerCase(), `Melody ${song}`]) assert.equal(find(w, { project: house })[0]?.sound.id, id, w); } assert.notEqual(find('my', { project: house })[0]?.sound.id, 'song-x-lead'); keepSongs([]);
});
test('pitch and length of a drum, and the side of a note, come along', () => {
  let p = setRow(trap, kit, 0, { up: 3, long: 0.4, vol: 0.7 }); const from = track(p, kit), lane = M.index(p).lanes.get(kit)[0]; p = { ...p, patterns: p.patterns.map(q => q.id === lane.p ? { ...q, notes: q.notes.map(n => ({ ...n, p: 0.5 })) } : q) }; const piece = B.pieceOf(p, kit), at = house.tracks.find(t => t.kind === 'drums').id;
  const [a, id] = B.bring(house, piece); ok(a); assert.deepEqual(rowSettings(track(a, id), 0), rowSettings(from, 0)); const b = ok(B.wearKit(house, at, piece)); assert.deepEqual(rowSettings(track(b, at), 0), rowSettings(from, 0)); assert.ok(piece.loops.some(l => l.notes.every(n => n.p === 0.5))); const [c, ids] = B.unpackIn(house, B.parcel(p, [lane]), 0); ok(c); assert.ok(M.index(c).pats.get(M.index(c).clips.get(ids[0]).p).notes.every(n => n.p === 0.5));
  const lasts = (q, k) => { const v = track(q, k).voices.find(v => (v.row ?? 0) === 0); return v.layers.map(la => (la.a.release ?? 0) / q.bpm); }; lasts(a, id).forEach((x, i) => assert.ok(!x || la0(p, i) === undefined || Math.abs(x - lasts(p, kit)[i]) < 1e-3 || !timed(p, i)));
});
const la0 = (p, i) => track(p, kit).voices.find(v => (v.row ?? 0) === 0).layers[i], timed = (p, i) => { const la = la0(p, i); return (p.scale[la.y[0] === '*' ? la.p : la.y] || []).includes('release'); };

test('a loop that follows its song is in tempo and key of the one it is pasted into, and follows that one', () => {
  const heard = { ...hearLoop(chordLoop(), null, RATE), follow: 1 }, src = `own:${'a'.repeat(20)}`, into = p => { const st = target(heard, p); let [q, , id] = M.addAudio(p, { src, dur: lasts(heard, st.at), name: 'Chord loop', role: 'chords' }); const name = Object.keys(q.samples).find(k => q.samples[k].src === src); return [{ ...q, samples: { ...q.samples, [name]: { ...q.samples[name], of: { src, dur: heard.seconds, loop: heard, ...st } } } }, id]; }, say = (p, id) => { const c = M.index(p).clips.get(id), s = Object.values(p.samples).find(s => s.of?.loop); return [c.len, s.of.at, s.of.up || 0, Math.round(s.dur * p.bpm / 60 * 1000) / 1000]; };
  const [a, id] = into(M.emptySong({ bpm: 140, key: 'F minor' })), box = JSON.parse(JSON.stringify(B.parcel(a, [M.index(a).clips.get(id)]))), there = { ...house, bpm: 90 }, [b, ids] = B.unpackIn(there, box, 0), [want, wid] = into(there); ok(b); assert.deepEqual(say(b, ids[0]), say(want, wid)); const c = ok(M.setSong(b, { bpm: 100 })); assert.deepEqual(say(c, ids[0]).slice(0, 2), [say(want, wid)[0], 100]);
});
test('pitch and length set for a drum stay under another kit', () => { const at = house.tracks.find(t => t.kind === 'drums'), p = setRow(setRow(house, at.id, 0, { up: 5 }), at.id, 1, { long: -0.6 }), t = track(ok(B.wearKit(p, at.id, B.pieceOf(trap, kit))), at.id); assert.equal(rowSettings(t, t.rows.findIndex(r => /kick/i.test(r))).up, 5); assert.equal(rowSettings(t, t.rows.findIndex(r => r === house.tracks.find(k => k.id === at.id).rows[1] || /clap/i.test(r))).long, -0.6); });
test('old curves do not move new effects, and what follows a drum follows the same kind of drum', () => {
  const id = house.tracks.find(t => t.role === 'lead').id; let [p] = addEffect(house, id, effectNamed('delay')); const slot = track(p, id).rack[0].i; p = setChannel(p, id, { lines: { [`fx${slot}.mix`]: [[0, 0], [32, 1]], vol: [[0, 1], [32, 0.5]] } }); ok(p); let [q] = addEffect(trap, lead, effectNamed('bitcrusher')); const kinds = track(q, kit).rows.findIndex(r => /snare|clap/i.test(r)), i = track(q, lead).rack[0].i; q = ok(setChannel(q, lead, { moves: { [`fx${i}.mix`]: { by: 0.5, of: kit, row: kinds, ms: 200 }, pan: { by: 0.2, every: 4, form: 'wave' } } }));
  const piece = JSON.parse(JSON.stringify(B.pieceOf(q, lead))); for (const r of [B.wear(p, id, piece), B.settings(p, id, piece)]) { ok(r); assert.deepEqual(Object.keys(track(r, id).lines), ['vol']); } const [n, own] = B.bring(house, piece), m = track(ok(n), own).moves, d = track(n, m[`fx${i}.mix`].of); assert.match(d.rows[m[`fx${i}.mix`].row], /snare|clap/i); assert.equal(m.pan.form, 'wave'); const [e, lone] = B.bring(M.emptySong({ bpm: 90 }), piece); ok(e); assert.deepEqual(Object.keys(track(e, lone).moves), ['pan']);
  const g = { ...q, groups: [{ id: 'g1', name: 'G', lines: { vol: [[0, 1], [16, 0]] } }], tracks: q.tracks.map(t => t.id === lead ? { ...t, group: 'g1' } : t) }, like = ok(B.likeSong(ok(g), { week: 'olike001', title: 'x' })); assert.equal(like.groups[0].lines, undefined);
});
test('a drum with the same name goes first: the low tom of a fill gets the new low tom, not the mid tom', () => {
  const at = house.tracks.find(t => t.kind === 'drums'), piece = B.pieceOf(trap, kit), toms = { ...piece, track: { ...piece.track, rows: piece.track.rows.map((r, i) => i ? r : 'Low tom'), sounds: {} } }, p = { ...house, tracks: house.tracks.map(t => t.id !== at.id ? t : { ...t, sounds: {}, rows: t.rows.map((r, i) => i === 0 ? 'Mid tom' : i === 1 ? 'Low tom' : r) }) }, q = B.wearKit(p, at.id, toms), low = track(p, at.id).voices.findIndex(v => (v.row ?? 0) === 1), n = p.patterns.find(k => k.track === at.id && k.notes.some(m => (m.x || 0) === low)), i = n.notes.find(m => (m.x || 0) === low).i;
  const x = q.patterns.find(k => k.id === n.id).notes.find(m => m.i === i).x || 0; assert.equal(track(q, at.id).voices[x].row ?? 0, 0);
});
