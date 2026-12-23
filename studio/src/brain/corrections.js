// What the person says is different from what the studio reads in the notes. Kept with the song (project.brain), pure: every function gives back a new project.
import { readChord, placeOf, said } from './harmony.js';
import { KINDS, PARTS, facts, sectionId } from './facts.js';
import { readKey } from './keys.js';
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
/** the chord of a bar (or of several) is this one: 'Cbmaj7'; null: what the notes say. Throws when it is no chord */
export function setChord(p, bars, name) {
  const c = name === null ? null : readChord(name); if (name !== null && !c) throw new Error(`"${name}" is no chord. Write it like Am7, F#, Bb/D or Gsus4`);
  let q = p; for (const b of [bars].flat()) { q = put(q, 'chords', String(b), null); q = put(q, 'chords', placeOf(p, b), c ? c.name : null); if (!c && said(q, b)) q = put(q, 'chords', placeOf(p, b).replace(/\/\d+:/, '/0:'), null); } return q;
}
/** this section is a 'hook' (facts.js, KINDS), whatever it is called; null: what its name says */
export function setKind(p, i, kind) { if (kind !== null && !Object.hasOwn(KINDS, kind)) throw new Error(`There is no kind of section "${kind}"`); const id = sectionId(p, i); let q = put(p, 'kinds', id, kind); if (kind === null) q = put(q, 'kinds', id.replace(/\/\d+$/, '/0'), null); return q; }
/** this instrument plays the 'bass' (facts.js, PARTS); null: what its role, name and notes say */
export function setPart(p, track, part) { if (part !== null && !Object.hasOwn(PARTS, part)) throw new Error(`There is no part "${part}"`); return put(p, 'parts', track, part); }
/** the key the song is in; the notes stay as they are */
export function setKey(p, name) { const k = readKey(name); if (!k) throw new Error(`"${name}" is no key. Write it like E major or F# minor`); return k === p.key ? p : setSong(p, { key: k }); }

/** everything the person has corrected: [{what: 'key' | 'chord' | 'kind' | 'part', id, where, now, was, undo(project) -> project}]. `original`: the song as it was composed, for its key */
export function corrections(p, original = null) {
  const out = [], f = facts(p); if (original && original.key !== p.key) out.push({ what: 'key', id: 'key', where: 'The song', now: p.key, was: original.key, undo: q => setKey(q, original.key) });
  if (plain(p.brain?.kinds)) { const h = heardWithout(p, 'kinds'); f.sections.forEach((s, i) => { if (s.by) out.push({ what: 'kind', id: s.id, where: s.name, now: KINDS[s.kind], was: KINDS[h.sections[i].kind], undo: q => setKind(q, i, null) }); }); }
  if (plain(p.brain?.parts)) { const h = heardWithout(p, 'parts'); f.tracks.forEach((t, i) => { if (t.by) out.push({ what: 'part', id: t.id, where: t.name, now: PARTS[t.part], was: PARTS[h.tracks[i].part], undo: q => setPart(q, t.id, null) }); }); }
  if (plain(p.brain?.chords)) {
    const h = heardWithout(p, 'chords'), was = b => h.chords.filter(c => c.at >= (b - 1) * p.bar - 1e-4 && c.at < b * p.bar - 1e-4).map(c => c.name || 'nothing').join(', '), same = new Map();
    for (const c of f.chords) if (c.by) { const b = Math.round(c.at / p.bar) + 1, k = `${c.name}|${was(b)}`; if (!same.has(k)) same.set(k, { what: 'chord', id: k, bars: [], now: c.name, was: was(b) }); same.get(k).bars.push(b); }
    for (const c of same.values()) out.push({ ...c, where: `Bar${c.bars.length > 1 ? 's' : ''} ${c.bars.join(', ')}`, undo: q => setChord(q, c.bars, null) });
  }
  return out;
}
