// node --test studio/test/tools/sounds-real.test.mjs   instruments recorded note by note, without a page: the files, their zones, which zone a note gets, songs that use them, what the exports do without them
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import { compile, noteLayers } from '../../src/compile.js';
import * as S from '../../src/sounds/index.js';
import { zoneOf, zoned } from '../../src/zones.js';
import { plain } from '../../src/sounds/plain.js';
import { sonicPi } from '../../src/export/sonicpi.js';
import { midiFile } from '../../src/export/midi.js';

const here = p => new URL(p, import.meta.url), file = p => JSON.parse(fs.readFileSync(here(p))); S.load(file('../../src/sounds/library.json'));
const table = file('../../data/instruments.json'), songs = ['01', '12'].map(w => M.prepare(file(`../../songs/w${w}.json`))), real = S.library().filter(s => /^real-/.test(s.id)), track = (p, id) => M.index(p).tracks.get(id);

test('the files: all there, credited, within the budget, their stretches in order', () => {
  const dir = here('../../src/sounds/instruments/'), all = fs.readdirSync(dir), mp3 = all.filter(f => f.endsWith('.mp3')), size = mp3.reduce((a, f) => a + fs.statSync(new URL(f, dir)).size, 0); assert.ok(size < 18e6, `${size}`); assert.ok(mp3.length <= 80); assert.match(fs.readFileSync(new URL('CREDITS.txt', dir), 'utf8'), /Permission is hereby granted[^]*Frank Wen|Frank Wen[^]*Permission is hereby granted/); assert.deepEqual(mp3.map(f => `sounds/instruments/${f}`).sort(), Object.values(table).map(s => s.src).sort());
  for (const [name, s] of Object.entries(table)) { let end = 0; for (const z of [...s.zones].sort((a, b) => a.start - b.start)) { assert.ok(z.start >= end - 1e-6 || z.start === s.zones.find(y => y.end === z.end)?.start, `${name} ${z.start}`); end = Math.max(end, z.end); assert.ok(z.lo <= z.hi && z.end <= s.dur + 0.01 && z.gain > 0.02 && z.gain < 12, `${name} ${JSON.stringify(z)}`); if (z.loop) assert.ok(z.loop[0] >= z.start && z.loop[1] <= z.end && z.loop[1] > z.loop[0], `${name} loop`); } }
});
test('every pitch of an instrument has its zone, no gap and no far transposing', () => {
  assert.ok(real.length >= 100); for (const s of real) { if (!s.range) continue; const { samples } = S.needs(s), name = Object.keys(samples)[0], la = s.voice.layers[0]; for (let n = s.range[0]; n <= s.range[1]; n++) for (const v of [0.4, 1, 1.4]) { const z = zoneOf(samples[name], n, v); assert.ok(z.lo <= n && n <= z.hi && Math.abs(z.root - n) <= 15, `${s.id} ${n}`); const r = zoned(name, samples[name], la, n, v); assert.equal(r.a.root, z.root); if (z.loop) assert.ok(r.a.loop_to > r.a.loop_from && r.a.loop_from >= 0); } }
});
test('soft and strong notes get their own recording, a drum its own key', () => {
  const z = (start, v) => ({ lo: 0, hi: 127, root: 60, start, end: start + 1, v }), g = { zones: [z(0.15, [0, 0.72]), z(2, [0.72, 9])] }, la = { a: {} }, soft = zoned('g', g, la, 60, 0.4), loud = zoned('g', g, la, 60, 1); assert.notEqual(soft.buf, loud.buf); assert.ok(soft.a.soft > loud.a.soft); assert.equal(zoned('g', g, { a: { hit: 0.4 } }, 60, 1).buf, soft.buf, 'an accent of the voice counts like the strength of the note');
  const k = table.real_kit; for (const key of [36, 38, 42]) assert.equal(zoneOf(k, 60, 1, key).key, key); assert.equal(zoneOf(k, 60, 1, 3), null);
});
test('put into the songs: valid, played, with the accents and the octave of the part, and back', () => {
  for (const p of songs) for (const s of real) { const drum = p.tracks.find(t => t.kind === 'drums'), t = S.DRUMS?.has(s.kind) || !s.range ? drum : p.tracks.find(t => t.kind === 'notes' && t.role === 'bass') || p.tracks.find(t => t.kind === 'notes'), row = t.kind === 'drums' ? { row: 0 } : {}, [q] = S.put(p, t.id, s.id, row); M.checked(q); const n = compile(q).notes.filter(n => n.track === t.id); assert.ok(n.length > 10 && n.every(n => n.layers.length), `${s.id}: a note without a sound`); }
  const p = songs[0], [q] = S.put(p, 'bass', 'real-upright'), a = compile(p).notes.filter(n => n.track === 'bass'), b = compile(q).notes.filter(n => n.track === 'bass'); assert.equal(a.length, b.length); for (let i = 0; i < b.length; i++) assert.ok((b[i].layers[0].a.note - a[i].layers.find(l => l.a.note)?.a.note) % 12 === 0, 'only whole octaves away');
  const louder = structuredClone(p), v = track(louder, 'bass').voices; v.push({ ...structuredClone(v[0]), layers: v[0].layers.map(l => ({ ...l, amp: l.amp * 0.4 })) }); const used = louder.patterns.find(x => x.track === 'bass').notes[0]; used.x = v.length - 1; const [r] = S.put(louder, 'bass', 'real-tine'); assert.equal(track(r, 'bass').voices.at(-1).layers[0].a.hit, 0.4); const [back] = S.put(r, 'bass', 'bass-saw'); assert.ok(track(back, 'bass').voices.every(v => v.layers.every(l => l.a.hit === undefined && !/^studio_sampler/.test(l.p || ''))));
});
test('a note that is joined late says how far it is in', () => {
  const [q, id] = S.put(songs[0], null, 'real-violin'), t = track(q, id), all = noteLayers(q, t, { t: 0, n: 72, l: 16 }); assert.ok(all.layers[0].a.loop_to > 0 && all.end > 4); const [a, pat] = M.addPattern(q, id, 32, 'x'), p = M.addClip(M.setNotes(a, pat, [{ t: 0, n: 72, l: 32, i: 0 }]), pat, 0)[0], c = compile(p, { from: 16, to: 24 }).notes.filter(n => n.track === id); assert.ok(c.length === 0 || c[0].layers[0].a.at >= 0);
});
test('the exports: no Sonic Pi script asks for a recording it does not have, MIDI names the instrument', () => {
  for (const s of real) { const [q, id] = S.put(songs[0], null, s.id), x = plain(q); M.checked(x); assert.ok(track(x, id).voices.every(v => v.layers.every(l => !/real_/.test(l.y))), s.id); } const [q] = S.put(S.put(songs[0], 'bass', 'real-upright')[0], 'drums', 'real-kit-36', { row: 0 }); assert.doesNotMatch(sonicPi(q), /real_|studio_/); assert.ok(midiFile(q));
});
