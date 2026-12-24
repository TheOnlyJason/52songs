import { STYLES, gainOf } from '../rack/styles.js';
import { SEEDS } from '../rack/seeds.js';
import { LEVELS } from './levels.js';
import { SONGS } from './songs.js';

/** a song written as one piece, as `build({ own })` wants it: band and sound are the style's, everything somebody would recognise it by is its own */
export function wholeOf(w, seed = 0) {
  const style = STYLES.find(s => s.id === w.style), base = SEEDS[w.style], { hook, verse, build, fill } = w.beat, gain = gainOf(w.style, 0) || [];
  const parts = base.parts.map(p => p.role === 'bass' ? { ...p, ...w.bass } : p.role === 'chords' && w.comp ? { ...p, ...w.comp } : p), voice = p => p.tune ? w.lead || p.voice : p.answer ? w.echo || p.voice : p.voice;
  return { style: w.style, seed, turn: null, whole: w.id, home: w.key, key: w.key, bpm: w.bpm, ...(w.swing === undefined ? {} : { swing: w.swing }), kit: style.kit.map(([name, sound, steps, level]) => [name, sound, hook[name] || steps, ...(level === undefined ? [] : [level])]), fill: fill || style.fill,
    gain: [gain[0] ?? 1, ...parts.map((p, i) => voice(p) === base.parts[i].voice ? gain[i + 1] ?? 1 : LEVELS[w.style][p.name]?.[voice(p)] ?? gain[i + 1] ?? 1)],
    seeds: { ...base, kit: { ...base.kit, verse: { ...base.kit.verse, ...verse }, build: { ...base.kit.build, ...build } }, parts, turns: [{ lead: w.lead, echo: w.echo, chords: w.chords, verse: w.verse, end: w.end, pre: w.pre, bridge: w.bridge, hook: w.hook, answer: w.answer, tune: w.tune, again: w.again, last: w.last }] } };
}
export const wholes = style => SONGS.filter(w => !style || w.style === style);
