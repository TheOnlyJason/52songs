import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../../src/model.js';
import { best, read } from '../../src/arrange/cast.js';
import { hookKind, possible } from '../../src/arrange/events.js';
import { build } from '../../src/arrange/build.js';
import { FORMS, nextLength, plan, secondsOf } from '../../src/arrange/forms.js';
import { SEEDS } from '../../src/rack/seeds.js';
import { STYLES, build as starter } from '../../src/rack/styles.js';
import { untouched } from '../../src/rack/print.js';
import { parseKey } from '../../src/theory.js';
import { load } from '../../src/sounds/library.js';
import { songOf } from '../../src/year/make.js';
import { sectionOf } from '../../src/words/fit.js';
import { linesOf, sounding } from '../../src/score.js';

import { gapsIn } from '../../src/arrange/band.js';
import { crumbs, songs } from './blocks.mjs';
import { hummed } from './whole-songs.mjs';

load(JSON.parse(readFileSync(new URL('../../src/sounds/library.json', import.meta.url))));
const EPS = 1e-3;
const song = p => { const b = best(p), pl = plan(p, { take: [b.from, b.to] }); return { q: M.prepare(M.checked(build(p, pl))), pl }; };
const barsOf = (q, id, s) => Array.from({ length: Math.round(s.len / q.bar) }, (_, b) => { const from = s.t + b * q.bar; return sounding(q, id, from, from + q.bar).filter(m => m.t >= from - EPS && m.t < from + q.bar - EPS).map(m => `${(m.t - from).toFixed(2)} ${m.n}`).sort().join(); });
const ALL = STYLES.filter(s => SEEDS[s.id]).flatMap(s => [0, 1, 2].map(turn => [`${s.id} ${turn}`, starter({ style: s.id, turn })]));
const tuneOf = p => p.tracks.find(t => ['lead', 'vocal'].includes(t.role));

test('every style: the second verse goes on, no hook is a copy, no bridge is played twice, two bars to end in', () => {
  for (const [name, p] of ALL) {
    const { q, pl } = song(p), id = tuneOf(p).id, of = kind => q.sections.filter((_, i) => pl.sections[i].kind === kind).map(s => barsOf(q, id, s)), [one, two] = of('verse'), hooks = of('hook');
    if (two) assert.ok(two.filter(b => !one.includes(b)).length >= two.length / 2, `${name}: verse 2 has ${two.filter(b => !one.includes(b)).length} new bars of ${two.length}`);
    hooks.slice(1).forEach((h, i) => { if (h.length >= 8 && !/^Quiet/.test(pl.sections.filter(s => s.kind === 'hook')[i + 1].name)) assert.notDeepEqual(h, hooks[i].slice(0, h.length), `${name}: hook ${i + 2} is hook ${i + 1}`); });
    for (const kind of ['bridge', 'break']) for (const b of of(kind)) if (b.length >= 8) assert.notDeepEqual(b.slice(0, b.length / 2), b.slice(b.length / 2), `${name}: ${kind}`);
    const out = q.sections.at(-1); if (pl.sections.at(-1).kind === 'outro' && out.len >= 4 * q.bar) for (const t of q.tracks.filter(k => k.kind === 'drums')) assert.equal(sounding(q, t.id, q.length - 2 * q.bar + 0.01, q.length).filter(m => m.t > q.length - 2 * q.bar + 0.01).length, 0, `${name}: the beat stops for the last chord`);
    const low = q.tracks.find(t => t.role === 'bass'), bass = low && sounding(q, low.id, q.length - 2 * q.bar, q.length); if (bass?.length && pl.sections.at(-1).kind === 'outro') assert.equal(((Math.round(bass.at(-1).n) - parseKey(q.key).tonic - (pl.sections.at(-1).lift || 0)) % 12 + 12) % 12, 0, `${name}: the song ends at home`);
    const longest = Math.max(...pl.sections.filter(s => s.kind === 'hook').map(s => s.bars)); if (pl.event === 'again') assert.ok(pl.sections.find((s, i) => pl.sections[i + 1]?.name === 'False ending').bars >= longest, `${name}: the last hook is no shorter than the others`);
  }
});
test('the hook that comes back can be sung with the words of the first one', () => {
  for (const [name, p] of ALL) {
    const { q } = song(p), id = tuneOf(p).id, lines = linesOf(q, 0, Infinity, { track: id, tune: true }), of = i => lines.filter(l => sectionOf(q, l) === i).map(l => l.notes.length), hooks = q.sections.map((_, i) => i).filter(i => q.sections[i].hook && !/line|more/i.test(q.sections[i].name)), first = of(hooks[0]);
    for (const h of hooks.slice(1, -1)) assert.ok(of(h).every((n, j) => Math.abs(n - first[j % first.length]) <= 3) && first.length % of(h).length * (of(h).length % first.length) === 0, `${name}, ${q.sections[h].name}: ${of(h)} notes a line, ${first} in the first hook`);
  }
});
test('a tune that somebody changed is played as it is in every hook', () => {
  for (const [name, p] of ALL.filter((_, i) => i % 3 === 0)) {
    const id = tuneOf(p).id, loop = M.index(p).pats.get(M.index(p).lanes.get(id)[0].p); assert.ok(untouched(loop), name); assert.ok(untouched({ ...loop, notes: loop.notes.map(m => ({ ...m, n: m.n + 3 })) }), `${name}: in another key`);
    const own = M.prepare(M.setNotes(p, loop.id, loop.notes.map((m, i) => i === 2 ? { ...m, n: m.n + 1 } : m))); assert.ok(!untouched(M.index(own).pats.get(loop.id)), name);
    const pl = (b => plan(own, { take: [b.from, b.to], event: 'none' }))(best(own)); for (const s of pl.sections.filter(k => k.hook)) assert.ok(!(s.with?.[id] || []).some(w => ['line', 'crown'].includes(w)), `${name}, ${s.name}: ${s.with?.[id]}`);
  }
});
test('a stretch that is not what its loop is in several places is one loop with a name', () => {
  for (const [name, q] of songs()) {
    const c = crumbs(q); assert.ok(c.n <= 3, `${name}: ${c.n} blocks shorter than two bars, ${c.who}`);
    for (const l of q.patterns.filter(k => k.id.startsWith('arr-') && M.index(q).uses.get(k.id).length && M.index(q).tracks.get(k.track).name !== 'Transitions')) assert.match(l.name, /^[^,]+, (last |verse|build|pre|chorus|hook|drop|groove|bridge|break|intro|outro|part|once|false|quiet)/, `${name}: ${l.name}`);
  }
});
test('how hard a note is played beside its level: kept when a song is saved, heard only by instruments with recordings for it', () => {
  const [, q] = songs().find(([n]) => n === 'pop 1'), hard = q.patterns.flatMap(l => l.notes).filter(m => m.h); assert.ok(hard.length); assert.deepEqual(M.unpack(M.pack(q)).patterns, q.patterns.map(l => ({ ...l }))); M.checked(M.unpack(M.pack(q)));
  const l = q.patterns.find(k => k.notes.some(m => m.h)), plain = M.prepare(M.setNotes(q, l.id, l.notes.map(({ h, ...m }) => m))); assert.ok(!M.same(q, plain));
});
test('the band: no song has all manners, a bar more or less is rare, one answers at a time, and nobody touches a tune that somebody hummed', () => {
  let odd = 0, n = 0, turns = 0; for (const [name, p] of ALL) {
    const { q, pl } = song(p), bars = pl.sections.filter(s => s.kind !== 'outro' && s.bars % 4 && s.bars !== 2); odd += bars.length; n += pl.sections.length; assert.ok(bars.length <= 2, `${name}: ${bars.map(s => `${s.name} ${s.bars}`)}`); for (const s of bars) assert.ok(s.breath || s.early, `${name}, ${s.name}`); turns += pl.sections.filter(s => s.turn).length;
    if (pl.form === 'club') assert.equal(bars.length, 0, `${name}: a dance floor counts in eights`); assert.equal(Math.round(q.length / q.bar), pl.sections.reduce((k, s) => k + s.bars, 0), name);
    for (const s of pl.sections) for (const [id, w] of Object.entries(s.with || {})) assert.ok(new Set(w).size === w.length, `${name}, ${s.name}, ${id}: ${w}`);
  }
  assert.ok(odd > 0 && odd < n / 8, `${odd} of ${n} sections with a bar more or less`); assert.ok(turns > ALL.length, `${turns}`);
  for (const style of ['synthwave', 'afro', 'disco', 'pop']) { const p = hummed(style), { q } = song(p), was = new Set(sounding(p, 'hum', 0, 16).map(m => ((Math.round(m.n) % 12) + 12) % 12)); for (const h of q.sections.filter(s => s.hook).slice(0, 1)) { const l = sounding(q, 'hum', h.t, h.t + 16).filter(m => m.t < h.t + 12); for (const m of l) assert.ok(was.has(((Math.round(m.n) % 12) + 12) % 12), `${style}: ${m.n}`); assert.ok(l.length >= 9, `${style}: ${l.length} notes`); } }
});
test('gaps in a tune: held notes and rests of two beats and more, at most one in four bars', () => {
  const l = [[0, 1], [1, 1], [2, 4], [8, 1], [9, 1], [15, 1], [16, 1], [17, 6], [24, 8]].map(([t, l]) => ({ t, l, n: 60 })), g = gapsIn(l, 8, 4); assert.ok(g.length === 2 && g.every(x => x.to - x.from <= 2.01 && x.to - x.from >= 1.4), JSON.stringify(g)); assert.deepEqual(gapsIn([{ t: 0, l: 1, n: 60 }, { t: 1, l: 1, n: 60 }, { t: 2, l: 1, n: 60 }, { t: 3, l: 1, n: 60 }], 1, 4), []);
});
test('somebody could sing it: no tune goes beyond G5, in every style, week and way, and a tune that somebody wrote keeps its key', () => {
  const year = JSON.parse(readFileSync(new URL('../../src/year/songs.json', import.meta.url))), weeks = Object.keys(year).filter(w => year[w].style !== 'empty').map(w => [`week ${w}`, M.prepare(songOf(year[w], { title: 'x', week: 'owhole001' }))]);
  for (const [name, p] of [...ALL, ...weeks]) { const { q } = song(p), id = tuneOf(q)?.id; if (!id) continue; const l = sounding(q, id).map(m => m.n); assert.ok(Math.max(...l) <= 79, `${name}: ${Math.max(...l)}`); assert.ok(Math.min(...l) >= 52, `${name}: ${Math.min(...l)}`); assert.ok(parseKey(q.key).pcs.size, name); }
  for (const style of STYLES.filter(s => SEEDS[s.id]).map(s => s.id)) { const p = hummed(style), { q } = song(p); assert.equal(q.key, p.key, style); const top = Math.max(...sounding(q, 'hum').map(m => m.n)); assert.ok(top <= 79, `hummed ${style}: ${top}`); }
  // a low tune is doubled an octave higher, and the last chorus may be in a higher key
  for (const style of ['pop', 'trap', 'ballad']) for (const by of [-7, -5, -4, -2]) for (const form of FORMS) { const h0 = hummed(style), h = M.prepare({ ...h0, patterns: h0.patterns.map(q => q.track === 'hum' ? { ...q, notes: q.notes.map(m => ({ ...m, n: m.n + by })) } : q) }), b = best(h), q = M.prepare(build(h, plan(h, { take: [b.from, b.to], form: form.id, event: 'lift' }))), top = Math.max(...sounding(q, 'hum').map(m => m.n)), own = Math.max(...sounding(h, 'hum').map(m => m.n)); assert.ok(top <= Math.max(79, own + 2), `${style} ${by} ${form.id}: ${top}, hummed up to ${own}`); }
});

test('the last hook of a sung loop has all its words, and a high tune of one\'s own is not lifted beyond what somebody can sing', () => {
  let doubled = 0; for (const [name, p0] of ALL) {
    const id = tuneOf(p0)?.id; if (!id) continue; const long = 8 * p0.bar, own = M.prepare({ ...p0, length: long, sections: [{ name: 'Part 1', t: 0, len: long, i: 0 }], clips: p0.clips.filter(c => c.t < long), patterns: p0.patterns.map(({ part, by, ...q }) => ({ ...q, notes: q.track === id ? q.notes.map((m, i) => ({ ...m, w: ['light', 'rain', 'door', 'home'][i % 4] })) : q.notes })) });
    const was = Math.max(...sounding(own, id).map(m => m.n)), { q, pl } = song(own), i = pl.sections.findLastIndex(s => s.kind === 'hook' && s.play.includes(id) && s.bars >= 8), at = q.sections[i]; if (i < 0) continue; if (pl.sections[i].with?.[id]?.some(w => ['top', 'octave'].includes(w))) doubled++; const lines = linesOf(q, at.t, at.t + at.len, { track: id }).filter(l => l.text); assert.ok(lines.length >= linesOf(own, 0, Math.min(at.len, long), { track: id }).length, `${name}, ${at.name}: ${lines.length} lines`); const top = Math.max(...sounding(q, id, at.t, at.t + at.len).map(m => m.n)); assert.ok(top <= Math.max(79, was + (pl.sections[i].lift || 0)), `${name}: ${was} became ${top}`); }
  assert.ok(doubled > 5, `${doubled} last hooks with a second voice on the words`); });

const YEAR = JSON.parse(readFileSync(new URL('../../src/year/songs.json', import.meta.url))), every = (l => () => l ||= [...ALL, ...Object.keys(YEAR).filter(w => YEAR[w].style !== 'empty').map(w => [`week ${w}`, M.prepare(songOf(YEAR[w], { title: 'x', week: 'owhole001' }))]), ...STYLES.filter(s => SEEDS[s.id]).map(s => [`hummed ${s.id}`, hummed(s.id)])])();
const planned = (p, more = {}) => { const b = best(p); return plan(p, { take: [b.from, b.to], ...more }); }, plays = (q, from, to) => q.tracks.filter(t => t.role !== 'fx' && !t.mute).flatMap(t => sounding(q, t.id).filter(m => m.t < to - 0.01 && m.t + (t.kind === 'drums' ? 0.5 : m.m.l) > from + 0.01).map(m => ({ ...m, track: t })));
test('an ending of any length has no two silent bars, and its one hit no wrong note', () => {
  for (const [name, p] of every()) for (const bars of [4, 8]) {
    const pl = planned(p), at = pl.sections.length - 1; if (pl.sections[at].kind !== 'outro') continue; const q = M.prepare(build(p, { ...pl, sections: pl.sections.map((s, i) => i === at ? { ...s, bars } : s) })), s = q.sections.at(-1), silent = Array.from({ length: bars - 1 }, (_, b) => !plays(q, s.t + b * q.bar, s.t + (b + 1) * q.bar).length); assert.ok(!silent.some((x, b) => x && silent[b + 1]), `${name}, ${bars} bars: ${silent.map(Number)}`);
    if (!Object.values(pl.sections[at].with || {}).some(w => w.includes('once'))) continue; for (const t of q.tracks.filter(k => k.kind === 'drums')) { const two = M.prepare(build(p, { ...pl, sections: pl.sections.map((o, i) => i === at ? { ...o, bars: 2 } : o) })), end = two.sections.at(-1), l = sounding(two, t.id, end.t, end.t + end.len).filter(m => m.t >= end.t - 0.01).map(m => `${m.t.toFixed(2)} ${m.m.x || 0}`); assert.equal(new Set(l).size, l.length, `${name}: a drum hit stands twice in an ending of two bars`); } const hit = plays(q, s.t + (bars - 4) * q.bar, s.t + (bars - 4) * q.bar + 0.1).filter(m => m.track.kind === 'notes' && Math.abs(m.t - s.t - (bars - 4) * q.bar) < 0.05), low = hit.filter(m => m.track.role === 'bass'), rub = hit.find(a => hit.some(b => a.track !== b.track && Math.abs(Math.round(a.n) - Math.round(b.n)) % 12 === 1 && Math.abs(a.n - b.n) < 14)); assert.ok(!rub || low.length > 1 || heardTogether(p, rub, hit), `${name}: ${hit.map(m => `${m.track.name} ${m.n}`)}`);
  }
});
// what a style itself strikes together on a first beat is its chord, a major seventh, say
function heardTogether(p, a, hit) { const b = hit.find(m => m.track !== a.track && Math.abs(Math.round(a.n) - Math.round(m.n)) % 12 === 1), pcs = (id, n) => p.patterns.filter(q => q.track === id && q.notes.some(m => Math.abs(m.t % 4) < 0.05 && (Math.round(m.n) - Math.round(n)) % 12 === 0)); return pcs(a.track.id, a.n).length > 0 && pcs(b.track.id, b.n).length > 0; }
test('a press on the length makes the song longer or shorter, whatever it was, and choosing nothing special leaves its length', () => {
  for (const [name, p] of every()) { const one = planned(p), secs = secondsOf(p, one), of = s => secondsOf(p, planned(p, { form: FORMS.find(f => f.id === one.form), seconds: s })); for (const d of [1, -1]) { const wish = nextLength(secs, d, of); assert.ok(wish && d * (of(wish) - secs) > 1, `${name}: ${d > 0 ? 'more' : 'less'} from ${secs}: ${wish}`); } const plain = planned(p, { form: FORMS.find(f => f.id === one.form), event: 'none' }), last = plain.sections.findLast(s => s.kind === 'hook'), other = one.sections.filter(s => s.kind === 'hook').map(s => s.bars); assert.ok(last.bars >= Math.max(...plain.sections.filter(s => s.kind === 'hook').map(s => s.bars)) || last.bars >= Math.min(...other), name); }
});
test('no hook ends inside its tune, also with loops of three bars', () => {
  for (const [name, p] of every().slice(0, 48)) { const three = M.prepare({ ...p, length: 3 * p.bar, sections: [{ name: 'Part 1', t: 0, len: 3 * p.bar }], clips: p.clips.filter(c => c.t < 3 * p.bar - 0.01).map(c => ({ ...c, len: Math.min(c.len, 3 * p.bar - c.t) })), patterns: p.patterns.filter(q => !q.part || p.clips.some(c => c.p === q.id)) }); for (const f of FORMS) for (const s of plan(three, { take: [0, 3 * p.bar], form: f.id, event: 'none' }).sections.filter(k => k.kind === 'hook')) assert.equal(s.bars % 3, 0, `${name} ${f.id}: ${s.name} has ${s.bars} bars`); }
});
test('new chords under the same tune are under the same tune, and nobody stays behind on the old ones', () => {
  for (const [name, p] of ALL) { const b = best(p), M0 = read(p, [b.from, b.to]), flat = planned(p, { event: 'none' }); if (!possible(M0, flat.sections, 'turned')) continue; const pl = planned(p, { event: 'turned' }), s = pl.sections.findLast(k => k.kind === 'hook'); assert.ok(!(s.with?.[tuneOf(p).id] || []).includes('crown'), name); }
  for (const [name, p] of ALL.filter((_, i) => i % 3 === 0)) { const id = tuneOf(p).id, loop = M.index(p).pats.get(M.index(p).lanes.get(id)[0].p), own = M.prepare(M.setNotes(p, loop.id, loop.notes.map((m, i) => i === 2 ? { ...m, n: m.n + 1 } : m))), pl = planned(own, { event: 'none' }); for (const s of pl.sections) { const l = Object.entries(s.with || {}).filter(([, w]) => w.includes('anew')).map(([k]) => k); if (l.length) for (const t of own.tracks.filter(t => ['backing', 'bass', 'pad', 'chords', 'keys'].includes(t.role) && s.play.includes(t.id))) assert.ok(l.includes(t.id), `${name}, ${s.name}: ${t.name} stays on the old chords`); } }
});
test('the page\'s own tune lies a semitone beside the band only where its loop does, and a hummed tune at the top gets no step up unasked', () => {
  for (const [name, p] of every().filter(([n]) => !/^hummed/.test(n))) { const id = tuneOf(p)?.id, b = best(p), long = b.to - b.from; if (!id) continue; for (const form of ['pop', 'club']) { const pl = planned(p, { form }), q = M.prepare(build(p, pl)), band = q.tracks.filter(t => ['bass', 'pad'].includes(t.role)); const by = parseKey(q.key).tonic - parseKey(p.key).tonic, src = sounding(p, id, b.from, b.to); q.sections.forEach((s, i) => { const S = pl.sections[i]; if (S.same || S.lift || S.kind !== 'outro' || !(S.with?.[id] || []).includes('breaksoff')) return; for (const m of sounding(q, id, s.t, s.t + s.len)) { if (m.m.l < 0.45 || m.t < s.t) continue; const at = (m.t - s.t) % long + b.from; if (src.some(o => (o.n + by - m.n) % 12 === 0 && Math.abs(o.t - at) < 0.05)) continue; const rub = band.find(t => sounding(q, t.id, m.t, m.t + m.m.l).some(o => Math.min(o.t + o.m.l, m.t + m.m.l) - Math.max(o.t, m.t) >= 0.4 && [1, 11].includes((((Math.round(m.n) - Math.round(o.n)) % 12) + 12) % 12))); assert.ok(!rub, `${name} ${form} ${s.name}: ${m.n} beside ${rub?.name}`); } }); } }
  for (const style of ['folk', 'ballad']) { const h0 = hummed(style), top = Math.max(...h0.patterns.find(q => q.track === 'hum').notes.map(m => m.n)), h = M.prepare({ ...h0, patterns: h0.patterns.map(q => q.track === 'hum' ? { ...q, notes: q.notes.map(m => ({ ...m, n: m.n + 79 - top })) } : q) }); for (const form of FORMS) assert.ok(!planned(h, { form: form.id }).sections.some(s => s.lift), `${style} ${form.id}`); }
});
test('song after song of a style has another course, for a listener and not on paper; the first two ideas differ; without a memory nothing changes', async () => {
  const { shapeOf, unlike } = await import('../../src/arrange/shape.js'), { wholeSong } = await import('../../src/ghost/next.js'), { another, mark } = await import('../../src/fresh/next.js'), { styleOf } = await import('../../src/rack/styles.js');
  for (const id of ['rnb', 'pop', 'trap', 'lofi', 'house']) { const had = [], seen = [], plain = [], near = (l, x) => Math.min(...l.map(o => unlike(o, x))), a = [], b = []; for (let k = 0; k < 7; k++) { const own = another(styleOf(id), had, 1000 + k * 7919); had.push(mark(own)); const p = M.prepare(starter({ style: id, own, week: `ocourse00${k}` })), q = M.prepare(M.checked(M.pack(build(p, planned(p, { recent: seen }))))), r = M.prepare(build(p, planned(p))); if (!k) assert.equal(shapeOf(q), shapeOf(r), id); else { a.push(near(seen, shapeOf(q))); b.push(near(plain, shapeOf(r))); } const S = shapeOf(q).split(' '); assert.ok(S[3] !== 'small' || +S[5] > 2, `${id} ${k}: small after one big hook, ${S}`); assert.ok(q.sections.filter(s => /^(Verse|Groove|Part)/.test(s.name)).length > 1 || +S[6] >= 120, `${id} ${k}: one verse, ${S}`); assert.ok(S[4] !== 'stop' || S[3] !== 'even' || +S[5] > 3 || q.sections.findLast(s => s.hook).len >= 16 * q.bar, `${id} ${k}: cut off, ${S}`); seen.push(shapeOf(q)); plain.push(shapeOf(r)); }
    const mean = l => l.reduce((n, x) => n + x, 0) / l.length; assert.ok(mean(a) > 0.2 && mean(a) > mean(b) + 0.08, `${id}: ${mean(a).toFixed(2)}, without a memory ${mean(b).toFixed(2)}`); }
  for (const s of STYLES.filter(s => SEEDS[s.id])) { const step = wholeSong(M.prepare(starter({ style: s.id }))), [x, y] = [0, 1].map(w => step.make(w)); assert.ok(unlike(shapeOf(M.prepare(x.project)), shapeOf(M.prepare(y.project))) > 0.15, `${s.id}: ${x.name}, ${y.name}`); assert.doesNotMatch(`${x.name} ${y.name}`, /pop song|hip-hop|club|festival/i); }
});
test('over chords that the page wrote the last chorus comes home, never beside the tune; chords and tunes of the person stay', async () => {
  const { addPart } = await import('../../src/ghost/compose.js'), { chordAt } = await import('../../src/brain/harmony.js'); let came = 0, stayed = 0; for (const s of STYLES.filter(s => SEEDS[s.id])) for (const turn of [0, 1, 2]) {
    const p = starter({ style: s.id, turn, week: 'ohome0001' }), lead = tuneOf(p).id, used = new Set(p.clips.map(c => c.p)), pats = p.patterns.filter(q => used.has(q.id) && q.track === lead).map(({ part: _, by: __, ...q }) => q); let h = M.prepare({ ...p, tracks: p.tracks.filter(t => t.id === lead), patterns: pats, clips: p.clips.filter(c => pats.some(q => q.id === c.p)) }); for (const k of ['chords', 'bass', 'drums']) h = M.prepare(addPart(h, k, { from: 0, to: h.length, way: turn }).project);
    const pl = planned(h), i = pl.sections.findLastIndex(k => k.kind === 'hook'), q = M.prepare(M.checked(M.pack(build(h, pl)))), own = M.prepare(build(M.prepare({ ...h, patterns: h.patterns.map(({ by: _, ...k }) => k) }), pl)), z = q.sections[i], home = r => chordAt(r, z.t + z.len - q.bar / 2)?.root === (parseKey(q.key).tonic + (pl.sections[i].lift || 0)) % 12, tune = r => sounding(r, lead).map(m => `${m.t} ${m.n} ${m.m.l}`).join(); assert.equal(tune(q), tune(own), `${s.id} ${turn}: the tune`);
    if (home(q) && !home(own)) { came++; const notes = r => sounding(r, lead, z.t + z.len - q.bar, z.t + z.len), band = q.tracks.filter(t => ['bass', 'chords', 'pad', 'keys'].includes(t.role)); for (const m of notes(q)) for (const t of band) for (const o of sounding(q, t.id, z.t + z.len - q.bar, z.t + z.len)) assert.ok(Math.min(o.t + o.m.l, m.t + m.m.l) - Math.max(o.t, m.t, z.t + z.len - q.bar) < 0.41 || ![1, 11].includes((((Math.round(m.n) - Math.round(o.n)) % 12) + 12) % 12), `${s.id} ${turn}: ${m.n} beside ${o.n} of ${t.name}`); } else stayed++;
    const upto = r => r.tracks.map(t => sounding(r, t.id, 0, z.t + z.len - 2 * q.bar).map(m => `${m.t} ${m.n}`).join()).join('|'); assert.equal(upto(q), upto(own), `${s.id} ${turn}: before it`);
  } assert.ok(came >= 5 && stayed >= 8, `${came} came home, ${stayed} did not`);
});
test('no two songs in a row go into the last hook the same way: most without a noise, and not every song has a bridge', () => {
  const l = every().filter(([n]) => !/^hummed/.test(n)).map(([name, p]) => { const pl = planned(p), q = M.prepare(build(p, pl)), i = pl.sections.findLastIndex(s => s.kind === 'hook'), t = q.tracks.find(t => t.name === 'Transitions'), z = q.sections[i]; return { name, slow: p.bpm <= 86, noise: Boolean(t && sounding(q, t.id, z.t - 16, z.t).some(m => m.t < z.t - 0.1)), into: (pl.sections[i - 1]?.end || []).join(), bridge: pl.sections.some(s => ['bridge', 'break'].includes(s.kind)), hooks: q.sections.length }; });
  const part = (fn, of = l) => of.filter(fn).length / of.length, ways = [...new Set(l.map(x => x.into))]; assert.ok(part(x => x.noise) < 0.4, `${part(x => x.noise)} with a noise`); assert.ok(part(x => x.noise, l.filter(x => x.slow)) < 0.1, 'slow songs'); assert.ok(part(x => x.bridge) < 0.75 && part(x => x.bridge) > 0.25, `${part(x => x.bridge)} with a bridge`); assert.ok(ways.length >= 6 && ways.every(w => part(x => x.into === w) < 0.45), ways.map(w => `${w || 'nothing'} ${part(x => x.into === w).toFixed(2)}`).join());
});
test('a hook that is one thought is never cut in two, by no form; a song that brings its own beginning begins with it', () => {
  const kinds = {}, BEFORE = ['intro 48 full long outro 3 240', 'intro 78 hush even outro 2 180', 'intro 30 straight long outro 3 170']; for (const [name, p] of ALL) {
    const b = best(p), M0 = read(p, [b.from, b.to]); if (M0.bars !== 8) continue; const kind = hookKind(M0); kinds[kind] = (kinds[kind] || 0) + 1; const marked = { ...p, patterns: p.patterns.map((q, i) => i ? q : { ...q, part: `${q.part || ''} one`.trim() }) }, plans = q => [...FORMS.map(f => planned(q, { form: f })), planned(q), planned(q, { recent: BEFORE })];
    for (const [q, one] of [[p, kind === 'one'], [marked, true]]) for (const pl of plans(q)) { const last = pl.sections.findLast(s => s.kind === 'hook'); assert.ok(!/^Quiet/.test(last.name), `${name}, ${pl.form}: ends on ${last.name}`); for (const s of pl.sections) if (s.kind === 'hook') assert.ok(!(one || kind === 'pair' && !/^(Last line|Once more)/.test(s.name)) || s.bars >= 8, `${name}, ${pl.form}: ${s.name} has ${s.bars} bars`); }
    const lead = p.patterns.find(q => q.track === p.tracks.find(t => ['chords', 'keys'].includes(t.role))?.id && q.notes.length); if (!lead) continue; const begins = M.prepare({ ...p, patterns: [...p.patterns, { ...lead, id: 'opening', name: 'Opening', part: 'intro' }] }); for (const more of [{}, { recent: BEFORE }]) { const pl = planned(begins, more), q = M.prepare(build(begins, pl)), s = q.sections[0]; assert.equal(pl.sections[0].kind, 'intro', name); for (const t of q.tracks.filter(t => t.kind === 'notes' && t.id !== lead.track)) assert.equal(sounding(q, t.id, 0, s.len - q.bar).filter(m => m.t < s.len - q.bar).length, 0, `${name}: ${t.name} plays in the opening`); }
  } assert.ok(kinds.one > 5 && kinds.pair > 5, JSON.stringify(kinds));
});
