import * as M from '../model.js';
import { renameRow, renameTrack } from '../rack/steps.js';
import { get, keepCalling, library } from './library.js';
import { read, wordsOf } from './find.js';

const low = s => String(s).toLowerCase().trim(), short = name => name.replace(/,.*$/, '').replace(/^Real (?=\w)/, '').replace(/^./, c => c.toUpperCase());
// "Bass" and "Lead" say what somebody does in the band, not what it sounds like
const PLACE = new Set(['bass', 'lead', 'pad', 'keys', 'drums', 'melody', 'chords']);
let given = new Set();
/** the names that the studio gives by itself: any other one is the person's */
export const keepGiven = l => { given = new Set(l.map(low)); };
const bareOf = name => low(name).replace(/ \(?\d+\)?$/, '');

/** does this name say something about the sound that is not true any more? */
function outdated(name, old, sound) {
  const n = bareOf(name); if (old && [low(old.name), low(short(old.name))].includes(n)) return true; if (PLACE.has(n) || !given.has(n)) return false;
  const known = library().find(s => low(s.name) === n), { kinds } = read(n); if (!known && !kinds.length) return false; const words = n.split(/[^a-z0-9]+/).filter(Boolean), has = new Set(wordsOf(sound).map(low)), fits = kinds.includes(sound.kind) || (kinds.includes('sub') && sound.kind === 'bass');
  return words.length === 1 && kinds.length ? !fits && !has.has(n) : !words.every(w => has.has(w));
}
/** an instrument has got another sound: what is called after the old one, itself, its blocks or a drum, is called after the new one. What the person named keeps its name */
export function calledAfter(p, id, old, sound, row) {
  const t = M.index(p).tracks.get(id), to = short(sound.name); let q = p;
  if (row !== undefined) { if (old && [low(old.name), low(short(old.name))].includes(bareOf(t.rows[row]))) q = renameRow(q, id, row, to); if (t.rows.length > 1) return q; }
  if (outdated(t.name, old, sound)) q = renameTrack(q, id, to); const now = M.index(q).tracks.get(id).name, had = new Map(), after = name => { const [, first, rest] = /^(.*?)(, .*| \(\d+\))?$/.exec(name); if (!had.has(first)) had.set(first, low(first) === low(t.name) && now !== t.name || outdated(first, old, sound)); return had.get(first) ? `${now !== t.name ? now : to}${rest || ''}` : name; };
  const patterns = q.patterns.map(k => { if (k.track !== id) return k; const name = after(k.name); return name === k.name ? k : { ...k, name }; }); return patterns.some((k, i) => k !== q.patterns[i]) ? { ...q, patterns } : q;
}
/** back to its first sound: and to the names of that time, unless the person has given another one since */
export function calledAsFirst(p, original, id) {
  const t = M.index(p).tracks.get(id), was = original.tracks.find(x => x.id === id), s = get(t.sound); if (!s || t.name === was.name || bareOf(t.name) !== low(short(s.name))) return p; const first = new Map(original.patterns.map(k => [k.id, k.name])), to = short(s.name), q = renameTrack(p, id, was.name);
  return { ...q, patterns: q.patterns.map(k => k.track === id && low(k.name).startsWith(low(to)) ? { ...k, name: first.get(k.id) || was.name + k.name.slice(to.length) } : k) };
}
keepCalling(calledAfter);
