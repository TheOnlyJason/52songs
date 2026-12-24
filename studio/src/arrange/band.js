import { EPS } from './cast.js';
import { seedOf } from './events.js';

/** What a band does that a grid does not. Every kind of song has its manners, and no song gets all of them: a listener hears a rule as soon as it is always kept. */
const MANNERS = {
  pop: ['lead', 'wait', 'hold', 'listen', 'turn', 'bars'], short: ['lead', 'hold', 'listen', 'turn'], hiphop: ['lead', 'wait', 'hold', 'listen', 'bars', 'turn'], club: ['lead', 'wait', 'listen', 'turn'], festival: ['lead', 'wait', 'listen'], ballad: ['lead', 'wait', 'listen', 'turn', 'bars'], loop: ['lead', 'wait', 'listen', 'turn'],
};
export function mannersOf(M, form) { const all = MANNERS[form] || MANNERS.pop, seed = Math.floor(seedOf(M) / 3); return new Set(all.length > 4 ? all.filter((_, i) => i !== 1 + seed % (all.length - 1)) : all); }

/** one note at a time on an instrument that passes for the chords: it may well be the tune that somebody played, and nobody else has a say in that */
export const maybeTune = T => T.part === 'chords' && T.track.role === 'chords' && !T.kit && T.notes.length > 0 && T.notes.filter((m, i) => i && Math.abs(m.t - T.notes[i - 1].t) < 0.04).length < T.notes.length * 0.1;

const sparse = T => T.notes.length > 0 && T.hits < 1.5;
const PLUCKED = /guitar|piano|keys|harp|banjo|mandolin|ukulele|koto|sitar|kalimba|bell|celesta|glock|vibra|marimba|tine|rhodes|organ|clav/i;
/**
 * Puts the manners of the band into the sections of a plan, as ways of playing that the panel shows and everybody can take away again.
 * free: sections may get a bar more or less. sung: somebody's voice is in the song, and nothing may move under it.
 */
export function mannered(M, sections, form, { free = true, sung = false, own = false } = {}) {
  if (form === 'clip' || form === 'guide' || M.compound || M.bar < 4) return sections; const does = mannersOf(M, form), seed = seedOf(M), partOf = id => M.tracks.get(id)?.part, kit = id => Boolean(M.tracks.get(id)?.kit), out = sections.map(s => ({ ...s, with: { ...s.with } })), hooks = out.filter(s => s.kind === 'hook'), last = hooks.length > 1 ? hooks.at(-1) : null;
  const add = (s, id, way) => { s.with[id] = [...(s.with[id] || []), way]; }, has = (s, id, ...ways) => (s.with[id] || []).some(w => ways.includes(w)), fixed = s => s.same || s.home || s.carries, of = (s, ...parts) => s.play.filter(id => parts.includes(partOf(id)) && M.tracks.get(id).track.kind !== 'audio' && !maybeTune(M.tracks.get(id)));
  out.forEach((s, i) => {
    if (fixed(s) || !i) return; const before = out[i - 1], turn = seed + i * 5, main = ['verse', 'hook', 'bridge'].includes(s.kind), quiet = id => !before.play.includes(id);
    if (does.has('hold') && s.kind === 'verse' && !out.slice(0, i).some(k => k.kind === 'verse') && s.bars >= 8 && s.play.length > 2) {
      const bass = of(s, 'bass'), drums = of(s, 'drums').filter(kit), chords = of(s, 'chords', 'pad'), way = turn % 3;
      if (way === 0 && bass.length && chords.length) for (const id of bass) add(s, id, 'late'); else if (way === 1 && chords.length) for (const id of chords) add(s, id, 'strokes'); else for (const id of drums) add(s, id, 'pulse');
    }
    if (does.has('wait') && (s.kind === 'hook' && s !== last || s.kind === 'verse') && s.bars >= 8 && s.play.length > 3) {
      const l = of(s, 'chords', 'pad', 'counter', 'backing', 'perc').filter(id => !has(s, id, 'late', 'after', 'enter', 'waits', 'strokes')), id = l.length > 1 || l.length && of(s, 'chords', 'pad').length > 1 ? l[turn % l.length] : null; if (id) add(s, id, 'waits');
    }
    // what is there from the first hook on cannot come later: one of several who play the chords stays away until the second
    if (s === hooks[0] && last && hooks.length > 2) { const l = of(s, 'chords', 'pad'); if (l.length > 2) { const id = l[turn % l.length]; s.play = s.play.filter(k => k !== id); delete s.with[id]; } }
    if (does.has('lead') && main && !before.end?.some(e => ['ring', 'stabs'].includes(e))) {
      const drums = of(s, 'drums').filter(kit), low = of(s, 'bass').filter(id => !has(s, id, 'late', 'enter', 'half')), hands = of(s, 'chords', 'counter').filter(id => PLUCKED.test(`${M.tracks.get(id).track.name} ${M.tracks.get(id).track.sound || ''}`) && !has(s, id, 'late', 'after', 'waits'));
      if (drums.length && quiet(drums[0]) && !has(s, drums[0], 'enter', 'after')) add(s, drums[0], 'leadin'); else { const l = [...low, ...hands]; if (l.length && turn % 4) add(s, l[turn % l.length], 'leadin'); }
      // after a hook the first notes would become the end of its last line, and that line has words
      if (own && before.kind !== 'hook' && (s === last || s.kind === 'verse' && out.slice(0, i).some(k => k.kind === 'verse')) && turn % 3) for (const id of of(s, 'melody').slice(0, 1)) add(s, id, 'upbeat');
    }
    // the band stops with the tune in one song of four, and not always in the last hook, where everybody expects it
    if (s.kind === 'hook' && s !== last && s === hooks[1] && Math.floor(seed / 7) % 6 === 5) for (const id of of(s, 'drums', 'bass', 'chords', 'pad')) add(s, id, 'hits');
    // a second build that is the first one again is waited through: it starts without its beat
    if (s.kind === 'pre' && s.play.length > 3 && out.slice(0, i).some(k => k.kind === 'pre') && form !== 'club' && form !== 'festival') for (const id of of(s, 'drums').filter(kit)) if (!has(s, id, 'late')) add(s, id, 'late');
    if (s.kind === 'hook' && s.play.length > 3) for (const id of of(s, 'chords', 'counter')) if (sparse(M.tracks.get(id)) || s.loops?.[id] && of(s, 'chords').length > 2) add(s, id, 'skips');
    // answers that come in every gap come by a timetable
    if (s.kind === 'hook') for (const id of of(s, 'backing')) if (!has(s, id, 'after', 'under')) add(s, id, 'job');
    if (s === last && s.bars >= 16) {
      // two things that are new, not all of them: together in every song they are the next template
      const beat = [...of(s, 'drums').filter(kit), ...of(s, 'bass')], news = Math.floor(seed / 7) % 6, stripped = Object.values(s.with).some(w => w.some(k => ['gap', 'enter', 'halfway'].includes(k)));
      const fresh = { bass: of(s, 'bass'), chords: of(s, 'chords').slice(0, 1), drums: of(s, 'drums').filter(kit) }; for (const part of [['bass', 'chords'], ['chords', 'drums'], ['bass', 'drums'], ['chords'], ['bass'], ['chords', 'bass']][news]) for (const id of fresh[part]) add(s, id, 'fresh');
      if (news === 3 && !stripped) for (const id of [...beat, ...of(s, 'perc')]) add(s, id, 'drops'); if (news === 4) for (const id of [...beat, ...of(s, 'chords', 'pad')]) add(s, id, 'hits');
    }
    if (s.kind === 'bridge' || s.kind === 'break') { const l = of(s, 'chords').filter(id => s.loops?.[id] && !has(s, id, 'late')), id = l.at(-1); if (l.length > 1 && turn % 3 === 1) add(s, id, 'echoes'); else if (l.length > 1 && turn % 3 === 2) { s.play = s.play.filter(k => k !== id); delete s.with[id]; } }
    // the busiest accompaniment makes room for the tune, but not in every section: somewhere it may run through
    if (['verse', 'hook'].includes(s.kind) && turn % 3 && s.play.length > 3) { const l = of(s, 'chords').filter(id => M.tracks.get(id).hits >= 3 && !has(s, id, 'fresh', 'held', 'hits')); for (const id of l.slice(0, 1 + turn % 2)) add(s, id, 'yields'); }
    // a build pulls by itself, and an ending is no conversation
    if (does.has('listen') && main && s.bars >= 8) for (const id of [...of(s, 'drums').filter(kit), ...of(s, 'bass'), ...of(s, 'chords').filter(id => PLUCKED.test(`${M.tracks.get(id).track.name} ${M.tracks.get(id).track.sound || ''}`))].slice(0, 3)) add(s, id, 'listens');
    if (does.has('turn') && (s.kind === 'hook' && s !== last || s.kind === 'verse') && s.bars >= 8 && !sung && !Object.values(s.with).some(w => w.includes('turned') || w.includes('anew')) && turn % 5 !== 4) s.turn = ['other', 'quick', 'held'][turn % 3];
  });
  if (does.has('bars') && free && !sung && last && !fixed(last)) {
    const i = out.indexOf(last), before = out[i - 1], verse = out.find((s, k) => s.kind === 'verse' && !fixed(s) && k && out.slice(0, k).some(o => o.kind === 'verse') && out[k + 1]?.kind === 'hook'), way = seed % 3;
    if (way < 2 && before && !fixed(before) && ['pre', 'bridge', 'break'].includes(before.kind) && before.bars >= 4) { before.bars++; before.breath = 1; before.end = [...before.end.filter(e => !['stop', 'fill', 'bigfill', 'stabs'].includes(e)), ...(before.end.includes('riser') ? [] : ['riser'])]; }
    if (way && verse && verse.bars === 8) { verse.bars--; verse.early = 1; }
  }
  return out.map(s => { const { with: ways, ...rest } = s; return Object.keys(ways).length ? { ...rest, with: ways } : rest; });
}

/** the places where the tune leaves room: a note held for two beats or more, or as long a rest. [{from, to}], in beats of the section, at most one in four bars */
export function gapsIn(tune, bars, bar, apart = 4) {
  const l = [...tune].sort((a, b) => a.t - b.t).filter((m, i, own) => m.t >= -EPS && (!i || m.t - own[i - 1].t > 0.04)), len = bars * bar, all = l.flatMap((m, i) => { const to = Math.min(l[i + 1]?.t ?? len, len), from = m.t + Math.min(m.l, 0.5); return to - m.t >= 2.4 ? [{ from: Math.max(from, to - 2), to }] : []; }), out = [];
  for (const g of all) if (g.to - g.from >= 1.4 && g.from >= bar - EPS && g.to <= len - EPS && !out.some(o => Math.floor(o.from / (apart * bar)) === Math.floor(g.from / (apart * bar)))) out.push(g); return out;
}
