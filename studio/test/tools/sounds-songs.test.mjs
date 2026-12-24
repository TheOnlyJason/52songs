import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import { compile } from '../../src/compile.js';
import { build } from '../../src/rack/styles.js';
import { addEffect, effectNamed, setSend, setStrip } from '../../src/mixer/effects.js';
import * as S from '../../src/sounds/index.js';
import * as B from '../../src/sounds/bag.js';
import { setKnob } from '../../src/sounds/shape.js';

const file = p => JSON.parse(fs.readFileSync(new URL(p, import.meta.url))); S.load(file('../../src/sounds/library.json'));
const weeks = ['01', '12'].map(w => M.prepare(file(`../../songs/w${w}.json`))), track = (p, id) => M.index(p).tracks.get(id), ok = p => { M.checked(JSON.parse(JSON.stringify(M.pack(p)))); compile(p); return p; };
const trap = build({ style: 'trap', turn: 0, bpm: 142, key: 'C minor', meter: '4/4', title: 'My Trap song', week: 'otrap001' }), house = build({ style: 'house', turn: 0, bpm: 124, key: 'A minor', meter: '4/4', title: 'My House song', week: 'ohouse01' });
const lead = trap.tracks.find(t => t.role === 'lead').id, kit = trap.tracks.find(t => t.kind === 'drums').id;
const made = (() => { let p = setKnob(trap, lead, 'bright', 0.4); [p] = addEffect(p, lead, effectNamed('delay')); p = setStrip(p, lead, { hp: 200, b: [3000, 2, 1] }); return setSend(p, lead, 0.3); })();
const secs = (p, id) => { const n = compile(p).notes.find(n => n.track === id && n.layers.length); return n.layers.map(la => [la.def, ...['attack', 'decay', 'sustain', 'release', 'cutoff', 'amp'].map(k => Math.round((la.a[k] ?? -1) * 1000) / 1000)]); };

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
  const at = house.tracks.find(t => t.kind === 'drums'), q = B.wearKit(house, at.id, B.pieceOf(trap, kit)), t = track(q, at.id), kinds = (p, k) => compile(p).notes.filter(n => n.track === at.id).map(n => `${n.t.toFixed(2)} ${/kick/i.test(k.rows[k.voices[n.note.x || 0].row]) ? 'kick' : ''}`).sort(); assert.deepEqual(t.rows.slice(0, track(trap, kit).rows.length), track(trap, kit).rows); assert.deepEqual(kinds(q, t), kinds(house, at));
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
