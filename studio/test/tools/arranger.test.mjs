import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../../src/model.js';
import { apply, OPS } from '../../src/ops.js';
import { compile } from '../../src/compile.js';
import { inKey, parseKey } from '../../src/theory.js';
import { best, read } from '../../src/arrange/cast.js';
import { FORMS, plan, recast, sungAs } from '../../src/arrange/forms.js';
import { build, energy, everywhere, isOwn, left, voiceIn } from '../../src/arrange/build.js';
import { RESHAPES, arranged, asPlan, reshape } from '../../src/arrange/again.js';
import { install, readPlan } from '../../src/arrange/op.js';
import { waysOf } from '../../src/arrange/moves.js';
import { guideForm, threeReshapes, threeShapes, threeTakes } from '../../src/arrange/three.js';
import { STYLES, build as starter } from '../../src/rack/styles.js';
import { chordsOf } from '../../src/brain/harmony.js';
import { EVENTS, possible } from '../../src/arrange/events.js';
import { sounding } from '../../src/score.js';
import * as T from '../../src/times.js';
import { climaxes } from './climaxes.mjs';
import { SEEDS } from '../../src/rack/seeds.js';
import { LOOPS } from './arranger-loops.mjs';

install();
const freeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o) && !(o instanceof Map)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; }, load = w => freeze(M.prepare(JSON.parse(fs.readFileSync(new URL(`../../songs/w${w}.json`, import.meta.url))))), one = load('01'), twelve = load('12');
const songs = { ...LOOPS, w01: one, w12: twelve }, takes = { w01: [35, 43], w12: [38, 46] }, secs = p => p.length * 60 / p.bpm;
const heard = p => { const pats = new Map(p.patterns.map(q => [q.id, q])), l = []; const byId = new Map(p.tracks.map(t => [t.id, t])); for (const c of p.clips) { const q = pats.get(c.p), t = byId.get(q.track); for (let at = c.t - (c.off || 0); at < c.t + c.len - 1e-6; at += q.len) for (const m of q.notes) { const b = at + m.t; if (b >= c.t - 1e-6 && b < c.t + c.len - 1e-6) l.push({ track: t.id, own: isOwn(t), drum: Boolean(t.rows?.length), t: b, end: Math.min(b + m.l, c.cut ? c.t + c.len : Infinity), n: m.n + (c.tr || 0), v: m.v }); } } return l; };
const clashes = (p, from = 0, to = p.length) => { const l = heard(p).filter(m => !m.drum && !m.own && m.n > 20); let bad = 0, all = 0; for (let b = from; b < to; b++) { const on = l.filter(m => m.t < b + 0.05 && m.end > b + 0.1); if (!on.length) continue; all++; if (on.some(x => on.some(y => x.track !== y.track && [1, 11, 13].includes(Math.abs(Math.round(x.n) - Math.round(y.n)))))) bad++; } return all ? bad / all : 0; };

const level = (q, pl, l, fits) => l.map(m => { const i = q.sections.findLastIndex(s => s.t <= m.t + 1e-6), up = pl.sections[i]?.lift || 0, next = pl.sections[i + 1]?.lift || 0; return next && !up && m.t > q.sections[i].t + q.sections[i].len - 2.01 ? { ...m, own: true } : up ? { ...m, n: m.n - up } : next && !fits(m.n) && m.t > q.sections[i].t + q.sections[i].len - q.bar ? { ...m, n: m.n - next } : m; });
for (const name in songs) test(`${name}: a song in every shape`, () => {
  const p = songs[name], b = best(p), take = takes[name]?.map(x => x * p.bar) || [b.from, b.to], own = heard(p).filter(m => m.t >= take[0] - 1e-6 && m.t < take[1]), key = parseKey(p.key), pcs = new Set(own.filter(m => !m.drum).map(m => Math.round(m.n) % 12)), before = clashes(p, take[0], take[1]), shapes = new Set(), first = JSON.stringify(p.clips.slice(0, 9));
  for (const f of FORMS) {
    const pl = plan(p, { take, form: f.id }), q = M.checked(build(p, pl)), e = energy(q), what = `${name} ${f.id}`, l = heard(q); shapes.add(pl.sections.map(s => `${s.kind}${s.bars}${s.play.length}`).join());
    assert.ok(Math.abs(Math.log(secs(q) / pl.seconds)) < 0.25, `${what}: ${secs(q).toFixed(0)} s instead of ${pl.seconds}`);
    const top = Math.max(...e.map(x => x.energy)), hook = Math.max(...e.filter((_, i) => pl.sections[i].kind === 'hook').map(x => x.energy)); assert.ok(hook >= top - 0.001, `${what}: the hook is the fullest, ${pl.sections.map((s, i) => `${s.name} ${e[i].energy}`).join(', ')}`);
    for (const [i, s] of pl.sections.entries()) if (s.kind === 'verse') assert.ok(e[i].energy < hook - 0.04, `${what}: ${s.name} ${e[i].energy} against ${hook}`);
    const bars = Math.round(q.length / q.bar); for (let k = 0; k < bars - 1; k++) assert.ok(q.sections.some(s => s.name === 'False ending' && k === Math.round((s.t + s.len) / q.bar) - 1) || l.some(m => m.t < (k + 1) * q.bar - 1e-6 && m.end > k * q.bar + 1e-6), `${what}: bar ${k + 1} is silent`);
    const wrong = level(q, pl, l, n => pcs.has(Math.round(n) % 12) || inKey(n, key)).filter(m => !m.drum && !m.own && !pcs.has(Math.round(m.n) % 12) && !inKey(m.n, key)); assert.equal(wrong.length, 0, `${what}: out of key ${JSON.stringify(wrong[0])}`);
    const c = clashes(q); assert.ok(c <= before + 0.06, `${what}: clashes on ${(c * 100).toFixed(0)} % of the beats, ${(before * 100).toFixed(0)} % in the loop`);
    const late = l.filter(m => !m.own && m.t > q.length - q.bar + 0.01 && m.drum); assert.ok(late.length <= 1, `${what}: ${late.length} drum hits in the last bar`);
    assert.ok(q.clips.length < 1500 && compile(q).notes.length > 10, what);
  }
  assert.ok(shapes.size >= FORMS.length - 1, `${name}: ${shapes.size} different shapes`); assert.equal(JSON.stringify(p.clips.slice(0, 9)), first);
});
test('a song taken apart and put together again is the same song', () => {
  const list = p => compile(p).notes.map(n => JSON.stringify([n.track, +n.t.toFixed(3), n.n, +n.end.toFixed(2)])).sort(); for (const p of [one, twelve]) { assert.ok(arranged(p)); const q = M.checked(build(p, asPlan(p))); assert.deepEqual(list(q), list(p)); assert.equal(M.changes(p, q).length, 0); }
});
test('a song gets another shape', () => {
  for (const p of [one, twelve]) { const l = Object.fromEntries(RESHAPES.map(r => [r.id, M.checked(build(p, reshape(p, r.id)))])); assert.ok(secs(l.short) < secs(p) * 0.8 && secs(l.long) > secs(p) * 1.1 && secs(l.clip) < 35, Object.entries(l).map(([k, q]) => `${k} ${secs(q).toFixed(0)}`).join()); assert.ok(l.first.sections.findIndex(s => s.hook) <= 1, 'hook first'); assert.ok(l.clip.sections.some(s => s.hook)); }
});
test('an arranged song can be arranged again', () => {
  const p = LOOPS.trap; let q = M.checked(build(p, plan(p, { form: 'pop' }))); const first = q.tracks.filter(t => !isOwn(t)).length; for (const f of ['club', 'ballad']) { q = M.checked(build(q, plan(q, { form: f }))); assert.ok(q.tracks.filter(isOwn).length <= 1); assert.equal(q.tracks.filter(t => !isOwn(t)).length, first); } const r = M.checked(build(q, reshape(q, 'short'))); assert.ok(secs(r) < secs(q));
});
test('sections changed by hand: silent instruments stay silent, every way of playing works', () => {
  for (const name of ['trap', 'waltz', 'six', 'w01']) { const p = songs[name], b = best(p), pl = plan(p, { take: takes[name]?.map(x => x * p.bar) || [b.from, b.to], form: 'pop' }), M0 = read(p, pl.take); for (const [id, T] of M0.tracks) for (const w of waysOf(T)) { if (!T.notes.length || isOwn(T.track)) continue; const s = pl.sections.map((s, i) => i === 1 ? { ...s, play: [id], with: { [id]: [w] } } : s), q = M.checked(build(p, { ...pl, sections: s })), e = energy(q)[1]; assert.ok(e.plays.every(k => k === id || isOwn(q.tracks.find(t => t.id === k))), `${name} ${id} ${w}: ${e.plays}`); } }
  const p = LOOPS.house, pl = plan(p, { form: 'club' }), l = [...pl.sections]; l.splice(1, 0, recast(p, { ...pl, sections: [l[0], { name: 'Bridge', kind: 'bridge', bars: 8, play: [] }, ...l.slice(1)] }, 1)); assert.ok(l[1].play.length); M.checked(build(p, { ...pl, sections: l }));
});
test('the operation: a shape, own sections, a song in another shape, mistakes in plain words', () => {
  const p = LOOPS.trap, go = (q, o) => apply(q, [{ op: 'arrange', ...o }]); let r = go(p, { form: 'festival', seconds: 150 }); assert.deepEqual(r.failed, []); assert.ok(Math.abs(secs(r.project) - 150) < 20); assert.equal(p.sections.length, LOOPS.trap.sections.length); assert.ok(OPS.has?.('arrange') ?? OPS.arrange);
  r = go(p, { sections: [{ name: 'Intro', bars: 4, play: ['Pad'] }, { name: 'Hook', bars: 8, play: 'all', end: ['stop'] }, { name: 'Outro', bars: 4, play: ['Pad', 'Bells'], how: { Bells: ['sparse'] }, end: ['ring'] }] }); assert.deepEqual(r.failed, []); assert.deepEqual(r.project.sections.map(s => s.name), ['Intro', 'Hook', 'Outro']);
  r = go(one, { shape: 'short' }); assert.deepEqual(r.failed, []); r = go(p, { form: 'pop', event: 'gap' }); assert.deepEqual(r.failed, []); for (const bad of [{ form: 'opera' }, { event: 'fireworks' }, { sections: [{ name: 'Intro', bars: 4, play: ['Tuba'] }] }, { shape: 'round' }, { sections: [{ name: 'Intro', bars: 4, play: ['Pad'], how: { Pad: ['backwards'] } }] }]) assert.equal(go(p, bad).failed.length, 1, JSON.stringify(bad));
  assert.ok(readPlan(p, { sections: [{ name: 'Hook', bars: 8, play: ['Pad'], how: { Pad: ['backwards'] }, end: ['boom'] }] }).sections.length === 1, 'a plan by Claude with an unknown way is used without it');
});

test('what a listener would stumble over', () => {
  const last = (q, id) => { const l = heard(q).filter(m => m.track === id), t = Math.max(...l.map(m => m.t)); return l.filter(m => m.t === t).map(m => Math.round(m.n) % 12); };
  let q = build(LOOPS.melody, plan(LOOPS.melody, { form: 'pop', event: 'none' })); assert.deepEqual(last(q, q.tracks[0].id), [7], 'a melody alone comes home');
  q = build(twelve, plan(twelve, { take: takes.w12.map(x => x * twelve.bar), form: 'pop', event: 'none' })); assert.ok(last(q, 'pad').includes(10), 'the last chord is a plain one'); for (const [name, id] of [['trap', 1], ['waltz', 1], ['six', 1]]) { const p = LOOPS[name], q = build(p, plan(p, { form: 'pop' })), pc = parseKey(p.key).tonic; assert.deepEqual(last(q, p.tracks[id].id), [pc], `${name}: the bass ends on the root`); }
  const words = q => { const pats = new Map(q.patterns.map(k => [k.id, k])); return q.clips.filter(c => pats.get(c.p).track === 'vocal').flatMap(c => pats.get(c.p).notes.filter(m => m.t >= (c.off || 0) - 1e-6 && m.t < (c.off || 0) + c.len - 1e-6).map(m => m.w)).filter(Boolean).join(' '); }; const clip = words(build(twelve, reshape(twelve, 'clip'))); assert.match(clip, /^All my life/); assert.match(clip, /then$/, 'the last line is sung to its end');
  const p = M.setTrack(LOOPS.trap, LOOPS.trap.tracks[2].id, { mute: true }), pl = plan(p, { form: 'hiphop' }); assert.ok(pl.sections.every(s => !s.play.includes(p.tracks[2].id)), 'an instrument that is switched off is not counted on');
  const [r, id] = M.addAudio(LOOPS.trap, { src: 'x'.repeat(8), dur: 32 * 60 / 142, name: 'Voice', t: 0 }), a = M.setTrack(M.checked(r), id, { role: 'vocal' }), ap = plan(a, { form: 'pop' }), b = M.checked(build(a, ap)), pats = new Map(b.patterns.map(k => [k.id, k])), voice = b.clips.filter(c => pats.get(c.p).track === id); assert.ok(voice.length); for (const c of voice) { const i = b.sections.findIndex(s => c.t >= s.t - 1e-6 && c.t < s.t + s.len); assert.ok(['hook', 'bridge', 'break'].includes(ap.sections[i].kind), b.sections[i].name); if (ap.sections[i].end.includes('stop')) assert.ok(c.t + c.len <= b.sections[i].t + b.sections[i].len - 1 + 1e-6); }
});

test('a voice sung through the count-in is in the song that is built, where one without a count-in would be', () => {
  for (const { id, bpm, key } of STYLES.filter(s => s.id !== 'empty')) { const p0 = starter({ style: id, bpm, key, title: id, week: 'oaaaaaa1' }), len = 2 * p0.bar, built = off => { const [p, track] = M.addAudio(p0, { src: 'sungsungsung', dur: (len + off + 1.5) * 60 / p0.bpm, name: 'Recording 1', more: { off, len } }), q = M.checked(p), b = best(q); assert.equal(sounding(q, track).length, 1, id); return threeShapes(q, { take: [b.from, b.to] }).map(v => { const own = new Set(v.project.patterns.filter(k => k.track === track).map(k => k.id)); return v.project.clips.filter(c => own.has(c.p)).map(c => `${c.t} ${c.len} ${M.round((c.off || 0) - off)}`).join(); }); };
    const plain = built(0); assert.ok(plain.every(Boolean), id); assert.deepEqual(built(4.2), plain, id); }
});

test('three at once: different shapes, different takes on a section, the curve of a guide song', () => {
  const guide = { name: 'Favourite', sections: [['intro', 0.3, 16], ['verse', 0.55, 30], ['pre', 0.7, 15], ['hook', 1, 30], ['verse', 0.6, 30], ['hook', 1, 30], ['break', 0.25, 20], ['hook', 0.95, 20], ['outro', 0.4, 12]].reduce((l, [kind, energy, s]) => [...l, { kind, energy, from: l.at(-1)?.to || 0, to: (l.at(-1)?.to || 0) + s }], []) };
  for (const name in songs) {
    const p = songs[name], b = best(p), take = takes[name]?.map(x => x * p.bar) || [b.from, b.to], l = threeShapes(p, { take }); l.forEach(v => M.checked(v.project)); assert.equal(new Set(l.map(v => v.plan.sections.map(s => s.kind).join())).size, 3, name);
    const pl = l[0].plan; for (const kind of ['intro', 'verse', 'hook']) { const i = pl.sections.findIndex(s => s.kind === kind); if (i < 0) continue; const three = threeTakes(p, pl, i); assert.equal(three.length, 3, `${name} ${kind}`); for (const v of three) { M.checked(v.project); assert.equal(v.project.length, l[0].project.length); } }
    const like = plan(p, { take, form: guideForm(guide), event: 'none' }), q = M.checked(build(p, like)), e = energy(q); assert.equal(like.sections.map(s => s.kind).join(), guide.sections.map(s => s.kind).join()); assert.ok(Math.abs(secs(q) - 203) < 30, `${name} ${secs(q)}`); if (read(p, take).own.length > 2) { const at = kind => e[like.sections.findIndex(s => s.kind === kind)].energy; assert.ok(at('break') < at('verse') && at('verse') < at('hook') && at('outro') < at('verse'), `${name}: rises and falls with the guide ${e.map(x => x.energy)}`); }
  }
  const words = q => { const pats = new Map(q.patterns.map(k => [k.id, k])); return q.clips.filter(c => pats.get(c.p).track === 'vocal').flatMap(c => pats.get(c.p).notes.filter(m => m.w && m.t >= (c.off || 0) - 1e-6 && m.t < (c.off || 0) + c.len - 1e-6).map(m => [c.t - (c.off || 0) + m.t, m.w])).sort((a, b) => a[0] - b[0]).map(x => x[1]).join(' '); }; for (const p of [one, twelve]) { const whole = asPlan(p), i = whole.sections.findIndex(s => s.hook); for (const v of threeTakes(p, whole, i)) { M.checked(v.project); assert.equal(words(v.project), words(p), `${v.title} keeps the words`); } assert.equal(threeReshapes(p).length, 3); }
  assert.equal(guideForm(null), null); assert.equal(guideForm({ sections: [] }), null);
});

test('the songs that people start from: the hook rises, begins at its beginning, and has chords the verse does not go through in the same order', () => {
  const list = STYLES.map(s => starter({ style: s.id })).filter(p => p.clips.length && p.patterns.some(q => q.notes.length)); assert.ok(list.length > 10); let ordered = 0;
  for (const p of list) {
    const b = best(p), pl = plan(p, { take: [b.from, b.to] }), q = M.checked(build(p, pl)), M0 = read(p, pl.take), tune = M0.of('melody')[0], l = heard(q), what = `${p.genre || p.title}`;
    const mean = kind => { const v = l.filter(m => m.track === tune.id && q.sections.some((s, i) => pl.sections[i].kind === kind && m.t >= s.t && m.t < s.t + s.len)); return v.reduce((s, m) => s + m.n, 0) / v.length; }; if (tune) assert.ok(mean('hook') > mean('verse') + 1, `${what}: ${mean('verse')} to ${mean('hook')}`);
    for (const s of pl.sections) if (s.kind === 'hook') { assert.ok(!s.at || s.bars < M0.bars && ['Last line', 'Once more'].includes(s.name), `${what}: ${s.name} begins at bar ${s.at}`); if (!/^Quiet/.test(s.name)) for (const T of M0.of('counter')) assert.ok(s.play.includes(T.id), `${what}: ${T.name} is missing in ${s.name}`); }
    if (pl.sections.some(s => s.order || s.loops)) ordered++; const wrong = { ...p, key: /minor/.test(p.key) ? 'C# major' : 'D major' }, wp = plan(wrong, { take: [b.from, b.to] }), w = build(wrong, wp), own = new Set(p.patterns.filter(o => p.tracks.find(t => t.id === o.track).kind === 'notes').flatMap(o => o.notes.map(m => Math.round(m.n) % 12))), k = parseKey(p.key), down = parseKey(wrong.key).tonic - parseKey(w.key).tonic, out = level(w, wp, heard(w).map(m => m.drum ? m : { ...m, n: m.n + down }), n => own.has(Math.round(n) % 12) || inKey(n, k)).filter(m => !m.drum && !m.own && !own.has(Math.round(m.n) % 12) && !inKey(m.n, k)); assert.equal(out.length, 0, `${what}: a wrong key name makes no wrong notes`);
  }
  assert.ok(ordered > list.length / 2, `${ordered} of ${list.length} songs have a section with chords in another order, or of its own`);
  const q = build(one, plan(one, { take: takes.w01.map(x => x * one.bar), form: 'pop' })), chords = chordsOf(q), at = b => chords.findLast(c => c.at <= b + 0.05)?.name[0], names = name => { const s = q.sections.find(k => k.name === name); return Array.from({ length: 8 }, (_, b) => at(s.t + b * q.bar)).join(''); }; assert.notEqual(names('Verse 1'), names('Chorus 1')); assert.notEqual(names('Pre-Chorus 1'), names('Chorus 1')); const round = name => names(name).replace(/(.)\1+/g, '$1'); assert.notEqual(round('Verse 1').slice(0, 4), round('Chorus 1').slice(0, 4), 'the verse goes another way than the hook, not only slower');
  const pre = q.sections.find(s => s.name === 'Pre-Chorus 1'), climb = heard(q).filter(m => m.track === 'vocal' && m.t >= pre.t && m.t < pre.t + pre.len - 1).map(m => m.n); const tops = Array.from({ length: pre.len / q.bar }, (_, b) => Math.max(...heard(q).filter(m => m.track === 'vocal' && m.t >= pre.t + b * q.bar - 0.01 && m.t < pre.t + (b + 1) * q.bar - 0.6).map(m => m.n))), half = l => l.reduce((s, n) => s + n, 0) / l.length; assert.ok(half(tops.slice(4)) > half(tops.slice(0, 4)) + 1.5, `the build climbs: ${tops}`); assert.ok(climb.at(-1) < Math.max(...heard(one).filter(m => m.track === 'vocal' && m.t >= 140 && m.t < 172).map(m => m.n)), 'and stays under the hook');
});

test('a last hook in which something happens, few fills, an ending that everybody plays', () => {
  const p = one, q = build(p, plan(p, { take: takes.w01.map(x => x * p.bar), form: 'pop', event: 'enter' })), l = heard(q), at = name => q.sections.find(s => s.name === name), plays = (id, a, z) => l.filter(m => m.track === id && m.t >= a - 1e-6 && m.t < z - 1e-6), last = at('Chorus 3'), out = at('Outro');
  for (const id of ['bass', 'drums']) { assert.equal(plays(id, last.t, last.t + 2 * q.bar).length, 0, `${id} waits`); assert.ok(plays(id, last.t + 2 * q.bar, last.t + 3 * q.bar).length, `${id} comes in`); assert.equal(plays(id, at('Chorus 2').t, at('Chorus 2').t + q.bar).length > 0, true); }
  assert.ok(plays('vocal', last.t, last.t + 2 * q.bar).length, 'the voice does not wait'); const low = name => Math.min(...plays('bass', at(name).t, at(name).t + at(name).len).map(m => m.n)); assert.equal(low('Chorus 3'), low('Chorus 2'), 'the bass keeps its low notes');
  const end = q.length - 2 * q.bar; for (const id of ['vocal', 'gang', 'guitar', 'pad', 'bass', 'drums']) assert.ok(plays(id, end, q.length).length, `${id} plays the last chord`);
  const ends = plan(p, { take: takes.w01.map(x => x * p.bar), form: 'pop' }).sections.filter(s => s.end.some(e => e.includes('fill'))); assert.ok(ends.length <= 5, ends.map(s => s.name).join());
});

test('a loop of two chords keeps its order', () => {
  const r = apply(LOOPS.chords, [{ op: 'write', track: LOOPS.chords.tracks[0].id, notes: '1,5: 1 A3+C4+E4 4\n2,6: 1 A3+C4+E4+G4 4\n3,7: 1 G3+B3+D4 4\n4,8: 1 G3+B3+D4+E4 4' }]); assert.deepEqual(r.failed, []); assert.ok(plan(M.checked(r.project), { form: 'pop' }).sections.every(s => !s.order));
});
test('a verse tune never outweighs a sparse hook', () => {
  const lead = LOOPS.trap.tracks[2].id, r = apply(LOOPS.trap, [{ op: 'write', track: lead, notes: '1,3,5,7: 1 C#5 2\n2,4,6,8: 3 C#5 1' }]); assert.deepEqual(r.failed, []); const p = M.checked(r.project);
  for (const form of ['pop', 'hiphop']) { const pl = plan(p, { form }), q = build(p, pl), l = heard(q).filter(m => m.track === lead), power = kind => { const i = pl.sections.findIndex(s => s.kind === kind), s = q.sections[i]; return l.filter(m => m.t >= s.t && m.t < s.t + s.len).reduce((n, m) => n + (m.v ?? 1) ** 2, 0) / s.len; }; assert.ok(power('verse') < power('hook'), `${form}: ${power('verse')} against ${power('hook')}`); }
});

test('tunes made for a section are in time, and no two bars of a build stall on the same figure', () => {
  for (const name of ['trap', 'waltz', 'melody', 'w01', 'w12']) { const p = songs[name], b = best(p), pl = plan(p, { take: takes[name]?.map(x => x * p.bar) || [b.from, b.to], form: 'pop' }), q = build(p, pl), M0 = read(p, pl.take), id = M0.of('melody')[0].id, l = heard(q).filter(m => m.track === id);
    pl.sections.forEach((s, i) => { if (!['verse', 'pre', 'bridge'].includes(s.kind)) return; const S = q.sections[i], own = l.filter(m => m.t >= S.t - 1e-6 && m.t < S.t + S.len - q.bar); for (const m of own) { assert.ok(Math.abs(m.t * 12 - Math.round(m.t * 12)) < 0.02, `${name} ${s.name}: ${m.t}`); }
      if (s.kind !== 'pre' || s.bars < 8) return; const bars = Array.from({ length: s.bars - 1 }, (_, k) => own.filter(m => m.t >= S.t + k * q.bar - 1e-6 && m.t < S.t + (k + 1) * q.bar - 1e-6).map(m => `${(m.t - S.t - k * q.bar).toFixed(2)} ${m.n}`).join()); assert.ok(bars.every((x, k) => !k || x !== bars[k - 1]), `${name} ${s.name}: ${bars}`); }); }
});

test('one thing happens once: every event, where it is possible, and different ones for different songs', () => {
  const seen = new Set(); for (const s of STYLES) { const p = starter({ style: s.id }); if (!p.patterns.some(q => q.notes.length)) continue; const b = best(p), take = [b.from, b.to], M0 = read(p, take); for (const f of FORMS) seen.add(plan(p, { take, form: f.id }).event);
    for (const f of ['pop', 'club', 'ballad']) { const none = plan(p, { take, form: f, event: 'none' }); for (const e of EVENTS) { if (!possible(M0, none.sections, e.id)) continue; const pl = plan(p, { take, form: f, event: e.id }), q = M.checked(build(p, pl)); assert.notDeepEqual(pl.sections, none.sections, `${s.id} ${e.id}`);
      if (e.id === 'lift') { const i = pl.sections.findIndex(x => x.lift), S = q.sections[i], flat = build(p, none), notes = song => heard(song).filter(m => !m.drum && !m.own && m.t >= S.t && m.t < S.t + S.len).map(m => `${m.track} ${m.t.toFixed(2)}`).length; assert.ok(i > 0 && pl.sections[i].kind === 'hook'); assert.ok(Math.abs(notes(q) - notes(flat)) <= notes(flat) * 0.03, `${s.id}: ${notes(q)} and ${notes(flat)}`); }
      if (e.id === 'again') assert.ok(pl.sections.some(s => s.name === 'False ending') && pl.sections.some(s => s.name === 'Once more') && Math.abs(q.length - build(p, none).length) <= 6 * q.bar); } } }
  assert.ok(seen.size >= 6, [...seen].join());
});
test('loops of the style that lie nowhere are used where they say, and stay for the next time', () => {
  const p0 = LOOPS.trap, [kit, bass, lead, pad] = p0.tracks.map(t => t.id), spare = (id, track, part, notes, len = 16) => ({ id, track, name: id, len, part, notes: notes.map(([t, n, l], i) => ({ t, n, l, i })) });
  const p = M.checked({ ...p0, patterns: [...p0.patterns, spare('v-pad', pad, 'verse', [[0, 57, 8], [0, 61, 8], [0, 64, 8], [8, 56, 8], [8, 59, 8], [8, 63, 8]]), spare('v-bass', bass, 'verse', [[0, 33, 8], [8, 32, 8]]), spare('v-lead', lead, 'verse2', [[1, 64, 2], [9, 63, 2]]), spare('h-lead', lead, 'last', [[0, 73, 4], [4, 76, 4], [8, 75, 8]])] });
  const pl = plan(p, { form: 'pop', event: 'none' }), q = M.checked(build(p, pl)), on = (name, track) => { const s = q.sections.find(k => k.name === name); return q.clips.filter(c => c.t >= s.t - 1e-6 && c.t < s.t + s.len - 1e-6 && q.patterns.find(k => k.id === c.p).track === track).map(c => c.p); };
  assert.ok(on('Verse 1', bass).some(id => id === 'v-bass') || on('Verse 1', bass).length); const l = heard(q), v = q.sections.find(s => s.name === 'Verse 1'); assert.deepEqual([...new Set(l.filter(m => m.track === bass && m.t >= v.t && m.t < v.t + v.len - 4 && Math.abs((m.t - v.t) % 4) < 0.01).map(m => m.n % 12))].sort((a, b) => a - b), [8, 9]); assert.ok(on('Chorus 3', lead).includes('h-lead')); assert.ok(!on('Chorus 1', lead).includes('h-lead')); assert.ok(!on('Verse 1', lead).includes('v-lead'));
  const [more, second] = M.addTrack(p, { name: 'Answer', role: 'backing', kind: 'notes', voices: p.tracks.find(t => t.id === lead).voices, scale: p.scale, samples: p.samples }), r = M.checked({ ...more, patterns: [...more.patterns, spare('ans', second, 'answer hook2', [[6, 76, 1], [14, 75, 1]])] }), rp = plan(r, { form: 'pop', event: 'none' }), hooks = rp.sections.filter(s => s.kind === 'hook').map(s => s.play.includes(second)); assert.deepEqual(hooks, [false, true, true], 'the answer comes with the second hook'); M.checked(build(r, rp));
  for (const id of ['v-pad', 'v-bass', 'v-lead', 'h-lead']) assert.ok(q.patterns.some(k => k.id === id && k.part), id);
});

test('what somebody sang stays where it was sung, whole, or the page says that it is missing', () => {
  const trap = LOOPS.trap, bar = trap.bar, sing = (p, name, t, bars, more = {}) => M.addAudio(p, { src: name.toLowerCase().replace(/\W/g, '').repeat(3), dur: bars * bar * 60 / p.bpm, name, t, role: 'vocal', more }); 
  const [one_, voice] = sing(trap, 'Voice', 0, 8), p = M.checked(one_);
  for (const form of ['pop', 'hiphop', 'club', 'ballad', 'loop']) { const pl = plan(p, { take: [0, 32], form }), q = M.checked(build(p, pl)), own = q.clips.filter(c => q.patterns.find(k => k.id === c.p).track === voice), hooks = q.sections.filter((_, i) => pl.sections[i].kind === 'hook'); assert.deepEqual(left(p, q), []); assert.ok(hooks.every(h => own.some(c => Math.abs(c.t - h.t) < 0.01)) , `${form}: in every hook`);
    for (const c of own) { const i = q.sections.findIndex(s => c.t >= s.t - 0.01 && c.t < s.t + s.len), k = pl.sections[i]; assert.ok(['hook', 'break'].includes(k.kind), `${form}: ${k.name}`); if (k.kind === 'hook' && !k.end.includes('ring') && !k.end.includes('stop')) assert.ok(c.len > 31.9, `${form} ${k.name}: ${c.len} of 32 beats`); assert.ok(!k.order, `${form} ${k.name}: other chords under the voice`); } }
  let two = { ...trap, length: 64, sections: [{ name: 'Verse', t: 0, len: 32, i: 0 }, { name: 'Hook', t: 32, len: 32, i: 1, hook: 1 }], clips: trap.clips.flatMap(c => [c, { ...c, id: `${c.id}-b`.slice(0, 60), t: c.t + 32 }]) }; let v; [two, v] = sing(two, 'Verse take', 0, 8); two = M.checked(two); const pl = plan(two, { take: [32, 64], form: 'pop' }), q = M.checked(build(two, pl)), at = q.sections[pl.sections.findIndex(s => s.kind === 'verse')], c = q.clips.filter(k => q.patterns.find(o => o.id === k.p).track === v); assert.equal(c.length, 1, 'once, not in every verse'); assert.ok(Math.abs(c[0].t - at.t) < 0.01 && c[0].len > 31.9, 'the verse that was sung is the first verse');
  const far = M.checked(sing({ ...two, length: 96, sections: [...two.sections, { name: 'Song', t: 64, len: 32, i: 2 }] }, 'Idea', 64, 8)[0]); assert.ok(left(far, build(far, plan(far, { take: [32, 64], form: 'pop' }))).some(n => /Idea/.test(n)), 'what is not used is named');
});

test('time effects, chosen takes and slides go along with the music they were put on', () => {
  for (const p0 of [one, twelve]) {
    const hook = p0.sections.find(s => s.hook), at = hook.t - 2, clip = p0.clips.find(c => c.len >= 4 && !c.mute), track = p0.patterns.find(q => q.id === clip.p).track; let p = M.checked({ ...p0, times: [{ id: 'stop1', k: 'stop', t: at, len: 2 }] }); [p] = T.putOn(p, clip.id, { k: 'stutter', t: 1, len: 1 }); const lead = p.patterns.filter(q => q.track === 'vocal'), slid = { p: [[0, 0], [0.25, 2]] }; p = M.checked({ ...p, patterns: p.patterns.map(q => lead.includes(q) ? { ...q, notes: q.notes.map(n => n.l >= 0.5 ? { ...n, s: slid } : n) } : q) });
    const same = M.checked(build(p, asPlan(p))); assert.deepEqual(same.times.map(e => [e.k, e.t, e.len]), [['stop', at, 2]]); assert.equal(same.clips.filter(c => c.e?.length).length, 1, 'the effect on a block'); assert.equal(M.changes(p, same).length, 0, M.changes(p, same).join());
    for (const r of RESHAPES) { const q = M.checked(build(p, reshape(p, r.id))), stops = (q.times || []).filter(e => e.k === 'stop'); assert.ok(stops.length, r.id); for (const e of stops) { const i = q.sections.findIndex(s => Math.abs(s.t - e.t - 2) < 0.01); assert.ok(i > 0 && q.sections[i - 1].name.replace(/ \(\d+\)$/, '') === p.sections[p.sections.indexOf(p.sections.find(s => s.t === hook.t)) - 1].name.replace(/ \(\d+\)$/, ''), `${r.id}: the stop at ${e.t} is at the end of the part it was put on`); } }
    const take = takes[p0 === one ? 'w01' : 'w12'].map(x => x * p.bar), withStop = M.checked({ ...p, times: [{ id: 'roll', k: 'stutter', t: take[1] - 1, len: 1 }] }), pl = plan(withStop, { take, form: 'pop', event: 'none' }), q = M.checked(build(withStop, pl)), ends = q.times.filter(e => e.k !== 'stop').map(e => e.t + e.len), hooks = q.sections.filter((_, i) => pl.sections[i].kind === 'hook'); assert.ok(ends.length >= hooks.length && ends.every(t => hooks.some(h => t > h.t && t <= h.t + h.len + 0.01 && Math.abs((t - h.t) % (take[1] - take[0])) < 0.01)), 'in the hooks, at the end of the loop'); assert.equal(new Set(q.times.map(e => e.id)).size, q.times.length);
    const slides = name => { const s = q.sections.find(k => k.name === name), pats = new Map(q.patterns.map(k => [k.id, k])); return q.clips.filter(c => c.t >= s.t - 1 && c.t < s.t + s.len - 0.01 && pats.get(c.p).track === 'vocal').flatMap(c => pats.get(c.p).notes).filter(n => n.s).length; }; assert.ok(slides('Chorus 1') > 3 && slides('Chorus 3') > 3, `${slides('Chorus 1')} and ${slides('Chorus 3')}`);
  }
  const bar = LOOPS.trap.bar, [sung, id] = M.addAudio(LOOPS.trap, { src: 'voicevoice', dur: 16 * bar * 60 / 142, name: 'Voice', t: 0, role: 'vocal', more: { len: 32, tk: { k: 1, at: [0, 32] }, off: 32 } }), q = M.checked(build(M.checked(sung), plan(sung, { take: [0, 32], form: 'pop' }))), voice = q.clips.filter(c => q.patterns.find(k => k.id === c.p).track === id); assert.ok(voice.length && voice.every(c => c.tk?.at.length === 2 && c.off === 32), 'the other takes can still be chosen');
});

test('a step up is prepared by the dominant of the new key, and the second build is no copy', () => {
  for (const p of [LOOPS.trap, LOOPS.house, twelve]) { const b = best(p), pl = plan(p, { take: p === twelve ? takes.w12.map(x => x * p.bar) : [b.from, b.to], form: 'pop', event: 'lift' }), q = M.checked(build(p, pl)), i = pl.sections.findIndex(s => s.lift), S = q.sections[i], M0 = read(p, pl.take), root = (M0.key.tonic + pl.sections[i].lift + 7) % 12, bar3 = p.bar >= 3; if (!bar3) continue;
    const harmony = new Set(['bass', 'chords', 'pad'].flatMap(k => M0.of(k).map(T => T.id))), on = heard(q).filter(m => harmony.has(m.track) && m.t > S.t - 2.01 && m.t < S.t - 0.01); assert.ok(on.length); for (const m of on) assert.ok([0, 4, 7].includes(((Math.round(m.n) - root) % 12 + 12) % 12), `${m.track} ${m.n}`); }
  for (const name of ['trap', 'house', 'w01']) { const p = songs[name], b = best(p), take = takes[name]?.map(x => x * p.bar) || [b.from, b.to], q = build(p, plan(p, { take, form: 'pop', event: 'none' })), id = read(p, take).of('melody')[0]?.id || 'stabs', tune = n => { const s = q.sections.find(k => k.name === n); return heard(q).filter(m => m.track === id && m.t >= s.t && m.t < s.t + s.len - 1).map(m => `${(m.t - s.t).toFixed(2)} ${m.n}`).join(); }; if (name !== 'house') assert.notEqual(tune('Pre-Chorus 1'), tune('Pre-Chorus 2'), name); }
});

test('an ending closes only the last round, a short break takes the bars that lead back, a build that lies ready is used', () => {
  const p0 = LOOPS.trap, [kit, bass, lead, pad] = p0.tracks.map(t => t.id), spare = (id, track, part, notes, bars) => ({ id, track, name: id, len: bars * p0.bar, part, notes: notes.map(([t, n, l], i) => ({ t, n, l, i })) });
  const p = M.checked({ ...p0, patterns: [...p0.patterns, spare('end', lead, 'last', [[0, 76, 4], [28, 73, 4]], 8), spare('br', pad, 'bridge break', [[0, 57, 16], [0, 61, 16], [16, 56, 16], [16, 59, 16]], 8), spare('up', pad, 'pre', [[0, 57, 8], [0, 61, 8], [8, 56, 7], [8, 59, 7]], 4), spare('up-b', bass, 'pre', [[0, 33, 8], [8, 32, 7]], 4)] });
  const on = (q, id) => q.clips.filter(c => c.p === id); let pl = plan(p, { form: FORMS.find(f => f.id === 'hiphop'), event: 'none' }); const last = pl.sections.findLastIndex(s => s.kind === 'hook'); if (pl.sections[last].bars < 16) pl = { ...pl, sections: pl.sections.map((s, i) => i === last ? { ...s, bars: 16 } : s) }; const q = M.checked(build(p, pl)), S = q.sections[last];
  assert.deepEqual([...new Set(on(q, 'end').map(c => c.t))], [S.t + 32], 'the ending comes in the second round'); assert.ok(on(q, p0.patterns.find(k => k.track === lead).id).some(c => c.t >= S.t && c.t < S.t + 32), 'the hook itself in the first');
  const k = pl.sections.findIndex(s => s.kind === 'break'), B = q.sections[k]; assert.ok(on(q, 'br').some(c => c.t >= B.t && c.t < B.t + B.len)); if (pl.sections[k].bars === 4) assert.ok(on(q, 'br').filter(c => c.t < B.t + B.len).every(c => c.off === 16), 'the last four bars of the break');
  const ups = pl.sections.map((s, i) => s.kind === 'pre' ? i : -1).filter(i => i >= 0); assert.ok(ups.length >= 1 && ups.every(i => pl.sections[i + 1].kind === 'hook' && pl.sections[i].bars === 4)); assert.ok(Math.abs(Math.log(secs(q) / pl.seconds)) < 0.3, secs(q)); assert.ok(!plan(p0, { form: 'hiphop' }).sections.some(s => s.kind === 'pre'), 'without one the form stays as it is');
});

test('48 songs, no climax more than one time in five, hardly a style with the same one in all three turns', () => {
  const l = climaxes(), count = {}; assert.equal(l.length, 48); for (const s of l) count[s.event] = (count[s.event] || 0) + 1; assert.ok(Object.values(count).every(n => n <= 9), JSON.stringify(count)); assert.ok(Object.keys(count).length >= 9, JSON.stringify(count)); const same = [...new Set(l.map(s => s.style))].filter(style => new Set(l.filter(s => s.style === style).map(s => s.event)).size < 2); assert.ok(same.length <= 2, `the same climax in all three turns: ${same}`);
});
test('the last line of the last hook ends higher than anything before it, a voice at least at its highest note, with the same words in the same rhythm', () => {
  for (const [p, take] of [[one, takes.w01], [LOOPS.trap, null], [LOOPS.melody, null], [LOOPS.waltz, null]]) { const b = best(p), t = take?.map(x => x * p.bar) || [b.from, b.to], pl = plan(p, { take: t, form: 'pop', event: 'none' }), q = build(p, pl), id = read(p, t).of('melody')[0].id, hook = q.sections[pl.sections.findLastIndex(s => s.kind === 'hook')], first = q.sections[pl.sections.findIndex(s => s.kind === 'hook')], tune = (S, from, to) => heard(q).filter(m => m.track === id && m.t >= S.t + from && m.t < S.t + to), top = l => Math.max(...l.map(m => m.n));
    const end = tune(hook, hook.len - 4 * q.bar, hook.len); assert.ok(top(end.filter(m => m.v > 0.6)) >= top(tune(first, 0, first.len)) + (id === 'vocal' ? 0 : 1), `${id}: ${top(end)} after ${top(tune(first, 0, first.len))}`); }
});

test('a verse of two rounds goes on, a stripped last hook has time, a song says goodbye without quoting what it has just closed', () => {
  const p = starter({ style: 'house', turn: 0 }), b = best(p), pl = plan(p, { take: [b.from, b.to] }), q = M.checked(build(p, pl)), parts = i => { const S = q.sections[i]; return q.clips.filter(c => c.t >= S.t - 0.01 && c.t < S.t + S.len - 0.01).map(c => q.patterns.find(k => k.id === c.p)).filter(k => k.track === 'lead').map(k => k.part?.replace(/ ?like\d+/, '')); }, verses = pl.sections.map((s, i) => s.kind === 'verse' ? i : -1).filter(i => i >= 0);
  assert.equal(verses.length, 2, 'a club song has its groove back between the drops'); if (pl.sections[verses[0]].bars === 16) assert.deepEqual([...new Set(parts(verses[0]))], ['verse', 'verse2']); assert.ok(parts(verses[1]).includes('verse2'));
  for (const s of STYLES.filter(k => SEEDS[k.id])) for (const turn of [0, 1, 2]) { const p = starter({ style: s.id, turn }), b = best(p), pl = plan(p, { take: [b.from, b.to] }), hook = pl.sections.findLast(k => k.kind === 'hook' && k.bars >= 8 && !/, fading$/.test(k.name)); if (['duo', 'chant', 'half'].includes(pl.event)) assert.ok(hook.bars >= 16, `${s.id} ${turn}: ${pl.event} over ${hook.bars} bars`); if (['club', 'festival'].includes(pl.form)) assert.notEqual(pl.event, 'half');
    const seconds = pl.sections.reduce((n, k) => n + k.bars, 0) * p.bar * 60 / p.bpm; assert.ok(seconds >= 85 && seconds <= 240, `${s.id} ${turn}: ${seconds} s`); }
});

test('a sung verse becomes the verse, a sung hook the hook, and nobody sings against the tune of the beat', () => {
  for (const id of ['trap', 'pop', 'rnb']) {
    const beat = starter({ style: id }), b = best(beat), take = [b.from, b.to], len = take[1] - take[0], [sung, v] = M.addAudio(beat, { src: 'voicevoice', dur: len * 60 / beat.bpm, name: 'Voice', t: take[0], role: 'vocal' }), p = M.checked(sung), lead = p.tracks.find(t => t.role === 'lead').id;
    assert.equal(sungAs(p, take), 'hook'); assert.equal(sungAs(beat, take), null); assert.equal(plan(beat, { take }).voice, undefined);
    for (const voice of ['verse', 'hook']) { const pl = plan(p, { take, voice }), q = M.checked(build(p, pl)), at = (S, id) => q.clips.filter(c => c.t < S.t + S.len - 0.5 && c.t + c.len > S.t + 0.5 && q.patterns.find(k => k.id === c.p).track === id);
      pl.sections.forEach((s, i) => { const S = q.sections[i], heard = at(S, v).length > 0; if (s.kind === voice && s.bars * p.bar >= len) { assert.ok(heard, `${id} ${voice}: ${s.name} without the voice`); assert.equal(at(S, lead).length, 0, `${id} ${voice}: the lead plays under the voice in ${s.name}`); assert.ok(!s.order && !(s.kind === 'verse' && s.loops), `${id}: other chords under the voice in ${s.name}`); } if (voice === 'verse' && s.kind !== 'verse') assert.ok(!heard, `${id}: the verse is sung in ${s.name}`); if (voice === 'verse' && s.kind === 'hook') assert.ok(at(S, lead).length, `${id}: ${s.name} has a tune`); });
      assert.ok(voiceIn(q)[0].startsWith('Voice: ') && voiceIn(q)[0].includes(q.sections[pl.sections.findIndex(s => s.kind === voice)].name)); }
    const three = threeShapes(p, { take }).map(x => x.plan.voice); assert.deepEqual(three, ['hook', 'verse', 'hook'], 'heard both ways when nobody has said it'); assert.deepEqual(threeShapes(p, { take, voice: 'verse' }).map(x => x.plan.voice), ['verse', 'verse', 'verse']);
  }
});
test('what was sung in one chorus can stand in every chorus, but never on top of something of the same instrument', () => {
  const hooks = one.sections.filter(s => s.hook), [p, v] = M.addAudio(one, { src: 'secondvoice', dur: 8 * one.bar * 60 / one.bpm, name: 'Second', t: hooks[0].t + one.bar, role: 'vocal' }), clip = p.clips.find(c => p.patterns.find(q => q.id === c.p).track === v), q = M.checked(everywhere(p, clip.id)), own = q.clips.filter(c => c.p === clip.p).map(c => c.t); assert.deepEqual(own, hooks.map(s => s.t + one.bar)); assert.equal(everywhere(q, clip.id), null);
});

test('verse tunes made for a song do not share one rhythm', () => {
  const seen = new Map(); let songs_ = 0; for (const s of STYLES) for (const turn of [0, 1, 2]) { const p0 = starter({ style: s.id, turn }), p = { ...p0, patterns: p0.patterns.map(({ part, ...q }) => q) }; if (!p.clips.some(c => p.patterns.find(q => q.id === c.p).notes.length)) continue; const b = best(p), T = read(p, [b.from, b.to]).of('melody')[0], pl = plan(p, { take: [b.from, b.to], form: 'pop', event: 'none' }), q = build(p, pl), S = q.sections[pl.sections.findIndex(k => k.kind === 'verse')], key = [...new Set(heard(q).filter(m => m.track === T.id && m.t >= S.t && m.t < S.t + 4 * q.bar).map(m => (m.t - S.t).toFixed(2)))].join(); seen.set(key, (seen.get(key) || 0) + 1); songs_++; }
  assert.ok(seen.size > songs_ / 3 && Math.max(...seen.values()) <= songs_ / 8, `${seen.size} rhythms for ${songs_} songs, one in ${Math.max(...seen.values())}`);
});
test('a recording cut into pieces goes into every section whole', () => {
  const h = one.sections.filter(s => /^chorus/i.test(s.name)), [p, v] = M.addAudio(one, { src: 'cutvoice', dur: 8 * 60 / one.bpm, name: 'Cut', t: h[0].t, role: 'vocal' }), own = q => q.clips.filter(c => q.patterns.find(k => k.id === c.p).track === v), [q] = M.splitClips(p, own(p).map(c => c.id), h[0].t + 2), r = everywhere(q, ...own(q).map(c => c.id));
  assert.equal(own(q).length, 2); assert.ok(h.length > 1); for (const s of h) assert.deepEqual(own(r).filter(c => c.t >= s.t && c.t < s.t + 8).map(c => [c.t - s.t, c.off || 0]), own(q).map(c => [c.t - h[0].t, c.off || 0]));
});

test('a tune somebody hums on a piano leads every hook, from its first bar to its last', async () => {
  const { STYLES } = await import('../../src/rack/styles.js'), { KITS } = await import('../../src/rack/kits.js'), { bare, dress, tuneOf } = await import('../../src/feed/dress.js'), { nextSteps } = await import('../../src/ghost/next.js'), { sounding } = await import('../../src/score.js'), kit = KITS['real-grand'];
  const n = [60, 62, 64, 67, 64, 62, 60, 57, 60, 62, 64, 69, 67, 64, 62, 60], t = [0, 0.5, 1, 2, 3, 3.5, 4, 6, 8, 8.5, 9, 10, 11, 12, 13, 14];
  for (const s of STYLES.filter(x => x.id !== 'empty')) {
    const e = M.emptySong({ title: 'x', bpm: s.bpm, key: 'C major', bar: 4, meter: '4/4 (bar = 4 beats)', bars: 4, week: 'oaaaaaaa' }), p = M.prepare({ ...e, scale: { ...e.scale, ...kit.scale }, samples: { ...e.samples, ...kit.samples }, tracks: [{ id: 'hum', name: 'Piano', role: 'chords', kind: 'notes', color: '#888888', voices: [kit.voice], fx: [] }], patterns: [{ id: 'hum-1', track: 'hum', name: 'Hum', len: 16, notes: n.map((x, i) => ({ t: t[i], n: x, l: 0.5 })) }], clips: [{ id: 'hum-1@0', p: 'hum-1', t: 0, len: 16 }] });
    const q = M.prepare(dress(bare(p, tuneOf(p)), s, 0)), w = M.prepare(nextSteps(q, {}).find(x => x.id === 'song').make(0).project);
    for (const h of w.sections.filter(k => k.hook)) for (let at = h.t; at < h.t + h.len - 0.01; at += 4) assert.ok(sounding(w, 'hum', at, at + 4).some(m => m.t >= at - 0.01), `${s.id}: ${h.name} without the tune at beat ${at}`);
  }
});

const sungOver = async (style = 'pop', built = false) => {
  const { styleOf, build: starter } = await import('../../src/rack/styles.js'), { hookOf } = await import('../../src/ghost/hooks.js'), { nextSteps } = await import('../../src/ghost/next.js'), { lay } = await import('../../src/words/fit.js'), { linesOf } = await import('../../src/score.js');
  let p = M.prepare(starter({ style: styleOf(style).id, week: 'oaaaaaaa' })); if (built) p = M.prepare(nextSteps(p, {}).find(x => x.id === 'song').make(0).project); const { track } = hookOf(p), s = built ? p.sections.find(k => k.hook) : p.sections[0], texts = ['I left the light on', 'in case you came back home', 'and every single night', 'I hear the same old song']; let n = 0;
  for (const l of linesOf(p, s.t, s.t + s.len, { track, tune: true })) { const now = linesOf(p, 0, Infinity, { track, tune: true }).find(x => Math.abs(x.from - l.from) < 1e-3); if (now && !now.text) p = M.prepare(lay(p, now, texts[n++ % 4]).project); }
  const notes = linesOf(p, s.t, s.t + s.len, { track }).flatMap(l => l.syl.map(x => ({ t: x.t, l: x.l, n: x.n }))); let q; [q] = M.addAudio(p, { src: 'own:abc', dur: s.len * 60 / p.bpm, channels: 1, name: 'My voice', t: s.t }); q = M.prepare({ ...q, clips: q.clips.map(c => M.trackOf(q, c.id).id === track && c.t >= s.t - 1e-3 && c.t < s.t + s.len - 1e-3 ? { ...c, mute: true } : c) }); return { p: q, track, notes, s, voice: q.tracks.at(-1).id };
};
test('the words that were sung go into the song with the voice, silent under it', async () => {
  const { nextSteps } = await import('../../src/ghost/next.js'), { partOf } = await import('../../src/sing/lines.js');
  for (const style of ['trap', 'pop', 'boombap', 'house']) { const { p, notes, track, voice } = await sungOver(style), w = M.prepare(nextSteps(p, { sung: notes }).find(x => x.id === 'song').make(0).project), x = M.index(w); for (const [i, s] of w.sections.entries()) if (s.hook) { assert.ok(x.lanes.get(voice).some(c => c.t < s.t + s.len - 1 && c.t + c.len > s.t + 1), `${style} ${s.name}: no voice`); assert.match(partOf(w, i).lines.map(l => l.text).join(' / '), /^I left the light on/, `${style} ${s.name}`); assert.ok(x.lanes.get(track).filter(c => c.t < s.t + s.len - 0.01 && c.t + c.len > s.t + 0.01).every(c => c.mute), `${style} ${s.name}: the tune plays along`); } }
});
test('a take put into every chorus silences the tune there, too', async () => {
  const { everywhere } = await import('../../src/arrange/build.js'), { p, track, s, voice } = await sungOver('pop', true), id = M.index(p).lanes.get(voice)[0].id, q = M.prepare(everywhere(p, id)), x = M.index(q), copies = x.lanes.get(voice); assert.ok(copies.length > 1);
  for (const c of copies) assert.ok(x.lanes.get(track).filter(k => k.t < c.t + c.len - 0.01 && k.t + k.len > c.t + 0.01).every(k => k.mute), `the tune plays along at beat ${c.t}`); const verse = q.sections.find(k => /Verse/.test(k.name)); assert.ok(x.lanes.get(track).some(k => !k.mute && k.t >= verse.t && k.t < verse.t + verse.len), 'the verse keeps its tune'); assert.ok(s.hook);
});
test('the curve of a group goes with its bars, and stays out of a song made from a loop', async () => {
  const { makeGroup } = await import('../../src/mixer/groups.js'), { setLine } = await import('../../src/mixer/lines.js'), { threeReshapes } = await import('../../src/arrange/three.js'), { p } = await sungOver('pop', true); const end = p.sections.at(-1); let [q, g] = makeGroup(p, ['drums', 'bass'], 'Rhythm'); q = M.prepare(setLine(q, g, [[end.t, 1], [end.t + end.len, 0]]));
  const long = threeReshapes(q)[2].project, last = long.sections.at(-1), vol = long.groups[0].lines.vol, at = b => vol.findLast(e => e[0] <= b + 1e-3)?.[1] ?? vol[0][1]; assert.ok(at(last.t - 1) > 0.99, 'silent before the outro'); assert.ok(vol.at(-1)[1] < 0.02);
});
test('a song made from a loop with words sings whole lines or none', async () => {
  const { styleOf, build: starter } = await import('../../src/rack/styles.js'), { hookOf } = await import('../../src/ghost/hooks.js'), { nextSteps } = await import('../../src/ghost/next.js'), { lay } = await import('../../src/words/fit.js'), { linesOf } = await import('../../src/score.js'), texts = ['I left the light on', 'in case you came back home', 'and every single night', 'I hear the same old song'];
  for (const [style, turn] of [['trap', 0], ['pop', 1], ['rnb', 0], ['afro', 0], ['house', 1]]) {
    let p = M.prepare(starter({ style: styleOf(style).id, turn, week: 'oaaaaaaa' })), n = 0; const { track } = hookOf(p), all = () => linesOf(p, 0, Infinity, { track, tune: true }); for (const l of all()) { const now = all().find(x => Math.abs(x.from - l.from) < 1e-3); if (now && !now.text) p = M.prepare(lay(p, now, texts[n++ % 4]).project); }
    const own = new Set(linesOf(p).map(l => l.text)); for (const way of [0, 1, 2]) { const q = M.prepare(nextSteps(p, {}).find(x => x.id === 'song').make(way).project), sung = linesOf(q); assert.ok(sung.length > 3); assert.deepEqual(sung.filter(l => !own.has(l.text)).map(l => l.text), [], `${style} ${turn}, way ${way}`); }
  }
});
test('hits keep their side in a song made from a loop, and a curve that goes is named', async () => {
  const { styleOf, build: starter } = await import('../../src/rack/styles.js'), { sounding } = await import('../../src/score.js'), { setLine } = await import('../../src/mixer/lines.js'), { left } = await import('../../src/arrange/build.js');
  let p = M.prepare(starter({ style: styleOf('trap').id, week: 'oaaaaaaa' })); for (const q of p.patterns.filter(q => q.track === 'drums')) p = M.sideNotes(p, q.id, q.notes.filter(m => (m.x || 0) === 2).map(m => m.i), 0.6); p = M.prepare(setLine(p, 'bass', [[24, 1], [32, 0]]));
  const b = best(p), q = M.prepare(build(p, plan(p, { take: [b.from, b.to], form: 'pop' }))), hats = sounding(q, 'drums').filter(h => (h.m.x || 0) === 2); assert.ok(hats.length > 100 && hats.every(h => h.m.p)); assert.ok(left(p, q).some(x => /^the volume curve of /.test(x)), left(p, q).join());
});
test('a voice somebody sang stays when the song gets shorter, and what does go is named to Claude', async () => {
  const { left } = await import('../../src/arrange/build.js'), { reshape } = await import('../../src/arrange/again.js');
  for (const name of ['Verse 2', 'Bridge', 'Intro']) { const s = one.sections.find(k => k.name.startsWith(name)); if (!s) continue; let p; [p] = M.addAudio(one, { src: 'own:abc', dur: 10, channels: 1, name: 'My voice', t: s.t + 1 }); p = M.prepare(p); const id = p.tracks.at(-1).id, role = p.tracks.at(-1).role; assert.ok(['vocal', 'backing', 'lead'].includes(role), role);
    for (const shape of ['short', 'first', 'long']) { const q = M.prepare(build(p, reshape(p, shape))); assert.ok(M.index(q).lanes.get(id)?.length, `${name}, ${shape}`); assert.ok(!left(p, q).includes('My voice')); }
    const r = apply(p, [{ op: 'arrange', from: '1-4', form: 'pop' }]); assert.equal(r.failed.length, 0); if (!M.index(r.project).lanes.get(id)?.length) assert.match(JSON.stringify(r.done ?? r), /No longer in it: [^"]*My voice/); }
});
test('the notes beneath a flipped recording sleep under every place it plays in, and wake up there alone', async () => {
  const { styleOf, build: starter } = await import('../../src/rack/styles.js'), { flipped, unflipped, sumOf } = await import('../../src/loop/flip.js'), { minded } = await import('../../src/loop/follow.js'), { reshape } = await import('../../src/arrange/again.js');
  const p = M.prepare(starter({ style: styleOf('pop').id, week: 'oaaaaaaa' })), ids = M.index(p).lanes.get('lead').map(c => c.id), sound = { src: `own:${'a'.repeat(20)}`, dur: p.length * 60 / p.bpm + 1.5, channels: 2, gain: 1 }, flipIn = q => Object.entries(q.samples).filter(([, s]) => s.of?.flip);
  for (const way of ['plain', 'back']) {
    const f = M.checked(M.prepare(flipped(p, { clips: ids, from: 0, to: p.length, name: 'Melody, flipped', role: 'lead', way }, sound)[0])), rec = f.tracks.at(-1).id, b = best(f), q = M.checked(M.prepare(minded(f, build(f, plan(f, { take: [b.from, b.to], form: 'pop' }))))), x = M.index(q), places = x.lanes.get(rec); assert.ok(places.length > 1, `${way}: ${places.length} places`);
    const mine = flipIn(q); assert.ok(mine.length >= 2, `${way}: ${mine.length} of ${places.length} places know their notes`); assert.equal(new Set(mine.flatMap(([, s]) => s.of.flip.clips)).size, mine.flatMap(([, s]) => s.of.flip.clips).length);
    for (const [name, s] of mine) { assert.equal(s.of.flip.sum, sumOf(q, s.of.flip), 'nothing is made anew'); assert.ok(s.of.flip.clips.every(id => x.clips.get(id)?.mute)); const c = places.find(k => M.patternOf(q, k.id).notes.some(m => M.trackOf(q, k.id).voices[m.x || 0].layers[0].y === `*${name}`)); assert.ok(c);
      const woken = M.checked(M.prepare(minded(q, unflipped(q, c.id)))), y = M.index(woken), awake = [...y.clips.values()].filter(k => x.clips.get(k.id)?.mute && !k.mute); assert.deepEqual(awake.map(k => k.id).sort(), [...s.of.flip.clips].sort()); assert.ok(awake.every(k => k.t > c.t - 0.02 && k.t + k.len < c.t + c.len + 2)); assert.ok(!y.clips.get(c.id)); assert.equal(flipIn(woken).length, mine.length - 1); }
  }
  const whole = M.prepare(flipped(one, { clips: [one.clips.find(c => M.trackOf(one, c.id).kind === 'notes').id], from: 0, to: 0, name: 'Flipped', role: 'fx' }, sound)[0]); for (const shape of ['long', 'first']) M.checked(M.prepare(build(whole, reshape(whole, shape))));
});
test('a riser written into a built song is a riser; a row without a sound is never played with another one', async () => {
  const { build: begin } = await import('../../src/rack/styles.js'), { suits } = await import('../../src/arrange/forms.js'), noisy = pl => ({ ...pl, sections: pl.sections.map((s, i) => pl.sections[i + 1]?.kind === 'hook' ? { ...s, end: ['riser'] } : s) });
  for (const style of ['trap', 'pop', 'folk']) {
    const p0 = begin({ style, week: 'olab00001' }), b = best(p0), take = [b.from, b.to], form = suits(p0, read(p0, take)), p = M.checked(M.prepare(build(p0, noisy(plan(p0, { take, form: form.id || form }))))), t = p.tracks.find(t => t.name === 'Transitions'); assert.ok(t.rows.every((_, k) => t.voices.some(v => (v.row ?? 0) === k)), style);
    const write = q => apply(q, [{ op: 'write', track: 'Transitions', notes: '7: Riser at 1' }]), { project: q } = write(p), x = M.index(q), c = x.lanes.get(t.id).find(c => c.t < 6 * q.bar + 0.01 && c.t + c.len > 6 * q.bar + 0.01), n = x.pats.get(c.p).notes.find(m => Math.abs(c.t - (c.off || 0) + m.t - 6 * q.bar) < 0.01); assert.equal(x.tracks.get(t.id).voices[n.x || 0].row, t.rows.indexOf('Riser'));
    const old = M.checked(M.prepare(build(p0, noisy(plan(p0, { take, form: form.id || form }))))), used = new Set(old.patterns.filter(q => q.track === t.id).flatMap(q => q.notes.map(n => n.x || 0))), row = t.rows.findIndex((_, k) => ![...used].some(i => (t.voices[i].row ?? 0) === k)); if (row < 0) continue;
    const less = { ...old, tracks: old.tracks.map(k => k.id === t.id ? { ...k, voices: k.voices.filter((v, i) => used.has(i) || (v.row ?? 0) !== row) } : k) }, r = apply(less, [{ op: 'write', track: 'Transitions', notes: `7: ${t.rows[row]} at 1` }]); assert.match(JSON.stringify(r), /has no sound yet/); assert.equal(r.project, less);
  }
});
