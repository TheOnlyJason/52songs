import { mod } from './cast.js';
import { SUNG } from './moves.js';

export const EVENTS = [
  { id: 'lift', name: 'The last hook goes up a step' }, { id: 'turned', name: 'The last hook gets new chords under the same tune' }, { id: 'under', name: 'A second tune runs under the last hook' }, { id: 'duo', name: 'The tune and one instrument alone, then everybody' }, { id: 'chant', name: 'The last hook begins without chords' },
  { id: 'half', name: 'The last hook begins at half speed' }, { id: 'tag', name: 'The last line comes again and again' }, { id: 'again', name: 'A false ending, then the hook once more' }, { id: 'sparkle', name: 'A high figure runs through the last hook' }, { id: 'enter', name: 'The last hook begins without bass and drums' },
  { id: 'bare', name: 'The last hook begins with the tune alone' }, { id: 'gap', name: 'The last hook holds its breath in the middle' }, { id: 'solo', name: 'One instrument has the breakdown to itself' },
];

const lastHook = sections => { const l = sections.filter(s => s.kind === 'hook'); return l.length > 1 ? sections.indexOf(l.at(-1)) : -1; };
const add = (s, ids, way, only = false) => ({ ...s, with: { ...s.with, ...Object.fromEntries(ids.filter(id => s.play.includes(id)).map(id => [id, only ? [way] : [...(s.with?.[id] || []), way]])) } });
const highest = M => Math.max(...M.of('melody').flatMap(T => T.notes.map(m => m.n + (T.track.tr || 0))), 0);
const calmPart = sections => sections.findIndex(s => s.kind === 'break' || s.kind === 'bridge');
const played = T => T.track.kind !== 'audio';
const harmonyOf = M => [...M.of('chords'), ...M.of('pad')].filter(played);

const secondVoice = M => [...M.of('counter'), ...M.of('backing'), ...M.of('pad'), ...M.of('chords')].find(played);
const roots = M => Array.from({ length: M.bars }, (_, b) => M.chord(b * M.bar)?.root);

export function possible(M, sections, id) {
  const i = lastHook(sections), s = sections[i], ids = part => M.of(part).filter(T => s?.play.includes(T.id)), beat = ids('drums').length + ids('bass').length, harmony = ids('chords').length + ids('pad').length, tune = ids('melody').length, sung = M.own.some(T => !played(T));
  if (id === 'solo') { const k = sections[calmPart(sections)]; return Boolean(k) && !k.loops && k.bars >= 4 && M.of('chords').some(played) && M.own.length > 2; }
  if (i < 0 || s.bars < 8) return false; const four = !M.compound && M.bar >= 4;
  switch (id) {
    case 'lift': return harmony + tune > 0 && !sung && highest(M) + 2 <= 84;
    case 'turned': return tune > 0 && !sung && harmonyOf(M).length > 0 && M.bar >= 3 && M.bars >= 4 && !roots(M).includes(undefined);
    case 'under': return tune > 0 && beat > 0 && Boolean(secondVoice(M));
    case 'duo': return tune > 0 && beat > 0 && harmonyOf(M).length > 0;
    case 'chant': return tune > 0 && beat > 1 && harmony > 0;
    case 'half': return ids('drums').some(T => T.kit?.has('snare') && T.kit.has('kick')) && four;
    case 'tag': return !sung && tune > 0 && M.bars >= 4 && beat > 0;
    case 'again': return !sung && M.bars >= 4 && tune > 0 && harmony > 0;
    case 'sparkle': return M.of('chords').some(T => played(T) && !T.kit) && tune > 0;
    case 'enter': return beat > 0 && harmony > 0 && tune > 0;
    case 'bare': return tune > 0 && beat > 0 && M.of('melody')[0].hits >= 1.5;
    case 'gap': return beat > 0 && harmony + tune > 0;
    default: return false;
  }
}
// a simple tune can be chanted, a sparse one has room for a second one, slow songs bear an empty moment, fast ones a change of speed
function suits(M, form) {
  const T = M.of('melody')[0] || M.own[0], l = T.notes, bpm = M.p.bpm, names = new Set(l.map(m => mod(Math.round(m.n), 12))).size, rate = T.hits, busy = Math.max(0, ...harmonyOf(M).map(k => k.hits)), last = l.filter(m => m.t >= (M.bars - 2) * M.bar).length / 2, chords = new Set(roots(M)).size, minor = M.key.pcs.has(mod(M.key.tonic + 3, 12)), wide = Math.max(...l.map(m => m.n)) - Math.min(...l.map(m => m.n)), dance = form === 'club' || form === 'festival';
  return {
    lift: (minor ? 0.2 : 0.7) + (highest(M) < 77 ? 0.3 : 0) + (form === 'ballad' ? 0.2 : 0), turned: 0.3 + (chords >= 4 ? 0.4 : 0) + (M.compound || bpm < 100 ? 0.3 : 0), under: rate < 3 ? 1 : rate < 3.8 ? 0.6 : 0.2, duo: (bpm < 95 ? 0.8 : 0.3) + (busy > 6 ? 0.3 : 0), chant: (names <= 5 ? 0.6 : 0.2) + (wide <= 9 ? 0.3 : 0) + (bpm > 105 ? 0.2 : 0),
    half: dance ? -9 : bpm > 125 ? 0.8 : 0.3, tag: last >= 3 ? 0.9 : 0.4, again: bpm > 110 ? 0.7 : 0.4, sparkle: busy < 5 ? 0.8 : 0.3, enter: bpm < 90 ? 0.4 : 0.2, bare: rate >= 4 ? 0.7 : 0.3, gap: dance ? 0.7 : 0.2, solo: dance ? 0.3 : 0.1,
  };
}
// measured on the 48 songs of the Channel Rack (test/tools/climaxes.mjs), so that no climax is found much more often than another
export const EVEN = { lift: 0.05, turned: -0.28, under: -0.17, duo: -0.26, chant: 0.17, half: -0.04, tag: -0.14, again: -0.04, sparkle: -0.04, enter: 0.39, bare: 0.07, gap: 0.29 };
export const seedOf = M => (M.of('melody')[0] || M.own[0]).notes.reduce((h, m) => mod(h * 31 + Math.round(m.n) * 7 + Math.round(m.t * 4), 9973), M.key.tonic + 13);
// a last hook that was written as a moment of its own (`still` on its loop): nothing may go higher there, get other chords or talk into it
const CALM = ['gap', 'bare', 'enter'];
export const says = (M, mark) => M.p.patterns.some(q => (q.part || '').split(' ').includes(mark));
/** does the song begin with loops made for it (`intro` in `part`), or say that it has a beginning (`opens`)? */
export const opensItself = M => says(M, 'intro') || says(M, 'opens');
/** how alike the two halves of a hook of eight bars are: 'twice' is the same thing two times, 'pair' two lines that answer each other, 'one' a single thought (or marked so: `one` in `part`) */
export function hookKind(M) {
  const T = M.of('melody')[0]; if (!T || M.bars !== 8) return 'twice'; if (says(M, 'one')) return 'one'; const bar = (k, n) => T.notes.filter(m => m.t >= k * M.bar - 0.05 && m.t < (k + 1) * M.bar - 0.05).map(m => `${Math.round((m.t - k * M.bar) * 8)}${n ? ` ${m.n}` : ''}`).join(), alike = n => [0, 1, 2, 3].filter(k => bar(k, n) === bar(k + 4, n)).length;
  return alike(true) >= 2 && alike(false) >= 3 ? 'twice' : alike(false) >= 2 ? 'pair' : 'one';
}
export function chosen(M, form, sections) {
  if (form === 'clip' || lastHook(sections) < 0) return 'none'; const high = M.of('melody').some(T => T.mine) && highest(M) >= SUNG, still = says(M, 'still'), whole = hookKind(M) === 'one', can = EVENTS.map(e => e.id).filter(id => possible(M, sections, id) && !(id === 'lift' && high) && (!still || CALM.includes(id)) && !(whole && ['tag', 'again'].includes(id))); if (!can.length) return 'none';
  const seed = seedOf(M), points = suits(M, form), of = id => points[id] + (EVEN[id] || 0) + mod(seed * (EVENTS.findIndex(e => e.id === id) * 2 + 3), 97) / 97; return can.reduce((a, b) => of(b) > of(a) ? b : a);
}
export function happen(M, sections, id) {
  if (id === 'none' || !possible(M, sections, id)) return sections; const i = lastHook(sections), at = (k, s) => sections.map((o, j) => j === k ? s : o), ids = (...parts) => parts.flatMap(part => M.of(part).map(T => T.id));
  if (id === 'solo') { const k = calmPart(sections), s = sections[k], [T] = M.of('chords').filter(played).sort((a, b) => b.rate - a.rate), { with: _, ...own } = s; return at(k, { ...own, play: [T.id], end: ['swell'] }); }
  // a hook that begins with less needs time to become everything again: over eight bars only four full ones would be left
  const strips = ['duo', 'chant', 'half'].includes(id), old = sections[i], s = strips && old.bars < 12 && M.bars >= 4 ? { ...old, bars: 2 * old.bars } : old, rest = M.own.filter(T => !['melody', 'fx'].includes(T.part)).map(T => T.id), beat = ids('drums', 'perc', 'bass'), chords = harmonyOf(M).map(T => T.id), half = Math.max(Math.round(M.bars / 2), 4);
  switch (id) {
    case 'lift': return sections.map((o, j) => j >= i ? { ...o, lift: highest(M) + 2 <= 79 ? 2 : 1 } : o);
    // the tune under the new chords is the one everybody knows, or they are not under the same tune
    case 'turned': { const plain = Object.fromEntries(Object.entries(s.with || {}).map(([k, w]) => [k, ids('melody').includes(k) ? w.filter(y => y !== 'crown') : w]).filter(([, w]) => w.length)); return at(i, add({ ...s, with: plain }, [...chords, ...ids('bass', 'counter', 'backing')], 'turned')); }
    case 'under': return at(i, add(s, [secondVoice(M).id], 'under'));
    case 'duo': { const with_ = harmonyOf(M).sort((a, b) => b.hits - a.hits)[0].id; return at(i, add(s, rest.filter(k => k !== with_), 'after')); }
    case 'chant': return at(i, add(s, chords, 'after'));
    case 'sparkle': return at(i, add(s, [M.of('chords').filter(played).sort((a, b) => a.hits - b.hits)[0].id], 'sparkle'));
    case 'enter': case 'gap': return at(i, add(s, beat, id));
    case 'bare': return at(i, add(s, rest, 'enter'));
    case 'half': return at(i, add(s, ids('drums'), 'halfway', true));
    default:
  }
  const longest = Math.max(M.bars, ...sections.slice(0, i).filter(k => k.kind === 'hook').map(k => k.bars)), { ending: _, ...before } = s, short = { bars: half, ...(half < M.bars ? { at: M.bars - half } : {}) };
  if (id === 'tag') return [...sections.slice(0, i), { ...before, end: [] }, { ...s, ...short, name: 'Last line', end: s.end }, ...sections.slice(i + 1)];
  const stop = { name: 'False ending', kind: 'outro', bars: 2, play: s.play, end: ['ring'], rings: 'first', level: 1, ...(s.loops ? { loops: s.loops } : {}) };
  return [...sections.slice(0, i), { ...before, end: [], ...(s.bars - M.bars >= longest ? { bars: s.bars - M.bars } : {}) }, stop, { ...add(s, rest, 'enter'), ...short, name: 'Once more' }, ...sections.slice(i + 1)];
}
// five rounds of the same tune are too many, and a round without it is a hole: the middle hook goes round once, and the first one, too, if that is not enough
export function breathe(M, sections) {
  const hooks = sections.filter(s => s.kind === 'hook'), rounds = hooks.reduce((n, s) => n + s.bars / M.bars, 0); if (rounds < 4.4 || hooks.length < 3) return sections;
  let left = rounds, bars = sections.reduce((n, s) => n + s.bars, 0); const once = new Set(), whole = bars, secs = M.bar * 60 / M.p.bpm;
  for (const s of [...hooks.slice(1, -1), hooks[0]]) { const less = s.bars - M.bars; if (left < 4.4 || less < M.bars || M.bars < 4 || (bars - less) * secs < 120 || bars - less < whole * 0.86) continue; once.add(s); left -= less / M.bars; bars -= less; } return sections.map(s => once.has(s) ? { ...s, bars: M.bars } : s);
}
