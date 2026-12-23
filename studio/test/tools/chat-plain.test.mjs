import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import * as sounds from '../../src/sounds/index.js';
import { understood } from '../../src/chat/plain.js';
import { carried } from '../../src/chat/deed.js';
import { score } from './plain-measure.mjs';

const file = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url))), library = file('../../src/sounds/library.json'), one = M.prepare(file('../../songs/w01.json')), twelve = M.prepare(file('../../songs/w12.json')); sounds.load(library);
const wish = (say, sel = {}, p = one) => understood(p, say, { sel, sounds: library.sounds }), act = (say, sel = {}, p = one) => { const it = wish(say, sel, p); return it && carried(p, it, sel); }, track = (p, id) => M.index(p).tracks.get(id);

test('1,100 sentences by others: none is carried out wrongly, everyday ones are done at once', () => {
  const l = [...'ABCDEFGH'].map(score); for (const r of l) assert.deepEqual(r.wrong.map(([i]) => i.say), [], r.name); assert.ok(l.reduce((n, r) => n + r.done, 0) >= 430); assert.ok(l.at(-1).done >= 70); assert.ok(Math.max(...l.map(r => r.slowest)) < 100);
});
test('what looks simple and is not goes to Claude', () => {
  for (const s of ['the bass is louder', 'a bass solo in the bridge', 'make the bass louder than the drums', 'dont mute the bass', 'mute the bass but only in the first bar', 'bass louder and drums quieter', 'make the bass louder. only the second half', 'mute the drums, I was joking', 'mute the guitars, it should fade in', 'more drums', 'make the flute louder', 'louder', 'bass drop in the chorus', 'cut the lows from the bass', 'make the bass louder like in the chorus', 'mute verse 7', 'tempo 500', 'more synth']) assert.equal(wish(s), null, s);
});
test('carrying out: levels, tempo, solo, reverb, sounds, and what cannot be done is said', () => {
  assert.ok(Math.abs(track(act('bass 2 db louder').project, 'bass').vol - 1.2589) < 1e-3); assert.equal(act('a bit slower').project.bpm, 163); const q = act('solo the drums').project; assert.deepEqual(q.tracks.filter(t => t.solo).map(t => t.id), ['drums']); assert.match(act('unmute the bass').said, /not muted/); assert.match(act('mute the harmony in verse 2').said, /silent there/);
  const voice = one.tracks.find(t => t.name === 'Lead vocal').id, mix = p => track(p, voice).fx.find(u => u.fx === 'reverb').a.mix; assert.ok(mix(act('less reverb on the lead vocal').project) < mix(one)); assert.equal(mix(act('no reverb on the lead vocal').project), 0); assert.equal(track(act('more reverb on the bass').project, 'bass').rack[0].fx, 'studio_reverb');
  assert.match(act('change the bass to reese bass').text, /Reese bass/); assert.equal(act('repeat chorus 1').project.sections.length, one.sections.length + 1); assert.match(act('mute the kick').text, /Kick: muted/); assert.match(act('the whole song down two semitones', {}, twelve).text, /2 semitones down/);
});
test('what is selected is meant, and nothing else', () => {
  const c = M.index(one).lanes.get('bass')[2], sel = { kind: 'blocks', tracks: ['bass'], ids: [c.id] }, q = act('mute this', sel).project; assert.deepEqual(q.clips.filter(k => k.mute).map(k => k.id), [c.id]); const verse = { kind: 'section', section: 'Verse 2' }, u = act('drums quieter', verse).project, soft = u.clips.filter(k => { const o = M.index(one).clips.get(k.id); return !o || (o.g ?? 1) !== (k.g ?? 1); }), s = one.sections[4];
  assert.ok(soft.length && soft.every(k => M.index(u).pats.get(k.p).track === 'drums' && k.t >= s.t - 1e-3 && k.t < s.t + s.len)); const p = M.index(one).pats.get(c.p), up = act('octave up', { kind: 'notes', tracks: ['bass'], pattern: p.id, notes: [p.notes[0].i] }).project; assert.equal(M.index(up).pats.get(p.id).notes.find(n => n.i === p.notes[0].i).n, p.notes[0].n + 12);
});
