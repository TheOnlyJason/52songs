// node --test studio/test/tools/restyle.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LOOKS } from '../../src/feed/dress.js';
import { restyle, worth } from '../../src/feed/restyle.js';
import { sectionFor, styleIn } from '../../src/feed/words.js';
import { facts } from '../../src/brain/facts.js';
import { checks } from '../../src/brain/checks.js';
import { checked, pack, prepare } from '../../src/model.js';
import { hunks } from '../../src/takes/pieces.js';
import { sounding } from '../../src/score.js';
const song = w => prepare(checked(JSON.parse(fs.readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url))))), BAND = ['drums', 'perc', 'bass', 'chords', 'keys', 'pad', 'arp'], says = (q, l) => JSON.stringify(l.map(t => sounding(q, t.id).map(m => [m.t, m.n, m.m.l, m.m.v])));
test('one section in another style: everything else stays, the tune note for note', () => {
  for (const w of ['01', '12']) { const p = song(w), i = p.sections.findIndex(s => /^Chorus/.test(s.name)), s = p.sections[i], F = facts(p), keep = p.tracks.filter(t => !BAND.includes(F.tracks.find(k => k.id === t.id).part)), band = p.tracks.filter(t => !keep.includes(t)), own = new Set(checks(p).map(x => x.text)), outside = q => JSON.stringify(band.map(t => sounding(q, t.id).filter(m => m.t < s.t - 1e-3 || m.t >= s.t + s.len - 1e-3).map(m => [m.t, m.n])));
    for (const look of LOOKS) { const q = restyle(p, [i], look); checked(JSON.parse(JSON.stringify(pack(q)))); assert.equal(says(q, keep), says(p, keep), look.id); assert.equal(outside(q), outside(p), look.id); assert.ok(band.every(t => !sounding(q, t.id, s.t, s.t + s.len).some(m => m.t >= s.t - 1e-3)), look.id); const more = q.tracks.filter(t => !p.tracks.some(k => k.id === t.id)); assert.ok(more.length >= 3 && more.every(t => sounding(q, t.id).every(m => m.t >= s.t - 1e-3 && m.t < s.t + s.len)), look.id); assert.deepEqual(checks(q).filter(x => !own.has(x.text)).map(x => x.text), [], look.id); assert.equal(q.key, p.key); assert.equal(q.length, p.length); } }
});
test('a change of style changes nothing else: neither the sounds of the song nor its other instruments', () => { const p = song('01'), q = restyle(p, [3], LOOKS.find(l => l.id === 'dnb')); for (const k in p.samples) assert.equal(q.samples[k].dur, p.samples[k].dur, k); const l = hunks(p, q); assert.ok(l.every(h => /New instrument|silent now/.test(h.text)), l.map(h => h.text).join()); });
test('the whole song: the same instruments all the way, a section without drums stays without', () => {
  const p = song('01'), all = p.sections.map((_, i) => i), F = facts(p), drums = p.tracks.find(t => t.kind === 'drums'), bare = p.sections.filter((s, i) => worth(p, i) && !sounding(p, drums.id, s.t, s.t + s.len).some(m => m.t >= s.t - 1e-3)), q = restyle(p, all, LOOKS.find(l => l.id === 'house')), kits = q.tracks.filter(t => t.kind === 'drums' && !p.tracks.some(k => k.id === t.id && k.name === t.name && k !== drums)); assert.ok(kits.length <= 1); assert.equal(q.genre, 'house'); assert.ok(q.tracks.length <= p.tracks.length + 4);
  const end = p.sections.at(-1), hits = x => new Set(x.tracks.filter(t => t.kind === 'drums' && !/shout/i.test(t.name)).flatMap(t => sounding(x, t.id, end.t, end.t + end.len).filter(m => m.t >= end.t - 1e-3)).map(m => m.t)).size; assert.ok(hits(q) < 60, `the ending stays an ending: ${hits(p)} and ${hits(q)} strokes`);
  for (const s of bare) if (new Set(F.sections.find(k => k.from === s.t).plays.map(id => F.tracks.find(t => t.id === id).part).filter(k => ['bass', 'chords', 'keys', 'pad'].includes(k)).map(k => k === 'keys' ? 'chords' : k)).size > 1) assert.ok(!kits.some(t => sounding(q, t.id, s.t, s.t + s.len).some(m => m.t >= s.t - 1e-3)), s.name);
});
test('words for it, and words that are not', () => {
  for (const [said, look, where] of [['make it lo-fi', 'lofi', 'this'], ['Make the chorus trap', 'trap', 'chorus'], ['turn the whole song into house', 'house', 'song'], ['please make this part sound like drum and bass', 'dnb', 'this'], ['another style', null, 'this'], ['in another style', null, 'this'], ['make the second verse a ballad', 'ballad', 'second verse'], ['give me a trap version of the hook', 'trap', 'hook'], ['make this sound more like synthwave', 'synthwave', 'this'], ['make it R&B', 'rnb', 'this'], ['make it a pop song', 'pop', 'this'], ['chorus as pop', 'pop', 'chorus'], ['can you make it disco?', 'disco', 'this']]) assert.deepEqual(styleIn(said), { look, where }, said);
  for (const said of ['make it louder', 'make it lo-fi and louder', 'add a trap beat', 'make the drums trap', 'pop the kick', 'make the bass funk', 'make it pop more', 'play the house', 'remove the folk guitar', 'the drop is too trap', 'make the hat pop', 'change the key to F minor', 'undo', '', 'house', 'would lo-fi fit here?', 'not lo-fi', 'make it less lo-fi', 'sounds too much like trap', 'trap hats in the verse', 'make it sound like a trap song by Drake', 'make it like Daft Punk', 'make it not trap', 'is this house?', 'should the chorus be trap?', 'make it pop', 'make the vocals pop']) assert.equal(styleIn(said), null, said);
  const p = song('01'); assert.equal(p.sections[sectionFor(p, 'second verse')].name, 'Verse 2'); assert.equal(p.sections[sectionFor(p, 'last chorus')].name, 'Chorus 3'); assert.equal(p.sections[sectionFor(p, 'chorus', 6)].name, 'Chorus 2'); assert.equal(sectionFor(p, 'verse 9'), null);
});
