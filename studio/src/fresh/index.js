import { parseKey } from '../theory.js';
import { SEEDS } from '../rack/seeds.js';
import { STYLES, gainOf, line } from '../rack/styles.js';
import { named, timeline } from '../rack/voicing.js';
import { BEATS } from './beats.js';
import { RICH, rowsOf } from './chords.js';
import { faults } from './check.js';
import { dice, pick, seedFor } from './dice.js';
import { LEVELS } from './levels.js';
import { reminds } from './known.js';
import { BREAKS, BUILDUPS, PLAYERS, REACH } from './players.js';
import { writeTune } from './tunes.js';
import { bandOf, levelIn } from './bands.js';
import { shaped, shapesOf } from './shapes.js';
import { against } from './worth.js';

const N = '-'.repeat(16), r2 = x => Math.round(x * 1000) / 1000, NAMES = { major: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], minor: ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'] };
export const keyAt = (home, by) => { const [, mode] = home.split(' '); return `${NAMES[mode][(parseKey(home).tonic + by + 12) % 12]} ${mode}`; };

function beatOf(style, seed, roll) {
  const B = BEATS[style.id], pat = {}, sounds = {}, long = roll() < 0.6; for (const [row, v] of Object.entries(B)) if (!['bpm', 'keys', 'sounds', 'fill'].includes(row)) pat[row] = Array.isArray(v[0]) ? paired(v, roll, long) : pick(roll, v);
  for (const [row, l] of Object.entries(B.sounds)) sounds[row] = pick(roll, l);
  const kit = style.kit.map(([row, sound, now, ...more]) => [row, sounds[row] || sound, pat[row] || now, ...more]), fills = Object.fromEntries(Object.entries({ ...style.fill, ...Object.fromEntries(Object.entries(B.fill).map(([row, l]) => [row, pick(roll, l)])) })), verse = { ...seed.kit.verse }, low = kit[0][0], full = pat[low].split('|');
  const first = b => `X${b.slice(1).replace(/[Xxo]/g, '-')}`, few = b => { const l = [...b].map((c, i) => 'Xx'.includes(c) ? i : -1).filter(i => i > 0), stay = l[Math.floor(l.length / 2)]; return [...first(b)].map((c, i) => i === stay ? 'x' : c).join(''); }, four = /^X---[Xx]---X---/.test(full[0].replace(/x/g, 'X')) && ['house', 'disco', 'reggaeton', 'amapiano'].includes(style.id);
  const eight = (a, b) => [...Array(4).fill(a).flat().slice(0, 4), ...Array(4).fill(b).flat().slice(0, 4)].join('|'), hat = kit.find(r => /^(Hat|Shaker)$/.test(r[0]) && seed.kit.verse[r[0]] && /x/.test(seed.kit.verse[r[0]]))?.[0];
  if (!four && /[Xx]/.test(verse[low])) { const late = /[Xx]/.test(verse[low].split('|')[0]); verse[low] = eight(late ? pick(roll, [[first(full[0]), few(full[0])], [few(full[0]), first(full[0])], [few(full[0]), few(full[1] || full[0])]]) : [N], pick(roll, [[full[0], few(full[1] || full[0])], [few(full[0]), full[1] || full[0]], full])); }
  for (const [row, v] of Object.entries(pat)) if (seed.kit.verse[row] && row !== low && row !== hat && /[Xxo]/.test(seed.kit.verse[row].split('|').at(-1))) verse[row] = eight(seed.kit.verse[row].includes('|') ? seed.kit.verse[row].split('|').slice(0, 2) : v.split('|'), v.split('|'));
  if (hat) { const was = seed.kit.verse[hat].split('|'), plain = pat[hat].replace(/[rt]/g, 'x').split('|'), calm = pick(roll, ['x---x---x---x---', '--x---x---x---x-', 'x-------x-------', 'x---x-x-x---x-x-', '----x-------x---']); verse[hat] = eight(/[xo]/.test(was[0]) ? [calm, calm] : [N], pick(roll, [plain, ['x-x-x-x-x-x-x-x-', plain[1] || plain[0]], ['x-o-x-o-x-o-x-o-', plain.at(-1)]])); }
  return { kit, fill: fills, spare: { ...seed.kit, verse, build: ramp(seed.kit.build, roll, pat), ...(seed.kit.run ? { run: ramp(seed.kit.run, roll) } : {}) } };
}
const paired = ([a, b], roll, long) => { const first = pick(roll, a); return long ? [first, pick(roll, b), first, pick(roll, b)].join('|') : `${first}|${pick(roll, b)}`; };
// a build is known by its last bars: how fast the drums get there is what differs from song to song
const RAMPS = { 'x-x-x-x-xxxxXXXX': ['x-x-x-x-xxxxXXXX', 'x---x-x-xxxxXXXX', 'x-x-xxxxx-x-XXXX', 'x--x--x-xxxxXXXX', 'xxxxx-x-x-x-xXXX'], 'x---x---x-x-xxXX': ['x---x---x-x-xxXX', 'x-------x-x-xXXX', 'x---x-x-x-xxXXXX', '--x---x-x-xxxxXX'], 'x-x-r-r-t-t-rrrr': ['x-x-r-r-t-t-rrrr', 'x-x-t-t-r-r-rrrr', 'x-r-x-r-rrrrrrrr', 'x-x-x-x-t-t-t-t-'], 'X-X-X-X-X-X-X-X-': ['X-X-X-X-X-X-X-X-', 'X---X---X-X-X-X-', 'X---X---X---X---'], 'x---x---x-x-xxxx': ['x---x---x-x-xxxx', 'x---x-x-x-x-xxxx', '----x---x-x-xXXX'], '----x---x-x-xxxx': ['----x---x-x-xxxx', '----x-------xxxx', 'x---x---x-x-xxXX'], 'x---x---x---x---': ['x---x---x---x---', 'x---x---x-x-x---', 'x-----x---x-x---', '----x---x---x-x-', '--x---x---x---x-'], '----x-------x---': ['----x-------x---', '----x---x---x---', '----x-------x-x-', '----x--x----x---', 'x-------x---x---'], '--------x-------': ['--------x-------', '--------x---x---', '----x-------x---', '--------x-----x-'], 'X---X---X---X---': ['X---X---X---X---', 'X-------X---X---', 'X---X---X---X-x-', 'X-----x-X-----x-'], 'X-------X-------': ['X-------X-------', 'X-------X---x---', 'X-----x-X-------', 'X---------------'] };
const DRY = /^(?!.*(Kick|Stomp|[Ss]nare|Clap|Snap|stick)).*$/, cut = (own, now) => { const till = /-*$/.exec(now).index; return till > 12 ? own : own.slice(0, till + 1).padEnd(16, '-'); };
const ramp = (rows, roll, pat) => Object.fromEntries(Object.entries(rows).map(([row, t]) => { const own = pat?.[row] && DRY.test(row) && /[xo]/.test(pat[row]) ? pat[row].replace(/[rt]/g, 'x').split('|') : null; return [row, t.split('|').map((b, i) => !/[xXo]/.test(b) ? b : own && !/XX|xx$/.test(b) ? cut(own[i % own.length], b) : pick(roll, RAMPS[b] || [b])).join('|')]; }));

const barText = (notes, i, bar = 4) => { const l = notes.filter(m => m.t >= i * bar - 1e-6 && m.t < (i + 1) * bar - 1e-6), out = []; let t = 0; for (const m of l) { const from = r2(m.t - i * bar); if (from > t + 1e-6) out.push(`-:${r2(from - t)}`); const len = r2(Math.min(m.l, bar - from)); out.push(`${named(m.n)}${(m.v ?? 1) < 0.85 ? '\'' : (m.v ?? 1) > 1.1 ? '!' : ''}:${len}`); t = r2(from + len); } if (t < bar - 1e-6) out.push(`-:${r2(bar - t)}`); return out.join(' '); };
export const textOf = (notes, bars) => Array.from({ length: bars }, (_, i) => barText(notes, i)).join(' | ');
const spans = text => timeline(text).map(c => ({ at: c.at, len: c.len, root: c.chord.root, pcs: c.chord.pcs, steps: c.chord.steps }));
export const loud = notes => { const top = Math.max(...notes.map(m => m.n)); return notes.map((m, i) => ({ ...m, v: m.n === top || m.top ? 1.15 : m.t % 1 && m.l <= 0.5 && i ? 0.7 : 1 })); };

function tunes(style, home, by, seed, rows, bpm, write) {
  const key = parseKey(home), low = 60, mid = 72 + (by > 1 ? -1 : by < -1 ? 1 : 0), H = spans(rows.chords), E = spans(`${rows.chords.split(' | ').slice(0, 6).join(' | ')} | ${rows.end}`), V = spans(rows.verse), P = spans(rows.pre), B = spans(rows.bridge), give = o => { let best = null; for (let i = 0; i < (o.part === 'hook' ? 12 : 7); i++) { const notes = write({ key, bar: 4, bars: 8, bpm, style: style.id, ...o, figure: seed, seed: seedFor(o.seed, `${i}`) }); if (!notes) continue; const c = against(o.part, notes) + (reminds(notes) ? 9 : 0); if (!best || c < best.c) best = { notes, c }; } return best?.notes; };
  const hook = give({ part: 'hook', chords: H, low: mid - 6, high: mid + 7, seed }); if (!hook) return null; const top = Math.max(...hook.map(m => m.n)), verse = give({ part: 'verse', chords: V, low, high: top - 5, seed, hook }), verse2 = give({ part: 'verse2', chords: V, low: low + 3, high: top - 2, seed: seed ^ 0x5bd1e995, hook }), pre = give({ part: 'pre', bars: 4, chords: P, low: low + 4, high: top - 2, seed, hook }), pre2 = give({ part: 'pre2', bars: 4, chords: P, low: low + 5, high: top - 1, seed: seed ^ 0x2545f491, hook }), bridge = give({ part: 'bridge', chords: B, low: low + 5, high: top, seed, hook }), last = give({ part: 'last', chords: E, low: mid - 6, high: top + 3, seed, hook }), answer = give({ part: 'answer', chords: H, low: low + 2, high: top - 4, seed, hook });
  return [verse, verse2, pre, pre2, bridge, last, answer].every(Boolean) ? { hook, verse, verse2, pre, pre2, bridge, last, answer } : null;
}
const order = [['1', '2', '3', '4'], ['3', '2', '1', '4'], ['2', '1', '3', '4'], ['1', '3', '2', '4'], ['2', '3', '1', '4']], turned = (figure, roll) => { const o = pick(roll, order); return figure.map(b => b.replace(/(^|\s)([1-4])(?=[':!])/g, (_, s, d) => `${s}${o[d - 1]}`)); };
const rests = (hook, figure) => hook.length === 8 && hook.slice(0, 4).every(b => b === '-:4') ? [...Array(4).fill('-:4'), ...Array.from({ length: 4 }, (_, i) => figure[i % figure.length])] : figure;

// a chord that is held carries more than the same chord as a stab, and a bass that plays less is missed
const sounds = figure => { const l = figure.flatMap(b => b.trim().split(/\s+/)).map(e => e.split(':')), all = l.reduce((a, [, n]) => a + +n, 0); return Math.max(l.reduce((a, [w, n]) => a + (w[0] === '-' ? 0 : +n), 0) / all, 0.1); };
const near = (x, low, high) => Math.min(Math.max(x, low), high), SUNG = 0.72, even = (part, was, tune) => part.tune ? near(Math.sqrt(SUNG / sounds(tune.split('|'))), 0.8, 1.1) * 1.1 : part.answer ? 0.8 : part.hook && part.role !== 'pad' ? near(Math.sqrt(sounds(was.hook) / sounds(part.hook)), 0.7, 1.35) * (part.role !== 'bass' ? 0.82 : part.voice === 'sub808' ? 0.94 : 1.2) : 1;
// the written loops were mixed one by one up to the limit; a song nobody has mixed needs a little room
const QUIETER = 0.87;

const reach = made => { const l = [made.hook, made.tune, made.pre.tune, made.bridge.tune, ...[made.again, made.last, made.pre.again].flatMap(x => Object.values(x || {}))].flatMap(t => line(t).notes.map(m => m.n)); return [Math.min(...l), Math.max(...l)]; };
function seated(style, roll, by, made) {
  const P = PLAYERS[style.id], fits = (v, lo, hi) => !REACH[v] || lo + Math.min(by, 0) >= REACH[v][0] && hi + Math.max(by, 0) <= REACH[v][1], used = new Set(), choose = (l, lo, hi) => { const can = l.filter(v => !used.has(v) && fits(v, lo, hi)), v = pick(roll, can.length ? can : l.filter(v => !REACH[v]).concat(l[0])); used.add(v); return v; }, lead = choose(P.lead, ...reach(made)), echo = choose(P.echo, 59, 79);
  return part => { if (part.tune) return { ...part, voice: lead }; if (part.answer) return { ...part, voice: echo }; if (part.ornament) return { ...part, voice: choose([...P.ornament, part.voice], part.low, part.high + 12), ornament: turned(part.ornament, roll) };
    const figures = { bass: P.bass, chords: P.chords, keys: P.keysLines }[part.role], voices = { bass: P.basses, chords: P.chordsBy, keys: P.keys, pad: P.pad }[part.role], figure = figures && pick(roll, [part.hook, ...figures.map(f => rests(part.hook, f))]); const shift = part.role === 'bass' ? 0 : pick(roll, [-3, -2, -1, 0, 1, 2]); return { ...part, low: part.low + shift, high: part.high + shift, ...(voices ? { voice: choose(voices, part.low, part.high + 12) } : {}), ...(figure ? { hook: part.role === 'keys' ? turned(figure, roll) : figure } : {}) }; };
}

export const beatFor = (style, seed) => beatOf(style, SEEDS[style.id], dice(seedFor(seed, 'beat')));

export const WRITTEN = STYLES.filter(s => SEEDS[s.id]).flatMap(s => SEEDS[s.id].turns.map((_, turn) => ({ style: s.id, turn, key: s.key, bpm: s.bpm })));
// a tune can go into another style when it stays in its mood and keeps about its pace
export const modeOf = key => key.split(' ')[1];
/** a written tune, or with a shape from 1 on one of its other shapes (shapes.js) */
export const tuneOf = ({ style, turn, shape = 0 }) => { const t = SEEDS[style].turns[turn], other = shape && shapesOf(style, turn)[shape - 1]; return other ? shaped(t, other) : t; };
// the keys the chords of an invented tune can be written in: the other side of the style's own, where there is one
const OTHER = { 'F minor': 'Ab major', 'A minor': 'C major', 'C minor': 'Eb major', 'D minor': 'F major', 'E minor': 'G major', 'G minor': 'G major', 'F# minor': 'D major', 'Bb minor': 'F major', 'F major': 'D minor', 'Eb major': 'C minor', 'Ab major': 'F minor', 'D major': 'F# minor', 'G major': 'E minor', 'C major': 'A minor' }, homeIn = (style, mode) => modeOf(style.key) === mode ? style.key : OTHER[style.key];
export const guests = (style, bpm = style.bpm, mode = modeOf(style.key)) => WRITTEN.filter(w => w.style !== style.id && modeOf(w.key) === mode && w.bpm / bpm < 1.36 && bpm / w.bpm < 1.36);

/** Everything a new song of a style begins with, from one number: beat, tempo, key, chords, sounds, tunes. `turn` takes one of the style's written tunes and gives it a beat of its own, `tune` one of another style ({style, turn}). */
export function fresh(style, seed, { turn = null, tune = null, asWritten = false, write = writeTune, beatSeed = seed, band = null, mode = modeOf(style.key), shape = 0 } = {}) {
  const base = SEEDS[style.id]; if (!base) return null; if (asWritten) return { style: style.id, seed, turn, home: style.key, key: style.key, bpm: style.bpm, kit: style.kit, fill: style.fill, gain: gainOf(style.id, turn), seeds: { ...base, turns: [tuneOf({ style: style.id, turn, shape })] } }; const B = BEATS[style.id], dress = dice(seedFor(seed, 'dress')), by = pick(dress, B.keys), cast = bandOf(style.id, band), pace = cast?.bpm || B.bpm, bpm = pace[0] + Math.floor(dress() * (pace[1] - pace[0] + 1)), drums = beatFor(style, beatSeed), beat = cast ? { ...drums, kit: drums.kit.map(([row, sound, ...more]) => [row, cast.kit[row] || sound, ...more]) } : drums, own = turn === null ? null : tuneOf({ style: style.id, turn: turn % base.turns.length, shape }), from = tune && { ...WRITTEN.find(w => w.style === tune.style && w.turn === tune.turn), shape: tune.shape }, home = from ? from.key : homeIn(style, mode),
    // a tune that lies high already has nowhere left to climb to when it is moved up as well
    step = from ? Math.min(by, Math.max(80 - Math.max(...line(tuneOf(from).hook).notes.map(m => m.n)), -5)) : by, common = { style: style.id, seed, turn, home, key: keyAt(home, step), bpm, kit: beat.kit, fill: beat.fill, ...(cast ? { band } : {}) };
  if (own) return { ...common, gain: gainOf(style.id, turn), seeds: { ...base, kit: beat.spare, turns: [own] } };
  const way = dice(seedFor(seed, 'between')), build = pick(way, [null, ...BUILDUPS]), rest = pick(way, [null, ...BREAKS]), between = { ...(build ? { pre: { ...base.pre, ...build } } : {}), ...(rest ? { bridge: rest } : {}) };
  const dressed = made => { if (cast) { const roll = dice(seedFor(seed, 'figures')), low = reach(made)[0] + Math.min(step, 0), parts = cast.parts.map(({ figures, deep, ...p }) => figures ? { ...p, hook: pick(roll, figures) } : deep && low < REACH[p.voice][0] ? { ...p, voice: deep[0], much: deep[1] } : p); return { gain: [levelIn(style.id, band, 'Drums'), ...parts.map(p => levelIn(style.id, band, p.name) * (p.much || 1))], seeds: { ...base, kit: beat.spare, ...between, parts: parts.map(({ much, ...p }) => p), turns: [made] } }; } const parts = base.parts.map(seated(style, dice(seedFor(seed, 'sounds')), step, made)), mixed = gainOf(style.id, 0); return { gain: [(mixed?.[0] ?? 1) * QUIETER, ...parts.map((p, i) => (LEVELS[style.id][p.name]?.[p.voice] ?? mixed?.[i + 1] ?? 1) * QUIETER * even(p, base.parts[i], made.hook))], seeds: { ...base, kit: beat.spare, ...between, parts, turns: [made] } }; };
  if (from) { const { lead, echo, keys, ...made } = tuneOf(from); return { ...common, from: `${from.style} ${from.turn}`, ...dressed(made) }; }
  let best = null; for (let go = 0; go < 60; go++) {
    const n = seedFor(seed, `go${go}`), rows = rowsOf(dice(seedFor(n, 'chords')), home, { rich: RICH[style.id], minorFive: style.id === 'amapiano' }), t = tunes(style, home, by, seedFor(n, 'tune'), rows, bpm, write); if (!t) continue; const wrong = faults(t, rows, parseKey(home)); if (!best || wrong.length < best.wrong.length) best = { t, rows, wrong, go }; if (!wrong.length) break;
  }
  if (!best) return fresh(style, seed, { turn: seed % base.turns.length }); const { t, rows } = best, split = notes => Object.fromEntries(textOf(loud(notes), 8).split(' | ').map((b, i) => [i + 1, b])), later = split(t.verse2), end = split(t.last), pre2 = textOf(loud(t.pre2), 4).split(' | '), quiet = t.answer.map(m => ({ ...m, v: 0.7 }));
  const made = { chords: rows.chords, verse: rows.verse, end: rows.end, pre: { chords: rows.pre, tune: textOf(loud(t.pre), 4), again: { 2: pre2[1], 3: pre2[2], 4: pre2[3] } }, bridge: { chords: rows.bridge, tune: textOf(loud(t.bridge), 8) }, hook: textOf(loud(t.hook), 8), answer: textOf(quiet, 8), tune: textOf(loud(t.verse), 8), again: { 2: later[2], 5: later[5], 6: later[6], 7: later[7], 8: later[8] }, last: { 7: end[7], 8: end[8] } };
  return { ...common, wrong: best.wrong, tries: best.go, ...dressed(made) };
}
