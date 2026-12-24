import { STYLES, gainOf } from '../rack/styles.js';
import { SEEDS } from '../rack/seeds.js';
import { bandOf, levelIn } from './bands.js';
import { LEVELS } from './levels.js';
import { SONGS } from './songs.js';

/** a song written as one piece, as `build({ own })` wants it: band and sound are the style's, everything somebody would recognise it by is its own. `band` names another band of the style (bands.js), `play` gives figures to single players */
export function wholeOf(w, seed = 0) {
  const style = STYLES.find(s => s.id === w.style), base = SEEDS[w.style], cast = bandOf(w.style, w.band), { hook, verse, build, fill } = w.beat, gain = gainOf(w.style, 0) || [];
  const own = p => p.tune && w.lead || p.answer && w.echo || p.voice, parts = (cast ? cast.parts.map(({ figures, deep, ...p }) => figures ? { ...p, hook: figures[0] } : p) : base.parts).map(p => ({ ...p, voice: own(p), ...w.play?.[p.name] })).map(p => p.role === 'bass' ? { ...p, ...w.bass } : p);
  return { style: w.style, seed, turn: null, whole: w.id, home: w.key, key: w.key, bpm: w.bpm, ...(w.swing === undefined ? {} : { swing: w.swing }), ...(cast ? { band: w.band } : {}), kit: style.kit.map(([name, sound, steps, level]) => [name, cast?.kit[name] || sound, hook[name] || steps, ...(level === undefined ? [] : [level])]), fill: fill || style.fill,
    gain: [cast ? levelIn(w.style, w.band, 'Drums') : gain[0] ?? 1, ...parts.map((p, i) => cast ? (w.level?.[p.name] ?? 1) * levelIn(w.style, w.band, p.name) : (w.level?.[p.name] ?? 1) * (p.voice === base.parts[i].voice ? gain[i + 1] ?? 1 : LEVELS[w.style][p.name]?.[p.voice] ?? gain[i + 1] ?? 1))],
    seeds: { ...base, kit: { ...base.kit, verse: { ...base.kit.verse, ...verse }, build: { ...base.kit.build, ...build } }, parts, turns: [{ lead: w.lead, echo: w.echo, chords: w.chords, verse: w.verse, end: w.end, pre: w.pre, bridge: w.bridge, hook: w.hook, answer: w.answer, tune: w.tune, again: w.again, last: w.last }] } };
}
export const wholes = style => SONGS.filter(w => !style || w.style === style);
