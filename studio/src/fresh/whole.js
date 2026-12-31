import { STYLES, gainOf } from '../rack/styles.js';
import { SEEDS } from '../rack/seeds.js';
import { bandOf, levelIn } from './bands.js';
import { LEVELS } from './levels.js';
import { SONGS } from './songs.js';

// a part somebody wrote out: `again` and `last` give only the bars that differ, as in a tune
const bars = (text, other = {}) => text.split(' | ').map((b, i) => other[i + 1] ?? b).join(' | ');
const out = o => ({ line: o.hook, last: bars(o.hook, o.last), verse: o.verse, verse2: bars(o.verse, o.again), ...(o.pre ? { pre: o.pre, pre2: o.pre } : {}), ...(o.bridge ? { bridge: o.bridge } : {}) });
/** a song written as one piece, as `build({ own })` wants it: band and sound are the style's, everything somebody would recognise it by is its own. `band` names another band of the style (bands.js), `play` gives figures to single players; `still` keeps the Arranger from raising or changing the last hook; `opens` names the instrument that begins alone; `beat.last` is a beat that only comes with the last hook, and no roll announces it; `sounds` gives rows of the beat other drums, `players` is a band of its own, everybody written out (`notes`: a part note by note instead of a figure), with `level` measured for it (drafts/real/whole/song-levels.cjs) */
export function wholeOf(w, seed = 0) {
  const style = STYLES.find(s => s.id === w.style), base = SEEDS[w.style], cast = w.players ? { parts: w.players.map(p => p.role === 'lead' ? { ...p, tune: true } : p.role === 'backing' && !p.hook ? { ...p, answer: true } : p), kit: {} } : bandOf(w.style, w.band), { hook, verse, build, fill, last } = w.beat, gain = gainOf(w.style, 0) || [];
  const own = p => p.tune && w.lead || p.answer && w.echo || p.voice, parts = (cast ? cast.parts.map(({ figures, deep, ...p }) => figures ? { ...p, hook: figures[0] } : p) : base.parts).map(p => ({ ...p, voice: own(p), ...w.play?.[p.name] })).map(p => p.role === 'bass' && !(w.players && p.hook) ? { ...p, ...w.bass } : p.notes ? { hook: ['c:4'], verse: ['c:4'], ...p, notes: undefined, written: out(p.notes) } : p);
  return { style: w.style, seed, turn: null, whole: w.id, ...(w.still ? { still: true } : {}), ...(w.opens ? { opens: w.opens } : {}), ...(w.story ? { story: w.story } : {}), ...(w.words ? { words: w.words } : {}), home: w.key, key: w.key, bpm: w.bpm, ...(w.swing === undefined ? {} : { swing: w.swing }), ...(cast ? { band: bandName(w) } : {}), kit: style.kit.map(([name, sound, steps, level]) => [name, w.sounds?.[name] || cast?.kit[name] || sound, hook[name] || steps, ...(level === undefined ? [] : [level])]), fill: fill || style.fill,
    gain: [cast ? (w.level?.Drums ?? 1) * (w.players ? gain[0] ?? 1 : levelIn(w.style, w.band, 'Drums')) : gain[0] ?? 1, ...parts.map((p, i) => cast ? (w.level?.[p.name] ?? 1) * levelIn(w.style, w.band, p.name) : (w.level?.[p.name] ?? 1) * (p.voice === base.parts[i].voice ? gain[i + 1] ?? 1 : LEVELS[w.style][p.name]?.[p.voice] ?? gain[i + 1] ?? 1))],
    seeds: { ...base, kit: { ...base.kit, verse: { ...base.kit.verse, ...verse }, build: { ...base.kit.build, ...build }, ...(last ? { last, run: null } : {}) }, parts, turns: [{ lead: w.lead, echo: w.echo, chords: w.chords, verse: w.verse, end: w.end, pre: w.pre, bridge: w.bridge, hook: w.hook, answer: w.answer, tune: w.tune, again: w.again, last: w.last }] } };
}
/** what tells its band from others: a song that brings its own is a band of its own */
export const bandName = w => w.players ? w.id : w.band || null;
export const wholes = style => SONGS.filter(w => !style || w.style === style);
