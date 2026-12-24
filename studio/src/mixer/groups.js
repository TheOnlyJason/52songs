const used = p => new Set(p.tracks.map(t => t.group).filter(Boolean));
/** the groups that have instruments, in their order */
export const groupsOf = p => { if (!p.groups?.length) return []; const u = used(p); return p.groups.filter(g => u.has(g.id)); };
export const groupOf = (p, id) => p.groups?.find(g => g.id === id);
export const membersOf = (p, id) => p.tracks.filter(t => t.group === id);
/** does the sound of a group take a way of its own? Without effects its fader works on the levels of its instruments instead, and nothing else is changed, not even by rounding */
export const banded = g => Boolean(g?.rack?.length || (g?.strip && Object.keys(g.strip).length));

/** instruments that name a group that is gone belong to none, and empty groups go */
export function tied(p) {
  if (!Array.isArray(p?.tracks) || (!p.groups && !p.tracks.some(t => t?.group))) return p; const there = new Set((Array.isArray(p.groups) ? p.groups : []).map(g => g?.id)), loose = t => t?.group && !there.has(t.group), u = used(p), left = (Array.isArray(p.groups) ? p.groups : []).filter(g => u.has(g?.id));
  if (!p.tracks.some(loose) && left.length === (p.groups?.length || 0) && left.length) return p; const { groups, ...rest } = p; return { ...rest, tracks: p.tracks.map(t => { if (!loose(t)) return t; const { group, ...o } = t; return o; }), ...(left.length ? { groups: left } : {}) };
}
const into = (p, ids, group) => ({ ...p, tracks: p.tracks.map(t => { if (!ids.includes(t.id)) return t; const { group: was, ...o } = t; return group ? { ...o, group } : o; }) });
/** these instruments into a new group: [project, its id] */
export function makeGroup(p, ids, name) {
  const base = String(name || guess(p, ids)).trim().slice(0, 60) || 'Group', names = new Set((p.groups || []).map(g => g.name)), taken = new Set([...(p.groups || []), ...p.tracks].map(g => g.id)); let own = base, k = 2; while (names.has(own)) own = `${base} ${k++}`; let id = 'g-1'; for (k = 2; taken.has(id); k++) id = `g-${k}`;
  return [tied({ ...into(p, ids, id), groups: [...p.groups || [], { id, name: own }] }), id];
}
/** into another group, or out of any (id null): as loud as before, the fader of the group it leaves goes along */
export function joinGroup(p, ids, id) { const q = { ...p, tracks: p.tracks.map(t => { const v = ids.includes(t.id) && t.group && t.group !== id ? groupOf(p, t.group)?.vol ?? 1 : 1; return v === 1 ? t : { ...t, vol: Math.round((t.vol ?? 1) * v * 1000) / 1000 }; }) }; return tied(into(q, ids, id)); }
export const guess = (p, ids) => { const roles = new Set(p.tracks.filter(t => ids.includes(t.id)).map(t => t.role)), only = (...l) => [...roles].every(r => l.includes(r)); return only('drums', 'perc') ? 'Drums' : only('vocal', 'backing') ? 'Voices' : only('drums', 'perc', 'bass') ? 'Rhythm' : only('chords', 'keys', 'pad', 'lead') ? 'Music' : 'Group'; };
