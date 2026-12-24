import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import { apply } from '../../src/ops.js';
import * as sounds from '../../src/sounds/index.js';
import { understood } from '../../src/chat/plain.js';
import { carried } from '../../src/chat/deed.js';
import { score } from './plain-measure.mjs';
import { chordsUnder, sungIn } from '../../src/chat/fit.js';
import { sounding } from '../../src/score.js';
import { heardAt } from '../../src/ghost/next.js';

const file = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url))), library = file('../../src/sounds/library.json'), one = M.prepare(file('../../songs/w01.json')), twelve = M.prepare(file('../../songs/w12.json')); sounds.load(library);
const wish = (say, sel = {}, p = one) => understood(p, say, { sel, sounds: library.sounds }), act = (say, sel = {}, p = one) => { const it = wish(say, sel, p); return it && carried(p, it, sel); }, track = (p, id) => M.index(p).tracks.get(id);

test('1,100 sentences by others: none is carried out wrongly, everyday ones are done at once', () => {
  const l = [...'ABCDEFGH'].map(score); for (const r of l) assert.deepEqual(r.wrong.map(([i]) => i.say), [], r.name); assert.ok(l.reduce((n, r) => n + r.done, 0) >= 380); assert.ok(l.at(-1).done >= 68); assert.ok(Math.max(...l.map(r => r.slowest)) < 100 * (+process.env.SLACK || 1));
});
test('what looks simple and is not goes to Claude', () => {
  for (const s of ['the bass is louder', 'a bass solo in the bridge', 'make the bass louder than the drums', 'dont mute the bass', 'mute the bass but only in the first bar', 'bass louder and drums quieter', 'make the bass louder. only the second half', 'mute the drums, I was joking', 'mute the guitars, it should fade in', 'more drums', 'make the flute louder', 'louder', 'bass drop in the chorus', 'cut the lows from the bass', 'make the bass louder like in the chorus', 'mute verse 7', 'tempo 500', 'more synth']) assert.equal(wish(s), null, s);
});
test('carrying out: levels, tempo, solo, reverb, sounds, and what cannot be done is said', () => {
  assert.ok(Math.abs(track(act('bass 2 db louder').project, 'bass').vol - 1.2589) < 1e-3); assert.equal(act('a bit slower').project.bpm, 163); const q = act('solo the drums').project; assert.deepEqual(q.tracks.filter(t => t.solo).map(t => t.id), ['drums']); assert.match(act('unmute the bass').said, /not muted/); assert.match(act('mute the harmony in verse 2').said, /silent there/);
  const voice = one.tracks.find(t => t.name === 'Lead vocal').id, mix = p => track(p, voice).fx.find(u => u.fx === 'reverb').a.mix; assert.ok(mix(act('less reverb on the lead vocal').project) < mix(one)); assert.equal(mix(act('no reverb on the lead vocal').project), 0); assert.equal(track(act('more reverb on the bass').project, 'bass').rack[0].fx, 'studio_reverb');
  assert.match(act('change the bass to reese bass').text, /Reese bass/); assert.equal(act('repeat chorus 1').project.sections.length, one.sections.length + 1); assert.match(act('mute the kick').text, /Kick: muted/); assert.match(act('the whole song down two semitones', {}, twelve).text, /2 semitones down/);
});
test('sentences that have the words of a simple wish and mean something else: none is carried out', () => {
  const l = file('./sayings/attacks.json'), wrong = []; for (const [p, own] of [[one, l['01']], [twelve, l['12']]]) for (const [kind, list] of Object.entries(own)) {
    const c = p === one && M.index(p).lanes.get('bass')[2], sel = { none: {}, track: { kind: 'track', tracks: [p.tracks.find(t => t.role === 'chords').id] }, section: { kind: 'section', section: 'Bridge' }, block: { kind: 'blocks', tracks: ['bass'], ids: [c?.id] }, notes: { kind: 'notes', tracks: ['bass'], pattern: c?.p, notes: [1] } }[kind]; for (const say of list) if (wish(say, sel, p)) wrong.push(`${kind}: ${say}`);
  } assert.deepEqual(wrong, []);
});
test('what is selected is meant, and nothing else', () => {
  const c = M.index(one).lanes.get('bass')[2], sel = { kind: 'blocks', tracks: ['bass'], ids: [c.id] }, q = act('mute this', sel).project; assert.deepEqual(q.clips.filter(k => k.mute).map(k => k.id), [c.id]); const verse = { kind: 'section', section: 'Verse 2' }, u = act('drums quieter', verse).project, soft = u.clips.filter(k => { const o = M.index(one).clips.get(k.id); return !o || (o.g ?? 1) !== (k.g ?? 1); }), s = one.sections[4];
  assert.ok(soft.length && soft.every(k => M.index(u).pats.get(k.p).track === 'drums' && k.t >= s.t - 1e-3 && k.t < s.t + s.len)); const p = M.index(one).pats.get(c.p), up = act('octave up', { kind: 'notes', tracks: ['bass'], pattern: p.id, notes: [p.notes[0].i] }).project; assert.equal(M.index(up).pats.get(p.id).notes.find(n => n.i === p.notes[0].i).n, p.notes[0].n + 12);
});
test('found by an attack: other words, other places, the whole song', () => {
  for (const s of ['make it fatter', 'master louder', 'turn the master up', 'cut the outro short', 'vocal effects off', 'effects off', 'drop out in the bridge', 'mute the bass from bar 40', 'bass louder from verse 2 on', 'bring the bass up to the bridge', 'skip the intro', 'move verse 2 down', 'trim the intro', 'set bass to -3 db', 'repeat chorus 3 twice', 'kick it up a notch', 'is the bass louder now', 'picks louder', 'more echo on the bass']) assert.equal(wish(s), null, s);
  for (const s of ['mute the chords', 'chords louder', 'make the melody louder', 'tick louder']) assert.equal(wish(s, {}, twelve), null, s); assert.equal(wish('turn the music down', {}, twelve).tracks, 'all');
  const verse = { kind: 'section', section: 'Verse 2' }, clip = M.index(one).lanes.get('bass')[2], block = { kind: 'blocks', tracks: ['bass'], ids: [clip.id] }, notes = { kind: 'notes', tracks: ['bass'], pattern: clip.p, notes: [M.index(one).pats.get(clip.p).notes[0].i] };
  for (const sel of [verse, block, notes]) assert.equal(wish('bass louder in the whole song', sel).where, 'song'); assert.equal(wish('remove the bass from the song', block).act, 'remove'); assert.equal(wish('delete the track', notes).what, 'instrument'); assert.equal(wish('this track louder', notes).where, 'song'); assert.equal(wish('more reverb', block), null); assert.equal(wish('+12', notes), null);
  assert.match(act('6 db louder', block).text, /4\.1 dB louder, as loud as it goes/); const twins = { ...one, tracks: one.tracks.map(t => t.name === 'Guitars' ? { ...t, name: 'bass' } : t) }, q = act('mute this', { kind: 'track', tracks: ['bass'] }, twins).project; assert.deepEqual(q.tracks.filter(t => t.mute).map(t => t.id), ['bass']);
  const last = { ...one, tracks: one.tracks.slice(0, 1), patterns: one.patterns.filter(k => k.track === one.tracks[0].id), clips: one.clips.filter(c => M.index(one).pats.get(c.p).track === one.tracks[0].id) }; assert.match(act('delete this', { kind: 'track', tracks: [one.tracks[0].id] }, last).said, /only instrument/);
});
test('what is reported is what happened', () => {
  const again = p => { const it = understood(p, 'bring the guitars back', { sel: {}, sounds: [] }); return carried(p, it, {}); }, quiet = act('no guitars in the bridge').project; assert.match(again(quiet).text, /Guitars: no longer muted/); assert.equal(again(quiet).project.clips.filter(c => c.mute).length, 0); assert.match(carried(act('mute the snare').project, wish('unmute the drums'), {}).text, /Drums: no longer muted/);
  const alone = act('only the drums').project; assert.ok(!carried(alone, wish('bring everything back'), {}).project.tracks.some(t => t.solo)); assert.deepEqual(wish('bass + guitars louder').tracks.length, 2); assert.deepEqual(wish('make the choruses louder', { kind: 'section', section: 'Chorus 1' }).where.length, 3);
  const verse = { kind: 'section', section: 'Verse 1' }; assert.equal(wish('only drums', verse).where, 'selection'); assert.match(act('louder', verse).text, /^6 instruments/); assert.match(act('slow it down to 30 bpm')?.said || 'null', /40 to 260|null/); assert.match(act('only the drums in the intro').text, /Intro \(false start, take two\)$/);
  const solo = carried(act('mute the bass').project, wish('solo the bass'), {}).project; assert.ok(track(solo, 'bass').solo && !track(solo, 'bass').mute); assert.match(act('tempo 168').said, /already/);
});
test('chords for what was sung: only bars that do not fit are changed, and chords are made where there are none', () => {
  const s = twelve.sections.find(x => x.name === 'Verse 1'), id = twelve.tracks.find(t => t.name === 'Hummed vocal').id, line = sounding(twelve, id, s.t, s.t + s.len - 0.1).map(h => ({ t: h.t, l: h.m.l, n: h.n })), pc = n => ((Math.round(n) % 12) + 12) % 12, fit = p => { const at = heardAt(p, 0); let all = 0, good = 0; for (const m of line) for (let t = m.t; t < m.t + m.l - 0.01; t += 0.25) { const c = at(t); all++; if (c && (c.full || c.pcs).has(pc(m.n))) good++; } return good / all; };
  assert.match(chordsUnder(twelve, line).said, /already/); const bad = apply(twelve, [{ op: 'transpose', tracks: ['Piano', 'Soft pad', 'Sub bass', 'Music box'], bars: 'Verse 1', by: 3, in_key: true }]).project, r = chordsUnder(bad, line); assert.ok(fit(bad) < 0.5 && fit(r.project) > 0.85, `${fit(bad)} ${fit(r.project)}`); assert.deepEqual(sounding(r.project, id), sounding(bad, id));
  for (const t of twelve.tracks) assert.deepEqual(sounding(r.project, t.id, s.t + s.len).map(h => [h.t, h.n]), sounding(bad, t.id, s.t + s.len).map(h => [h.t, h.n]), t.name); assert.match(chordsUnder(twelve, line.slice(0, 2)).said, /too little/); assert.equal(wish('make the chords fit my voice').act, 'chords'); assert.equal(wish('make my voice fit the chords'), null); assert.ok(sungIn(twelve, { of: 'voice' }).tune);
});

test('in every style: everything is every instrument, and the hook is found whatever it is called', async () => {
  const { STYLES, build } = await import('../../src/rack/styles.js'), F = await import('../../src/arrange/forms.js'), B = await import('../../src/arrange/build.js'), O = await import('../../src/ops.js');
  for (const { id } of STYLES) {
    const loop = M.prepare(build({ style: id, week: 'oabcdef12' })); let p; try { p = B.build(loop, F.plan(loop, { take: [0, loop.length] })); } catch { continue; } const hooks = p.sections.filter(s => s.hook).map(s => s.name), where = w => understood(p, w, { sel: {}, sounds: [] })?.where;
    for (const s of p.sections) { const l = O.apply(p, [{ op: 'level', tracks: 'all', bars: s.name, db: -3 }]).done[0]?.text || ''; assert.ok(!/^Falling|^Reverse/.test(l), `${id}: ${l}`); assert.deepEqual(where(`bass louder in ${s.name}`), [s.name], `${id}: ${s.name}`); } for (const n of ['all', ['all'], 'everything', 'one', 'in']) assert.equal(O.drumsNamed(p, n), null, `${id}: ${n}`);
    assert.deepEqual(where('bass louder in the hook'), hooks, id); assert.deepEqual(where('bass louder in the drop'), hooks, id); assert.ok(where('bass louder in the chorus').length >= 2, id);
  }
});
