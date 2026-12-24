import * as M from '../model.js';
import { LOUD, sounding, usual } from '../score.js';
import { isCompound } from '../theory.js';
import { rung } from '../sounds/shape.js';
import { isSampler } from '../zones.js';

const EPS = 1e-4, { index, round } = M, mod = (a, n) => { const r = ((a % n) + n) % n; return n - r < 1e-3 ? 0 : round(r); };
export { LOUD };

export const sizes = p => isCompound(p) ? [{ id: '8', label: '8ths', beats: 1 / 3, group: 3 }, { id: '16', label: '16ths', beats: 1 / 6, group: 6 }, { id: '32', label: '32nds', beats: 1 / 12, group: 6 }]
  : [{ id: '8', label: '8ths', beats: 1 / 2, group: 2 }, { id: '16', label: '16ths', beats: 1 / 4, group: 4 }, { id: '3', label: 'Triplets', beats: 1 / 3, group: 3 }, { id: '6', label: 'Fast triplets', beats: 1 / 6, group: 6 }, { id: '32', label: '32nds', beats: 1 / 8, group: 8 }];
export const sizeOf = (p, id) => { const l = sizes(p); return l.find(s => s.id === id) || l[1]; };
const sixteenth = p => isCompound(p) ? 1 / 6 : 1 / 4;
// a full swing stays a hair before the triplet, so that the two can be told apart
const late = (p, swing = p.swing || 0) => swing * sixteenth(p) * 0.32;
const triplet = t => Math.abs(t * 3 - Math.round(t * 3)) < 5e-4 && Math.abs(t - Math.round(t)) > 0.1;
export const swung = (p, t, swing) => { const g = sixteenth(p), k = Math.round(t / g); return Math.abs(t - k * g) < 1e-3 && k % 2 ? round(t + late(p, swing)) : t; };
const second = (p, t) => { const g = sixteenth(p), d = late(p), k = Math.round((t - d) / g); return Math.abs(k % 2) === 1 && (isCompound(p) || !triplet(t)) && Math.abs(t - d - k * g) < g * 0.1; };
export const straight = (p, t) => second(p, t) ? round(t - late(p)) : t;
export function setSwing(p, swing) {
  const s = Math.min(Math.max(round(swing), 0), 1); if (s === (p.swing || 0)) return p; const d = late(p, s) - late(p), { swing: _, ...rest } = p;
  return { ...rest, ...(s ? { swing: s } : {}), patterns: p.patterns.map(q => q.notes.some(n => second(p, n.t)) ? { ...q, notes: q.notes.map(n => second(p, n.t) ? { ...n, t: Math.max(round(n.t + d), 0) } : n) } : q) };
}

export const sectionAt = (p, beat) => { const i = p.sections.findIndex(s => beat >= s.t - EPS && beat < s.t + s.len - EPS); return i < 0 ? (beat < p.sections[0].t ? 0 : p.sections.length - 1) : i; };
export function blockAt(p, track, beat) {
  const x = index(p); let c = null; for (const k of x.lanes.get(track) || []) if (!k.mute && k.t <= beat + EPS && k.t + k.len > beat + EPS && (!c || k.t >= c.t)) c = k; if (!c) return null;
  const q = x.pats.get(c.p); return { c, q, local: mod(beat - c.t + (c.off || 0), q.len) };
}
// A hit well before a step is the end of a roll and belongs to the step it began in; only a little before it, it is that step, played early, unless quick hits lead up to it.
export function cells(p, track, row, from, step, count) {
  const out = Array.from({ length: count }, () => []), last = new Map();
  for (const h of sounding(p, track, from - step + EPS, from + count * step - EPS)) {
    if (row !== null && h.row !== row) continue; const s = straight(p, h.t), x = (s - from) / step, near = Math.round(x - 1e-6), was = last.get(h.row), quick = near - x > 0.02 && was && x - was.x < 0.3 && was.k < near, k = near - x > 0.3 || quick ? near - 1 : near; last.set(h.row, { x, k });
    if (k >= 0 && k < count) out[k].push({ ...h, off: round(s - from - k * step) });
  }
  return out;
}
export const playing = (p, track, from, to) => sounding(p, track, from - 64, to).filter(h => h.t + h.m.l > from + EPS);
export const loudness = (v, normal = 1) => v >= normal * 1.18 ? 'X' : v <= normal * 0.72 ? 'o' : 'x';
const usualOf = new WeakMap();
export function normalOf(p, track, row) { if (p.week[0] === 'o') return 1; let m = usualOf.get(p); if (!m) usualOf.set(p, m = new Map()); if (!m.has(track)) m.set(track, usual(p, track)); return m.get(track)(row); }

function free(p, track, beat) {
  const s = p.sections[sectionAt(p, beat)]; let a = beat < s.t ? 0 : s.t, b = Math.max(s.t + s.len, beat + EPS), own = (index(p).lanes.get(track) || []).filter(c => !c.mute);
  for (const c of own) { if (c.t + c.len <= beat + EPS) a = Math.max(a, c.t + c.len); else if (c.t > beat + EPS) b = Math.min(b, c.t); } const bar = Math.ceil(a / p.bar - EPS) * p.bar; return [bar <= beat + EPS ? bar : a, b];
}
export function newSection(p, i, len, name) { const s = p.sections[i], at = round(s.t + s.len), q = M.insertTime(p, at, len), n = Math.max(...q.sections.map(k => k.i ?? 0)) + 1; return { ...q, sections: [...q.sections, { name, t: at, len, i: n }].sort((a, b) => a.t - b.t) }; }
export function newLoop(p, track, beat, len = p.bar, name) {
  const [a, b] = free(p, track, beat), l = round(Math.min(len, b - a)), sec = p.sections[sectionAt(p, beat)], [q, pat] = M.addPattern(p, track, l, name || M.freeName(p, track, sec?.name || 'Loop').replace(/ \(2\)$/, '')), [r, clip] = M.addClip(q, pat, a, { len: round(b - a) }); return [r, clip, pat];
}

export function setHit(p, track, row, beat, { v = 1, len, ...own } = {}) {
  let q = p, at = blockAt(p, track, beat); if (!at) { [q] = newLoop(p, track, beat, len); at = blockAt(q, track, beat); }
  const t = swung(q, at.local), level = round(normalOf(p, track, row) * v); return M.addNote(q, at.q.id, { t: Math.min(t, at.q.len - 0.02), row, ...(level === 1 ? {} : { v: level }), ...own })[0];
}
const byLoop = hits => { const m = new Map(); for (const h of hits) { if (!m.has(h.q.id)) m.set(h.q.id, new Set()); m.get(h.q.id).add(h.m.i); } return m; };
export const clearHits = (p, hits) => { let q = p; for (const [id, ns] of byLoop(hits)) q = M.removeNotes(q, id, ns); return q; };
export const levelHits = (p, track, row, hits, v) => { const n = normalOf(p, track, row); let q = p; for (const [id, ns] of byLoop(hits)) q = M.velocity(q, id, ns, round(n * v)); return q; };

export function writeRow(p, track, row, view, hits) {
  const { from, step, count } = view, len = Math.max(round(step * count), p.bar), base = normalOf(p, track, row); let q = clearHits(p, cells(p, track, row, from, step, count).flat());
  for (let k = 0; k < count; k++) { const v = hits(k), beat = round(from + k * step); if (!v) continue; const at = blockAt(q, track, beat); if (at && has(q, at, row, step)) continue; q = setHit(q, track, row, beat, { v: v * base / normalOf(q, track, row), len }); }
  return q;
}
// an earlier round of a short loop may have set it already
const has = (p, { q, local }, row, step) => { const t = index(p).tracks.get(q.track); return q.notes.some(n => M.rowOf(t, n) === row && Math.abs(straight(p, n.t) - local) < step / 2 - EPS); };
export const fillRow = (p, track, row, view, every, first = 0) => writeRow(p, track, row, view, k => k % every === first ? 1 : 0);
export function shiftRow(p, track, row, view, dir) {
  const ids = new Set(cells(p, track, row, view.from, view.step, view.count).flat().map(h => h.q.id)), t = index(p).tracks.get(track); let q = p;
  for (const id of ids) { const l = index(q).pats.get(id); q = M.setNotes(q, id, l.notes.map(n => (row === null || M.rowOf(t, n) === row) && n.t < l.len - EPS ? { ...n, t: move(q, n.t, dir * view.step, l.len) } : n)); }
  return q;
}
const move = (p, t, d, len) => { const to = mod(straight(p, t) + d, len); return Math.min(swung(p, to), round(len - 0.01)); };
export const copyRow = (p, track, row, view) => ({ span: round(view.step * view.count), hits: cells(p, track, row, view.from, view.step, view.count).flatMap((l, k) => l.map(h => ({ t: Math.max(round(k * view.step + h.off), 0), v: (h.m.v ?? 1) / normalOf(p, track, row), ...(h.m.p ? { p: h.m.p } : {}), ...(h.m.n !== 60 ? { up: round(h.m.n - 60) } : {}), ...(h.m.h ? { h: h.m.h } : {}) }))) });
export function pasteRow(p, track, row, view, copy) {
  const span = round(view.step * view.count), at = blockAt(p, track, view.from), same = (a, b) => Math.abs(a - b) < 0.01, len = at?.q.len; let q = p;
  if (at && len < span - EPS && copy.hits.some(h => Array.from({ length: Math.round(copy.span / len) }, (_, k) => h.t % len + k * len).some(t => t < copy.span - EPS && !copy.hits.some(o => same(o.t, t))))) q = loopLength(q, at.q.id, span);
  q = clearHits(q, cells(q, track, row, view.from, view.step, view.count).flat());
  for (let turn = 0; turn < span - EPS; turn += copy.span) for (const { t, ...hit } of copy.hits) {
    if (turn + t >= span - EPS) continue; const beat = round(view.from + turn + t), there = blockAt(q, track, beat), tr = there && index(q).tracks.get(track); if (there && there.q.notes.some(n => M.rowOf(tr, n) === row && same(straight(q, n.t), there.local))) continue;
    q = setHit(q, track, row, beat, { ...hit, len: Math.max(span, p.bar) });
  }
  return q;
}
export const mutedAt = (p, track, beat) => blockAt(p, track, beat) ? null : (index(p).lanes.get(track) || []).find(c => c.mute && c.t <= beat + EPS && c.t + c.len > beat + EPS) || null;

export function loopLength(p, id, len) {
  const q = index(p).pats.get(id), l = round(Math.max(len, 0.25)); if (l === q.len) return p; let notes = q.notes;
  if (l > q.len && !notes.some(n => n.t >= q.len - EPS && n.t < l - EPS)) { let i = notes.reduce((m, n) => Math.max(m, n.i), -1) + 1; const more = []; for (let k = 1; k * q.len < l - EPS; k++) for (const n of notes) { const t = round(n.t + k * q.len); if (n.t < q.len - EPS && t < l - EPS) more.push({ ...n, t, i: i++ }); } notes = [...notes, ...more]; }
  const out = M.setPattern(M.setNotes(p, id, notes), id, { len: l }); return { ...out, clips: out.clips.map(c => { if (c.p !== id || !c.off) return c; const { off: was, ...rest } = c, off = mod(was, l); return off ? { ...rest, off } : rest; }) };
}

/** a drum as its sound is, with nothing set in the rack */
export const BARE = { vol: 1, pan: 0, mute: false, up: 0, long: 0 };
const higher = (la, up) => la.y[0] === '*' && !isSampler(la) ? { ...la, a: { ...la.a, rate: (la.a.rate ?? 1) * 2 ** (up / 12) } } : { ...la, dn: round((la.dn || 0) + up) };
const NEUTRAL = v => (v.vol ?? 1) === 1 && !v.pan && !v.mute && !v.up && !v.long, clamp = (x, a, b) => Math.min(Math.max(x, a), b);
// worked into the layers, so that everything that plays or exports a song knows it
export function dressed(voice, set) {
  const { raw, vol, pan, mute, up, long, ...v } = voice, s = { vol, pan, mute, up, long, ...set }, layers = raw || v.layers; if (NEUTRAL(s)) return { ...v, layers }; const tuned = s.up ? layers.map(la => higher(la, s.up)) : layers, shaped = s.long ? rung(tuned, 3 ** s.long) : tuned; const g = s.mute ? 0 : s.vol ?? 1, turn = a => a.pan === undefined && !s.pan ? a : { ...a, pan: clamp(round((a.pan || 0) + (s.pan || 0)), -1, 1) };
  return { ...v, layers: shaped.map(la => ({ ...la, amp: round(la.amp * g), a: turn(la.a), ...(la.c ? { c: la.c.map(c => ({ ...c, a: { ...c.a, ...(c.a.amp === undefined ? {} : { amp: round(c.a.amp * g) }), ...(c.a.pan === undefined ? {} : { pan: clamp(round(c.a.pan + (s.pan || 0)), -1, 1) }) } })) } : {}) })), raw: layers, ...((s.vol ?? 1) !== 1 ? { vol: s.vol } : {}), ...(s.pan ? { pan: s.pan } : {}), ...(s.mute ? { mute: true } : {}), ...(s.up ? { up: s.up } : {}), ...(s.long ? { long: s.long } : {}) };
}
export const rowSettings = (track, row) => { const v = track.voices.find(k => (k.row ?? 0) === row) || {}; return { vol: v.vol ?? 1, pan: v.pan || 0, mute: Boolean(v.mute), ...(v.up ? { up: v.up } : {}), ...(v.long ? { long: v.long } : {}) }; };
export const setRow = (p, id, row, set) => { const t = index(p).tracks.get(id); return M.setTrack(p, id, { voices: t.voices.map(v => (v.row ?? 0) === row ? dressed(v, set) : v) }); };

const names = t => new Set(t.rows); const unusedName = (used, name) => { let n = name, k = 2; while (used.has(n)) n = `${name} ${k++}`; return n; };
const mapRows = (p, id, to) => {
  const t = index(p).tracks.get(id), stay = t.voices.map(v => to(v.row ?? 0) >= 0), at = []; let k = 0; stay.forEach((s, i) => { at[i] = s ? k++ : -1; }); const rows = []; t.rows.forEach((n, r) => { if (to(r) >= 0) rows[to(r)] = n; });
  const sounds = t.sounds && Object.fromEntries(Object.entries(t.sounds).filter(([r]) => to(+r) >= 0).map(([r, s]) => [to(+r), s]));
  const q = { ...M.refollow(p, m => m.of !== id || m.row === undefined ? m : to(m.row) >= 0 ? { ...m, row: to(m.row) } : null) }; q.tracks = q.tracks.map(u => { let v = u; if (u.id === id) v = { ...u, rows, voices: u.voices.filter((_, i) => stay[i]).map(w => ({ ...w, row: to(w.row ?? 0) })), ...(sounds ? { sounds } : {}) }; if (v.duck?.by === id && v.duck.row !== undefined) { const { duck, ...rest } = v; v = to(duck.row) >= 0 ? { ...rest, duck: { ...duck, row: to(duck.row) } } : rest; } return v; });
  return { ...q, patterns: q.patterns.map(l => l.track !== id ? l : { ...l, notes: l.notes.filter(n => stay[n.x || 0]).map(n => { const x = at[n.x || 0]; if (x === (n.x || 0)) return n; const { x: _, ...rest } = n; return x ? { ...rest, x } : rest; }) }) };
};
export function addRow(p, id, { name, voice, id: sound, scale = {}, samples = {} }) {
  const t = index(p).tracks.get(id), row = t.rows.length, had = { ...p.samples }; for (const k in samples) had[k] = had[k] ? { ...had[k], players: [...new Set([...(had[k].players || []), ...(samples[k].players || [])])] } : samples[k];
  return [M.setTrack({ ...p, scale: { ...scale, ...p.scale }, samples: had }, id, { rows: [...t.rows, unusedName(names(t), name)], voices: [...t.voices, { ...voice, row }], ...(sound ? { sounds: { ...t.sounds, [row]: sound } } : {}) }), row];
}
export const removeRow = (p, id, row) => index(p).tracks.get(id).rows.length < 2 ? M.removeTrack(p, id) : mapRows(p, id, r => r === row ? -1 : r > row ? r - 1 : r);
export const moveRow = (p, id, row, to) => { const n = index(p).tracks.get(id).rows.length; return to < 0 || to >= n || to === row ? p : mapRows(p, id, r => r === row ? to : r > row && r <= to ? r - 1 : r < row && r >= to ? r + 1 : r); };
export const renameRow = (p, id, row, name) => { const t = index(p).tracks.get(id), v = name.trim().slice(0, 40); return !v || v === t.rows[row] ? p : M.setTrack(p, id, { rows: t.rows.map((r, i) => i === row ? unusedName(new Set(t.rows.filter((_, j) => j !== row)), v) : r) }); };
export const moveTrack = (p, id, dir) => { const i = p.tracks.findIndex(t => t.id === id), j = i + dir; if (j < 0 || j >= p.tracks.length) return p; const tracks = [...p.tracks]; [tracks[i], tracks[j]] = [tracks[j], tracks[i]]; return { ...p, tracks }; };
export const renameTrack = (p, id, name) => { const v = name.trim().slice(0, 40), t = index(p).tracks.get(id); return !v || v === t.name ? p : M.setTrack(p, id, { name: unusedName(new Set(p.tracks.filter(u => u.id !== id).map(u => u.name)), v) }); };

export const loopsOf = (p, track, beat) => { const at = blockAt(p, track, beat); return p.patterns.filter(q => q.track === track).map(q => ({ id: q.id, name: q.name, here: q.id === at?.q.id, notes: q.notes.length })); };
export function useLoop(p, track, beat, loop) {
  const at = blockAt(p, track, beat), q = index(p).pats.get(loop); if (!at) return M.addClip(p, loop, free(p, track, beat)[0], { len: round(free(p, track, beat)[1] - free(p, track, beat)[0]) })[0]; if (at.q.id === loop) return p;
  const like = index(p).uses.get(loop)?.[0], slots = 1 + q.notes.reduce((m, n) => Math.max(m, n.b || 0), 0), bus = like?.bus || at.c.bus && Array.from({ length: slots }, (_, i) => at.c.bus[i] ?? at.c.bus[0]);
  return { ...p, clips: p.clips.map(c => { if (c.id !== at.c.id) return c; const { bus: _, off: __, ...rest } = c, off = mod(c.off || 0, q.len); return { ...rest, p: loop, ...(off ? { off } : {}), ...(bus ? { bus } : {}) }; }) };
}
// by id, because a loop can be renamed
export const rootOf = id => id.replace(/\.v[a-z0-9]+$/, '').slice(0, 44);
export function anotherLoop(p, track, beat, { empty = false } = {}) {
  const at = blockAt(p, track, beat); if (!at) { const [q, , id] = newLoop(p, track, beat); return [q, id]; } const id = `${rootOf(at.q.id)}.v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, q = { ...at.q, id, name: M.freeName(p, track, at.q.name), notes: empty ? [] : at.q.notes };
  return [useLoop({ ...p, patterns: [...p.patterns, q] }, track, beat, id), id];
}
