import { mod } from './cast.js';

export const EVENTS = [
  { id: 'lift', name: 'The last hook goes up a step' }, { id: 'enter', name: 'The last hook begins without bass and drums' }, { id: 'bare', name: 'The last hook begins with the tune alone' }, { id: 'gap', name: 'The last hook holds its breath in the middle' },
  { id: 'half', name: 'The last hook begins at half speed' }, { id: 'again', name: 'A false ending, then the hook once more' }, { id: 'solo', name: 'One instrument has the breakdown to itself' },
];
const LIKELY = { pop: ['lift', 'bare', 'again', 'enter'], hiphop: ['bare', 'half', 'again'], club: ['solo', 'gap', 'half'], festival: ['half', 'gap', 'lift'], ballad: ['lift', 'bare', 'enter'], loop: ['enter', 'solo', 'bare'], guide: ['enter', 'bare', 'lift'] };

const lastHook = sections => { const l = sections.filter(s => s.kind === 'hook'); return l.length > 1 ? sections.indexOf(l.at(-1)) : -1; };
const add = (s, ids, way, only = false) => ({ ...s, with: { ...s.with, ...Object.fromEntries(ids.filter(id => s.play.includes(id)).map(id => [id, only ? [way] : [...(s.with?.[id] || []), way]])) } });
const highest = M => Math.max(...M.of('melody').flatMap(T => T.notes.map(m => m.n + (T.track.tr || 0))), 0);
const calmPart = sections => sections.findIndex(s => s.kind === 'break' || s.kind === 'bridge');

export function possible(M, sections, id) {
  const i = lastHook(sections), s = sections[i], ids = part => M.of(part).filter(T => s?.play.includes(T.id)), beat = ids('drums').length + ids('bass').length, harmony = ids('chords').length + ids('pad').length, tune = ids('melody').length;
  if (id === 'solo') { const k = sections[calmPart(sections)]; return Boolean(k) && !k.loops && k.bars >= 4 && M.of('chords').some(T => T.track.kind !== 'audio') && M.own.length > 2; }
  if (i < 0 || s.bars < 8) return false;
  if (id === 'lift') return harmony + tune > 0 && !M.own.some(T => T.track.kind === 'audio') && highest(M) + 2 <= 84;
  if (id === 'enter') return beat > 0 && harmony > 0 && tune > 0; if (id === 'bare') return tune > 0 && beat > 0 && M.of('melody')[0].hits >= 1.5; if (id === 'gap') return beat > 0 && harmony + tune > 0; if (id === 'half') return ids('drums').some(T => T.kit?.has('snare') && T.kit.has('kick')) && !M.compound && M.bar >= 4;
  return id === 'again' && !M.own.some(T => T.track.kind === 'audio') && s.bars >= 2 * M.bars && M.bars >= 4 && tune > 0 && harmony > 0;
}
export function chosen(M, form, sections) {
  const l = (LIKELY[form] || []).filter(id => possible(M, sections, id)); if (!l.length) return 'none'; const tune = (M.of('melody')[0] || M.own[0]).notes; return l[mod(tune.length + Math.round(tune[0].n) + M.key.tonic * 5 + M.bars, l.length)];
}
export function happen(M, sections, id) {
  if (id === 'none' || !possible(M, sections, id)) return sections; const i = lastHook(sections), at = (k, s) => sections.map((o, j) => j === k ? s : o), ids = (...parts) => parts.flatMap(part => M.of(part).map(T => T.id));
  if (id === 'solo') { const k = calmPart(sections), s = sections[k], [T] = M.of('chords').filter(T => T.track.kind !== 'audio').sort((a, b) => b.rate - a.rate), { with: _, ...own } = s; return at(k, { ...own, play: [T.id], end: ['swell'] }); }
  const s = sections[i], rest = M.own.filter(T => !['melody', 'fx'].includes(T.part)).map(T => T.id);
  if (id === 'lift') return sections.map((o, j) => j >= i ? { ...o, lift: highest(M) + 2 <= 79 ? 2 : 1 } : o);
  if (id === 'enter' || id === 'gap') return at(i, add(s, ids('drums', 'perc', 'bass'), id)); if (id === 'bare') return at(i, add(s, rest, 'enter')); if (id === 'half') return at(i, add(s, ids('drums'), 'halfway', true));
  const stop = { name: 'False ending', kind: 'outro', bars: 2, play: s.play, end: ['ring'], rings: 'first', level: 1 }, more = { ...add(s, rest, 'enter'), name: 'Once more', bars: M.bars };
  const { ending: _, ...before } = s; return [...sections.slice(0, i), { ...before, bars: s.bars - M.bars, end: [] }, { ...stop, ...(s.loops ? { loops: s.loops } : {}) }, more, ...sections.slice(i + 1)];
}
