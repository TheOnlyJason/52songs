import { groupOf, makeGroup, joinGroup, membersOf } from '../mixer/groups.js';
import * as M from '../model.js';

export const IDS = { left: 'voice-left', right: 'voice-right', high: 'voice-high', low: 'voice-low', echo: 'voice-echo' }, OURS = new Set(Object.values(IDS));
export const YOURS = 'your-voice', NAME = 'Your voice';
export const isMade = id => OURS.has(id);
const EPS = 1e-3, known = new WeakMap();

/** the row that stands for the whole voice. With two rows of recordings nobody could tell which one the doubles go with: then all are shown */
export function leadOf(p) {
  if (!p?.groups) return null; if (!known.has(p)) { const l = membersOf(p, YOURS), own = l.filter(t => !OURS.has(t.id)); known.set(p, own.length === 1 && l.length > 1 ? own[0].id : null); } return known.get(p);
}
export const shut = (p, open) => !open && leadOf(p) !== null;
/** the rows one sees */
export const rowsOf = (p, open) => shut(p, open) ? p.tracks.filter(t => !(OURS.has(t.id) && t.group === YOURS)) : p.tracks;
/** the voice is one channel until it is opened: whoever means a part of it gets the whole */
export const standsFor = (p, id, open) => shut(p, open) && p.tracks.some(t => t.id === id && t.group === YOURS) ? YOURS : id;
/** the channels one sees, without groups and the whole mix */
export const channelsOf = (p, open) => rowsOf(p, open).filter(t => standsFor(p, t.id, open) === t.id);
/** what a row shows and whom its controls move */
export const facing = (p, id, open) => shut(p, open) && id === leadOf(p) ? membersOf(p, YOURS).map(t => t.id) : [id];
export function face(p, t, open) { const ids = facing(p, t.id, open); if (ids.length < 2) return t; const g = groupOf(p, YOURS), l = membersOf(p, YOURS); return { ...t, name: g.name, vol: g.vol ?? 1, mute: l.every(k => k.mute), solo: l.every(k => k.solo) }; }

const coloured = (p, color) => color ? { ...p, groups: p.groups.map(g => g.id === YOURS ? { ...g, color } : g) } : p;
/** The recording and what was made of it become one. A voice that the person has put into a group of their own stays there */
export function gathered(p, leads) {
  const x = M.index(p), own = leads.filter(id => x.tracks.has(id)), made = p.tracks.filter(t => OURS.has(t.id)).map(t => t.id); if (!made.length || own.some(id => x.tracks.get(id).group && x.tracks.get(id).group !== YOURS)) return p;
  const ids = [...own, ...made].filter(id => x.tracks.get(id).group !== YOURS); return !ids.length ? p : groupOf(p, YOURS) ? joinGroup(p, ids, YOURS) : coloured(makeGroup(p, ids, NAME, YOURS)[0], x.tracks.get(own[0])?.color);
}

const start = c => c.t - (c.off || 0), over = (a, b) => a.t < b.t + b.len - EPS && a.t + a.len > b.t + EPS;
/** The rows made of a voice are mostly out of sight: where its block is moved, cut, muted or deleted, their blocks go along, or they would sound on where nobody sees them. What the change itself did to them stays */
export function alongside(was, now) {
  if (was === now || !now?.groups || was.clips === now.clips) return now; const lead = leadOf(was); if (!lead || !M.index(now).tracks.has(lead)) return now;
  const a = M.index(was), b = M.index(now), blocks = a.lanes.get(lead) || [], fresh = (b.lanes.get(lead) || []).filter(c => !a.clips.has(c.id)), to = new Map(), gone = new Set();
  for (const id of OURS) { const row = a.lanes.get(id) || []; for (const m of row) {
    if (b.clips.get(m.id) !== m) continue; const from = blocks.find(c => over(c, m)); if (!from) continue; const own = b.clips.get(from.id); if (own === from) continue;
    const dt = own ? start(own) - start(from) : 0, parts = [own, ...fresh.filter(c => c.p === from.p && Math.abs(start(c) - start(from) - dt) < EPS)].filter(Boolean); if (!parts.length) { gone.add(m.id); continue; }
    const lo = Math.max(m.t + dt, Math.min(...parts.map(c => c.t))), hi = Math.min(m.t + m.len + dt, Math.max(...parts.map(c => c.t + c.len))); if (hi - lo < 0.05) { gone.add(m.id); continue; }
    const others = row.filter(c => !over(from, c)), off = others.length && others.every(c => c.mute), one = parts[0], quiet = Boolean(one.mute) === Boolean(from.mute) ? Boolean(m.mute) : Boolean(one.mute || off), k = (one.g ?? 1) / (from.g || 1);
    to.set(m.id, c => { const { mute: _, ...o } = c; return { ...o, t: M.round(lo), off: M.round((m.off || 0) + lo - m.t - dt), len: M.round(hi - lo), ...(quiet ? { mute: true } : {}), ...(Math.abs(k - 1) > EPS ? { g: M.round((m.g ?? 1) * k) } : {}) }; });
  } }
  if (!to.size && !gone.size) return now; const q = to.size ? { ...now, clips: now.clips.map(c => to.get(c.id)?.(c) ?? c) } : now; return gone.size ? M.removeClips(q, [...gone]) : q;
}
