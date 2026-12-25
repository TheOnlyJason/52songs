import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { addAudio, prepare, repeatSection } from '../../src/model.js';
import { setKind } from '../../src/brain/corrections.js';
import { hookOf } from '../../src/ghost/hooks.js';
import { verse } from '../../src/words/fit.js';
import { facts } from '../../src/brain/facts.js';
import { STYLES, build as style } from '../../src/rack/styles.js';
import { plan } from '../../src/arrange/forms.js';
import { build } from '../../src/arrange/build.js';
import { sounding } from '../../src/score.js';
import { KINDS, choose, lay, placeIn, secondsOf } from '../../src/clip/stretch.js';
import { coverIs, titled } from '../../src/clip/cover.js';
import { fitted } from '../../src/clip/paint.js';
import { linesOf, rowsOf, sceneOf, signOf, textOf, voiceOf } from '../../src/clip/scene.js';
import { BLOCK, CHEST, freePlace, within } from '../../src/clip/place.js';
import { LONGEST, answer, nameFor, nameOf, openers, post, question } from '../../src/clip/say.js';
import { SIGNS, ask, called, checked, drawings } from '../../src/clip/signs.js';
import { closed, levelled } from '../../src/clip/sound.js';

const week = w => prepare(JSON.parse(fs.readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url)))), W1 = week('01'), W12 = week('12'), kind = id => KINDS.find(k => k.id === id).make;
const styles = STYLES.filter(s => s.id !== 'empty').map(s => { let p = style({ style: s.id }); p = prepare(p.project || p); const b = build(p, plan(p, {})); return [s.id, prepare(b.project || b)]; }), all = [['01', W1], ['12', W12], ...styles];
const near = (a, b, e = 1e-4) => Math.abs(a - b) < e;

test('every song gives three clips of 15 to 30 s in whole bars, and is not changed by it', () => {
  for (const [id, p] of all) { const was = JSON.stringify(p), w = choose(p, facts(p)); for (const k of KINDS) { const c = k.make(p, w); assert.ok(c, `${id} ${k.id}`); const s = secondsOf(p, c.len); assert.ok(s >= 13.4 && s <= 31.2, `${id} ${k.id}: ${s}`); assert.ok(near(c.len / p.bar, Math.round(c.len / p.bar)), `${id} ${k.id}: whole bars`); assert.ok(c.p.clips.every(x => x.t >= 0 && x.t + x.len <= c.len + 1e-4), `${id} ${k.id}: inside`); } assert.equal(JSON.stringify(p), was); }
});
test('the title line comes first, at the very beginning', () => {
  for (const [p, first] of [[W1, "It's day one"], [W12, 'No results found']]) { const c = kind('sing')(p, choose(p, facts(p))), l = sceneOf(c).lines; assert.ok(textOf(l[0]).startsWith(first), textOf(l[0])); assert.ok(l[0].from < 1, `${l[0].from}`); assert.equal(l[0].on, 0); assert.ok(c.turned); }
  const w = choose(W12, facts(W12)), c = kind('sing')(W12, { ...w, first: false }); assert.ok(!c.turned && sceneOf(c).lines[0].from > 3, 'or the stretch as it stands'); assert.ok(sceneOf(c).lines.every(l => !/^Mm/.test(textOf(l))), 'humming is not written out');
});
test('a clip plays the notes of its stretch, each one once', () => {
  for (const [id, p] of all) { const w = choose(p, facts(p)), c = kind('sing')(p, w); if (c.twice) continue; for (const t of p.tracks) { if (t.mute || t.id === voiceOf(p, w.from, w.to)?.id) continue; const key = h => `${h.n} ${(Math.round(h.m.l * 1e3) / 1e3)}`, x = sounding(p, t.id, w.from, w.to - 1e-3).map(key).sort(), y = sounding(c.p, t.id, 0, c.len - 1e-3).map(key).sort(); if (c.where(0) >= w.from) assert.deepEqual(y, x, `${id} ${t.id}`); } }
});
test('built up brings one instrument more with every step, then the whole hook', () => {
  for (const [id, p] of all) { const c = kind('built')(p, choose(p, facts(p))); assert.ok(c.names.length >= 2 && c.names.length <= 5, id); c.names.forEach((n, i) => { const on = new Set(c.p.tracks.filter(t => sounding(c.p, t.id, n.from, n.to - 1e-3).length).map(t => t.id)), lead = voiceOf(p, 0, p.length)?.id; on.delete(lead); assert.deepEqual([...on].sort(), c.names.slice(0, i + 1).map(m => m.track).filter(x => on.has(x)).sort(), `${id} step ${i + 1}`); assert.ok(on.has(n.track), `${id}: ${n.text} plays`); }); }
});
test('your turn: the same bars again without the voice, and its lines as empty blocks', () => {
  for (const [id, p] of all) {
    const c = kind('turn')(p, choose(p, facts(p))), at = c.turnAt; assert.equal(at * 2, c.len); assert.equal(sounding(c.p, c.lead, at + 1e-3, c.len).length, 0, `${id}: the voice is gone`);
    for (const t of p.tracks) { if (c.voices.has(t.id)) { assert.equal(sounding(c.p, t.id, at + 1e-3, c.len).length, 0, `${id}: ${t.id} is gone`); continue; } const l = (a, b, d) => sounding(c.p, t.id, a, b - 1e-3).map(h => `${(h.t - d).toFixed(3)} ${h.n}`); assert.deepEqual(l(0, at, 0), l(at, c.len, at), `${id} ${t.id}`); }
    const s = sceneOf(c); if (s.lines.length) { const n = s.lines.filter(l => !l.blank).length; assert.equal(s.lines.length, n * 2); s.lines.slice(n).forEach((l, i) => assert.ok(near(l.from - at, s.lines[i].from))); } assert.match(s.facts, /BPM$/);
  }
});
test('no four seconds in which only the lights change', () => {
  for (const [id, p] of all) for (const k of KINDS) { const c = k.make(p, choose(p, facts(p))), s = sceneOf(c), marks = [0, ...s.lines.flatMap(l => l.syl.map(x => x.t)), ...s.tune.flatMap(f => f.notes.map(n => n.t)), ...s.names.map(n => n.from), s.flip, s.len].sort((a, b) => a - b); for (let i = 1; i < marks.length; i++) assert.ok((marks[i] - marks[i - 1]) * s.spb < 5.6, `${id} ${k.id}: ${((marks[i] - marks[i - 1]) * s.spb).toFixed(1)} s from beat ${marks[i - 1]}`); }
});
test('letters are large and stay clear of what the apps lay over the picture', () => {
  const measure = w => w.length * 0.44; for (const p of [W1, W12]) for (const l of sceneOf(kind('sing')(p, choose(p, facts(p)))).lines) for (const r of rowsOf(l, measure, { width: 860, gap: 26, high: 380, tall: 880 })) assert.ok(r.size >= 110, `${textOf(l)}: ${r.size}`);
});
test('curves, sweeps and time effects come along to where a block now lies', () => {
  const p = { ...W1, tracks: W1.tracks.map(t => t.id === 'bass' ? { ...t, lines: { vol: [[136, 0.2], [204, 1]] } } : t), times: [{ id: 'e1', t: 150, len: 2, k: 'stutter', cy: 0.5 }] }, q = lay(p, [{ from: 170, len: 34, at: 0 }, { from: 136, len: 34, at: 34 }], 68), l = q.tracks.find(t => t.id === 'bass').lines.vol;
  assert.ok(near(l[0][1], 0.6, 0.01) && near(l.find(x => near(x[0], 34) && x[1] < 0.5)[1], 0.2, 0.01), JSON.stringify(l)); assert.ok(near(q.times[0].t, 48)); assert.ok(q.tracks.every(t => t.fx.every(u => !u.on?.length))); assert.equal(placeIn([{ from: 170, len: 34, at: 0 }, { from: 136, len: 34, at: 34 }])(40), 142);
});
test('first lines and the text to post', () => {
  for (const [id, p] of all) for (const k of KINDS) { const s = sceneOf(k.make(p, choose(p, facts(p)))), l = openers(p, s), t = post(p, s), [text, tags] = t.split('\n'); assert.equal(new Set(l).size, 3); assert.ok(l.every(x => x && x.length <= LONGEST)); assert.ok(text.length <= 150, `${id}: ${text.length}`); assert.equal(text.includes(`${p.key}, ${Math.round(p.bpm)} BPM`), Boolean(s.turnAt || !s.lines.length), id); assert.ok(tags.split(' ').length >= 3 && tags.split(' ').length <= 5); }
  assert.equal(answer({ lines: 'x' }), null); assert.equal(answer(null), null); const a = answer({ lines: ['a\nb', 3, 'c'.repeat(99)], text: 5, tags: ['#New Song', '!!'] }); assert.deepEqual([a.lines[0], a.lines.length, a.text, a.tags], ['a b', 2, '', ['#newsong']]); assert.ok(a.lines[1].length <= LONGEST);
});
test('the sound goes round: its tail lies under its beginning, and the limiter does not jump at the seam', () => {
  assert.deepEqual([...closed([Float32Array.from([1, 0, 0, 0.5, 0.25])], 3)[0]], [1.5, 0.25, 0]); const n = 44100, x = Float32Array.from({ length: n }, (_, i) => Math.sin(i * 2 * Math.PI * 100 / n) * (i < 3000 || i > n - 3000 ? 1 : 0.2)), [y] = levelled([x, x], 6, -1); let top = 0; for (const v of y) top = Math.max(top, Math.abs(v)); assert.ok(top <= 10 ** (-1 / 20) + 1e-4, `${top}`); assert.ok(Math.abs(y[0] - y[n - 1]) < 0.03); assert.ok(top > 0.85);
});
test('a recorded voice is the voice: the words of the muted guide stay on it, and it goes where the voice goes', () => {
  const q = addAudio(W1, { src: 'own:x', dur: 24, name: 'Me', t: 432 }), p0 = Array.isArray(q) ? q[0] : q, p = { ...p0, tracks: p0.tracks.map(t => t.id === 'vocal' ? { ...t, mute: true } : t) }, me = p.tracks.find(t => t.kind === 'audio').id, w = { from: 432, to: 500 }, s = sceneOf(kind('sing')(p, w)); assert.ok(textOf(s.lines[0]).startsWith("It's day one")); assert.ok(s.sung);
  const c = kind('turn')(p, w), plays = (a, b) => c.p.clips.some(x => c.p.patterns.find(y => y.id === x.p).track === me && x.t < b - 0.01 && x.t + x.len > a + 0.01); assert.ok(plays(0, c.turnAt)); assert.ok(!plays(c.turnAt, c.len)); assert.ok(sounding(c.p, 'answer', c.turnAt, c.len).length, 'the band goes on'); assert.ok(!kind('built')(p, w).names.some(n => n.track === me));
});
test('a hook that somebody has sung goes first, with the words of the blocks that were made silent for it', () => {
  const r = addAudio(W1, { src: 'own:x', dur: 24, name: 'Me', t: 135 }), p0 = Array.isArray(r) ? r[0] : r, voice = new Set(W1.patterns.filter(q => q.track === 'vocal').map(q => q.id)), p = { ...p0, clips: p0.clips.map(c => voice.has(c.p) && c.t >= 134 && c.t < 204 ? { ...c, mute: true } : c) }, w = choose(p, facts(p)); assert.equal(w.from, 136); const s = sceneOf(kind('sing')(p, w)); assert.ok(textOf(s.lines[0]).startsWith("It's day one"), textOf(s.lines[0])); assert.ok(s.sung); assert.equal(sounding(kind('sing')(p, w).p, 'vocal', 0, 68).length, 0, 'the guide stays silent');
});
test('a date is no name', () => { for (const title of ['Tune, Thu, Dec 24 05:54 AM', 'New song 3', 'My Trap song', 'Take 2']) { const p = { ...W1, title }, s = sceneOf(kind('sing')(p, choose(p, facts(p)))); assert.equal(nameOf(p), '', title); assert.match(nameFor(p, s), /^It's day one/); assert.ok(!openers(p, s, 432).some(x => x.includes(title))); assert.ok(!post(p, s).includes(title)); } assert.equal(nameOf(W1), 'Day One (Again)'); });
test('solo: only what is heard is shown', () => { const p = { ...W1, tracks: W1.tracks.map(t => t.id === 'bass' ? { ...t, solo: true } : t) }, w = choose(W1, facts(W1)); assert.equal(sceneOf(kind('sing')(p, w)).lines.length, 0); const v = { ...W1, tracks: W1.tracks.map(t => t.id === 'vocal' ? { ...t, solo: true } : t) }; assert.equal(kind('turn')(v, w), null); });
test('no kind ends in the middle of a sentence', () => { const t = kind('turn')(W12, choose(W12, facts(W12))), l = sceneOf(t).lines; assert.equal(textOf(l.filter(x => !x.blank).at(-1)), 'Just you in my arms right now'); assert.equal(textOf(phrasesOf(W1).find(x => /two/i.test(textOf(x)))).match(/fifty-\w+/i)?.[0].toLowerCase(), 'fifty-two'); });
const phrasesOf = p => linesOf(p, 432, 500, 'vocal');
test('one line: the picture changes on the lines and the bars, and nothing that is sung is cut off at the end', () => {
  for (const [id, p] of all) for (const k of KINDS) { const c = k.make(p, choose(p, facts(p))), s = sceneOf(c), end = s.len - 0.3 / s.spb; assert.ok(s.flips.length >= 1 && s.flips.every(f => f > 0 && f < s.len), `${id} ${k.id}`); for (const f of s.flips) assert.ok(!s.lines.some(l => l.on < f - 1e-6 && l.off > f + 1e-6), `${id} ${k.id}: a line keeps its colour`); for (const l of s.lines) for (const x of l.syl) assert.ok(x.t + x.l <= Math.max(end, x.t + 0.11), `${id} ${k.id}: ${x.w}`); if (!s.lines.length) assert.ok(s.chords.length >= 2, `${id}: chords`); }
});
test('built up: the first three seconds have the whole hook, then it is taken apart', () => { let n = 0; for (const [id, p] of all) { const w = choose(p, facts(p)), c = kind('built')(p, w); if (!c.taste) continue; n++; assert.ok(secondsOf(p, c.taste) <= 4.9, id); assert.equal(c.names[0].from, c.taste); const lead = voiceOf(p, w.from, w.to); assert.ok(sounding(c.p, lead.id, 0, c.taste / 2).length || linesOf(c.p, 0, c.taste, lead.id).length, `${id}: the tune is in it`); assert.ok(new Set(c.p.tracks.filter(t => sounding(c.p, t.id, 0, c.taste - 0.01).length)).size > c.names.length - 1, id); } for (const [p, first] of [[W1, "It's day one again!"], [W12, 'No results found']]) { const c = kind('built')(p, choose(p, facts(p))), l = sceneOf(c).lines.filter(x => x.from < c.hookAt - p.bar / 2); assert.deepEqual(l.map(textOf), [first]); } assert.ok(n >= 16, `${n} of ${all.length}`); });
test('effects on the whole song and the curve of a group come along, in every kind', () => {
  const w = choose(W1, facts(W1)), p = { ...W1, groups: [{ id: 'g1', name: 'Rhythm', lines: { vol: [[0, 0], [430, 0], [432, 1], [500, 1], [524, 0]] } }], tracks: W1.tracks.map(t => ['drums', 'bass'].includes(t.id) ? { ...t, group: 'g1' } : t), times: [{ id: 'e1', t: 470, len: 2, k: 'stutter', cy: 0.5 }] };
  for (const k of KINDS) { const c = k.make(p, w), l = c.p.groups[0].lines?.vol || []; assert.ok(l.every(x => x[1] > 0.99 || x[0] >= c.len), `${k.id}: ${JSON.stringify(l)}`); if (k.id === 'sing') assert.deepEqual(c.p.times.map(e => +c.where(e.t).toFixed(3)), [470]); else for (const e of c.p.times || []) assert.ok(Math.abs(c.where(e.t) - 470) < 0.01, k.id); assert.equal(new Set((c.p.times || []).map(e => e.id)).size, (c.p.times || []).length); }
});
test('nothing in the song: no clip, no crash', () => { const p = { ...W1, clips: [] }; assert.doesNotThrow(() => choose(p, facts(p))); assert.equal(kind('built')(p, { from: 0, to: 16 }), null); assert.equal(kind('turn')(p, { from: 0, to: 16 }), null); assert.equal(linesOf(p, 0, 16, 'vocal').length, 0); });
test('signs: ours are whole, words call them up only when they fit', () => {
  assert.ok(SIGNS.length >= 14); for (const s of SIGNS) { const c = checked(s); assert.ok(c, s.id); assert.equal(c.shapes.length, s.shapes.length); assert.ok(c.shapes.some(x => x.on), s.id); } assert.equal(new Set(SIGNS.map(s => s.id)).size, SIGNS.length);
  assert.equal(called('Day One (Again)', ['She kept count of the restarts:'])?.id, 'tally'); assert.equal(called('No Results Found', [])?.id, 'search'); assert.equal(called('My Pop song 2', []), null); assert.equal(called('Glass Boats', ['I hold you now']), null, 'one passing word is not enough'); assert.equal(called('', []), null);
});
test('the section somebody called the chorus is the hook, one they called a verse is not', () => {
  const loop = prepare(style({ style: 'pop' })), three = prepare(repeatSection(prepare(repeatSection(loop, 0)), 1)), said = prepare(setKind(three, 1, 'hook')); assert.equal(choose(three, facts(three)).from, three.sections[0].t); assert.equal(choose(said, facts(said)).from, three.sections[1].t);
  const [, p] = styles.find(s => s[0] === 'pop'), at = q => q.sections.findIndex(s => s.t === choose(q, facts(q)).from), i = at(p), q = prepare(setKind(p, i, 'verse')); assert.ok(p.sections[i].hook); assert.notEqual(at(q), i); assert.ok(facts(q).sections[at(q)].hook);
});
test('the first line comes from the hook, not from what is sung before it, and is not the line that stands in the picture anyway', () => {
  const [, p] = styles.find(s => s[0] === 'pop'), { track, from } = hookOf(p), above = p.sections[p.sections.findIndex(s => s.t === from) - 1]; assert.notEqual(p.tracks.find(t => t.id === track).role, 'vocal');
  const q = [[above, 'He looks down the hall\nsay my name before you go'], [p.sections.find(s => s.t === from), 'I left the light on\nin case you came back home\nyou came back home too late']].reduce((q, [s, text]) => prepare(verse(q, track, [{ from: s.t, to: s.t + s.len }], text).project), p), l = openers(q, sceneOf(kind('sing')(q, { from, to: from + 32 })));
  assert.equal(l[0], 'you came back home too late'); assert.ok(!l.some(x => /hall|before you go/.test(x))); assert.ok(/Title: none yet/.test(question({ ...q, title: 'My Pop song' }, sceneOf(kind('sing')(q, { from, to: from + 32 })))[0].content), 'a name that the page gave is no title');
});
const LOOKED = (paint, n = 4) => Array.from({ length: n }, () => { const w = 54, h = 96, data = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = paint(x / w, y / h); data.set([...c, 255], (y * w + x) * 4); } return { w, h, data }; }), WALL = [120, 130, 140], HAIR = [40, 30, 28], oval = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
test('words on a film stand clear of the face, its neck and its hair, for every colour of skin', () => {
  for (const skin of [[241, 205, 180], [198, 145, 112], [120, 78, 55], [84, 54, 40]]) for (const [cy, name] of [[0.4, 'usual'], [0.3, 'high'], [0.72, 'low']]) {
    const { x, y } = freePlace(LOOKED((u, v) => oval(u, v, 0.5, cy, 0.2, 0.14) || (Math.abs(u - 0.5) < 0.08 && v > cy && v < cy + 0.18) ? skin : oval(u, v, 0.5, cy - 0.06, 0.24, 0.16) ? HAIR : v > cy + 0.18 ? [235, 235, 238] : WALL)), top = (y - BLOCK.h / 2) / 1920, end = (y + BLOCK.h / 2) / 1920;
    assert.ok(end <= cy - 0.14 || top >= cy + 0.13, `${name} ${skin}: words at ${top.toFixed(2)} to ${end.toFixed(2)}, face around ${cy}`); assert.ok(x > 400 && x < 680); if (cy < 0.5) assert.ok(top > cy, `${name}: on the chest`);
  }
  assert.ok(freePlace(LOOKED(() => WALL)).y > 1300, 'nobody in the picture: low'); assert.deepEqual(freePlace([]), { ...CHEST, covers: false }); assert.deepEqual(within({ x: -9, y: 5000 }), { x: 400, y: 1620 });
});
test('a film has words on it and nothing else, in two ways', () => { const c = kind('sing')(W1, choose(W1, facts(W1))), f = { x: 0.5, y: 0.5, place: CHEST }; assert.equal(sceneOf(c, { film: f }).film.words, 'strip'); assert.equal(sceneOf(c, { film: f, look: 'lights' }).film.words, 'edge'); assert.deepEqual(sceneOf(c, { film: f, look: 'falls' }).tune, []); });
test('a name that the page gave calls up no sign and does not go to Claude', () => { const [, p] = styles.find(s => s[0] === 'house'), at = title => signOf({ ...p, title }); assert.equal(at('My House song'), null); assert.ok(at('Paper House')); assert.ok(!ask({ ...p, title: 'My House song' }, [])[0].content.includes('My House song')); assert.ok(ask({ ...p, title: 'Paper House' }, [])[0].content.includes('Title: Paper House')); });
test('signs: a drawing from outside is made safe or dropped', () => {
  const good = { name: 'Crib', shapes: [{ k: 'rect', x: 0.1, y: 0.4, w: 0.8, h: 0.4, c: 'paper', on: 'kick' }, { k: 'line', p: [[0, 0], [1, 1]], w: 9 }] }, c = checked(good); assert.equal(c.shapes[1].w, 0.2); assert.equal(c.shapes[0].do, 'grow'); assert.equal(c.act, 'float'); assert.equal(checked({ ...good, act: 'run' }).act, 'run'); const but = f => { const o = JSON.parse(JSON.stringify(good)); f(o); return checked(o); };
  assert.equal(but(o => { o.shapes[0].x = '0.1'; }), null); assert.equal(but(o => { o.shapes[0].k = 'constructor'; }), null); assert.equal(but(o => { o.shapes[0].c = 'red'; }), null); assert.equal(but(o => { delete o.shapes[0].on; }), null, 'nothing moves'); assert.equal(but(o => { o.shapes = Array(25).fill(o.shapes[0]); }), null); assert.equal(but(o => { o.shapes[1].p = [[0, null], [1, 1]]; }), null); assert.equal(but(o => { o.shapes = [{ k: 'circle', x: 0.5, y: 0.5, r: 0.05, on: 'kick' }, { k: 'circle', x: 0.5, y: 0.5, r: 0.04 }]; }), null, 'too small to see'); assert.equal(but(o => { o.act = 'eval'; }).act, 'float'); assert.equal(but(o => { o.name = '<img>\n'; }).name, 'img');
  for (const o of [null, 3, {}, { drawings: 'x' }, { drawings: [null, 1, {}] }]) assert.deepEqual(drawings(o), []); assert.equal(drawings({ drawings: [good, good, good, good] }).length, 3);
});

test('a cover comes from the song alone: colour, title, sign or tune', () => { const a = coverIs(W1); assert.deepEqual(a, coverIs(structuredClone(W1))); assert.equal(a.title, W1.title); assert.ok(a.sign && a.notes.length); const [, p] = styles.find(s => s[0] === 'house'), own = coverIs({ ...p, title: 'My House song' }); assert.equal(own.title, ''); assert.ok(own.notes.length || own.len > 0); const none = coverIs({ ...p, title: 'Nothing yet', patterns: [], clips: [] }); assert.deepEqual([none.title, none.notes], ['Nothing yet', []]); });
test('the title of a cover fills its box and loses no word', () => { const wide = s => s.length * 0.45; for (const t of ['Oh', 'Snow Day (Spoon Under My Pillow)', 'Unquestionably', 'one two three four five six seven']) { const { size, rows } = titled(t, wide, 150, 80); assert.equal(rows.join(' '), t); assert.ok(rows.length <= 4 && rows.every(r => wide(r) * size <= 150.01) && rows.length * size * 0.92 <= 80.01); } assert.deepEqual(titled('', wide, 9, 9).rows, []); });

test('a wall that has nearly the colour of skin is no face, a cap, dark glasses or a beard hide none', () => {
  let seed = 5; const d = () => { seed = Math.imul(seed, 1103515245) + 12345 | 0; return ((seed >>> 16) & 32767) / 32768; }, W = 54, H = 96, inside = (x, y, X, Y, a, b) => ((x - X) / a) ** 2 + ((y - Y) / b) ** 2 < 1, one = (skin, wall, o) => { const data = new Uint8ClampedArray(W * H * 4), { x: cx = 27, y: cy = 34, r = 10 } = o; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let c = wall.map(v => v * (1.06 - 0.2 * y / H - 0.08 * x / W)); if (inside(x, y, cx, cy + r * 3.7, r * 2.3, r * 2.3)) c = [60, 90, 140]; if (inside(x, y, cx, cy - r * 0.3, r * 1.2, r * 1.4)) c = o.cap ? [170, 30, 40] : [40, 30, 26]; if (inside(x, y, cx, cy, r, r * 1.35)) c = o.cap && y < cy - r * 0.55 ? [170, 30, 40] : o.beard && y > cy + r * 0.35 ? [50, 36, 30] : o.glasses && Math.abs(y - cy + r * 0.15) < r * 0.3 ? [18, 18, 20] : skin; c.forEach((v, k) => { data[(y * W + x) * 4 + k] = v + (d() - 0.5) * 14; }); } return { w: W, h: H, data }; };
  let good = 0, all = 0; for (const skin of [[241, 206, 184], [201, 143, 110], [141, 93, 66], [62, 40, 31]]) for (const wall of [[232, 230, 225], [205, 182, 150], [125, 138, 134], [25, 24, 30]]) for (const o of [{}, { cap: 1 }, { glasses: 1 }, { beard: 1 }, { cap: 1, beard: 1, glasses: 1 }, { x: 44 }, { y: 62 }]) { const p = freePlace([1, 2, 3].map(() => one(skin, wall, o))), top = ((o.y || 34) - 13.5) * 20, end = top + 540; all++; if (p.y - 195 > end - 40 || p.y + 195 < top + 40) good++; } assert.ok(good >= all * 0.95, `${good} of ${all}`);
});
test('the first line grows into rows, up to four, and keeps its words', () => { const wide = s => s.length * 0.4; for (const t of ['Oh', 'POV: you finally wrote the song about it', 'an extraordinarilylongwordthatfitsnowhere here']) for (const size of [55, 92, 184]) { const { size: z, rows } = fitted(t, wide, 850, size); assert.equal(rows.join(' '), t); assert.ok(rows.length <= 4 && z <= size && rows.every(r => wide(r) * z <= 850.01), JSON.stringify([size, z, rows])); } });
