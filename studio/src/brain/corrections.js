import { chordName, placeOf, readChord, readChords, said } from './harmony.js';
import { KINDS, PARTS, facts, kindAt, kindOf, sectionId } from './facts.js';
import { parseKey, readKey, simpleKey } from './keys.js';
import { counted, isGiven, isOwn, setSong } from '../model.js';

const plain = o => o !== null && typeof o === 'object' && !Array.isArray(o);
/** what the Brain keeps with the song; empty things leave no trace, so that a song with nothing to remember is the original again */
export function keep(p, patch) {
  const b = { ...(plain(p.brain) ? p.brain : {}), ...patch }; for (const k of Object.keys(b)) if (b[k] === undefined || b[k] === null || (Array.isArray(b[k]) ? !b[k].length : typeof b[k] === 'object' && !Object.keys(b[k]).length)) delete b[k];
  const { brain, ...rest } = p; return Object.keys(b).length ? { ...rest, brain: b } : rest;
}
const put = (p, what, id, value) => { const o = { ...(plain(p.brain?.[what]) ? p.brain[what] : {}) }; if (value === null || value === undefined) delete o[id]; else o[id] = value; return keep(p, { [what]: o }); };
export const heardWithout = (p, what) => p.brain?.[what] ? facts(keep(p, { [what]: null })) : facts(p);

export function likeBar(p, bar) {
  const f = heardWithout(p, 'chords'), of = b => f.chords.filter(c => c.at >= (b - 1) * p.bar - 1e-4 && c.at < b * p.bar - 1e-4).map(c => c.name).join(' '), mine = of(bar), out = []; for (let b = 1; b <= f.bars; b++) if (of(b) === mine) out.push(b); return out;
}
/** '' says that a copy does not go by its section; without anything said about the section it is not needed */
const tidy = (p, what) => { const all = p.brain?.[what]; let q = p; for (const id in all) if (all[id] === '' && !all[id.replace(/\/\d+(?=:|$)/, '/0')]) q = put(q, what, id, null); return q; };
export function setChord(p, bars, name) {
  const c = name === null ? null : readChords(name); if (name !== null && !c) throw new Error(`"${name}" is no chord. Write it like Am7, F#, Bb/D or Gsus4`);
  let q = p; for (const b of [bars].flat()) { q = put(q, 'chords', String(b), null); q = put(q, 'chords', placeOf(p, b), c ? c.map(x => x.name).join(' ') : null); if (!c && said(q, b)) q = put(q, 'chords', placeOf(p, b), ''); } return tidy(q, 'chords');
}
export function setKind(p, i, kind) { if (kind !== null && !Object.hasOwn(KINDS, kind)) throw new Error(`There is no kind of section "${kind}"`); const id = sectionId(p, i); let q = put(p, 'kinds', id, kind); if (kind === null && !/\/0$/.test(id) && p.brain?.kinds?.[id.replace(/\/\d+$/, '/0')]) q = put(q, 'kinds', id, ''); return tidy(q, 'kinds'); }
const CALLED = { intro: 'Intro', verse: 'Verse', pre: 'Pre-Chorus', hook: 'Chorus', bridge: 'Bridge', break: 'Breakdown', outro: 'Outro', other: 'Part' };
/** the person says what a part of their own song is: as long as nobody has named it, that is its name, too, and a chorus or a drop is a hook for everything that asks for one */
export function calledKind(p, i, kind, word = CALLED[kind]) {
  let q = setKind(p, i, kind); if (!isOwn(p.week)) return q; const with_ = q, own = kind !== null, { name } = p.sections[i], hook = (kind ?? kindOf(name)) === 'hook';
  q = { ...q, sections: q.sections.map((s, k) => { if (k !== i && kindAt(with_, k) === kindAt(p, k)) return s; const { hook: _, ...rest } = s; return { ...rest, ...(own && isGiven(s.name) ? { name: word } : {}), ...(hook ? { hook: true } : {}) }; }) };   // its copies are what it is, as long as nobody has said otherwise
  return own && isGiven(name) ? counted(counted(q, word), name) : q;
}
export function setPart(p, track, part) { if (part !== null && !Object.hasOwn(PARTS, part)) throw new Error(`There is no part "${part}"`); return put(p, 'parts', track, part); }
export function setKey(p, name) { const k = readKey(name); if (!k) throw new Error(`"${name}" is no key. Write it like E major or F# minor`); const key = simpleKey(k), was = p.brain?.key ?? p.key; return key === p.key ? p : keep(setSong(p, { key }), { key: key === was ? null : was }); }

export function carried(p, q, to) {
  if (!plain(p.brain?.chords)) return q; const l = new Map(); for (let b = 1; b <= Math.ceil(p.length / p.bar - 1e-4); b++) { const name = said(p, b), n = name && to(b); if (n) l.set(n, name); } return named(q, l);
}
export function named(q, l) {
  let r = keep(q, { chords: null }); for (const [b, name] of l) r = put(r, 'chords', placeOf(r, b), name); for (let b = 1; b <= Math.ceil(q.length / q.bar - 1e-4); b++) if (!l.has(b) && said(r, b)) r = put(r, 'chords', placeOf(r, b), ''); return tidy(r, 'chords');
}
export function transposed(p, by) {
  if (!plain(p.brain)) return p; const key = parseKey(p.key), up = n => (((n + by) % 12) + 12) % 12, chords = Object.fromEntries(Object.entries(plain(p.brain.chords) ? p.brain.chords : {}).map(([id, t]) => { const l = readChords(t); return [id, l ? l.map(c => chordName({ root: up(c.root), kind: c.kind, bass: up(c.bass ?? c.root), pcs: new Set([...c.pcs].map(up)) }, key)).join(' ') : t]; }));
  const was = p.brain.key && parseKey(p.brain.key); return keep(p, { chords, key: was ? simpleKey(`${SHARP[up(was.tonic)]} ${p.brain.key.replace(/^\S+\s*/, '')}`) : null });
}
const SHARP = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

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
