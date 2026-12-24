import { addTrack, index, refollow } from '../model.js';
import { seatOf, strength } from '../players/feel.js';
import { newId } from '../times.js';

/** One sound of a drum kit as an instrument of its own, which sounds as it did: with the kit's settings, fades and time effects, and played by the same hand (`hand`): the feel follows from who plays, and would be another one. Returns [project, its id] */
export function rowOut(p, id, row) {
  const kit = index(p).tracks.get(id), rowOf = n => kit.voices[n.x || 0]?.row ?? 0, at = new Map(); kit.voices.forEach((v, k) => { if ((v.row ?? 0) === row) at.set(k, at.size); });
  const { id: _, solo, sounds, hand, hands, ...same } = kit; let [q, own] = addTrack(p, { ...same, name: kit.rows[row], rows: [kit.rows[row]], voices: [...at.keys()].map(k => ({ ...kit.voices[k], row: 0 })), ...(sounds?.[row] ? { sounds: { 0: sounds[row] } } : {}), ...(solo ? { solo } : {}), hand: hand || { of: id, row: seatOf(kit, row) }, ...(hands?.[row]?.as ? { hands: { 0: { as: hands[row].as, name: hands[row].name } } } : {}) });
  const made = q.tracks.at(-1), rest = q.tracks.slice(0, -1), taken = new Set([...p.patterns, ...p.clips].map(o => o.id)), fresh = base => { let s = `${own}-${base}`.slice(0, 60), k = 2; while (taken.has(s)) s = `${own}-${base}`.slice(0, 56) + `-${k++}`; taken.add(s); return s; };
  const twin = new Map(), gone = new Set(), patterns = p.patterns.flatMap(o => {
    if (o.track !== id) return [o]; const mine = o.notes.filter(n => rowOf(n) === row); if (!mine.length) return [o]; const left = o.notes.filter(n => rowOf(n) !== row), copy = { ...o, id: fresh(o.id), track: own, notes: mine.map(n => { const { x, ...r } = n, k = at.get(x || 0); return k ? { ...r, x: k } : r; }) }; twin.set(o.id, copy.id); const even = l => strength(l) === strength(o) ? l : { ...l, usual: strength(o) };
    if (!left.length) gone.add(o.id); return left.length ? [even({ ...o, notes: left }), even(copy)] : [even(copy)];
  });
  const clips = p.clips.flatMap(c => twin.has(c.p) ? [...(gone.has(c.p) ? [] : [c]), { ...c, id: fresh(c.id), p: twin.get(c.p) }] : [c]), times = p.times?.flatMap(e => e.track === id ? [e, { ...e, id: newId(), track: own }] : [e]), i = rest.findIndex(t => t.id === id);
  const tracks = [...rest.slice(0, i + 1), made, ...rest.slice(i + 1)].map(t => t.duck?.by === id && t.duck.row === row ? { ...t, duck: { ...t.duck, by: own, row: undefined } } : t.duck?.by === id && t.duck.row === undefined ? { ...t, duck: { ...t.duck, also: [...t.duck.also || [], own] } } : t).map(t => { if (t.duck && t.duck.row === undefined) { const { row: _r, ...duck } = t.duck; return { ...t, duck }; } return t; });
  return [refollow({ ...q, tracks, patterns, clips, ...(times ? { times } : {}) }, m => { if (m.of !== id) return m; const { row: at, ...rest } = m; return at === row ? { ...rest, of: own } : at === undefined ? { ...m, also: [...m.also || [], own] } : m; }), own];
}
