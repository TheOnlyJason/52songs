// The thinking part of the Channel Rack: a stretch of the song seen as steps, and every edit of it as a pure function (project, ...) -> project.
// A place is given in beats of the song. What plays there is found by itself: the block that lies there, and the place in its loop. A hit that is
// set or cleared changes that loop, so it changes in every round of it. Where nothing plays yet, the first hit makes a loop for the whole free stretch.
import * as M from '../model.js';
import { LOUD, sounding, usual } from '../score.js';
import { isCompound } from '../theory.js';

const EPS = 1e-4, { index, round } = M, mod = (a, n) => { const r = ((a % n) + n) % n; return n - r < 1e-3 ? 0 : round(r); };
export { LOUD };

// ---------------------------------------------------------------- steps and swing
/** sizes of a step that fit this song: [{id, label, beats, group: steps that belong together}] */
export const sizes = p => isCompound(p) ? [{ id: '8', label: '8ths', beats: 1 / 3, group: 3 }, { id: '16', label: '16ths', beats: 1 / 6, group: 6 }, { id: '32', label: '32nds', beats: 1 / 12, group: 6 }]
  : [{ id: '8', label: '8ths', beats: 1 / 2, group: 2 }, { id: '16', label: '16ths', beats: 1 / 4, group: 4 }, { id: '3', label: 'Triplets', beats: 1 / 3, group: 3 }, { id: '6', label: 'Fast triplets', beats: 1 / 6, group: 6 }, { id: '32', label: '32nds', beats: 1 / 8, group: 8 }];
export const sizeOf = (p, id) => { const l = sizes(p); return l.find(s => s.id === id) || l[1]; };
const sixteenth = p => isCompound(p) ? 1 / 6 : 1 / 4;
/** how much later the second of two 16ths comes with this swing (0 to 1; 1 is a shuffle, a hair before the triplet, so that the two can be told apart) */
const late = (p, swing = p.swing || 0) => swing * sixteenth(p) * 0.32;
const triplet = t => Math.abs(t * 3 - Math.round(t * 3)) < 5e-4 && Math.abs(t - Math.round(t)) > 0.1;
/** a place on the straight grid -> where it is played: every second 16th comes later */
export const swung = (p, t, swing) => { const g = sixteenth(p), k = Math.round(t / g); return Math.abs(t - k * g) < 1e-3 && k % 2 ? round(t + late(p, swing)) : t; };
/** is this a second 16th, played with the swing the song has now (a little early or late counts, too)? */
const second = (p, t) => { const g = sixteenth(p), d = late(p), k = Math.round((t - d) / g); return Math.abs(k % 2) === 1 && (isCompound(p) || !triplet(t)) && Math.abs(t - d - k * g) < g * 0.1; };
/** and back: the straight place of a note. Notes that lie beside the grid (triplets, rolls) stay */
export const straight = (p, t) => second(p, t) ? round(t - late(p)) : t;
/** the swing of the whole song, 0 to 1. What was played a little early or late stays so */
export function setSwing(p, swing) {
  const s = Math.min(Math.max(round(swing), 0), 1); if (s === (p.swing || 0)) return p; const d = late(p, s) - late(p), { swing: _, ...rest } = p;
  return { ...rest, ...(s ? { swing: s } : {}), patterns: p.patterns.map(q => q.notes.some(n => second(p, n.t)) ? { ...q, notes: q.notes.map(n => second(p, n.t) ? { ...n, t: Math.max(round(n.t + d), 0) } : n) } : q) };
}

// ---------------------------------------------------------------- what plays where
export const sectionAt = (p, beat) => { const i = p.sections.findIndex(s => beat >= s.t - EPS && beat < s.t + s.len - EPS); return i < 0 ? (beat < p.sections[0].t ? 0 : p.sections.length - 1) : i; };
/** the block of an instrument that plays at this beat (of several the one that began last): {c, q, local: the place in its loop} or null */
export function blockAt(p, track, beat) {
  const x = index(p); let c = null; for (const k of x.lanes.get(track) || []) if (!k.mute && k.t <= beat + EPS && k.t + k.len > beat + EPS && (!c || k.t >= c.t)) c = k; if (!c) return null;
  const q = x.pats.get(c.p); return { c, q, local: mod(beat - c.t + (c.off || 0), q.len) };
}
/** the hits of a drum row, step by step: a list for each of `count` steps from beat `from` on. [{t, m: note, q: loop, c: block, off: how far beside the step}] */
export function cells(p, track, row, from, step, count) {
  const out = Array.from({ length: count }, () => []);
  for (const h of sounding(p, track, from - step / 2 + EPS, from + count * step - EPS)) { if (row !== null && h.row !== row) continue; const s = straight(p, h.t), k = Math.round((s - from) / step - 1e-6); if (k >= 0 && k < count) out[k].push({ ...h, off: round(s - from - k * step) }); }
  return out;
}
/** the notes of an instrument that sound in a stretch, those that began before it, too */
export const playing = (p, track, from, to) => sounding(p, track, from - 64, to).filter(h => h.t + h.m.l > from + EPS);
/** loud, usual or soft: 'X', 'x' or 'o', against what is usual in its row */
export const loudness = (v, normal = 1) => v >= normal * 1.18 ? 'X' : v <= normal * 0.72 ? 'o' : 'x';
const usualOf = new WeakMap();
/** the level that counts as usual in a row: in a song of one's own always the same, in the finished ones what most of its hits have */
export function normalOf(p, track, row) { if (p.week[0] === 'o') return 1; let m = usualOf.get(p); if (!m) usualOf.set(p, m = new Map()); if (!m.has(track)) m.set(track, usual(p, track)); return m.get(track)(row); }

/** the free stretch around a beat in which this instrument could play, in whole bars where that is possible, inside one section */
function free(p, track, beat) {
  const s = p.sections[sectionAt(p, beat)]; let a = beat < s.t ? 0 : s.t, b = Math.max(s.t + s.len, beat + EPS), own = (index(p).lanes.get(track) || []).filter(c => !c.mute);
  for (const c of own) { if (c.t + c.len <= beat + EPS) a = Math.max(a, c.t + c.len); else if (c.t > beat + EPS) b = Math.min(b, c.t); } const bar = Math.ceil(a / p.bar - EPS) * p.bar; return [bar <= beat + EPS ? bar : a, b];
}
/** a section of `len` beats, still empty, behind section i */
export function newSection(p, i, len, name) { const s = p.sections[i], at = round(s.t + s.len), q = M.insertTime(p, at, len), n = Math.max(...q.sections.map(k => k.i ?? 0)) + 1; return { ...q, sections: [...q.sections, { name, t: at, len, i: n }].sort((a, b) => a.t - b.t) }; }
/** a new, empty loop where nothing plays: `len` beats, repeated through the whole free stretch. Returns [project, block id, loop id] */
export function newLoop(p, track, beat, len = p.bar, name) {
  const [a, b] = free(p, track, beat), l = round(Math.min(len, b - a)), sec = p.sections[sectionAt(p, beat)], [q, pat] = M.addPattern(p, track, l, name || M.freeName(p, track, sec?.name || 'Loop').replace(/ \(2\)$/, '')), [r, clip] = M.addClip(q, pat, a, { len: round(b - a) }); return [r, clip, pat];
}

// ---------------------------------------------------------------- hits
/** a hit at a step of the grid (`beat`), at this level against the usual one. Nothing plays there yet: a loop of `len` beats is made */
export function setHit(p, track, row, beat, { v = 1, len } = {}) {
  let q = p, at = blockAt(p, track, beat); if (!at) { [q] = newLoop(p, track, beat, len); at = blockAt(q, track, beat); }
  const t = swung(q, at.local), level = round(normalOf(p, track, row) * v); return M.addNote(q, at.q.id, { t: Math.min(t, at.q.len - 0.02), row, ...(level === 1 ? {} : { v: level }) })[0];
}
const byLoop = hits => { const m = new Map(); for (const h of hits) { if (!m.has(h.q.id)) m.set(h.q.id, new Set()); m.get(h.q.id).add(h.m.i); } return m; };
export const clearHits = (p, hits) => { let q = p; for (const [id, ns] of byLoop(hits)) q = M.removeNotes(q, id, ns); return q; };
/** these hits to a level against what is usual in the row */
export const levelHits = (p, track, row, hits, v) => { const n = normalOf(p, track, row); let q = p; for (const [id, ns] of byLoop(hits)) q = M.velocity(q, id, ns, round(n * v)); return q; };

/** a view on the grid: {from: beat, step: beats, count}. The row there is written anew: hits(k) -> level against the usual one, or 0 for none */
export function writeRow(p, track, row, view, hits) {
  const { from, step, count } = view, len = Math.max(round(step * count), p.bar), base = normalOf(p, track, row); let q = clearHits(p, cells(p, track, row, from, step, count).flat());
  for (let k = 0; k < count; k++) { const v = hits(k), beat = round(from + k * step); if (!v) continue; const at = blockAt(q, track, beat); if (at && has(q, at, row, step)) continue; q = setHit(q, track, row, beat, { v: v * base / normalOf(q, track, row), len }); }
  return q;
}
/** is there a hit in this loop at this place already? (an earlier round of a short loop has set it) */
const has = (p, { q, local }, row, step) => { const t = index(p).tracks.get(q.track); return q.notes.some(n => M.rowOf(t, n) === row && Math.abs(straight(p, n.t) - local) < step / 2 - EPS); };
/** every n-th step */
export const fillRow = (p, track, row, view, every, first = 0) => writeRow(p, track, row, view, k => k % every === first ? 1 : 0);
/** the row, one step earlier or later; what goes out at one end of the loop comes in at the other */
export function shiftRow(p, track, row, view, dir) {
  const ids = new Set(cells(p, track, row, view.from, view.step, view.count).flat().map(h => h.q.id)), t = index(p).tracks.get(track); let q = p;
  for (const id of ids) { const l = index(q).pats.get(id); q = M.setNotes(q, id, l.notes.map(n => (row === null || M.rowOf(t, n) === row) && n.t < l.len - EPS ? { ...n, t: move(q, n.t, dir * view.step, l.len) } : n)); }
  return q;
}
const move = (p, t, d, len) => { const to = mod(straight(p, t) + d, len); return Math.min(swung(p, to), round(len - 0.01)); };
/** what a row plays in the view, to be put somewhere else: {step, count, hits: [{k, v}]} */
export const copyRow = (p, track, row, view) => ({ step: view.step, count: view.count, hits: cells(p, track, row, view.from, view.step, view.count).map(l => l.length ? Math.max(...l.map(h => h.m.v ?? 1)) / normalOf(p, track, row) : 0) });
/** a copied row in the place of what is there; a shorter one repeats */
export const pasteRow = (p, track, row, view, copy) => { const f = view.step / copy.step, span = view.step * view.count, at = blockAt(p, track, view.from), k0 = at && Math.round(at.q.len / copy.step); if (at && at.q.len < span - EPS && copy.hits.some((h, i) => Boolean(h) !== Boolean(copy.hits[i % k0]))) p = loopLength(p, at.q.id, span); return writeRow(p, track, row, view, k => { const j = k * f; return Math.abs(j - Math.round(j)) < EPS ? copy.hits[Math.round(j) % copy.count] || 0 : 0; }); };

// ---------------------------------------------------------------- the length of a loop
/** longer: the loop is written out, so nothing changes to the ear, and its rounds can be made different. Notes that a shorter length had hidden come back. Shorter: only its first part goes on */
export function loopLength(p, id, len) {
  const q = index(p).pats.get(id), l = round(Math.max(len, 0.25)); if (l === q.len) return p; let notes = q.notes;
  if (l > q.len && !notes.some(n => n.t >= q.len - EPS && n.t < l - EPS)) { let i = notes.reduce((m, n) => Math.max(m, n.i), -1) + 1; const more = []; for (let k = 1; k * q.len < l - EPS; k++) for (const n of notes) { const t = round(n.t + k * q.len); if (n.t < q.len - EPS && t < l - EPS) more.push({ ...n, t, i: i++ }); } notes = [...notes, ...more]; }
  const out = M.setPattern(M.setNotes(p, id, notes), id, { len: l }); return { ...out, clips: out.clips.map(c => { if (c.p !== id || !c.off) return c; const { off: was, ...rest } = c, off = mod(was, l); return off ? { ...rest, off } : rest; }) };
}

// ---------------------------------------------------------------- volume, balance and mute of one drum row
const NEUTRAL = v => (v.vol ?? 1) === 1 && !v.pan && !v.mute, clamp = (x, a, b) => Math.min(Math.max(x, a), b);
/** a voice with settings {vol, pan, mute} of its own. They are worked into its layers, so everything that plays or exports a song knows them; `raw` keeps the layers as they were */
export function dressed(voice, set) {
  const { raw, vol, pan, mute, ...v } = voice, s = { vol, pan, mute, ...set }, layers = raw || v.layers; if (NEUTRAL(s)) return { ...v, layers }; const g = s.mute ? 0 : s.vol ?? 1, turn = a => a.pan === undefined && !s.pan ? a : { ...a, pan: clamp(round((a.pan || 0) + (s.pan || 0)), -1, 1) };
  return { ...v, layers: layers.map(la => ({ ...la, amp: round(la.amp * g), a: turn(la.a), ...(la.c ? { c: la.c.map(c => ({ ...c, a: { ...c.a, ...(c.a.amp === undefined ? {} : { amp: round(c.a.amp * g) }), ...(c.a.pan === undefined ? {} : { pan: clamp(round(c.a.pan + (s.pan || 0)), -1, 1) }) } })) } : {}) })), raw: layers, ...((s.vol ?? 1) !== 1 ? { vol: s.vol } : {}), ...(s.pan ? { pan: s.pan } : {}), ...(s.mute ? { mute: true } : {}) };
}
export const rowSettings = (track, row) => { const v = track.voices.find(k => (k.row ?? 0) === row) || {}; return { vol: v.vol ?? 1, pan: v.pan || 0, mute: Boolean(v.mute) }; };
export const setRow = (p, id, row, set) => { const t = index(p).tracks.get(id); return M.setTrack(p, id, { voices: t.voices.map(v => (v.row ?? 0) === row ? dressed(v, set) : v) }); };

// ---------------------------------------------------------------- the rows of a drum kit
const names = t => new Set(t.rows); const unusedName = (used, name) => { let n = name, k = 2; while (used.has(n)) n = `${name} ${k++}`; return n; };
const mapRows = (p, id, to) => {   // to(row) -> its new number, or -1: gone, with its hits
  const t = index(p).tracks.get(id), stay = t.voices.map(v => to(v.row ?? 0) >= 0), at = []; let k = 0; stay.forEach((s, i) => { at[i] = s ? k++ : -1; }); const rows = []; t.rows.forEach((n, r) => { if (to(r) >= 0) rows[to(r)] = n; });
  const sounds = t.sounds && Object.fromEntries(Object.entries(t.sounds).filter(([r]) => to(+r) >= 0).map(([r, s]) => [to(+r), s]));
  const q = { ...p, tracks: p.tracks.map(u => { let v = u; if (u.id === id) v = { ...u, rows, voices: u.voices.filter((_, i) => stay[i]).map(w => ({ ...w, row: to(w.row ?? 0) })), ...(sounds ? { sounds } : {}) }; if (v.duck?.by === id && v.duck.row !== undefined) { const { duck, ...rest } = v; v = to(duck.row) >= 0 ? { ...rest, duck: { ...duck, row: to(duck.row) } } : rest; } return v; }) };
  return { ...q, patterns: q.patterns.map(l => l.track !== id ? l : { ...l, notes: l.notes.filter(n => stay[n.x || 0]).map(n => { const x = at[n.x || 0]; if (x === (n.x || 0)) return n; const { x: _, ...rest } = n; return x ? { ...rest, x } : rest; }) }) };
};
/** a drum more: {name, voice, id?: library sound, scale, samples: what its layers need}. Returns [project, its row] */
export function addRow(p, id, { name, voice, id: sound, scale = {}, samples = {} }) {
  const t = index(p).tracks.get(id), row = t.rows.length, had = { ...p.samples }; for (const k in samples) had[k] = had[k] ? { ...had[k], players: [...new Set([...(had[k].players || []), ...(samples[k].players || [])])] } : samples[k];
  return [M.setTrack({ ...p, scale: { ...scale, ...p.scale }, samples: had }, id, { rows: [...t.rows, unusedName(names(t), name)], voices: [...t.voices, { ...voice, row }], ...(sound ? { sounds: { ...t.sounds, [row]: sound } } : {}) }), row];
}
/** the last row of a kit cannot go: then the kit goes */
export const removeRow = (p, id, row) => index(p).tracks.get(id).rows.length < 2 ? M.removeTrack(p, id) : mapRows(p, id, r => r === row ? -1 : r > row ? r - 1 : r);
export const moveRow = (p, id, row, to) => { const n = index(p).tracks.get(id).rows.length; return to < 0 || to >= n || to === row ? p : mapRows(p, id, r => r === row ? to : r > row && r <= to ? r - 1 : r < row && r >= to ? r + 1 : r); };
export const renameRow = (p, id, row, name) => { const t = index(p).tracks.get(id), v = name.trim().slice(0, 40); return !v || v === t.rows[row] ? p : M.setTrack(p, id, { rows: t.rows.map((r, i) => i === row ? unusedName(new Set(t.rows.filter((_, j) => j !== row)), v) : r) }); };
export const moveTrack = (p, id, dir) => { const i = p.tracks.findIndex(t => t.id === id), j = i + dir; if (j < 0 || j >= p.tracks.length) return p; const tracks = [...p.tracks]; [tracks[i], tracks[j]] = [tracks[j], tracks[i]]; return { ...p, tracks }; };
export const renameTrack = (p, id, name) => { const v = name.trim().slice(0, 40), t = index(p).tracks.get(id); return !v || v === t.name ? p : M.setTrack(p, id, { name: unusedName(new Set(p.tracks.filter(u => u.id !== id).map(u => u.name)), v) }); };

// ---------------------------------------------------------------- several loops for one place, to try against each other
/** the loops an instrument has: [{id, name, here}] */
export const loopsOf = (p, track, beat) => { const at = blockAt(p, track, beat); return p.patterns.filter(q => q.track === track).map(q => ({ id: q.id, name: q.name, here: q.id === at?.q.id, notes: q.notes.length })); };
/** the block at this beat plays another loop of the instrument from now on */
export function useLoop(p, track, beat, loop) {
  const at = blockAt(p, track, beat), q = index(p).pats.get(loop); if (!at) return M.addClip(p, loop, free(p, track, beat)[0], { len: round(free(p, track, beat)[1] - free(p, track, beat)[0]) })[0]; if (at.q.id === loop) return p;
  const like = index(p).uses.get(loop)?.[0], slots = 1 + q.notes.reduce((m, n) => Math.max(m, n.b || 0), 0), bus = like?.bus || at.c.bus && Array.from({ length: slots }, (_, i) => at.c.bus[i] ?? at.c.bus[0]);
  return { ...p, clips: p.clips.map(c => { if (c.id !== at.c.id) return c; const { bus: _, off: __, ...rest } = c, off = mod(c.off || 0, q.len); return { ...rest, p: loop, ...(off ? { off } : {}), ...(bus ? { bus } : {}) }; }) };
}
/** loops made from one another share the beginning of their id, whatever they are called */
export const rootOf = id => id.replace(/\.v[a-z0-9]+$/, '').slice(0, 44);
/** a copy of the loop at this beat (or an empty one) that plays in its place. Returns [project, loop] */
export function anotherLoop(p, track, beat, { empty = false } = {}) {
  const at = blockAt(p, track, beat); if (!at) { const [q, , id] = newLoop(p, track, beat); return [q, id]; } const id = `${rootOf(at.q.id)}.v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, q = { ...at.q, id, name: M.freeName(p, track, at.q.name), notes: empty ? [] : at.q.notes };
  return [useLoop({ ...p, patterns: [...p.patterns, q] }, track, beat, id), id];
}
