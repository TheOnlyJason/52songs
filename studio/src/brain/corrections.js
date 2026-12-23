// What the person says is different from what the studio reads in the notes. Kept with the song (project.brain), pure: every function gives back a new project.
import { chordName, placeOf, readChord, readChords, said } from './harmony.js';
import { KINDS, PARTS, facts, sectionId } from './facts.js';
import { parseKey, readKey, simpleKey } from './keys.js';
import { setSong } from '../model.js';

const plain = o => o !== null && typeof o === 'object' && !Array.isArray(o);
/** what the Brain keeps with the song; empty things leave no trace, so that a song with nothing to remember is the original again */
export function keep(p, patch) {
  const b = { ...(plain(p.brain) ? p.brain : {}), ...patch }; for (const k of Object.keys(b)) if (b[k] === undefined || b[k] === null || (Array.isArray(b[k]) ? !b[k].length : typeof b[k] === 'object' && !Object.keys(b[k]).length)) delete b[k];
  const { brain, ...rest } = p; return Object.keys(b).length ? { ...rest, brain: b } : rest;
}
const put = (p, what, id, value) => { const o = { ...(plain(p.brain?.[what]) ? p.brain[what] : {}) }; if (value === null || value === undefined) delete o[id]; else o[id] = value; return keep(p, { [what]: o }); };
/** what the notes alone say, without the corrections of one kind */
export const heardWithout = (p, what) => p.brain?.[what] ? facts(keep(p, { [what]: null })) : facts(p);

/** the bars that sound like this one: the same chord, or chords, is read there */
export function likeBar(p, bar) {
  const f = heardWithout(p, 'chords'), of = b => f.chords.filter(c => c.at >= (b - 1) * p.bar - 1e-4 && c.at < b * p.bar - 1e-4).map(c => c.name).join(' '), mine = of(bar), out = []; for (let b = 1; b <= f.bars; b++) if (of(b) === mine) out.push(b); return out;
}
/** '' says that a copy does not go by its section; without anything said about the section it is not needed */
const tidy = (p, what) => { const all = p.brain?.[what]; let q = p; for (const id in all) if (all[id] === '' && !all[id.replace(/\/\d+(?=:|$)/, '/0')]) q = put(q, what, id, null); return q; };
/** the chord of a bar (or of several) is this one: 'Cbmaj7'; null: what the notes say. Throws when it is no chord */
export function setChord(p, bars, name) {
  const c = name === null ? null : readChords(name); if (name !== null && !c) throw new Error(`"${name}" is no chord. Write it like Am7, F#, Bb/D or Gsus4`);
  let q = p; for (const b of [bars].flat()) { q = put(q, 'chords', String(b), null); q = put(q, 'chords', placeOf(p, b), c ? c.map(x => x.name).join(' ') : null); if (!c && said(q, b)) q = put(q, 'chords', placeOf(p, b), ''); } return tidy(q, 'chords');
}
/** this section is a 'hook' (facts.js, KINDS), whatever it is called; null: what its name says */
export function setKind(p, i, kind) { if (kind !== null && !Object.hasOwn(KINDS, kind)) throw new Error(`There is no kind of section "${kind}"`); const id = sectionId(p, i); let q = put(p, 'kinds', id, kind); if (kind === null && !/\/0$/.test(id) && p.brain?.kinds?.[id.replace(/\/\d+$/, '/0')]) q = put(q, 'kinds', id, ''); return tidy(q, 'kinds'); }
/** this instrument plays the 'bass' (facts.js, PARTS); null: what its role, name and notes say */
export function setPart(p, track, part) { if (part !== null && !Object.hasOwn(PARTS, part)) throw new Error(`There is no part "${part}"`); return put(p, 'parts', track, part); }
/** the key the song is in; the notes stay as they are */
export function setKey(p, name) { const k = readKey(name); if (!k) throw new Error(`"${name}" is no key. Write it like E major or F# minor`); const key = simpleKey(k), was = p.brain?.key ?? p.key; return key === p.key ? p : keep(setSong(p, { key }), { key: key === was ? null : was }); }

/** bars went in or out: what was said about chords goes with its bar. to(bar): its new number, or null when it is gone. p: the song before, q: after */
export function carried(p, q, to) {
  if (!plain(p.brain?.chords)) return q; const l = new Map(); for (let b = 1; b <= Math.ceil(p.length / p.bar - 1e-4); b++) { const name = said(p, b), n = name && to(b); if (n) l.set(n, name); } return named(q, l);
}
/** the project with exactly these chords named by the person: Map bar -> 'Am7'. For a tool that lays out the bars anew */
export function named(q, l) {
  let r = keep(q, { chords: null }); for (const [b, name] of l) r = put(r, 'chords', placeOf(r, b), name); for (let b = 1; b <= Math.ceil(q.length / q.bar - 1e-4); b++) if (!l.has(b) && said(r, b)) r = put(r, 'chords', placeOf(r, b), ''); return tidy(r, 'chords');
}
/** the whole song went up or down (its key is the new one already): the chords and the key that were corrected go along */
export function transposed(p, by) {
  if (!plain(p.brain)) return p; const key = parseKey(p.key), up = n => (((n + by) % 12) + 12) % 12, chords = Object.fromEntries(Object.entries(plain(p.brain.chords) ? p.brain.chords : {}).map(([id, t]) => { const l = readChords(t); return [id, l ? l.map(c => chordName({ root: up(c.root), kind: c.kind, bass: up(c.bass ?? c.root), pcs: new Set([...c.pcs].map(up)) }, key)).join(' ') : t]; }));
  const was = p.brain.key && parseKey(p.brain.key); return keep(p, { chords, key: was ? simpleKey(`${SHARP[up(was.tonic)]} ${p.brain.key.replace(/^\S+\s*/, '')}`) : null });
}
const SHARP = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

/** everything the person has corrected: [{what: 'key' | 'chord' | 'kind' | 'part', id, where, now, was, undo(project) -> project}] */
export function corrections(p) {
  const out = [], f = facts(p); if (typeof p.brain?.key === 'string' && p.brain.key !== p.key) out.push({ what: 'key', id: 'key', where: 'The song', now: p.key, was: p.brain.key, undo: q => q.brain?.key ? setKey(q, q.brain.key) : q });
  if (plain(p.brain?.kinds)) { const h = heardWithout(p, 'kinds'); f.sections.forEach((s, i) => { if (s.by) out.push({ what: 'kind', id: s.id, where: s.name, now: KINDS[s.kind], was: KINDS[h.sections[i].kind], undo: q => { const j = q.sections.findIndex((_, n) => sectionId(q, n) === s.id); return j < 0 ? q : setKind(q, j, null); } }); }); }
  if (plain(p.brain?.parts)) { const h = heardWithout(p, 'parts'); f.tracks.forEach((t, i) => { if (t.by) out.push({ what: 'part', id: t.id, where: t.name, now: PARTS[t.part], was: PARTS[h.tracks[i].part], undo: q => setPart(q, t.id, null) }); }); }
  if (plain(p.brain?.chords)) {
    const h = heardWithout(p, 'chords'), was = b => h.chords.filter(c => c.at >= (b - 1) * p.bar - 1e-4 && c.at < b * p.bar - 1e-4).map(c => c.name || 'nothing').join(', '), same = new Map();
    for (let b = 1; b <= f.bars; b++) if (readChords(said(p, b))) { const now = said(p, b), k = `${now}|${was(b)}`; if (!same.has(k)) same.set(k, { what: 'chord', id: k, bars: [], now, was: was(b) }); same.get(k).bars.push(b); }
    for (const c of same.values()) out.push({ ...c, where: `Bar${c.bars.length > 1 ? 's' : ''} ${c.bars.join(', ')}`, undo: q => setChord(q, c.bars, null) });
  }
  return out;
}
