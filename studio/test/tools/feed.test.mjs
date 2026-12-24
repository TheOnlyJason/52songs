// node --test studio/test/tools/feed.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOKS, bare, dress, isLoop, keptIn, orderFor, tuneOf } from '../../src/feed/dress.js';
import { build } from '../../src/rack/styles.js';
import { facts } from '../../src/brain/facts.js';
import { checks } from '../../src/brain/checks.js';
import { nextSteps } from '../../src/ghost/next.js';
import { addAudio, checked, emptySong, pack } from '../../src/model.js';
import { sounding } from '../../src/score.js';
const songs = [['pop', 92, 'G major'], ['trap', 140, 'F minor'], ['folk', 100, 'C major'], ['drill', 130, 'D minor'], ['ballad', 60, 'A minor', '6/8'], ['folk', 120, 'D major', '3/4'], ['pop', 66, 'E minor', '6/8'], ['rnb', 80, 'Eb major']].map(([style, bpm, key, meter]) => build({ style, bpm, key, meter, week: 'oabc123' })), kick = q => { const d = facts(q).drums; return JSON.stringify(sounding(q, d.track, 0, q.bar * 2).filter(s => s.row === d.kick).map(s => s.t)); };
test('sixteen styles, one tune: it stays as it is, the drums do not, nothing rubs that did not before', t => {
  for (const p of songs) { const tune = tuneOf(p), b = bare(p, tune), kicks = new Set(), own = new Set(checks(b).map(x => x.text)); assert.equal(LOOKS.length, 16); for (const s of LOOKS) for (const way of [0, 1, 2]) { const q = dress(b, s, way); checked(JSON.parse(JSON.stringify(pack(q)))); assert.deepEqual(tuneOf(q).notes, tune.notes, s.id); assert.equal(q.genre, s.genre); assert.equal(q.bpm, p.bpm); assert.ok(q.tracks.length >= 4, `${s.id} ${q.tracks.length}`); const bad = checks(q).filter(x => !own.has(x.text) && x.kind !== 'key'); assert.equal(bad.length, 0, `${s.id} ${way}: ${bad.map(x => x.text)}`); if (!way) kicks.add(kick(q)); } t.diagnostic(`${p.meter}: ${kicks.size} kick patterns`); assert.ok(kicks.size >= (p.bar === 4 ? 12 : 9)); }
});
test('sideways the chords change and the instruments do not', () => { const p = songs[0], b = bare(p, tuneOf(p)); for (const s of LOOKS) { const [x, y] = [0, 1].map(w => dress(b, s, w)); assert.deepEqual(x.tracks.map(t => t.name), y.tracks.map(t => t.name)); assert.notDeepEqual(x.patterns.map(q => q.notes.map(m => m.n)), y.patterns.map(q => q.notes.map(m => m.n)), s.id); } });
test('what was kept comes sooner; the kept version offers a whole song next; without a tune there is no feed', () => {
  const p = songs[0], b = bare(p, tuneOf(p)), a = orderFor(b), last = a[8].id; assert.ok(orderFor(b, { [last]: 4 }).findIndex(s => s.id === last) < 8); const q = checked(JSON.parse(JSON.stringify(pack(keptIn(p, dress(b, a[0])))))); assert.equal(q.title, p.title); assert.ok(nextSteps(q).some(s => /^Make it a song/.test(s.text)), nextSteps(q).map(s => s.text).join()); assert.equal(tuneOf(emptySong()), null);
});
test('a recording stays the voice: the same sound in every style, chords and key by its notes, nothing of them left in the song', () => {
  const l = [[0, 67, 1], [1, 71, 0.5], [1.5, 74, 0.5], [2, 71, 1.5], [3.5, 72, 0.5], [4, 69, 1], [5, 67, 0.5], [5.5, 66, 0.5], [6, 67, 2], [8, 67, 1], [9, 71, 0.5], [9.5, 74, 0.5], [10, 76, 1.5], [12, 71, 1], [14, 67, 2]].map(([t, n, l]) => ({ t: t + 4, n, l })); let p = emptySong({ bpm: 92, week: 'oabc1234' }); [p] = addAudio(p, { src: 'own:abc', dur: 16 * 60 / 92, channels: 1, t: 4 });
  assert.equal(tuneOf(p), null); const tune = tuneOf(p, l), b = bare(p, tune); assert.equal(tune.from, 4); assert.equal(b.key, 'G major'); for (const s of LOOKS) { const v = dress(b, s, 0, tune), own = v.tracks.filter(t => t.kind === 'audio'); checked(JSON.parse(JSON.stringify(pack(v)))); assert.ok(own.length === 1 && Object.values(v.samples).some(x => x.src === 'own:abc') && v.clips.some(c => c.t === 0 && c.len === 16 && v.patterns.find(x => x.id === c.p).track === own[0].id)); assert.ok(v.tracks.length >= 4 && !v.tracks.some(t => /sung/.test(t.name)), s.id); }
  assert.ok(isLoop(p, tune)); assert.ok(!isLoop(p, { ...tune, cut: true }));
});
test('words, lines, slides and sides of the tune are in every style, and in the song after it is kept', () => {
  let p = songs[0]; const lead = tuneOf(p).track, q = p.patterns.find(x => x.track === lead); p = { ...p, patterns: p.patterns.map(x => x.id !== q.id ? x : { ...x, notes: x.notes.map((m, k) => ({ ...m, w: k % 5 === 4 ? '~' : `la${k}`, ...(k % 8 === 0 ? { br: 1 } : {}), ...(k === 3 ? { s: [[0, 0], [0.2, 2]] } : {}), ...(k === 5 ? { p: 0.4 } : {}) })) }) };
  const bits = l => l.map(m => [m.t, m.n, m.w, m.br, m.s, m.p]), tune = tuneOf(p), b = bare(p, tune), was = bits(tune.notes); assert.ok(was.filter(x => x[2]).length > 10 && was.some(x => x[4]) && was.some(x => x[5])); for (const s of LOOKS) { const k = keptIn(p, dress(b, s, 0, tune)); assert.deepEqual(bits(k.patterns.find(x => x.track === lead).notes), was, s.id); }
});
test('a volume curve of the song does not silence the tune', () => { const p = songs[0], id = tuneOf(p).track, q = { ...p, tracks: p.tracks.map(t => t.id === id ? { ...t, lines: { vol: [[0, 0], [40, 0], [136, 1]] } } : t) }; assert.ok(!bare(q, tuneOf(q)).tracks[0].lines); });
test('a style brings the way its band plays and its room, what somebody tapped stays', () => { const p = songs[0], b = bare(p, tuneOf(p)); for (const s of LOOKS) { const own = build({ style: s.id, week: 'oabc123' }), q = dress(b, s); assert.deepEqual([q.feel, q.mix.room], [own.feel, own.mix.room], s.id); } const mine = { ms: [1], db: [0], at: {}, loose: 1 }; assert.deepEqual(dress({ ...b, feel: { by: 2, style: 'pop', own: mine } }, LOOKS[0]).feel.own, mine); });
test('another style brings its band and its room; a dial and a room that the person has set stay', async () => {
  const { restyle } = await import('../../src/feed/restyle.js'), { setFeel, stopOf } = await import('../../src/players/feel.js'), { roomOf } = await import('../../src/mixer/places.js'), look = id => LOOKS.find(l => l.id === id), p = build({ style: 'pop', week: 'oabc123' }), all = p.sections.map((_, i) => i), size = { size: 0.9, dark: 0.1, pre: 0.05 };
  const usual = restyle(p, all, look('house')); assert.equal(stopOf(usual).id, 'tight'); assert.deepEqual(usual.mix.room, roomOf('house')); const mine = restyle(setFeel({ ...p, mix: { ...p.mix, room: size } }, 3), all, look('house')); assert.equal(stopOf(mine).id, 'loose'); assert.equal(mine.feel.style, 'house'); assert.deepEqual(mine.mix.room, size); const again = restyle(mine, all, look('trap')); assert.equal(stopOf(again).id, 'loose'); assert.deepEqual(again.mix.room, size);
});
