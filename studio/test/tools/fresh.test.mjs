import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../src/model.js';
import { standsOut } from '../../src/brain/insight.js';
import { nextSteps } from '../../src/ghost/next.js';
import { KITS } from '../../src/rack/kits.js';
import { SEEDS } from '../../src/rack/seeds.js';
import { STYLES, build, line, styleOf } from '../../src/rack/styles.js';
import { DRUMS, VOICES } from '../../src/rack/voices.js';
import { sounding } from '../../src/score.js';
import { build as arranged } from '../../src/arrange/build.js';
import { best } from '../../src/arrange/cast.js';
import { plan } from '../../src/arrange/forms.js';
import { parseKey } from '../../src/theory.js';
import { BAND_LEVELS } from '../../src/fresh/band-levels.js';
import { BANDS } from '../../src/fresh/bands.js';
import { BEATS } from '../../src/fresh/beats.js';
import { faults } from '../../src/fresh/check.js';
import { fresh, guests, tuneOf } from '../../src/fresh/index.js';
import { reminds } from '../../src/fresh/known.js';
import { LEVELS } from '../../src/fresh/levels.js';
import { another, mark } from '../../src/fresh/next.js';
import { SHAPES } from '../../src/fresh/shape-list.js';
import { shapesOf, upbeatOf } from '../../src/fresh/shapes.js';
import { PLAYERS, REACH } from '../../src/fresh/players.js';
import { wholeOf, wholes } from '../../src/fresh/whole.js';

const ids = Object.keys(SEEDS), notes = text => line(text).notes.sort((a, b) => a.t - b.t);
const row = (id, many, salt = 1) => { const had = [], out = []; for (let i = 0; i < many; i++) { const own = another(styleOf(id), had, (i * 104729 + 17) * salt); had.push(mark(own)); out.push(own); } return out; };
const whole = own => { const p = M.prepare(build({ style: own.style, own, week: 'oaaaaaaa' })); return M.prepare(nextSteps(p, { outstanding: standsOut(p) }).find(x => x.id === 'song').make(0).project); };
const bars = (p, role) => { const t = p.tracks.find(k => k.role === role), out = []; for (let at = 0; at < p.length - 0.01; at += p.bar) out.push(sounding(p, t.id, at, at + p.bar).filter(h => h.t >= at - 1e-3).map(h => `${(h.t - at).toFixed(2)} ${h.n} ${h.m.x || 0}`).join('|')); return out; };
const share = (a, b) => { const l = b.filter(Boolean); return l.filter(x => a.includes(x)).length / l.length; }, fours = l => l.slice(3).map((_, i) => l.slice(i, i + 4)).filter(w => w.every(Boolean)).map(w => w.join('/'));

test('twenty songs of a style are twenty songs: drums, tunes, keys, tempos', () => {
  for (const id of ['trap', 'pop', 'house']) {
    const own = row(id, 20), songs = own.map(whole), drums = songs.map(p => bars(p, 'drums')), tunes = songs.map(p => new Set(fours(bars(p, 'lead')))); let most = 0; for (let i = 0; i < 20; i++) for (let k = 0; k < 20; k++) if (i !== k) { most = Math.max(most, share(drums[i], drums[k])); assert.ok(![...tunes[i]].some(x => tunes[k].has(x)), `${id} ${i} and ${k} share four bars of the tune`); }
    assert.ok(most <= 1 / 3, `${id}: two songs share ${Math.round(most * 100)} % of their drum bars`); assert.ok(new Set(own.slice(0, 12).map(o => o.key)).size >= 3 && new Set(own.slice(0, 12).map(o => o.bpm)).size >= 3);
  }
});
test('the first song of a style is a written one as it was tested, and no tune comes twice', () => { for (const id of ids) { const l = row(id, 9, 3); assert.deepEqual([l[0].kit, l[0].bpm, l[0].key], [styleOf(id).kit, styleOf(id).bpm, styleOf(id).key]); assert.equal(new Set(l.map(o => o.seeds.turns[0].hook)).size, 9, id); } });
test('songs written whole come soon after the first one, each once, as they are, with a beat of their own', () => {
  assert.ok(wholes().length >= 12 && new Set(wholes().map(w => w.id)).size === wholes().length);
  for (const id of new Set(wholes().map(w => w.style))) { const all = wholes(id), wait = BANDS[id] ? 2 : 1, own = row(id, all.length * wait + 2, 7); assert.deepEqual(own.map(o => o.whole).filter(Boolean).sort(), all.map(w => w.id).sort(), id); assert.ok(own[1].whole && !own[0].whole, id); }
  for (const w of wholes()) { const own = wholeOf(w), t = own.seeds.turns[0], tunes = notes(t.hook); assert.equal(reminds(tunes), null, w.title); assert.deepEqual([own.key, own.bpm, t.chords], [w.key, w.bpm, w.chords]); assert.ok(w.sign, w.title); const mine = bars(whole(own), 'drums').filter(Boolean), usual = bars(whole({ ...fresh(styleOf(w.style), 1, { turn: 0, asWritten: true }) }), 'drums'); assert.ok(share(usual, mine) <= 0.34, `${w.title}: ${Math.round(100 * share(usual, mine))} % of its beat is the usual one`); }
});
test('ten songs of a style are played by several bands, in minor and in major', () => {
  for (const id of Object.keys(BANDS)) for (const salt of [1, 5]) { const own = row(id, 10, salt), named = own.map(o => o.seeds.parts.map(p => p.name).join()), minor = own.filter(o => o.key.endsWith('minor')).length; assert.ok(new Set(named).size >= 4, `${id}: ${new Set(named).size} bands`); assert.ok(own.every((o, i) => !i || (o.band || null) !== (own[i - 1].band || null)), `${id}: the same band twice in a row`); assert.ok(id === 'trap' ? minor >= 7 : minor >= 3 && minor <= 8, `${id}: ${minor} of ten in minor`); }
  for (const [id, l] of Object.entries(BANDS)) for (const b of l) { const mine = new Set(b.parts.map(p => p.voice)), usual = SEEDS[id].parts.map(p => p.voice); assert.ok(usual.filter(v => mine.has(v)).length <= 3, `${id} ${b.id} is the usual band`); for (const bar of b.parts.flatMap(p => [...(p.figures || []).flat(), ...(p.verse || [])])) assert.ok(Math.abs(bar.split(' ').reduce((n, x) => n + +x.split(':')[1], 0) - 4) < 0.01, `${id} ${b.id}: ${bar}`); }
});
test('a whole song plays the drums it names, and no instrument has the name of what a person sings', () => { for (const w of wholes()) { const own = wholeOf(w); for (const [row, sound] of Object.entries(w.sounds || {})) assert.equal(own.kit.find(r => r[0] === row)?.[1], sound, `${w.title} ${row}`); for (const p of own.seeds.parts) assert.doesNotMatch(p.name, /^(second )?voice$/i, w.title); assert.deepEqual(Object.keys(w.beat).filter(k => !['hook', 'verse', 'build', 'fill', 'last'].includes(k)), [], w.title); if (w.opens) assert.ok(own.seeds.parts.some(p => p.name === w.opens), w.title); for (const k of Object.keys(w.level || {})) assert.ok(k === 'Drums' || own.seeds.parts.some(p => p.name === k), `${w.title}: ${k}`); } });
test('a tune in another shape: every bar is whole, what runs up to the hook also stands before the first one, and who had one shape has had the tune', () => {
  const full = (text, n, what) => { const l = text.split(' | '); assert.equal(l.length, n, what); l.forEach((b, i) => assert.ok(Math.abs(b.trim().split(/\s+/).reduce((a, e) => a + +e.split(':')[1], 0) - 4) < 0.02, `${what} bar ${i + 1}: ${b}`)); };
  for (const id of Object.keys(SHAPES)) { const [style, turn] = id.split('-'), old = fresh(styleOf(style), 5, { turn: +turn, asWritten: true });
    shapesOf(style, +turn).forEach((_, i) => { const what = `${id} shape ${i + 1}`, t = tuneOf({ style, turn: +turn, shape: i + 1 }), up = upbeatOf(t.hook); full(t.hook, 8, what); full(t.answer, 8, what); full(t.tune, 8, what); full(t.pre.tune, 4, what);
      if (up) for (const part of [t.pre.tune, t.tune, t.bridge.tune]) assert.ok(part.endsWith(up.up.map(e => `${e.what}:${+e.len.toFixed(4)}`).join(' ')), `${what}: ${part}`);
      const own = fresh(styleOf(style), 5, { turn: +turn, shape: i + 1, asWritten: true }), p = M.prepare(build({ style, own, week: 'oshapes1' })); assert.ok(p.tracks.length > 3, what);
      for (let seed = 0; seed < 4; seed++) { const next = another(styleOf(style), [mark(own)], seed); assert.notEqual(mark(next).tune, mark(old).tune, what); assert.ok(!mark(next).fours.some(x => mark(own).fours.includes(x)), what); } }); }
});
test('songs in a row do not all begin on the one and rise in bar 7', () => {
  let bar7 = 0, one = 0, n = 0; for (let salt = 1; salt < 5; salt++) { const had = []; for (let i = 0; i < 26; i++) { const m = mark(another(styleOf(ids[(i * 5 + salt) % ids.length]), had, (i * 104729 + 17) * salt)); had.push(m); n++; const [peak, start] = m.shape.split(' '); if (peak === '7') bar7++; if (start === 'on') one++; } }
  assert.ok(bar7 / n < 0.4, `bar 7 in ${bar7} of ${n}`); assert.ok(one / n < 0.5, `on the one in ${one} of ${n}`);
});
test('a song written as a story is laid out as it was written: its bridge, every note and every word, and its last word last', () => {
  const songs = wholes().filter(w => w.story); assert.ok(songs.length >= 3); for (const w of songs) for (const recent of [undefined, ['one song before']]) {
    const p = M.prepare(build({ style: w.style, own: wholeOf(w), title: w.title, week: 'ostory01' })), b = best(p), q = M.prepare(M.checked(arranged(p, plan(p, { take: [b.from, b.to], ...(recent ? { recent } : {}) })))), lead = q.tracks.find(t => t.role === 'lead').id, two = w.story === 'story';
    assert.deepEqual(q.sections.map(s => s.name.replace(/ \d$/, '')), ['Intro', 'Verse', ...(two ? ['Pre-Chorus'] : []), 'Chorus', 'Verse', 'Pre-Chorus', 'Chorus', 'Bridge', 'Chorus'], w.title);
    const said = q.sections.map(s => sounding(q, lead, s.t, s.t + s.len - 0.01).filter(h => h.t >= s.t - 0.01).map(h => h.m.w).join(' ')), text = k => w.words[k].replaceAll(' / ', ' ').replace(/-(?=\S)/g, '- '); assert.deepEqual(said, ['', text('verse'), ...(two ? [text('pre')] : []), text('hook'), text('verse2'), text('pre2'), text('hook'), text('bridge'), text('last')], w.title);
  }
  for (const w of songs) for (const meter of ['3/4', '6/8', '12/8']) assert.ok(build({ style: w.style, own: wholeOf(w), meter, week: 'ostory02' }).patterns.length, `${w.title} ${meter}`);
});
test('two songs that are one tune in two keys are told apart from others', () => { const [a, b] = ['synthwave', 'drill'].map((id, i) => mark(fresh(styleOf(id), 3, { turn: [1, 0][i], asWritten: true }))); assert.ok(a.fours.some(x => b.fours.includes(x))); });
test('the same number makes the same song', () => { for (const id of ids) assert.deepEqual(fresh(styleOf(id), 4711), fresh(styleOf(id), 4711)); });
test('tunes the page writes keep the rules of the written ones and are none of the old tunes on the list', () => {
  for (const id of ids) for (let i = 1; i < 9; i++) { const own = fresh(styleOf(id), i * 7919); assert.deepEqual(own.wrong, [], `${id} ${i}`); }
  const [frere, scale] = ['D4:.5 E4:.5 F#4:.5 D4:.5 D4:.5 E4:.5 F#4:.5 D4:.5', 'C4:1 D4:1 E4:1 F4:1 G4:1 A4:1 B4:1 C5:1'].map(notes); assert.equal(reminds(frere), 'Frère Jacques'); assert.equal(reminds(scale), null); assert.equal(typeof faults, 'function');
});
test('every instrument exists, has a measured level and is played where it can play', () => {
  for (const id of ids) {
    for (const [k, l] of Object.entries(BEATS[id].sounds)) for (const v of l) assert.ok(KITS[v] || DRUMS[v], `${id} ${k} ${v}`); for (const l of Object.values(PLAYERS[id])) for (const v of l.flat()) if (/^[a-zA-Z][\w-]+$/.test(v)) assert.ok(KITS[v] || VOICES[v], `${id} ${v}`);
    for (const own of [...row(id, 6, 5), ...guests(styleOf(id)).map((tune, i) => fresh(styleOf(id), i * 31 + 5, { tune }))]) { if (own.kit === styleOf(id).kit || own.turn !== null) continue; const up = ((parseKey(own.key).tonic - parseKey(own.home).tonic + 18) % 12) - 6; for (const part of own.seeds.parts) { if (part.tune) { const r = REACH[part.voice], t = own.seeds.turns[0], l = [t.hook, t.tune, t.pre.tune, t.bridge.tune].flatMap(x => notes(x).map(m => m.n + up)); if (r) assert.ok(Math.min(...l) >= r[0] && Math.max(...l) <= r[1], `${id} ${own.from} ${part.voice} ${Math.min(...l)}-${Math.max(...l)}`); } if (own.whole && !BANDS[id]?.some(b => b.id === own.band)) { const w = wholes(id).find(x => x.id === own.whole); assert.ok(!w.players || w.level[part.name] > 0, `${w.title} ${part.name}: no level`); } else if (own.band) assert.ok(BAND_LEVELS[id][own.band][part.name], `${id} ${own.band} ${part.name}`); else if (PLAYERS[id][{ backing: 'echo', lead: 'lead' }[part.role]]) assert.ok(LEVELS[id][part.name]?.[part.voice], `${id} ${part.name} ${part.voice}`); } }
  }
});
