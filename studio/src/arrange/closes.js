import { sounding } from '../score.js';
import { says, seedOf } from './events.js';

/**
 * How a song ends. An outro at the end of every song was a habit (drafts/fourth/OWNER.md): it is one way of seven now, and a song never ends as the last two did.
 * word: on the last word of the hook, all together, and out. fade: the hook goes round once more and fades, after the ending that somebody has written for it. chord: one held chord. alone: the first bars again, by one instrument, the others only on the first beat and for the last chord. leave: the band goes home one by one. stop: the hook ends and rings
 */
const USUAL = ['outro', 'alone', 'word', 'fade', 'leave', 'chord', 'outro', 'fade', 'word', 'leave', 'chord'], CLUB = ['outro', 'leave', 'fade', 'outro', 'leave'], SUNG = ['outro', 'chord', 'alone', 'leave'], JOINS = ['stop', 'outro', 'chord'];
const NAMES = { chord: 'Ending on one chord', alone: 'Ending alone', leave: 'Ending one by one' };
export const endIn = S => { const last = S.at(-1); return last.close ? last.close : last.kind === 'hook' ? last.end?.includes('fade') ? 'fade' : last.end?.includes('word') ? 'word' : 'stop' : Object.keys(NAMES).find(k => NAMES[k] === last.name) || 'outro'; };

/** how a finished song that stops on its hook does it: its last bar tells */
export function closeOf(p) {
  const s = p.sections.at(-1), end = s.t + s.len, l = p.tracks.filter(t => t.role !== 'fx' && t.kind !== 'audio' && !t.mute).flatMap(t => sounding(p, t.id, s.t, end).filter(m => m.t >= s.t - 0.05).map(m => ({ t: m.t, v: m.m.v ?? 1, i: t.id }))), mean = m => m.reduce((n, x) => n + x.v, 0) / (m.length || 1), first = l.filter(m => m.t < s.t + p.bar), last = l.filter(m => m.t >= end - p.bar), at = Math.max(...l.map(m => m.t));
  return last.length > 2 && mean(last) < mean(first) * 0.3 ? 'fade' : new Set(l.filter(m => m.t > at - 0.05).map(m => m.i)).size > 2 && Math.abs(at - end + p.bar) > 0.1 ? 'word' : 'stop';
}
export function closes(M, sections, form, past = []) {
  const i = sections.findLastIndex(s => s.kind === 'hook'), hook = sections[i], outro = sections.at(-1); if (i < 0 || outro.kind !== 'outro' || i !== sections.length - 2 || hook.same) return sections; const club = form === 'club' || form === 'festival', part = id => M.tracks.get(id)?.part, sung = M.own.some(T => T.track.kind === 'audio' && part(T.id) === 'melody'), had = past.slice(-2).map(x => String(x).split(' ')[4]), secs = M.bar * 60 / M.p.bpm;
  const band = M.own.filter(T => T.part !== 'fx' && T.part !== 'melody' && T.notes.length), chords = band.filter(T => ['chords', 'pad'].includes(T.part)).sort((a, b) => b.hits - a.hits), sings = hook.play.some(id => part(id) === 'melody') && hook.play.length > 2, small = !hook.play.some(id => part(id) === 'drums') && M.of('drums').length;
  // a beat that is only written into the last hook cannot play the first beat after it, and one long chord is no instrument alone
  const song = sections.slice(0, -1).reduce((n, x) => n + x.bars, 0) * secs, joins = hook.play.some(id => M.tracks.get(id).track.role === 'drums' && !band.some(T => T.id === id)), moves = chords.length && new Set(chords[0].notes.filter(m => m.t > 0.05 && m.t < 2 * M.bar - 0.05).map(m => m.t)).size > 0;
  // to the ear, a last word that falls on the last bar is a stop
  const can = { outro: true, stop: hook.bars >= 16 || sections.filter(s => s.kind === 'hook').length > 3, word: sings && !small && hook.bars >= 16 && !says(M, 'still'), fade: sings && !small && hook.bars >= 8 && (!hook.ending || song + M.bars * secs < 225), chord: chords.length > 0, alone: moves && band.length > 1, leave: band.length > 2 && !small }, l = (sung ? SUNG : club ? CLUB : joins ? JOINS : USUAL).filter(k => can[k] && !had.includes(k) && !(k === 'word' && had.includes('stop'))), way = l[Math.floor(seedOf(M) / 11) % l.length] || 'outro', before = sections.slice(0, i);
  if (way === 'outro') return sections; if (way === 'stop') return [...before, { ...hook, end: ['ring'] }]; if (way === 'word') return [...before, { ...hook, end: ['word'] }];
  // what somebody wrote as the last line is heard first, then the hook goes round and dies away
  if (way === 'fade' && hook.ending) { const { ending: _, n: __, ...again } = hook; return [...before, hook, { ...again, name: `${hook.name}, fading`, bars: M.bars, end: ['fade'], with: Object.fromEntries(Object.entries(hook.with || {}).map(([id, w]) => [id, w.filter(k => ['blaze', 'job', 'listens', 'skips'].includes(k))]).filter(([, w]) => w.length)) }]; }
  if (way === 'fade') return [...before, { ...hook, bars: hook.bars < 16 && hook.bars * secs < 45 ? hook.bars * 2 : hook.bars, end: ['fade'] }];
  const { loops: _, ending: __, with: ___, at: ____, order: _____, ...own } = outro, last = { ...own, name: NAMES[way], end: ['ring'] }, ids = l => l.map(T => T.id);
  if (way === 'chord') { const all = ids(band.filter(T => T.part !== 'perc')); return [...before, hook, { ...last, bars: 2, play: all, rings: 'first' }]; }
  // without the others on the first beat the hook would lead to nothing, and without a bass the last chord hangs in the air.
  const home = ids(band.filter(T => T !== chords[0] && ['bass', 'pad', 'chords', 'drums'].includes(T.part)));
  if (way === 'alone') return [...before, hook, { ...last, bars: Math.min(Math.max(4, Math.round(9 / secs / 4) * 4), 8), play: [chords[0].id, ...home], with: { [chords[0].id]: ['soft'], ...Object.fromEntries(home.map(id => [id, ['lands', 'soft']])) } }];
  const order = [...band.filter(T => T.part === 'perc' || T.part === 'counter' || T.part === 'backing'), ...band.filter(T => T.part === 'drums'), ...band.filter(T => T.part === 'bass'), ...chords.slice(1), ...chords.slice(0, 1)], stay = chords.length ? order : [...order].reverse(), bars = secs * 8 > 24 ? 4 : 8;
  return [...before, hook, { ...last, bars, play: ids(M.own.filter(T => stay.includes(T))), with: Object.fromEntries(stay.map((T, k) => [T.id, k === stay.length - 1 ? ['soft'] : [`out${Math.min(1 + Math.floor(k * 3 / Math.max(stay.length - 1, 1)), 3)}`]])) }];
}
