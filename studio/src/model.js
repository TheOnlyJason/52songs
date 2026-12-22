// The project being edited: undo history, and every edit as a pure function (project, ...) -> project.
// Projects are never changed in place; unchanged parts are shared between versions, so undo is cheap and `===` finds changes.
import { barBeat, noteName, parseKey } from './theory.js';

const EPS = 1e-4;
export const round = x => { const r = Math.round(x * 1e5) / 1e5; return r === 0 ? 0 : r; };
const mod = (a, n) => { const r = ((a % n) + n) % n; return n - r < EPS ? 0 : round(r); };
let serial = 0;
const uid = kind => `${kind}-${Date.now().toString(36)}${(serial++).toString(36)}`;
const without = (o, ...keys) => { const c = { ...o }; for (const k of keys) delete c[k]; return c; };
const tidy = c => without(c, ...['tr', 'off', 'mute', 'g'].filter(k => !c[k] && !(k === 'g' && c.g === 0)));

/** every note gets a number `i` that stays with it through edits (selection, change list) */
export const prepare = p => ({ ...p, patterns: p.patterns.map(q => q.notes.every(n => n.i !== undefined) ? q : { ...q, notes: q.notes.map((n, i) => ({ ...n, i })) }) });

const seen = new WeakMap();
/** lookups for one version of a project: {pats, tracks, clips: by id, uses: pattern id -> its clips, lanes: track id -> its clips} */
export function index(p) {
  let x = seen.get(p); if (x) return x;
  x = { pats: new Map(p.patterns.map(q => [q.id, q])), tracks: new Map(p.tracks.map(t => [t.id, t])), clips: new Map(p.clips.map(c => [c.id, c])), uses: new Map(p.patterns.map(q => [q.id, []])), lanes: new Map(p.tracks.map(t => [t.id, []])) };
  for (const c of p.clips) { const q = x.pats.get(c.p); if (q) { x.uses.get(q.id).push(c); x.lanes.get(q.track)?.push(c); } }
  seen.set(p, x); return x;
}
export const patternOf = (p, clipId) => { const c = index(p).clips.get(clipId); return c && index(p).pats.get(c.p); };
export const trackOf = (p, clipId) => { const q = patternOf(p, clipId); return q && index(p).tracks.get(q.track); };
/** length of the song in beats: grows when a block is dragged past the end */
export const lengthOf = p => Math.max(p.length, Math.ceil(p.clips.reduce((m, c) => Math.max(m, c.t + c.len), 0) / p.bar - EPS) * p.bar);

export class Model {
  constructor() { this.subs = new Set(); this.past = []; this.future = []; }
  /** start with a song; `current` is an edited version of it (from a save) */
  load(original, current) {
    this.original = prepare(original); this.project = current ? prepare(current) : this.original; this.past = []; this.future = []; this.last = null;
    this.tell({ kind: 'load' });
  }
  on(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  tell(change) { for (const fn of [...this.subs]) fn(change); }
  /**
   * One undoable step. `fn(project)` returns the next project (or the same one for "nothing changed").
   * Steps with the same `merge` key less than a second apart become one (sliders, arrow keys).
   */
  edit(label, fn, { merge } = {}) {
    const prev = this.project, next = typeof fn === 'function' ? fn(prev) : fn;
    if (!next || next === prev) return false;
    const now = Date.now(), join = merge && this.last && this.last.merge === merge && now - this.last.at < 1000;
    if (!join) { this.past.push({ project: prev, label }); if (this.past.length > 300) this.past.shift(); }
    this.future = []; this.project = next; this.last = { merge, at: now };
    this.tell({ kind: 'edit', label, prev }); return true;
  }
  /** another version of the project from outside (a save made on another device): not an edit, nothing to undo */
  replace(project) { const prev = this.project; this.project = prepare(project); this.last = null; this.tell({ kind: 'replace', prev }); }
  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }
  undo() { const s = this.past.pop(); if (!s) return null; this.future.push({ project: this.project, label: s.label }); const prev = this.project; this.project = s.project; this.last = null; this.tell({ kind: 'undo', label: s.label, prev }); return s.label; }
  redo() { const s = this.future.pop(); if (!s) return null; this.past.push({ project: this.project, label: s.label }); const prev = this.project; this.project = s.project; this.last = null; this.tell({ kind: 'redo', label: s.label, prev }); return s.label; }
  get changed() { return this.project !== this.original && changes(this.original, this.project).length > 0; }
}

// ---------------------------------------------------------------- song and tracks
export const setSong = (p, patch) => ({ ...p, ...patch });
export const setTrack = (p, id, patch) => ({ ...p, tracks: p.tracks.map(t => t.id === id ? { ...t, ...patch } : t) });

// ---------------------------------------------------------------- clips: the blocks on the timeline
const ids = x => x instanceof Set ? x : new Set(Array.isArray(x) ? x : [x]);
const inOrder = clips => [...clips].sort((a, b) => a.t - b.t);
export function setClips(p, which, change) {
  const s = ids(which); let any = false;
  const clips = p.clips.map(c => { if (!s.has(c.id)) return c; const n = tidy(typeof change === 'function' ? change(c) : { ...c, ...change }); any = any || JSON.stringify(n) !== JSON.stringify(c); return n; });
  return any ? { ...p, clips } : p;
}
export function moveClips(p, which, dt) {
  const s = ids(which), first = Math.min(...p.clips.filter(c => s.has(c.id)).map(c => c.t)), d = Math.max(dt, -first);
  return Math.abs(d) < EPS ? p : { ...p, clips: inOrder(p.clips.map(c => s.has(c.id) ? { ...c, t: round(c.t + d) } : c)) };
}
export const removeClips = (p, which) => { const s = ids(which); return { ...p, clips: p.clips.filter(c => !s.has(c.id)) }; };
export const transposeClips = (p, which, semitones) => setClips(p, which, c => ({ ...c, tr: (c.tr || 0) + semitones }));
/** drag an edge: 'r' sets where the block ends (longer than its loop = the loop repeats), 'l' trims or extends its start */
export function resizeClip(p, id, edge, beat, min = 0.25) {
  const len = (index(p).pats.get(index(p).clips.get(id)?.p) || {}).len || 1;
  return setClips(p, id, c => {
    if (edge === 'r') return { ...c, len: round(Math.max(beat - c.t, min)) };
    const t = round(Math.max(Math.min(beat, c.t + c.len - min), 0)), d = t - c.t; return { ...c, t, len: round(c.len - d), off: mod((c.off || 0) + d, len) };
  });
}
/** copies shifted by dt; returns [project, ids of the copies] */
export function duplicateClips(p, which, dt) {
  const s = ids(which), copies = p.clips.filter(c => s.has(c.id)).map(c => ({ ...c, id: uid('c'), t: round(Math.max(c.t + dt, 0)) }));
  return [{ ...p, clips: inOrder([...p.clips, ...copies]) }, copies.map(c => c.id)];
}
/** the distance in whole bars at which copies of a selection follow it: no overlap, same place in the bar */
export function spanOf(p, which) {
  const s = ids(which), cs = p.clips.filter(c => s.has(c.id)), a = Math.min(...cs.map(c => c.t)), b = Math.max(...cs.map(c => c.t + c.len));
  return Math.max(Math.ceil((b - a) / p.bar - EPS) * p.bar, p.bar);
}
export function splitClips(p, which, beat) {
  const s = ids(which), made = [], clips = [];
  for (const c of p.clips) {
    if (!s.has(c.id) || beat <= c.t + EPS || beat >= c.t + c.len - EPS) { clips.push(c); continue; }
    const d = beat - c.t, right = tidy({ ...c, id: uid('c'), t: round(beat), len: round(c.len - d), off: mod((c.off || 0) + d, index(p).pats.get(c.p).len) });
    clips.push({ ...c, len: round(d) }, right); made.push(right.id);
  }
  return [made.length ? { ...p, clips: inOrder(clips) } : p, made];
}
/** a new block that plays an existing loop; returns [project, id] */
export function addClip(p, pattern, t, more = {}) {
  const q = index(p).pats.get(pattern), like = index(p).uses.get(pattern)?.[0], bus = like ? like.bus : defaultBus(p, q.track, t);
  const c = tidy({ id: uid('c'), p: pattern, t: round(Math.max(t, 0)), len: q.len, ...(bus ? { bus } : {}), ...more });
  return [{ ...p, clips: inOrder([...p.clips, c]) }, c.id];
}
/** give these blocks their own copy of the loop, so edits no longer reach its other places */
export function uniqueClips(p, which) {
  const s = ids(which), copy = new Map(), patterns = [...p.patterns];
  const clips = p.clips.map(c => {
    if (!s.has(c.id)) return c;
    const q = index(p).pats.get(c.p); if (index(p).uses.get(q.id).every(u => s.has(u.id))) return c;
    if (!copy.has(q.id)) { const n = { ...q, id: uid('p'), name: freeName(p, q.track, q.name) }; copy.set(q.id, n.id); patterns.push(n); }
    return { ...c, p: copy.get(q.id) };
  });
  return copy.size ? { ...p, patterns, clips } : p;
}
function freeName(p, track, name) {
  const base = (name || 'Loop').replace(/ \(\d+\)$/, ''), used = new Set(p.patterns.filter(q => q.track === track).map(q => q.name));
  for (let k = 2; ; k++) if (!used.has(`${base} (${k})`)) return `${base} (${k})`;
}
/** play these blocks with another track's instrument (melodic tracks only): each gets a copy of its loop on that track */
export function retrackClips(p, which, track) {
  const to = index(p).tracks.get(track), s = ids(which), made = new Map(), patterns = [...p.patterns];
  if (!to || to.kind !== 'notes') return p;
  const x = commonVoice(p, track); let any = false;
  const clips = p.clips.map(c => {
    if (!s.has(c.id)) return c;
    const q = index(p).pats.get(c.p); if (q.track === track || index(p).tracks.get(q.track).kind !== 'notes') return c;
    if (!made.has(q.id)) { const n = { ...q, id: uid('p'), track, name: freeName({ ...p, patterns }, track, q.name).replace(/ \(2\)$/, ''), notes: q.notes.map(m => ({ ...without(m, 'x', 'b'), ...(x ? { x } : {}) })) }; made.set(q.id, n.id); patterns.push(n); }
    any = true; const bus = defaultBus(p, track, c.t), n = { ...c, p: made.get(q.id) }; if (bus) n.bus = bus.slice(0, 1); else delete n.bus; return n;
  });
  return any ? { ...p, patterns, clips } : p;
}
/** effect routing of the block nearest in time on that track */
export function defaultBus(p, track, t) {
  let best = null, d = Infinity;
  for (const c of index(p).lanes.get(track) || []) if (Math.abs(c.t - t) < d) { d = Math.abs(c.t - t); best = c; }
  return best ? best.bus : index(p).tracks.get(track).fx.length ? [0] : undefined;
}
function commonVoice(p, track, row) {
  const n = new Map(), voices = index(p).tracks.get(track).voices;
  for (const q of p.patterns) if (q.track === track) for (const m of q.notes) { const x = m.x || 0; if (row === undefined || voices[x].row === row) n.set(x, (n.get(x) || 0) + 1); }
  let best = row === undefined ? 0 : Math.max(voices.findIndex(v => v.row === row), 0), c = -1; for (const [x, k] of n) if (k > c) { c = k; best = x; }
  return best;
}

// ---------------------------------------------------------------- loops (patterns) and their notes
export function addPattern(p, track, len, name) {
  const q = { id: uid('p'), track, name: name || freeName(p, track, 'New loop').replace(/ \(2\)$/, ''), len, notes: [] };
  return [{ ...p, patterns: [...p.patterns, q] }, q.id];
}
export const setPattern = (p, id, patch) => ({ ...p, patterns: p.patterns.map(q => q.id === id ? { ...q, ...patch } : q) });
/** a longer or shorter loop; blocks that showed exactly one round of it follow */
export function setPatternLength(p, id, len) {
  const old = index(p).pats.get(id).len, l = round(Math.max(len, 0.25));
  return l === old ? p : { ...setPattern(p, id, { len: l }), clips: p.clips.map(c => c.p === id && Math.abs(c.len - old) < EPS && !c.off ? { ...c, len: l } : c) };
}
const byTime = notes => [...notes].sort((a, b) => a.t - b.t || a.n - b.n);
export const setNotes = (p, id, notes) => setPattern(p, id, { notes: byTime(notes) });
const nextId = q => q.notes.reduce((m, n) => Math.max(m, n.i), -1) + 1;
export const rowOf = (track, note) => track.voices[note.x || 0]?.row ?? 0;
function edits(p, id, which, fn) {
  const s = ids(which), q = index(p).pats.get(id); let any = false;
  const notes = q.notes.map(n => { if (!s.has(n.i)) return n; const m = fn(n); if (m !== n) any = true; return m; });
  return any ? setNotes(p, id, notes) : p;
}
/** move notes by dt beats and dn semitones, never out of the loop */
export function moveNotes(p, id, which, dt, dn) {
  const q = index(p).pats.get(id), s = ids(which), own = q.notes.filter(n => s.has(n.i)); if (!own.length) return p;
  const d = Math.min(Math.max(dt, -Math.min(...own.map(n => n.t))), q.len - 0.02 - Math.max(...own.map(n => n.t))), up = Math.min(Math.max(dn, 12 - Math.min(...own.map(n => n.n))), 115 - Math.max(...own.map(n => n.n)));
  return Math.abs(d) < EPS && !up ? p : edits(p, id, s, n => ({ ...n, t: round(n.t + d), n: round(n.n + up) }));
}
/** each note to its own new pitch (moves that stay in the key) */
export const pitchNotes = (p, id, which, fn) => edits(p, id, which, n => { const m = Math.min(Math.max(round(fn(n.n)), 12), 115); return m === n.n ? n : { ...n, n: m }; });
/** drum hits to another row: they take that row's sound */
export function rowNotes(p, id, which, rows) {
  const q = index(p).pats.get(id), track = index(p).tracks.get(q.track), last = track.rows.length - 1; let out = p;
  for (const n of q.notes.filter(m => ids(which).has(m.i))) {
    const row = Math.min(Math.max(rowOf(track, n) + rows, 0), last); if (row === rowOf(track, n)) continue;
    const [next, like] = sound(out, id, { row }); out = edits(next, id, n.i, m => ({ ...without(m, 'x', 'b', 'l', 'n'), ...like }));
  }
  return out;
}
export const resizeNotes = (p, id, which, dl, min = 0.05) => edits(p, id, which, n => { const l = round(Math.max(n.l + dl, min)); return l === n.l ? n : { ...n, l }; });
export const velocity = (p, id, which, v) => edits(p, id, which, n => { const x = round(Math.min(Math.max(typeof v === 'function' ? v(n.v ?? 1, n) : v, 0.02), 2)); return x === (n.v ?? 1) ? n : { ...n, v: x }; });
export const removeNotes = (p, id, which) => { const s = ids(which); return setNotes(p, id, index(p).pats.get(id).notes.filter(n => !s.has(n.i))); };
/** which sound, effect slot and length a new note gets: like its nearest neighbour, or like the other hits of its row */
function sound(p, id, { t = 0, n = 60, row }) {
  const q = index(p).pats.get(id), track = index(p).tracks.get(q.track); let like = null, unit = -1, host = null;
  if (row !== undefined) {
    const same = m => rowOf(track, m) === row, spot = qq => qq.notes.find(same);
    host = q.notes.some(same) ? q : p.patterns.find(qq => qq.track === track.id && spot(qq)); const x = commonVoice(p, track.id, row);
    like = host ? host.notes.find(m => same(m) && (m.x || 0) === x) || spot(host) : { x, l: track.voices[x].len, n: 60 };
  } else {
    let d = Infinity; for (const m of q.notes) { const e = Math.abs(m.t - t) * 2 + Math.abs(m.n - n) / 6; if (e < d) { d = e; like = m; host = q; } }
    if (!like) { host = p.patterns.find(qq => qq.track === track.id && qq.notes.length); const x = commonVoice(p, track.id); like = { x, l: 1 }; if (host) like = host.notes.find(m => (m.x || 0) === x) || like; }
  }
  if (host) { const c = index(p).uses.get(host.id)?.[0]; unit = c && c.bus ? c.bus[like.b || 0] ?? -1 : -1; }
  const [next, b] = host === q ? [p, like.b || 0] : slot(p, id, unit);
  return [next, { l: like.l, ...(row !== undefined ? { n: 60 } : {}), ...(like.x ? { x: like.x } : {}), ...(b ? { b } : {}) }];
}
/** the slot of an effect unit in every block that plays this loop, added where missing */
function slot(p, id, unit) {
  const uses = index(p).uses.get(id) || [], at = i => uses.every(c => (c.bus || [-1])[i] === unit), n = Math.max(1, ...uses.map(c => (c.bus || [-1]).length));
  for (let i = 0; i < n; i++) if (at(i)) return [p, i];
  if (!index(p).pats.get(id).notes.length) return [{ ...p, clips: p.clips.map(c => c.p === id ? { ...c, bus: [unit] } : c) }, 0];
  return [{ ...p, clips: p.clips.map(c => { if (c.p !== id) return c; const b = [...(c.bus || [-1])]; while (b.length < n) b.push(b[0]); b.push(unit); return { ...c, bus: b }; }) }, n];
}
/** new note {t, n, l?, v?} or drum hit {t, row, v?}; returns [project, note number] */
export function addNote(p, id, note) {
  const [next, like] = sound(p, id, note), q = index(next).pats.get(id), i = nextId(q);
  const m = { ...like, t: round(Math.max(note.t, 0)), n: note.row !== undefined ? like.n : round(note.n), l: round(note.l ?? like.l), i }; if (note.v !== undefined && note.v !== 1) m.v = round(note.v);
  return [setNotes(next, id, [...q.notes, m]), i];
}
/** copies of notes, shifted; returns [project, numbers of the copies] */
export function duplicateNotes(p, id, which, dt, dn = 0) {
  const s = ids(which), q = index(p).pats.get(id); let i = nextId(q);
  const copies = q.notes.filter(n => s.has(n.i)).map(n => ({ ...without(n, 'w'), i: i++, t: round(n.t + dt), n: round(n.n + dn) })).filter(n => n.t > -EPS && n.t < q.len - EPS);
  return [setNotes(p, id, [...q.notes, ...copies]), copies.map(n => n.i)];
}
/** paste copied notes (of a loop on the same track) at beat t */
export function pasteNotes(p, id, notes, t) {
  const q = index(p).pats.get(id), t0 = Math.min(...notes.map(n => n.t)); let i = nextId(q);
  const more = notes.map(n => ({ ...without(n, 'w'), i: i++, t: round(n.t - t0 + t) })).filter(n => n.t < q.len - EPS);
  return [setNotes(p, id, [...q.notes, ...more]), more.map(n => n.i)];
}

// ---------------------------------------------------------------- whole sections: insert, remove, repeat, move
const windows = (p, fn) => p.tracks.map(t => t.fx.some(u => u.on) ? { ...t, fx: t.fx.map(u => u.on ? { ...u, on: fn(u.on) } : u) } : t);
/** cut every block that crosses beat `at` */
function cutAt(p, at) { return splitClips(p, p.clips.filter(c => c.t < at - EPS && c.t + c.len > at + EPS).map(c => c.id), at)[0]; }
export function insertTime(p, at, len) {
  const q = cutAt(p, at), mv = t => t >= at - EPS ? round(t + len) : t;
  return { ...q, length: q.length + len, clips: q.clips.map(c => ({ ...c, t: mv(c.t) })), sections: q.sections.map(s => ({ ...s, t: mv(s.t) })), tracks: windows(q, on => on.map(([a, b]) => [mv(a), a >= at - EPS || b > at + EPS ? round(b + len) : b])) };
}
export function removeTime(p, at, len) {
  const q = cutAt(cutAt(p, at), at + len), end = at + len, mv = t => t >= end - EPS ? round(t - len) : Math.min(t, at), gone = t => t >= at - EPS && t < end - EPS;
  return { ...q, length: Math.max(q.length - len, q.bar), clips: q.clips.filter(c => !gone(c.t)).map(c => ({ ...c, t: mv(c.t) })), sections: q.sections.filter(s => !gone(s.t)).map(s => ({ ...s, t: mv(s.t) })),
    tracks: windows(q, on => on.filter(([a, b]) => !(gone(a) && b < end + EPS)).map(([a, b]) => [mv(a), mv(b)])) };
}
function copyRange(p, at, len) {
  const q = cutAt(cutAt(p, at), at + len), has = t => t >= at - EPS && t < at + len - EPS;
  return { clips: q.clips.filter(c => has(c.t)), sections: q.sections.filter(s => has(s.t)), on: q.tracks.map(t => t.fx.map(u => (u.on || []).filter(([a]) => has(a)))), at };
}
function pasteRange(p, at, r) {
  const d = at - r.at, sh = t => round(t + d);
  return { ...p, clips: inOrder([...p.clips, ...r.clips.map(c => ({ ...c, id: uid('c'), t: sh(c.t) }))]), sections: inOrder([...p.sections, ...r.sections.map(s => ({ ...s, t: sh(s.t) }))]),
    tracks: p.tracks.map((t, i) => r.on[i].some(o => o.length) ? { ...t, fx: t.fx.map((u, j) => r.on[i][j].length ? { ...u, on: [...u.on, ...r.on[i][j].map(([a, b]) => [sh(a), sh(b)])].sort((x, y) => x[0] - y[0]) } : u) } : t) };
}
export function repeatSection(p, i) { const s = p.sections[i], r = copyRange(p, s.t, s.len); return pasteRange(insertTime(p, s.t + s.len, s.len), s.t + s.len, r); }
export const removeSection = (p, i) => removeTime(p, p.sections[i].t, p.sections[i].len);
/** swap a section with the one before (-1) or after (+1) it */
export function moveSection(p, i, dir) {
  const s = p.sections[i], n = p.sections[i + dir]; if (!n) return p;
  const r = copyRange(p, s.t, s.len), q = removeTime(p, s.t, s.len), at = dir < 0 ? n.t : n.t + n.len - s.len; return pasteRange(insertTime(q, at, s.len), at, r);
}

// ---------------------------------------------------------------- saving
/** smaller form for storage: notes as arrays [t, n, l, v, x, b, w, i] without trailing defaults (i: place in the list) */
export const pack = p => ({ ...p, packed: 1, patterns: p.patterns.map(q => ({ ...q, notes: q.notes.map((n, k) => { const a = [n.t, n.n, n.l, n.v ?? 1, n.x || 0, n.b || 0, n.w || '', n.i ?? k]; for (const d of [k, '', 0, 0, 1]) { if (a[a.length - 1] !== d) break; a.pop(); } return a; }) })) });
export const unpack = p => !p.packed ? p : without({ ...p, patterns: p.patterns.map(q => ({ ...q, notes: q.notes.map(([t, n, l, v = 1, x = 0, b = 0, w = '', i], k) => ({ t, n, l, ...(v !== 1 ? { v } : {}), ...(x ? { x } : {}), ...(b ? { b } : {}), ...(w ? { w } : {}), i: i ?? k })) })) }, 'packed');

/** what the user changed, in plain sentences (shown in the app, saved with the song) */
export function changes(a, b) {
  if (a === b) return [];
  const out = [], A = index(a), B = index(b), key = parseKey(b.key), at = t => `bar ${barBeat(t, b).replace(/\.1$/, '')}`, cut = s => s.length > 34 ? `${s.slice(0, 32)}…` : s;
  if (a.bpm !== b.bpm) out.push(`Tempo ${a.bpm} to ${b.bpm} BPM`);
  if (JSON.stringify(a.sections) !== JSON.stringify(b.sections)) out.push(`Sections are now: ${b.sections.map(s => s.name).join(', ')}`);
  for (const t of b.tracks) {
    const o = A.tracks.get(t.id); if (!o || o === t) continue; const vol = x => Math.round((x.vol ?? 1) * 100);
    if (vol(o) !== vol(t)) out.push(`${t.name}: volume ${vol(o)} to ${vol(t)} %`);
    if ((o.tr || 0) !== (t.tr || 0)) out.push(`${t.name}: whole track ${step((t.tr || 0) - (o.tr || 0))}`);
    if (Boolean(o.mute) !== Boolean(t.mute)) out.push(`${t.name}: ${t.mute ? 'muted' : 'unmuted'}`);
    if (Boolean(o.solo) !== Boolean(t.solo)) out.push(`${t.name}: ${t.solo ? 'solo on' : 'solo off'}`);
  }
  for (const q of b.patterns) {
    const o = A.pats.get(q.id), uses = B.uses.get(q.id).length, who = `${B.tracks.get(q.track).name}, loop "${cut(q.name || '')}"${uses > 1 ? ` (plays ${uses} times)` : ''}`; if (!uses || o === q) continue;
    if (!o) { out.push(`${who}: new, ${q.notes.length} notes`); continue; }
    const was = new Map(o.notes.map(n => [n.i, n])), drums = B.tracks.get(q.track).kind === 'drums', msgs = []; let add = 0, len = 0, lev = 0, mv = 0;
    for (const n of q.notes) { const w = was.get(n.i); was.delete(n.i); if (!w) { add++; continue; } if (w === n) continue; if (w.n !== n.n) msgs.push(drums ? step(n.n - w.n) : `${noteName(w.n, key)} to ${noteName(n.n, key)}`); if (w.t !== n.t) mv++; if (w.l !== n.l) len++; if ((w.v ?? 1) !== (n.v ?? 1)) lev++; }
    const parts = [msgs.length && `pitch ${msgs.slice(0, 6).join(', ')}${msgs.length > 6 ? ` and ${msgs.length - 6} more` : ''}`, mv && `${mv} moved in time`, add && `${add} added`, was.size && `${was.size} removed`, len && `${len} longer or shorter`, lev && `${lev} louder or softer`, q.len !== o.len && `length ${o.len} to ${q.len} beats`, q.name !== o.name && `renamed from "${cut(o.name || '')}"`].filter(Boolean);
    if (parts.length) out.push(`${who}: ${parts.join('; ')}`);
  }
  const lost = new Map(a.clips.map(c => [c.id, c]));
  for (const c of b.clips) {
    const o = lost.get(c.id), q = B.pats.get(c.p), who = `${B.tracks.get(q.track).name}, "${cut(q.name || '')}"`; lost.delete(c.id); if (o === c) continue;
    if (!o) { out.push(`${who}: new block at ${at(c.t)}${c.tr ? `, ${step(c.tr)}` : ''}`); continue; }
    const parts = [Math.abs(o.t - c.t) > EPS && `moved from ${at(o.t)} to ${at(c.t)}`, Math.abs(o.len - c.len) > EPS && `length ${o.len} to ${c.len} beats`, (o.tr || 0) !== (c.tr || 0) && step((c.tr || 0) - (o.tr || 0)), (o.g ?? 1) !== (c.g ?? 1) && `level ${Math.round((c.g ?? 1) / (o.g ?? 1) * 100)} %`, Boolean(o.mute) !== Boolean(c.mute) && (c.mute ? 'muted' : 'unmuted'), o.p !== c.p && 'has its own loop now'].filter(Boolean);
    if (parts.length) out.push(`${who} at ${at(o.t)}: ${parts.join('; ')}`);
  }
  for (const c of lost.values()) { const q = A.pats.get(c.p); out.push(`${A.tracks.get(q.track).name}, "${cut(q.name || '')}" at ${at(c.t)}: removed`); }
  return out;
}
export const step = n => { const r = round(Math.abs(n)), o = r / 12; return `${Number.isInteger(o) && o ? `${o} octave${o > 1 ? 's' : ''}` : `${r} semitone${r === 1 ? '' : 's'}`} ${n < 0 ? 'down' : 'up'}`; };
