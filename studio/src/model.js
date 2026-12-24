// The project being edited: undo history, and every edit as a pure function (project, ...) -> project.
// Projects are never changed in place; unchanged parts are shared between versions, so undo is cheap and `===` finds changes.
import { fitted, following, minded } from './loop/follow.js';
import { linesIn, linesOut, linesOver } from './mixer/lines.js';
import { tied } from './mixer/groups.js';
import { isPitched, runOf } from './compile.js';
import * as B from './bend.js';
import { barBeat, barOf, noteName, parseKey } from './theory.js';
import * as X from './times.js';
import { feelText } from './players/feel.js';

const EPS = 1e-4;
export const round = x => { const r = Math.round(x * 1e5) / 1e5; return r === 0 ? 0 : r; };
const mod = (a, n) => { const r = ((a % n) + n) % n; return n - r < EPS ? 0 : round(r); };
let serial = 0;
export const uid = kind => `${kind}-${Date.now().toString(36)}${(serial++).toString(36)}`;
const without = (o, ...keys) => { const c = { ...o }; for (const k of keys) delete c[k]; return c; };
const tidy = c => without(c, ...['tr', 'off', 'mute', 'g', 'w', 'cut', 'fa', 'fz', 'fi', 'fo'].filter(k => !c[k] && !(k === 'g' && c.g === 0)));

/** every note and section gets a number `i` that stays with it through edits (selection, change list) */
export const prepare = p => ({ ...p, sections: p.sections.some(s => s.i !== undefined) ? p.sections : p.sections.map((s, i) => ({ ...s, i })), patterns: p.patterns.map(q => q.notes.every(n => n.i !== undefined) ? q : { ...q, notes: q.notes.map((n, i) => ({ ...n, i })) }) });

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

/** Everybody hears of a change, also when one of them stumbles over it: the store that saves the song is among them. In Node, where the tests run, it stops at the first */
export function told(subs, what) { for (const fn of [...subs]) if (globalThis.reportError) try { fn(what); } catch (e) { reportError(e); } else fn(what); }
/** the engine has room for the channels of so many instruments */
export const MOST = 64;
export class Model {
  constructor() { this.subs = new Set(); this.past = []; this.future = []; this.depth = 0; }   // depth: how many undoable steps lead to this project
  /** start with a song; `current` is an edited version of it (from a save) */
  load(original, current) {
    this.original = prepare(original); this.project = current ? prepare(current) : this.original; this.past = []; this.future = []; this.depth = 0; this.last = null;
    this.tell({ kind: 'load' });
  }
  on(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  tell(change) { told(this.subs, change); }
  /**
   * One undoable step. `fn(project)` returns the next project (or the same one for "nothing changed").
   * Steps with the same `merge` key less than a second apart become one (sliders, arrow keys); long: however far apart (a recording). whole: another version takes the place of this one. quiet: a tool did it and says so itself. take: the number of the take (takes/) that this step is. outside: it brought work that was not done in this window, so Undo must not be the end of it (store.js).
   */
  edit(label, fn, { merge, long, whole, quiet, take, outside } = {}) {
    const prev = this.project, made = typeof fn === 'function' ? fn(prev) : fn;
    if (!made || made === prev) return false;
    const now = Date.now(), join = merge && this.last && this.last.merge === merge && (long || now - this.last.at < 1000), next = reaching(minded(prev, made), join && !whole && made.length === prev.length ? this.past.at(-1).project.length : made.length);
    if (!join) { this.past.push({ project: prev, label, ...(take ? { take } : {}), ...(outside ? { outside } : {}) }); this.depth++; if (this.past.length > 300) this.past.shift(); }
    this.future = []; this.project = next; this.last = { merge, at: now };
    this.tell({ kind: 'edit', label, prev, whole, quiet, take }); return true;
  }
  /** another version of the project from outside (a save made on another device): not an edit, nothing to undo */
  replace(project) { const prev = this.project; this.project = prepare(project); this.last = null; this.future = []; this.tell({ kind: 'replace', prev }); }
  /** something about the song that is no work on it (that it was saved as a file): kept, and no step to undo */
  note(patch) { const prev = this.project; this.project = { ...prev, ...patch }; this.tell({ kind: 'note', prev, quiet: true }); }
  /** the project with the steps that lead to it and on from it: versions that are open side by side have one each (takes/) */
  get line() { return { project: this.project, past: [...this.past], future: [...this.future], depth: this.depth }; }
  /** go on with another line of steps: no step itself. As the first thing after loading it only brings the steps back */
  swap({ project, past, future, depth = past.length }) { const prev = this.project; Object.assign(this, { project, past: [...past], future: [...future], depth, last: null }); if (prev !== project) this.tell({ kind: 'swap', prev, quiet: true }); }
  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }
  undo() { const s = this.past.pop(); if (!s) return null; this.depth--; this.future.push({ ...s, project: this.project }); const prev = this.project; this.project = s.project; this.last = null; this.tell({ kind: 'undo', label: s.label, prev, take: s.take, outside: s.outside }); return s.label; }
  redo() { const s = this.future.pop(); if (!s) return null; this.depth++; this.past.push({ ...s, project: this.project }); const prev = this.project; this.project = s.project; this.last = null; this.tell({ kind: 'redo', label: s.label, prev, take: s.take }); return s.label; }
  get changed() { return !same(this.original, this.project); }
}

// ---------------------------------------------------------------- song and tracks
export const setSong = (p, patch) => following({ ...(patch.bpm && patch.bpm !== p.bpm ? retimed(p, patch.bpm) : p), ...patch });
/** another tempo: a recording still lasts as many seconds, so its blocks cover more or fewer beats. Each begins at its beat; pieces that follow each other without a gap stay together */
function retimed(p, bpm) {
  const x = index(p), k = bpm / p.bpm, own = new Set(p.tracks.filter(t => t.kind === 'audio').map(t => t.id)), stays = new Set(p.patterns.filter(q => own.has(q.track) && q.notes.length && fitted(p, x.tracks.get(q.track), q)).map(q => q.id)), sped = l => l.map(la => ({ ...la, a: { ...la.a, rate: round((la.a.rate ?? 1) * k) } })); if (p.tracks.some(t => t.voices.some(v => v.loop))) p = { ...p, tracks: p.tracks.map(t => t.voices.some(v => v.loop) ? { ...t, voices: t.voices.map(v => v.loop ? { ...v, layers: sped(v.layers), ...(v.raw ? { raw: sped(v.raw) } : {}) } : v) } : t) }; if (!own.size) return p; const far = v => round(v * k), t = new Map();
  for (const id of own) { let was = null; for (const c of inOrder(x.lanes.get(id))) { if (stays.has(c.p)) { was = null; continue; } t.set(c.id, was && was.p === c.p && Math.abs(was.t + was.len - c.t) < 1e-3 ? round(t.get(was.id) + far(was.len)) : c.t); was = c; } }
  return { ...p, patterns: p.patterns.map(q => own.has(q.track) && !stays.has(q.id) ? { ...q, len: far(q.len), notes: q.notes.map(n => ({ ...n, t: far(n.t), l: far(n.l) })) } : q), clips: inOrder(p.clips.map(c => { if (!t.has(c.id)) return c; const n = { ...c, t: t.get(c.id), len: far(c.len) }; for (const f of ['off', 'fi', 'fo', 'fa', 'fz']) if (c[f]) n[f] = far(c[f]); if (c.tk) n.tk = { ...c.tk, at: c.tk.at.map(far) }; return X.resized(n, { ...c, t: n.t }); })) };
}
export const setTrack = (p, id, patch) => ({ ...p, tracks: p.tracks.map(t => t.id === id ? { ...t, ...patch } : t) });
/** colours by the part an instrument plays */
export const COLORS = { vocal: '#f2b134', backing: '#ef8354', lead: '#e86a92', chords: '#8f7ee7', keys: '#5aa9e6', bass: '#3fb68b', drums: '#d95d5d', perc: '#c98bdb', fx: '#7f8fa6', pad: '#6c8ae4' };
/** a new instrument {name, role, kind: 'notes' | 'drums' | 'audio', voices, rows?, fx?, color?, sound?, scale, samples}: scale and samples are what its voices need (sounds/index.js gives all of it). Returns [project, its id] */
// a sound that the song has already keeps its own length: with the rounded one of a kit its notes would end elsewhere
const withOwn = (own, more) => Object.fromEntries(Object.entries(more).map(([k, x]) => { const o = own[k]; if (!o || o.src !== x.src) return [k, x]; const add = (x.players || []).filter(n => !(o.players || []).includes(n)); return [k, add.length ? { ...o, players: [...o.players || [], ...add] } : o]; }));
export function addTrack(p, { scale = {}, samples = {}, id, ...t }) {
  const names = new Set(p.tracks.map(k => k.name)), taken = new Set([...p.tracks, ...p.groups || []].map(k => k.id)), base = String(id || t.name || 'track').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'track'; let own = base, name = t.name || 'New instrument', k = 2; while (taken.has(own)) own = `${base}-${k++}`; for (k = 2; names.has(name); k++) name = `${t.name} ${k}`;
  return [{ ...p, scale: { ...p.scale, ...scale }, samples: { ...p.samples, ...withOwn(p.samples, samples) }, tracks: [...p.tracks, { role: 'keys', kind: 'notes', fx: [], ...t, id: own, name, color: t.color || COLORS[t.role] || COLORS.keys }] }, own];
}
/** the song is `length` beats long, or longer when a block lies behind that: up to the end of its last bar, and the last section goes along */
export function reaching(p, length = p.length) {
  const end = p.clips.reduce((m, c) => Math.max(m, c.t + c.len), 0), to = end > length + 0.25 ? round(Math.ceil((end - 0.25) / p.bar) * p.bar) : length, last = p.sections.length - 1; if (Math.abs(to - p.length) < EPS) return p;
  return { ...p, length: to, sections: p.sections.map((s, i) => i === last && Math.abs(s.t + s.len - p.length) < EPS && to > s.t + EPS ? { ...s, len: round(to - s.t) } : s) };
}
/** a recording as a block at beat t, as loud as the file (1.4142: the player's own balance takes that off in the middle): {src: 'own:...' (blobs.js), dur: seconds, channels, name, t, track?: id of an audio track that is there, trackName?: what a new one is called, amp?: louder or softer than the file, more?: {off, len, g, ...} of the block}. Returns [project, track id, block id] */
export function addAudio(p, { src, dur, channels = 2, name = 'Recording', t = 0, track, role = 'vocal', trackName = name, amp = 1, more = {} }) {
  let key = src.replace(/\W/g, '_'); for (let i = 2; p.samples[key] && p.samples[key].src !== src; i++) key = `${src.replace(/\W/g, '_')}_${i}`; const player = channels > 1 ? 'stereo_player' : 'mono_player', voice = { len: 1, layers: [{ y: `*${key}`, m: 's', amp: round(1.4142 * amp), a: { attack: 0.004, sustain: 1, release: 0.008 }, p: player }] }, len = round(dur * p.bpm / 60), slides = ['amp_slide', 'pan_slide', 'lpf_min_slide', 'threshold_slide', 'slope_below_slide', 'slope_above_slide', 'clamp_time_slide', 'relax_time_slide', 'pre_amp_slide'];
  let q = { ...p, samples: { ...p.samples, [key]: p.samples[key] || { dur, players: [player], src } }, scale: { ...p.scale, [player]: p.scale[player] || slides } }, id = track; const old = id && index(p).tracks.get(id); if (!old) [q, id] = addTrack(q, { name: trackName, role, kind: 'audio', voices: [voice] });
  const now = index(q).tracks.get(id), x = old ? old.voices.findIndex(v => v.layers[0].y === voice.layers[0].y) : 0; if (x < 0) q = setTrack(q, id, { voices: [...now.voices, voice] }); const [r, pat] = addPattern(q, id, len, name), at = x < 0 ? now.voices.length : x, z = { ...r, patterns: r.patterns.map(k => k.id === pat ? { ...k, notes: [{ t: 0, n: 60, l: len, ...(at ? { x: at } : {}), i: 0 }] } : k) }; const [out, clip] = addClip(z, pat, t, more); return [reaching(out), id, clip];
}
/** every knob that follows an instrument, told anew: fn(movement) gives another one, or null to let the knob stand */
export function refollow(p, fn) {
  const one = o => { if (!Object.values(o?.moves || {}).some(m => m.of)) return o; const moves = Object.fromEntries(Object.entries(o.moves).map(([k, m]) => [k, m.of ? fn(m) : m]).filter(([, m]) => m)); return Object.keys(moves).length ? { ...o, moves } : without(o, 'moves'); }; return { ...p, tracks: p.tracks.map(one), ...(p.groups ? { groups: p.groups.map(one) } : {}), ...(p.mix ? { mix: one(p.mix) } : {}) };
}
/** an instrument with all its loops and blocks; what another one ducks for goes with it */
export function removeTrack(p, id) {
  const gone = new Set(p.patterns.filter(q => q.track === id).map(q => q.id)); p = refollow(p, m => m.of === id ? null : m); return tied({ ...X.drop(p, id), tracks: p.tracks.filter(t => t.id !== id).map(t => t.duck?.by === id ? without(t, 'duck') : t), patterns: p.patterns.filter(q => !gone.has(q.id)), clips: p.clips.filter(c => !gone.has(c.p)) });
}
/** is this the `week` of a song of one's own? */
export const isOwn = week => /^o[a-z0-9]{6,12}$/.test(week || '');
/** a song of one's own, still without instruments. week: 'o' and 6 to 12 letters or digits */
export function emptySong({ week = `o${Date.now().toString(36)}`, title = 'New song', genre = '', bpm = 120, key = 'C minor', bar = 4, meter = `4/4 (bar = ${bar} beats)`, bars = 8 } = {}) {
  return prepare({ format: 1, week, title, genre, bpm, key, meter, bar, length: bars * bar, src: week, sections: [{ name: 'Song', t: 0, len: bars * bar }], master: [], samples: {}, scale: {}, tracks: [], patterns: [], clips: [] });
}

// ---------------------------------------------------------------- clips: the blocks on the timeline
const ids = x => x instanceof Set ? x : new Set(Array.isArray(x) ? x : [x]);
const inOrder = clips => [...clips].sort((a, b) => a.t - b.t);
export function setClips(p, which, change) {
  const s = ids(which); let any = false;
  const clips = p.clips.map(c => { if (!s.has(c.id)) return c; const n = tidy(typeof change === 'function' ? change(c) : { ...c, ...change }); any = any || JSON.stringify(n) !== JSON.stringify(c); return n; });
  return any ? { ...p, clips } : p;
}
/** a block that leaves an effect that moves (a filter sweep) remembers in `w` how many beats into it it was: it sounds the same elsewhere */
export const keepRun = (p, c) => { if (c.w !== undefined) return c; const w = runOf(trackOf(p, c.id), c); return w > EPS ? { ...c, w: round(w) } : c; };
export function moveClips(p, which, dt) {
  const s = ids(which), own = p.clips.filter(c => s.has(c.id)); if (!own.length) return p; const d = Math.max(dt, -Math.min(...own.map(c => c.t)));
  return Math.abs(d) < EPS ? p : { ...p, clips: inOrder(p.clips.map(c => s.has(c.id) ? { ...keepRun(p, c), t: round(c.t + d) } : c)) };
}
export const removeClips = (p, which) => { const s = ids(which); return { ...p, clips: p.clips.filter(c => !s.has(c.id)) }; };
/** pitch shifts of blocks and instruments stay within four octaves */
export const shift = (tr, d) => Math.min(Math.max((tr || 0) + d, -48), 48);
export const transposeClips = (p, which, semitones) => setClips(p, which, c => ({ ...c, tr: shift(c.tr, semitones) }));
const later = (c, d) => c.w === undefined ? {} : { w: Math.max(round(c.w + d), 0) };
/** Fades of a block, in beats: `fi` in, `fo` out. A cut inside a fade leaves each piece its part of the same slope: `fa` of the fade in lie before the block, `fz` of the fade out behind it */
export const faded = c => { if (!c.fi && !c.fo) return c; const o = { ...c }; if (!((c.fi || 0) - (c.fa || 0) > EPS)) o.fi = o.fa = 0; if (!((c.fo || 0) - (c.fz || 0) > EPS)) o.fo = o.fz = 0; for (const k of ['fi', 'fo', 'fa', 'fz']) if (o[k]) o[k] = round(o[k]); return tidy(o); };
/** how loud a block is x beats after its start because of its fades, 0..1 */
export const fadeAt = (c, x) => { const k = v => Math.min(Math.max(v, 0), 1); return Math.min(c.fi ? k((x + (c.fa || 0)) / c.fi) : 1, c.fo ? k((c.len - x + (c.fz || 0)) / c.fo) : 1); };
/** what is seen of a fade in this block */
export const fadeIn = c => Math.max(Math.min((c.fi || 0) - (c.fa || 0), c.len), 0), fadeOut = c => Math.max(Math.min((c.fo || 0) - (c.fz || 0), c.len), 0);
/** do the fades of b go on where those of a, the block before it, end? */
export const joined = (a, b) => { const near = (x, y) => Math.abs((x || 0) - (y || 0)) < 2e-3, i = (a.fi || 0) - (a.fa || 0) - a.len, o = (b.fo || 0) - (b.fz || 0) - b.len; return (i > 2e-3 ? near(a.fi, b.fi) && near(b.fa, (a.fa || 0) + a.len) : !b.fi) && (o > 2e-3 ? near(a.fo, b.fo) && near(a.fz, (b.fz || 0) + b.len) : !a.fo); };
/** the recordings a song plays: Map src -> name in p.samples */
export function used(p) { const x = index(p), out = new Map(); for (const c of p.clips) { const q = x.pats.get(c.p), t = q && x.tracks.get(q.track); if (t?.kind === 'audio') for (const n of new Set(q.notes.map(m => m.x || 0))) for (const la of t.voices[n]?.layers || []) { const s = la.y[0] === '*' && p.samples[la.y.slice(1)]; if (s?.src?.startsWith('own:')) out.set(s.src, la.y.slice(1)); } } return out; }
/** the sounds of the person's own in its instruments, played yet or not: a kit goes along to other songs and devices as a whole */
export const heldFiles = p => new Set(p.tracks.flatMap(t => t.voices.flatMap(v => v.layers.map(la => la.y[0] === '*' && p.samples[la.y.slice(1)]?.src).filter(s => s && s.startsWith('own:')))));
export function ownFiles(p) { const out = new Map(), add = la => { if (la.y[0] !== '*') return; const k = la.y.slice(1), src = p.samples[k]?.src; if (src?.startsWith('own:')) out.set(k, src); }; if (!p.clips) { for (const k in p.samples) add({ y: `*${k}` }); return out; } const x = index(p); for (const id of new Set(p.clips.map(c => c.p))) { const q = x.pats.get(id), t = q && x.tracks.get(q.track); if (t) for (const n of new Set(q.notes.map(m => m.x || 0))) t.voices[n]?.layers.forEach(add); } return out; }
/** another sound file for a recording: under a name of its own, so that the first one keeps its name */
export function swapSound(p, src, to, dur) { const name = used(p).get(src); if (!p.samples[name]) return p; const { of: _, ...old } = p.samples[name]; let key = to.replace(/\W/g, '_'); for (let i = 2; p.samples[key] && p.samples[key].src !== to; i++) key = `${to.replace(/\W/g, '_')}_${i}`; return { ...p, samples: { ...p.samples, [key]: { ...old, src: to, dur } }, tracks: p.tracks.map(t => t.kind === 'audio' && t.voices.some(v => v.layers[0].y === `*${name}`) ? { ...t, voices: t.voices.map(v => ({ ...v, layers: v.layers.map(l => l.y === `*${name}` ? { ...l, y: `*${key}` } : l) })) } : t) }; }
/** recordings that others were made from: they stay with the song */
export const roots = p => new Set(Object.values(p.samples).filter(s => s.of?.src).map(s => s.of.src));
/** the song without its recordings, for files that can only hold notes */
export const notesOnly = p => { const own = new Set(p.tracks.filter(t => t.kind === 'audio').map(t => t.id)); if (!own.size) return p; const pats = new Set(p.patterns.filter(q => own.has(q.track)).map(q => q.id)); return { ...p, tracks: p.tracks.filter(t => !own.has(t.id)), patterns: p.patterns.filter(q => !pats.has(q.id)), clips: p.clips.filter(c => !pats.has(c.p)) }; };
/** fade in ('fi') or out ('fo') over so many beats; the other fade gives way */
export const fadeClips = (p, which, side, beats) => setClips(p, which, c => { const seen = side === 'fi' ? fadeIn(c) : fadeOut(c), v = round(Math.min(Math.max(typeof beats === 'function' ? beats(seen, c) : beats, 0), c.len)), other = side === 'fi' ? 'fo' : 'fi', rest = side === 'fi' ? fadeOut(c) : fadeIn(c), room = c.len - v; return faded({ ...c, [side]: v, [side === 'fi' ? 'fa' : 'fz']: 0, ...(rest > room + EPS ? { [other]: room, [other === 'fi' ? 'fa' : 'fz']: 0 } : {}) }); });
/** a recording's block plays another take. tk: {k: which one, at: where in the sound each begins}; a piece of a block goes to the same place in the other take */
export const chooseTake = (p, which, k) => setClips(p, which, c => { const at = c.tk?.at; if (!at || at[k] === undefined || k === c.tk.k) return c; const len = patternOf(p, c.id).len, off = Math.min(Math.max((c.off || 0) + at[k] - at[c.tk.k], 0), len - 0.05); return faded({ ...c, off: round(off), len: round(Math.min(c.len, len - off)), tk: { ...c.tk, k } }); });
/** the pieces that show one recording of several takes in its place, in order: {ids, from, to: the part that was repeated, at, k: takes by piece}; null for anything else. A piece that was moved elsewhere is another one */
export function takesOf(p, id) {
  const zero = c => c.t - (c.off || 0) + c.tk.at[c.tk.k], me = index(p).clips.get(id); if (!me?.tk) return null; const from = round(zero(me)), { at } = me.tk, own = p.clips.filter(c => c.p === me.p && c.tk && c.tk.at.length === at.length && Math.abs(zero(c) - from) < 2e-3).sort((a, b) => a.t - b.t);
  return { ids: own.map(c => c.id), from, to: round(from + (at.length > 1 ? at[1] - at[0] : patternOf(p, id).len - at[0])), at, k: own.map(c => c.tk.k) };
}
/** between beats a and b this recording plays take k, as far as that one was sung; pieces that go on in the same take become one again */
export function takeFor(p, id, a, b, k) {
  const g = takesOf(p, id); if (!g || g.at[k] === undefined) return p; b = Math.min(b, round(g.from + patternOf(p, id).len - g.at[k])); if (b - a < 0.05) return p; let q = p; for (const at of [a, b]) q = splitClips(q, takesOf(q, id).ids, at)[0];
  const x = index(q).clips; q = chooseTake(q, takesOf(q, id).ids.filter(i => { const c = x.get(i); return c.t > a - EPS && c.t + c.len < b + EPS; }), k); let last = null; const gone = new Set(), now = new Map(), feel = c => JSON.stringify([c.tk.k, c.g ?? 1, c.tr || 0, Boolean(c.mute), c.bus || 0]);
  for (const i of takesOf(q, id).ids) { const c = index(q).clips.get(i); if (last && Math.abs(last.t + last.len - c.t) < 2e-3 && Math.abs((last.off || 0) + last.len - (c.off || 0)) < 2e-3 && feel(last) === feel(c) && joined(last, c)) { last = X.dress(tidy({ ...last, len: round(c.t + c.len - last.t), fo: c.fo || 0, fz: c.fz || 0 }), X.joined(last.e, c.e, last.len)); now.set(last.id, last); gone.add(i); } else last = c; }
  return { ...q, clips: q.clips.filter(c => !gone.has(c.id)).map(c => now.get(c.id) || c) };
}
/** a recording's blocks on another row for recordings, or on a new one (track null, name). Returns [project, track id] */
export function rowClips(p, which, track, name) {
  const s = ids(which), x = index(p), own = [...s].map(i => x.clips.get(i)).filter(c => c && trackOf(p, c.id).kind === 'audio'); if (!own.length) return [p, track]; let q = p, to = track; const made = new Map();
  for (const c of own) { const a = x.pats.get(c.p), from = x.tracks.get(a.track); if (a.track === to || made.has(a.id)) continue; const v = from.voices[a.notes[0]?.x || 0]; if (!to) [q, to] = addTrack(q, { name: name || from.name, role: from.role, kind: 'audio', voices: [v] }); let t = index(q).tracks.get(to), k = t.voices.findIndex(o => o.layers[0].y === v.layers[0].y); if (k < 0) { k = t.voices.length; q = setTrack(q, to, { voices: [...t.voices, v] }); } const id = uid('p'); made.set(a.id, id); q = { ...q, patterns: [...q.patterns, { ...a, id, track: to, notes: a.notes.map(n => k ? { ...n, x: k } : without(n, 'x')) }] }; }
  return [made.size ? { ...q, clips: q.clips.map(c => s.has(c.id) && made.has(c.p) ? { ...without(c, 'bus'), p: made.get(c.p) } : c) } : q, to];
}
/** drag an edge: 'r' sets where the block ends (longer than its loop = the loop repeats), 'l' trims or extends its start */
export { fitted as goesRound };
export function resizeClip(p, id, edge, beat, min = 0.25) {
  const len = (index(p).pats.get(index(p).clips.get(id)?.p) || {}).len || 1;
  const sound = trackOf(p, id)?.kind === 'audio', goesRound = sound && fitted(p, trackOf(p, id), patternOf(p, id)), least = sound ? Math.min(min, 0.05) : min;   // a recording does not start again: its block ends where the sound does. A loop that is fitted goes round
  return setClips(p, id, c => {
    if (edge === 'r') { const l = round(Math.max(sound && !goesRound ? Math.min(beat - c.t, len - (c.off || 0)) : beat - c.t, least)); return X.resized(faded({ ...c, len: l, ...(c.fz ? { fz: Math.max(c.fz - (l - c.len), 0) } : {}) }), c); }   // the rest of a fade that was cut stays where it is in the sound; a whole one goes with the edge
    const t = round(Math.max(Math.min(beat, c.t + c.len - least), 0, sound ? c.t - (c.off || 0) : 0)), d = t - c.t; if (sound) return X.resized(faded({ ...c, t, len: round(c.len - d), off: round((c.off || 0) + d), ...(c.fa ? { fa: Math.max(c.fa + d, 0) } : {}), ...later(c, d) }), c); return X.resized(faded({ ...c, t, len: round(c.len - d), off: mod((c.off || 0) + d, len), ...(c.fa ? { fa: Math.max(c.fa + d, 0) } : {}), ...later(c, d) }), c);
  });
}
/** copies shifted by dt; returns [project, ids of the copies] */
export function duplicateClips(p, which, dt) {
  const s = ids(which), copies = p.clips.filter(c => s.has(c.id)).map(c => ({ ...without(keepRun(p, c), 'cut'), id: uid('c'), t: round(Math.max(c.t + dt, 0)) }));
  return [{ ...p, clips: inOrder([...p.clips, ...copies]) }, copies.map(c => c.id)];
}
/** The distance at which copies of a selection follow it: whole bars, so that they have the same place in the bar. Less than a bar comes right behind itself, a recording of any length at the next beat */
export function spanOf(p, which) {
  const s = ids(which), cs = p.clips.filter(c => s.has(c.id)), a = Math.min(...cs.map(c => c.t)), b = Math.max(...cs.map(c => c.t + c.len));
  if (b - a < p.bar - EPS) return Math.abs((b - a) * 4 - Math.round((b - a) * 4)) < EPS ? round(b - a) : Math.max(Math.ceil(b - a - EPS), 1); return Math.ceil((b - a) / p.bar - EPS) * p.bar;
}
export function splitClips(p, which, beat, name = () => uid('c')) {
  const s = ids(which), made = [], clips = [];
  for (const c of p.clips) {
    if (!s.has(c.id) || beat <= c.t + EPS || beat >= c.t + c.len - EPS) { clips.push(c); continue; }
    const d = beat - c.t, [e0, e1] = X.halves(c.e, d), right = tidy({ ...c, id: name(c, d), t: round(beat), len: round(c.len - d), off: mod((c.off || 0) + d, index(p).pats.get(c.p).len), ...later(c, d) });
    clips.push(X.dress(tidy(faded({ ...c, len: round(d), fz: (c.fz || 0) + c.len - d })), e0), X.dress(tidy(faded({ ...right, fa: (c.fa || 0) + d })), e1)); made.push(right.id);
  }
  return [made.length ? { ...p, clips: inOrder(clips) } : p, made];
}
/** the blocks that lie, wholly or partly, under these ones: same instrument, same time */
export function beneath(p, which) {
  const s = ids(which), own = new Map(), x = index(p); for (const c of p.clips) if (s.has(c.id) && !c.mute) { const t = x.pats.get(c.p).track; if (!own.has(t)) own.set(t, []); own.get(t).push(c); }
  return [...own].flatMap(([t, cs]) => x.lanes.get(t).filter(c => !s.has(c.id) && !c.mute && cs.some(k => k.t < c.t + c.len - EPS && c.t < k.t + k.len - EPS)));
}
/** take away what lies under these blocks, as far as it is covered */
export function clearBeneath(p, which) {
  const s = ids(which); let q = p;
  for (const c of p.clips) if (s.has(c.id) && !c.mute) for (const at of [c.t, c.t + c.len]) q = splitClips(q, beneath(q, c.id).filter(k => !s.has(k.id)).map(k => k.id), at)[0];
  return removeClips(q, beneath(q, s).map(c => c.id));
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
/** a loop as it was in an earlier project, in all places that still play it */
export function restoreLoop(p, id, before) {
  const was = index(before).pats.get(id), now = index(p).pats.get(id), old = index(before).clips; if (!was || !now || was === now) return p;
  return { ...p, patterns: p.patterns.map(q => q.id === id ? was : q), clips: p.clips.map(c => { const o = c.p === id && was.len !== now.len && Math.abs(c.len - now.len) < EPS && old.get(c.id); return o && o.p === id ? { ...c, len: o.len } : c; }) };
}
export function freeName(p, track, name) {
  const base = (name || 'Loop').replace(/ \(\d+\)$/, ''), used = new Set(p.patterns.filter(q => q.track === track).map(q => q.name));
  for (let k = 2; ; k++) if (!used.has(`${base} (${k})`)) return `${base} (${k})`;
}
/** the melody of a loop and its words, without its sounds: two loops with the same tune differ at most in the instrument */
const tune = q => JSON.stringify([q.len, [...q.notes].sort((a, b) => a.i - b.i).map(n => [n.i, n.t, n.n, n.l, n.v ?? 1, n.w || '', n.br || 0, n.sp || 0, n.s || 0, n.p || 0, n.h || 0])]);
/**
 * Play these blocks with another track's instrument (melodic tracks only): each gets a copy of its loop on that track.
 * A block remembers in `h` where it comes from: {p: loop, bus: its effects, w}. Back on that instrument it sounds as it did, changes to its notes included.
 */
export function retrackClips(p, which, track) {
  const x = index(p), to = x.tracks.get(track), s = ids(which), made = new Map(), patterns = [...p.patterns]; if (!to || to.kind !== 'notes') return p;
  const usual = commonVoice(p, track), left = new Set(); let any = false;
  const clips = p.clips.map(c => {
    const q = x.pats.get(c.p); if (!s.has(c.id) || q.track === track || x.tracks.get(q.track).kind !== 'notes') return c;
    any = true; if (c.h) left.add(q.id); const w = keepRun(p, c).w, h = c.h || { p: q.id, ...(c.bus ? { bus: c.bus } : {}), ...(w ? { w } : {}) }, home = x.pats.get(h.p), back = home?.track === track && (h.bus || []).every(u => u < to.fx.length);
    if (back && tune(q) === tune(home)) return tidy({ ...without(c, 'h', 'w', 'bus'), p: h.p, ...(h.bus ? { bus: h.bus } : {}), w: h.w });
    const key = `${q.id} ${back}`, bus = back ? h.bus : defaultBus(p, track, c.t)?.slice(0, 1);
    if (!made.has(key)) {
      const was = new Map(back ? home.notes.map(m => [m.i, m]) : []), voice = m => { const o = was.get(m.i); return o ? { ...(o.x ? { x: o.x } : {}), ...(o.b ? { b: o.b } : {}) } : usual ? { x: usual } : {}; };
      const n = { ...q, id: uid('p'), track, name: freeName({ ...p, patterns }, track, q.name).replace(/ \(2\)$/, ''), notes: q.notes.map(m => ({ ...without(m, 'x', 'b'), ...voice(m) })) }; made.set(key, n.id); patterns.push(n);
    }
    return tidy({ ...without(c, 'h', 'w', 'bus'), p: made.get(key), ...(bus ? { bus } : {}), ...(back ? { w: h.w } : { h }) });
  });
  const used = new Set(clips.map(c => c.p)); return any ? { ...p, patterns: patterns.filter(q => !left.has(q.id) || used.has(q.id)), clips } : p;   // a loop made for the instrument that was only tried goes with it
}
/** effect routing of the block nearest in time on that track */
export function defaultBus(p, track, t) {
  let best = null, d = Infinity;
  for (const c of index(p).lanes.get(track) || []) if (Math.abs(c.t - t) < d) { d = Math.abs(c.t - t); best = c; }
  const { fx } = index(p).tracks.get(track); return best ? best.bus : fx.length ? [fx.every((u, i) => (u.up ?? -1) === i - 1) ? fx.length - 1 : 0] : undefined;
}
function commonVoice(p, track, row) {
  const n = new Map(), voices = index(p).tracks.get(track).voices;
  for (const q of p.patterns) if (q.track === track) for (const m of q.notes) { const x = m.x || 0; if (row === undefined || (voices[x].row ?? 0) === row) n.set(x, (n.get(x) || 0) + 1); }
  let best = row === undefined ? 0 : voices.findIndex(v => (v.row ?? 0) === row), c = -1; for (const [x, k] of n) if (k > c) { c = k; best = x; }
  return best;
}

// ---------------------------------------------------------------- loops (patterns) and their notes
export function addPattern(p, track, len, name) {
  const q = { id: uid('p'), track, name: name || freeName(p, track, 'New loop').replace(/ \(2\)$/, ''), len, notes: [] };
  return [{ ...p, patterns: [...p.patterns, q] }, q.id];
}
export const setPattern = (p, id, patch) => ({ ...p, patterns: p.patterns.map(q => q.id === id ? { ...q, ...patch } : q) });
/** a longer or shorter loop; blocks that show exactly one round of it follow. `before`: the project when the loop was opened. A block that repeated the loop then goes on for its own length, so there and back again changes nothing */
export function setPatternLength(p, id, len, before = p) {
  const old = index(p).pats.get(id).len, l = round(Math.max(len, 0.25)), was = index(before), first = was.pats.get(id)?.len ?? old, near = (a, b) => Math.abs(a - b) < EPS;
  const one = c => { const o = was.clips.get(c.id); return near(c.len, old) && !c.off && (!o || o.p !== id || near(o.len, first)); };
  const grow = c => { const n = { ...c, len: l }, o = was.clips.get(c.id); if (!c.e && !o?.e) return n; const from = o && o.p === id && near(o.len, first) && JSON.stringify(X.resized({ ...c, len: c.len }, { ...o, t: c.t }).e) === JSON.stringify(c.e) ? { ...o, t: c.t } : c; return near(l, from.len) ? X.dress(n, from.e) : X.resized(n, from); };   // its time effects go along
  return l === old ? p : { ...setPattern(p, id, { len: l }), clips: p.clips.map(c => c.p === id && one(c) ? grow(c) : c) };
}
const byTime = notes => [...notes].sort((a, b) => a.t - b.t || a.n - b.n);
export const setNotes = (p, id, notes) => setPattern(p, id, { notes: byTime(notes) });
const nextId = q => q.notes.reduce((m, n) => Math.max(m, n.i), -1) + 1;
export const rowOf = (track, note) => track.voices[note.x || 0]?.row ?? 0;
/** can this note be tuned? Pure noise (a shaker, a riser) has no pitch */
export const tunable = (track, note) => track.voices[note.x || 0].layers.some(la => la.y[0] === '*' || isPitched(la));
/** pitches notes can have. Drum hits are measured from 60 (as composed), one hit can consist of several far apart: all of them have to be able to move */
const pitches = (p, id) => index(p).tracks.get(index(p).pats.get(id).track).kind === 'drums' ? [-36, 180] : [12, 115];
function edits(p, id, which, fn) {
  const s = ids(which), q = index(p).pats.get(id); let any = false;
  const notes = q.notes.map(n => { if (!s.has(n.i)) return n; const m = fn(n); if (m !== n) any = true; return m; });
  return any ? setNotes(p, id, notes) : p;
}
/** how far these notes may move: [left, right] in beats. Notes behind the end of a shortened loop follow the others, or come back into it */
export function room(q, notes) {
  const inside = notes.filter(n => n.t < q.len - EPS), last = Math.max(...(inside.length ? inside : notes).map(n => n.t)), right = q.len - 0.02 - last;
  return [-Math.min(...notes.map(n => n.t)), inside.length ? Math.max(right, 0) : right];
}
/** move notes by dt beats and dn semitones, never out of the loop */
export function moveNotes(p, id, which, dt, dn) {
  const q = index(p).pats.get(id), s = ids(which), own = q.notes.filter(n => s.has(n.i)); if (!own.length) return p;
  const [left, right] = room(q, own), [lo, hi] = pitches(p, id), d = Math.max(Math.min(dt, right), left), up = Math.min(Math.max(dn, Math.min(lo - Math.min(...own.map(n => n.n)), 0)), Math.max(hi - Math.max(...own.map(n => n.n)), 0));
  return Math.abs(d) < EPS && !up ? p : edits(p, id, s, n => ({ ...n, t: round(n.t + d), n: round(n.n + up) }));
}
/** each note to its own new pitch (moves that stay in the key) */
export const pitchNotes = (p, id, which, fn) => { const [lo, hi] = pitches(p, id); return edits(p, id, which, n => { const m = Math.min(Math.max(round(fn(n.n)), Math.min(lo, n.n)), Math.max(hi, n.n)); return m === n.n ? n : { ...n, n: m }; }); };
/** drum hits to another row: they take that row's sound. Several stop together at the edge, as when they are pulled */
export function rowNotes(p, id, which, rows) {
  const q = index(p).pats.get(id), track = index(p).tracks.get(q.track), own = q.notes.filter(m => ids(which).has(m.i)), at = own.map(n => rowOf(track, n)); if (!own.length) return p;
  const by = Math.max(Math.min(rows, track.rows.length - 1 - Math.max(...at)), -Math.min(...at)); if (!by) return p; let out = p;
  for (const n of own) {
    const row = rowOf(track, n) + by, [next, like] = sound(out, id, { row }); out = edits(next, id, n.i, m => ({ ...without(m, 'x', 'b', 'l', 'n'), ...like }));
  }
  return out;
}
const { bent } = B;
export const resizeNotes = (p, id, which, dl, min = 0.05) => edits(p, id, which, n => { const l = round(Math.max(n.l + dl, min)); return l === n.l ? n : bent({ ...n, l }, B.refit(n.s, n.l, l)); });
/** the pitch line of notes (bend.js): fn(line or undefined, note) -> the new line, or nothing for a straight note. A note without a line of its own starts from the one its sound was composed with */
export function bendNotes(p, id, which, fn) {
  const voices = index(p).tracks.get(index(p).pats.get(id).track).voices;
  return edits(p, id, which, n => { const s = B.tidy(fn(B.lineOf(voices[n.x || 0], n) || undefined, n), n.l) || (B.composed(voices[n.x || 0]) ? { p: [[0, 0]] } : undefined); return JSON.stringify(s) === JSON.stringify(n.s) ? n : bent(n, s); });
}
/** what comes after a note, for a slide into it: the nearest note that begins later, in chords the one at the same place from below. null: there is none */
export function nextNote(q, n) {
  const later = q.notes.filter(m => m.t > n.t + 0.03), t = later.length ? Math.min(...later.map(m => m.t)) : null; if (t === null) return null; const row = later.filter(m => m.t < t + 0.03).sort((a, b) => a.n - b.n), own = q.notes.filter(m => Math.abs(m.t - n.t) < 0.03).sort((a, b) => a.n - b.n);
  return row[Math.min(own.findIndex(m => m.i === n.i), row.length - 1)] || null;
}
/** the end of every note slides to where the next one begins */
export const slideNotes = (p, id, which, { take, curve } = {}) => { const q = index(p).pats.get(id); return bendNotes(p, id, which, (s, n) => { const m = nextNote(q, n); return m && Math.abs(m.n - n.n) > 0.01 ? B.SHAPES.end(s, n.l, { by: m.n - n.n, take, curve }) : s; }); };
/** notes that follow each other become one that glides through their pitches and is struck once, as a gliding 808 is played. Returns [project, number of the note] */
export function joinNotes(p, id, which, { take } = {}) {
  const q = index(p).pats.get(id), s = ids(which), own = byTime(q.notes.filter(n => s.has(n.i))), [a, ...more] = own; if (!more.length || more.some((n, k) => n.t < own[k].t + 0.03)) return [p, null];
  const len = round(Math.max(...own.map(n => n.t + n.l)) - a.t), pts = [];
  own.forEach((n, k) => {   // each note keeps its own line up to where the slide into the next one begins
    const at = n.t - a.t, up = n.n - a.n, next = own[k + 1], gap = next ? next.t - n.t : Infinity, till = next ? gap - Math.min(take ?? 0.25, gap * 0.75) : Infinity, line = t => up + B.line(n.s, t);
    pts.push([at, line(0)]); for (const [t, y, c] of n.s?.p || []) if (t > 0.01 && t < till - 0.01) pts.push([at + t, up + y, ...(c === undefined ? [] : [c])]); if (next) pts.push([at + till, line(till)]);
  });
  const w = own.find(n => n.s?.v), v = w && [w.s.v[0] + w.t - a.t, ...w.s.v.slice(1)], line = B.tidy({ p: pts, ...(v ? { v } : {}) }, len), sung = own.filter(n => n.w).reduce((s, n) => s ? s.endsWith('-') ? s.slice(0, -1) + n.w : `${s} ${n.w}` : n.w, ''); if ((line?.p?.length || 0) >= B.MOST) return [p, null];
  const one = bent({ ...a, l: len, ...(sung ? { w: sung } : {}) }, line), gone = new Set(more.map(n => n.i)); return [setNotes(p, id, q.notes.filter(n => !gone.has(n.i)).map(n => n.i === a.i ? one : n)), a.i];
}
export const velocity = (p, id, which, v) => edits(p, id, which, n => { const x = round(Math.min(Math.max(typeof v === 'function' ? v(n.v ?? 1, n) : v, 0.02), 2)); return x === (n.v ?? 1) ? n : { ...n, v: x }; });
/** where in the room a note stands, on top of the place of its sound: -1 left, 1 right; v may be a function (side now, note) */
export const sideNotes = (p, id, which, v) => edits(p, id, which, n => { const { p: was = 0, ...rest } = n, x = round(Math.min(Math.max(typeof v === 'function' ? v(was, n) : v, -1), 1)); return x === was ? n : x ? { ...rest, p: x } : rest; });
/** the layers of a sound, moved to the side of a note */
export const aside = (layers, by) => by ? layers.map(la => { const to = a => ({ ...a, pan: round(Math.min(Math.max((a.pan || 0) + by, -1), 1)) }); return { ...la, a: to(la.a), ...(la.c ? { c: la.c.map(c => c.a.pan === undefined ? c : { ...c, a: to(c.a) }) } : {}) }; }) : layers;
/** the same song for what knows sounds but no sides of single notes: such a note plays a sound of its own that stands there */
export function sided(p) {
  if (!p.patterns.some(q => q.notes.some(n => n.p))) return p; const voices = new Map(p.tracks.map(t => [t.id, [...t.voices]])), made = new Map();
  const patterns = p.patterns.map(q => q.notes.some(n => n.p) ? { ...q, notes: q.notes.map(n => { if (!n.p) return n; const { p: by, ...rest } = n, own = voices.get(q.track), key = `${q.track} ${n.x || 0} ${by}`; if (!made.has(key)) made.set(key, own.push({ ...own[n.x || 0], layers: aside(own[n.x || 0].layers, by) }) - 1); return { ...rest, x: made.get(key) }; }) } : q);
  return { ...p, patterns, tracks: p.tracks.map(t => ({ ...t, voices: voices.get(t.id) })) };
}
/** where a sung line loses its first note, it begins with the next one that is left of it: else it would run on from the line before */
export const removeNotes = (p, id, which) => {
  const s = ids(which), l = [...index(p).pats.get(id).notes].sort((a, b) => a.t - b.t), first = new Map(); l.forEach((n, k) => { if (!n.br || !s.has(n.i)) return; const next = l.slice(k + 1).find(m => m.br || !s.has(m.i)); if (next && !next.br) first.set(next.i, n.br); });
  return setNotes(p, id, index(p).pats.get(id).notes.filter(n => !s.has(n.i)).map(n => first.has(n.i) ? { ...n, br: first.get(n.i) } : n));
};
/** which sound, effect slot and length a new note gets: like its nearest neighbour, or like the other hits of its row */
function sound(p, id, { t = 0, n = 60, row }) {
  const q = index(p).pats.get(id), track = index(p).tracks.get(q.track); let like = null, unit = -1, host = null;
  if (row !== undefined) {
    const same = m => rowOf(track, m) === row, spot = qq => qq.notes.find(same);
    host = q.notes.some(same) ? q : p.patterns.find(qq => qq.track === track.id && spot(qq)); const x = commonVoice(p, track.id, row); if (x < 0) throw Object.assign(new Error(`“${track.rows[row]}” in ${track.name} has no sound yet. Choose one for it first`), { tell: true });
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
/** new note {t, n, l?, v?, p?} or drum hit {t, row, v?, p?, up?: semitones above its own pitch}; returns [project, note number] */
export function addNote(p, id, note) {
  const [next, like] = sound(p, id, note), q = index(next).pats.get(id), i = nextId(q);
  const m = { ...like, t: round(Math.max(note.t, 0)), n: note.row !== undefined ? like.n : round(note.n), l: round(note.l ?? like.l), i }; if (note.v !== undefined && note.v !== 1) m.v = round(note.v); if (note.p) m.p = round(note.p); if (note.up) m.n = round(m.n + note.up); if (note.h) m.h = note.h;
  return [setNotes(next, id, [...q.notes, m]), i];
}
/** copies of notes, shifted; returns [project, numbers of the copies] */
export function duplicateNotes(p, id, which, dt, dn = 0) {
  const s = ids(which), q = index(p).pats.get(id); let i = nextId(q);
  const copies = q.notes.filter(n => s.has(n.i)).map(n => ({ ...without(n, 'w'), i: i++, t: round(n.t + dt), n: round(n.n + dn) })).filter(n => n.t > -EPS && n.t < q.len - EPS);
  return [setNotes(p, id, [...q.notes, ...copies]), copies.map(n => n.i)];
}
/** the loop, long enough for a note that begins at `beat`: by whole bars, a loop shorter than a bar by its own length */
export function roomFor(p, id, beat, before = p) {
  const { len } = index(p).pats.get(id), unit = Math.min(len, p.bar); return beat < len - EPS ? p : setPatternLength(p, id, round((Math.floor(beat / unit + 1e-6) + 1) * unit), before);
}
/** Notes once more behind themselves. A bar or more, or the whole loop, comes back at the next bar line; less than a bar right behind itself, on the grid. The loop grows for them. Returns [project, numbers of the copies] */
export function doubleNotes(p, id, which, { grid = 0.25, before } = {}) {
  const s = ids(which), q = index(p).pats.get(id), own = q.notes.filter(n => s.has(n.i)); if (!own.length) return [p, []];
  const { bar } = p, first = Math.min(...own.map(n => n.t)), last = Math.max(...own.map(n => n.t)), end = f => Math.max(...own.map(n => Math.min(n.t + f(n), q.len))), all = own.length === q.notes.length; let dt;
  if (all || end(n => n.l) - first > bar - EPS) { dt = (Math.max(Math.ceil((end(n => n.l) - 0.5) / bar - EPS), Math.floor(last / bar + 1e-6) + 1) - Math.floor((first + 0.1) / bar)) * bar; if (all) dt = Math.min(dt, q.len); }   // a last note that rings a little over the bar line does not cost a bar
  else {   // short hits last until the next one would come: four kicks on the beat are a bar, not three beats and a sixteenth
    const starts = [...new Set(own.map(n => n.t))].sort((a, b) => a - b), gap = starts.length > 1 ? starts.at(-1) - starts.at(-2) : 0; dt = Math.max(Math.ceil((Math.max(end(n => Math.min(n.l, grid * 4)), last + gap) - first) / grid - EPS) * grid, grid); if (dt > bar / 2 + EPS) dt = Math.ceil(dt - EPS);
  }
  const [r, made] = duplicateNotes(roomFor(p, id, last + dt, before), id, s, dt), was = new Map(q.notes.map(n => [`${round(n.t)} ${n.n} ${n.x || 0}`, n.i])), twice = new Set(), now = new Map(index(r).pats.get(id).notes.map(n => [n.i, n]));
  const at = made.map(i => { const n = now.get(i), there = was.get(`${n.t} ${n.n} ${n.x || 0}`); if (there === undefined) return i; twice.add(i); return there; }); if (twice.size === made.length) return [p, at]; return [twice.size ? removeNotes(r, id, twice) : r, at];
}
/** does this block play only a part of its loop, or begin inside it? */
export const cutShort = (p, id) => { const c = index(p).clips.get(id); return Boolean(c && (c.off || c.len < index(p).pats.get(c.p).len - EPS)); };
/** What such a block plays, as a loop of its own that begins where the block begins; the other places of the loop stay as they are. The notes keep their numbers. Returns [project, loop, by how much its notes stand earlier now] */
export function playedAlone(p, id) {
  const c = index(p).clips.get(id), q = index(p).pats.get(c.p), off = c.off || 0, len = round(Math.min(c.len, q.len)), at = n => round(mod(n.t - off, q.len)), own = { ...q, id: uid('p'), name: freeName(p, q.track, q.name), len, notes: byTime(q.notes.map(n => ({ ...n, t: at(n) })).filter(n => n.t < len - EPS)) };
  return [{ ...p, patterns: [...p.patterns, own], clips: p.clips.map(k => k.id === id ? { ...without(k, 'off'), p: own.id } : k) }, own.id, off];
}
/** the effect units that slots 0, 1, ... of a loop's notes stand for */
export const slotsOf = (p, id) => index(p).uses.get(id)?.[0]?.bus || [-1];
/** paste copied notes at beat t. `slots`: what slotsOf() gave for the loop they come from; without it they come from another instrument and take the sound of the notes near them */
export function pasteNotes(p, id, notes, t, slots) {
  const len = index(p).pats.get(id).len, t0 = Math.min(...notes.map(n => n.t)), made = []; let out = p;
  for (const n of notes) {
    const at = round(n.t - t0 + t); if (at > len - EPS) continue; let like;
    if (slots) { let b; [out, b] = slot(out, id, slots[n.b || 0] ?? -1); like = { ...without(n, 'w', 'b'), ...(b ? { b } : {}) }; } else { let near; [out, near] = sound(out, id, { t: at, n: n.n }); like = { ...without(n, 'w', 'b', 'x'), ...without(near, 'l') }; }
    const q = index(out).pats.get(id), i = nextId(q); out = setNotes(out, id, [...q.notes, { ...like, t: at, i }]); made.push(i);
  }
  return [out, made];
}

// ---------------------------------------------------------------- whole sections: insert, remove, repeat, move
/** which side of beat `at` a block belongs to: 1 after it, -1 before it, 0 both, then it has to be cut. An upbeat goes with the phrase it leads into, the last note of a phrase with that phrase */
const side = (c, at, bar) => { const pre = at - c.t, post = c.t + c.len - at; return pre < EPS ? 1 : post < EPS ? -1 : pre < bar + EPS && post > pre + EPS ? 1 : post < bar + EPS ? -1 : 0; };
export const within = (c, at, end, bar) => side(c, at, bar) > 0 && side(c, end, bar) < 0; const span = ([a, b]) => ({ t: a, len: b - a });
/** the blocks of a section, with its upbeats */
export const blocksOf = (p, i) => { const s = p.sections[i]; return p.clips.filter(c => within(c, s.t, s.t + s.len, p.bar)); };
const windows = (p, fn) => p.tracks.map(t => t.fx.some(u => u.on) ? { ...t, fx: t.fx.map(u => u.on ? { ...u, on: fn(u.on) } : u) } : t);
/** cut the blocks that belong to both sides (only: those of these tracks). The pieces are marked, so that they grow together when they meet again */
const EARLY = 0.1, atEdge = (p, at) => p.sections.some(s => Math.abs(s.t - at) < EPS || Math.abs(s.t + s.len - at) < EPS);
const startsAfter = (p, c, at) => { const q = patternOf(p, c.id), off = c.off || 0; return q.notes.some(n => { const k = Math.max(Math.ceil((at - EARLY - c.t + off - n.t) / q.len), Math.ceil((off - n.t - EPS) / q.len), 0); return k * q.len - off + n.t < c.len - EPS; }); };
// a hit pulled a little ahead of the beat still is that beat: the cut goes before it
function cutInside(p, c, at) {
  if (c.t > at - EPS || c.t + c.len < at + EPS) return null; const { bar } = p, q = patternOf(p, c.id), off = c.off || 0; if (trackOf(p, c.id).kind === 'audio') return at;
  let cut = at, later = false; for (let k = 0; k * q.len - off < c.len - EPS; k++) for (const n of q.notes) { const t = c.t + k * q.len - off + n.t; if (t < c.t - EPS || t > c.t + c.len - EPS) continue; if (t > at - EARLY) { later = true; if (t < cut) cut = round(t); } }
  return (!later && c.t + c.len < at + bar + EPS) || cut <= c.t + EPS ? null : cut;
}
export function cutAt(p, at, only) {
  const mine = c => !only || only.has(index(p).pats.get(c.p).track), edge = atEdge(p, at), by = new Map(); for (const c of p.clips) { const t = !mine(c) ? null : edge ? side(c, at, p.bar) === 0 ? at : null : cutInside(p, c, at); if (t !== null) by.set(t, [...(by.get(t) || []), c.id]); } if (!by.size) return p;
  const x = index(p).clips, cut = new Set(), name = (c, d) => { const id = `${c.id}~c${round(d)}`; return x.has(id) || id.length > 56 ? uid('c') : id; }; let q = p; for (const [t, own] of by) { const [r, made] = splitClips(q, own, t, name); q = r; for (const id of made) cut.add(id); }
  return { ...q, clips: q.clips.map(c => cut.has(c.id) ? { ...c, cut: 1 } : c) };
}
export const sideOf = (p, c, at) => atEdge(p, at) ? side(c, at, p.bar) : c.t > at - EPS ? 1 : c.t + c.len < at + EPS ? -1 : trackOf(p, c.id).kind === 'audio' ? 0 : startsAfter(p, c, at) ? 1 : -1;
const part = (p, w, at) => atEdge(p, at) ? side(span(w), at, p.bar) : w[0] > at - EARLY ? 1 : w[1] < at + EPS ? -1 : 0;
export function heal(p) {
  p = tied(p);
  const gone = new Set(), grown = new Map(), like = c => JSON.stringify([c.p, c.tr || 0, c.g ?? 1, Boolean(c.mute), c.bus || null]);
  for (const c of inOrder(p.clips.filter(k => k.cut))) {
    const x = p.clips.map(k => grown.get(k.id) || k).find(k => k.id !== c.id && !gone.has(k.id) && Math.abs(k.t + k.len - c.t) < EPS && like(k) === like(c) && (trackOf(p, c.id).kind === 'audio' ? Math.abs((k.off || 0) + k.len - (c.off || 0)) < 2e-3 && joined(k, c) : joined(k, c) && mod((k.off || 0) + k.len - (c.off || 0), index(p).pats.get(c.p).len) < EPS));
    if (x) { gone.add(c.id); const y = grown.get(c.id) || c; grown.set(x.id, X.dress(tidy({ ...x, len: round(x.len + y.len), fo: y.fo, fz: y.fz }), X.joined(x.e, y.e, x.len))); }
  }
  return gone.size ? { ...p, clips: p.clips.filter(c => !gone.has(c.id)).map(c => grown.get(c.id) || c) } : p;
}
// what now lies before the song begins is cut off: moved to the beginning it would sound at the wrong time
export function fromStart(p) { const early = p.clips.filter(c => c.t < -EPS); if (!early.length) return p; const [q, made] = splitClips(p, early.map(c => c.id), 0), late = new Set(made); return { ...q, clips: q.clips.filter(c => c.t > -EPS).map(c => late.has(c.id) || c.t < 0 ? tidy({ ...c, t: Math.max(c.t, 0), cut: 0 }) : c) }; }
export function insertTime(p, at, len) {
  const q = linesIn(cutAt(p, at), at, len), mv = t => t >= at - EPS ? round(t + len) : t;
  return { ...q, ...(q.times ? { times: X.open(q.times, at, len) } : {}), length: q.length + len, clips: inOrder(q.clips.map(c => sideOf(q, c, at) > 0 ? { ...c, t: round(c.t + len) } : c)), sections: q.sections.map(s => ({ ...s, t: mv(s.t) })),
    tracks: windows(q, on => on.map(w => { const k = part(p, w, at); return [k > 0 ? round(w[0] + len) : w[0], k >= 0 ? round(w[1] + len) : w[1]]; })) };
}
export function removeTime(p, at, len) {
  const end = at + len, q = linesOut(cutAt(cutAt(p, at), end), at, len), mv = t => t >= end - EPS ? round(t - len) : Math.min(t, at), gone = t => t >= at - EPS && t < end - EPS;
  return fromStart({ ...q, ...(q.times ? { times: X.close(q.times, at, len) } : {}), length: Math.max(q.length - len, q.bar), clips: inOrder(q.clips.filter(c => !(sideOf(q, c, at) > 0 && sideOf(q, c, end) < 0)).map(c => sideOf(q, c, end) > 0 ? { ...c, t: round(c.t - len) } : c)), sections: q.sections.filter(s => !gone(s.t)).map(s => ({ ...s, t: mv(s.t) })),
    tracks: windows(q, on => on.filter(w => !(part(p, w, at) > 0 && part(p, w, end) < 0)).map(w => part(p, w, end) > 0 ? [Math.max(round(w[0] - len), 0), round(w[1] - len)] : part(p, w, at) < 0 ? w : [mv(w[0]), mv(w[1])])) });
}
export function copyRange(p, at, len) {
  const end = at + len, q = cutAt(cutAt(p, at), end);
  return { clips: q.clips.filter(c => within(c, at, end, q.bar)), sections: q.sections.filter(s => s.t >= at - EPS && s.t < end - EPS), on: q.tracks.map(t => t.fx.map(u => (u.on || []).filter(w => within(span(w), at, end, q.bar)))), times: X.taken(q.times || [], at, len), at, len, from: p };
}
const copyId = (id, k) => k ? `${id.replace(/~\d+$/, '')}~${k}` : id;
function pasteRange(p, at, r, k = 0) {
  const d = at - r.at, sh = t => Math.max(round(t + d), 0), taken = new Set(p.clips.map(c => c.id)), name = c => { let id = copyId(c.id, k); if (taken.has(id) || id.length > 56) id = uid('c'); taken.add(id); return id; };
  return linesOver(fromStart({ ...p, ...(r.times.length ? { times: X.grown([...p.times || [], ...r.times.map(e => ({ ...e, id: (p.times || []).some(o => o.id === e.id) ? X.newId() : e.id, t: sh(e.t) }))]) } : {}), clips: inOrder([...p.clips, ...r.clips.map(c => ({ ...c, id: name(c), t: round(c.t + d) }))]), sections: inOrder([...p.sections, ...r.sections.map(s => ({ ...s, ...(k ? { k } : {}), t: sh(s.t) }))]),
    tracks: p.tracks.map((t, i) => r.on[i].some(o => o.length) ? { ...t, fx: t.fx.map((u, j) => r.on[i][j].length ? { ...u, on: [...u.on, ...r.on[i][j].map(([a, b]) => [sh(a), sh(b)])].sort((x, y) => x[0] - y[0]) } : u) } : t) }), r.from, r.at, r.len, at);
}
/** a name the page has given: nobody has named the part */
const GIVEN = /^(Part|Intro|Verse|Pre-Chorus|Chorus|Hook|Drop|Bridge|Breakdown|Outro)(?: \d+)?(?: \(\d+\))?$/;
export const isGiven = name => GIVEN.test(name);
/** parts that go by the same word count in the order in which they stand: Verse 1, Verse 2. Only for the person's own hands: a list of operations goes on calling them by the names it knows */
export function counted(p, name) {
  const word = GIVEN.exec(name)?.[1], base = name.replace(/ \(\d+\)$/, ''), mine = s => word ? GIVEN.exec(s.name)?.[1] === word : s.name.replace(/ \(\d+\)$/, '') === base, all = p.sections.filter(mine).length; let n = 0;
  const sections = p.sections.map(s => { if (!mine(s)) return s; n++; const to = word ? all > 1 || word === 'Part' ? `${word} ${n}` : s.name.replace(/ \(\d+\)$/, '') : n > 1 ? `${base} (${n})` : base; return to === s.name ? s : { ...s, name: to }; }); return sections.every((s, i) => s === p.sections[i]) ? p : { ...p, sections };
}
/** the song without the empty bars at its end, but never shorter than `least` */
export function trimmed(p, least) {
  const end = p.clips.reduce((m, c) => Math.max(m, c.t + c.len), 0), to = round(Math.max(least, Math.ceil((end - 0.25) / p.bar) * p.bar, p.bar)), last = p.sections.length - 1, s = p.sections[last]; if (to > p.length - EPS || s && s.t + p.bar > to + EPS) return p;
  return { ...p, length: to, sections: p.sections.map((o, i) => i === last ? { ...o, len: round(to - o.t) } : o) };
}
/** a section of `bars` bars: what is too much goes, and what is missing is the section from its beginning, again and again */
export function resizeSection(p, i, bars) {
  const s = p.sections[i], len = round(bars * p.bar), by = round(len - s.len), now = q => ({ ...q, sections: q.sections.map(o => o.i === s.i && o.k === s.k && o.name === s.name && Math.abs(o.t - s.t) < EPS ? { ...o, len } : o) }); if (Math.abs(by) < EPS) return p;
  if (by < 0) return now(heal(removeTime(p, round(s.t + len), -by)));
  let q = insertTime(p, round(s.t + s.len), by); for (let t = s.len, k = 1; t < len - EPS; t = round(t + s.len), k++) { const r = copyRange(p, s.t, Math.min(s.len, round(len - t))); while (r.clips.some(c => index(q).clips.has(copyId(c.id, k)))) k++; q = pasteRange(q, round(s.t + t), { ...r, sections: [] }, k); } return heal(now(q));
}
/** once more, right after it. The copy knows its section (`i`) and its number (`k`), and so do its blocks: their names end in ~k */
export function repeatSection(p, i) {
  const s = p.sections[i], r = copyRange(p, s.t, s.len), base = s.name.replace(/ \(\d+\)$/, ''); let k = 1; while (p.sections.some(o => o.i === s.i && o.k === k) || r.clips.some(c => index(p).clips.has(copyId(c.id, k)))) k++;
  let n = 2; while (p.sections.some(o => o.name === `${base} (${n})`)) n++; r.sections = r.sections.map(o => ({ ...o, name: `${base} (${n})` })); const q = pasteRange(insertTime(p, s.t + s.len, s.len), s.t + s.len, r, k), kinds = p.brain?.kinds, own = kinds?.[`${s.i ?? i}/${s.k || 0}`];
  return own === undefined || own === kinds[`${s.i ?? i}/0`] ? q : { ...q, brain: { ...q.brain, kinds: { ...kinds, [`${s.i ?? i}/${k}`]: own } } };   // what the person said of a copy goes along: without it the next one would be what the first of them all is
}
export const removeSection = (p, i) => { const q = heal(removeTime(p, p.sections[i].t, p.sections[i].len)); return q.sections.length ? q : p; };
/** swap a section with the one before (-1) or after (+1) it */
export function moveSection(p, i, dir) {
  const s = p.sections[i], n = p.sections[i + dir]; if (!n) return p;
  const r = copyRange(p, s.t, s.len), q = removeTime(p, s.t, s.len), at = dir < 0 ? n.t : n.t + n.len - s.len; r.sections = r.sections.map(o => ({ ...o, m: 1 })); return heal(pasteRange(insertTime(q, at, s.len), at, r));
}
/** where the stretch from..to of project `a` lies in `b`, after sections were copied, moved or removed; null: it is gone or torn apart */
export function follow(a, b, [from, to]) {
  if (a.sections === b.sections) return [from, to]; const id = s => `${s.i}/${s.k || 0}`, now = new Map(b.sections.map(s => [id(s), s]));
  const first = a.sections.find(s => from >= s.t - EPS && from < s.t + s.len - EPS), last = a.sections.find(s => to > s.t + EPS && to <= s.t + s.len + EPS) || a.sections.at(-1), x = first && now.get(id(first)), y = now.get(id(last));
  if (!x || !y) return null; const end = y.t + y.len, whole = Math.abs(to - last.t - last.len) < EPS, r = [round(from + x.t - first.t), round(whole ? end : Math.min(to + y.t - last.t, end))]; return r[1] > r[0] + EPS ? r : null;
}
export const renameSection = (p, i, name) => ({ ...p, sections: p.sections.map((s, k) => k === i ? { ...s, name } : s) });

// ---------------------------------------------------------------- saving
/** smaller form for storage: notes as arrays [t, n, l, v, x, b, w, i, s, p] without trailing defaults (i: place in the list; s: the pitch line or 0, p: the side, where there is one). Last, where there is one: 1 a sung line begins here (br), 2 and 4 the note is there only for a syllable (sp 1, 2), 8 the line that begins is the title (br 2); and h behind it, where a note is played harder or softer than its level says */
export const pack = p => p.packed ? p : ({ ...p, packed: 1, patterns: p.patterns.map(q => ({ ...q, notes: q.notes.map((n, k) => { const a = [n.t, n.n, n.l, n.v ?? 1, n.x || 0, n.b || 0, n.w || '', n.i ?? k]; for (const d of [k, '', 0, 0, 1]) { if (a[a.length - 1] !== d) break; a.pop(); } if (n.s || n.p) { const d = [0, 0, 0, 1, 0, 0, '', k]; while (a.length < 8) a.push(d[a.length]); a.push(n.s || 0, ...(n.p ? [n.p] : [])); } const m = (n.br ? 1 : 0) + 2 * (n.sp || 0) + (n.br === 2 ? 8 : 0); if (m) { const d = [0, 0, 0, 1, 0, 0, '', k, 0, 0]; while (a.length < 10) a.push(d[a.length]); a.push(m); } if (n.h) { const d = [0, 0, 0, 1, 0, 0, '', k, 0, 0, 0]; while (a.length < 11) a.push(d[a.length]); a.push(n.h); } return a; }) })) });
export const unpack = p => !p.packed ? p : without({ ...p, patterns: p.patterns.map(q => ({ ...q, notes: q.notes.map(([t, n, l, v = 1, x = 0, b = 0, w = '', i, s, side, m = 0, h], k) => ({ t, n, l, ...(v !== 1 ? { v } : {}), ...(x ? { x } : {}), ...(b ? { b } : {}), ...(w ? { w } : {}), i: i ?? k, ...(s ? { s } : {}), ...(side ? { p: side } : {}), ...(m & 1 ? { br: m & 8 ? 2 : 1 } : {}), ...(m & 6 ? { sp: (m & 6) >> 1 } : {}), ...(h ? { h } : {}) })) })) }, 'packed');

// a project from outside (a file, the database, this browser) may be damaged or made up: the page relies on all of this
const num = (lo, hi) => x => typeof x === 'number' && x >= lo && x <= hi, int = (lo, hi) => x => Number.isInteger(x) && x >= lo && x <= hi, str = re => x => typeof x === 'string' && re.test(x);
const list = (item, max, min = 0) => x => Array.isArray(x) && x.length >= min && x.length <= max && x.every(item), plain = x => x !== null && typeof x === 'object' && !Array.isArray(x), every = (item, name = /^[^]{1,300}$/) => x => plain(x) && Object.values(x).every(item) && Object.keys(x).every(k => name.test(k));
const shape = (must, may = {}) => x => plain(x) && Object.keys(must).every(k => must[k](x[k])) && Object.keys(may).every(k => x[k] === undefined || may[k](x[k]));
const ID = str(/^[\w.~:@+-]{1,60}$/), TEXT = str(/^[^]{0,300}$/), SOUND = str(/^\*?\w{1,50}$/), BEAT = num(0, 1e5), LONG = num(0.01, 1e5), ANY = num(-1e6, 1e6), ARGS = every(ANY, /^\w{1,40}$/), STEP = shape({ dt: ANY, a: ARGS });
const LAYER = shape({ y: SOUND, amp: ANY, a: ARGS }, { m: str(/^\w{0,9}$/), p: SOUND, dn: ANY, dt: ANY, c: list(STEP, 500) }), UNIT = shape({ fx: SOUND, a: ARGS }, { kd: num(0, 60), up: int(-1, 63), auto: list(STEP, 1000), on: list(list(BEAT, 2, 2), 1000) });
const HZ = num(10, 22000), DB = num(-60, 30), BELL = list(ANY, 3, 3), SHELF = list(ANY, 2, 2);   // the channel of an instrument in the mixer: studio/PLAN.md, "The song format"
const STRIP = shape({}, { hp: HZ, lp: HZ, low: SHELF, a: BELL, b: BELL, high: SHELF, comp: list(ANY, 5, 5), drive: num(0, 1) }), RACK = list(shape({ i: int(0, 1e6), fx: SOUND, a: ARGS }, { off: int(0, 1) }), 10), LINES = every(list(list(ANY, 2, 2), 2000)), NAME = str(/^[\w.:-]{1,80}$/), MOVES = every(shape({ by: num(-1, 1) }, { also: list(ID, 100), every: num(0.02, 512), form: str(/^(wave|rise|fall|steps|chance)$/), of: ID, row: int(0, 99), ms: num(20, 5000) }));
const SUNG = shape({ src: str(/^own:[\w-]{1,80}$/), dur: num(0, 3600), notes: list(list(x => x === null || ANY(x), 12, 3), 20000) }, { k: num(0.1, 10), x: num(0, 1), up: num(-24, 24), clean: num(0, 1), g: num(1, 100), due: num(0, 1) }), LOOPED = shape({ src: str(/^own:[\w-]{1,80}$/), dur: num(0, 3600), at: num(20, 400), loop: shape({ from: num(0, 3600), seconds: num(0.1, 3600), beats: num(0.5, 1024) }, { key: TEXT, sure: num(0, 1), others: list(TEXT, 4), chords: list(x => Array.isArray(x) && x.length === 3 && ANY(x[0]) && ANY(x[1]) && TEXT(x[2]), 600), hits: list(ANY, 2000), drums: num(0, 1), follow: num(0, 1), heard: num(0.5, 1024), lift: num(-24, 24) }) }, { up: num(-48, 48), g: num(1, 100), due: num(0, 1) });   // a recording in tune: made from which one, and how (src/tune/plan.js)
const FLIPPED = shape({ at: num(20, 400), flip: shape({ clips: list(ID, 5000, 1), from: BEAT, to: BEAT, beats: num(0.01, 1e5), sum: TEXT }, { way: str(/^\w{1,20}$/), fresh: num(0, 1), rel: every(ANY, /^[\w.~:@+-]{1,60}$/), put: every(ANY, /^[\w.~:@+-]{1,60}$/) }) }, { g: num(1, 100), due: num(0, 1) });
const SAMPLE = shape({ dur: num(0, 3600) }, { beneath: list(ID, 5000), of: x => SUNG(x) || LOOPED(x) || FLIPPED(x), name: TEXT, players: list(SOUND, 9), src: str(/^(own:[\w-]{1,80}|[\w-][\w./-]{0,120})$/), zones: list(shape({ lo: num(0, 127), hi: num(0, 127), root: num(0, 140), start: num(0, 3600), end: num(0, 3600) }, { loop: list(num(0, 3600), 2, 2), tune: ANY, gain: ANY, v: list(num(0, 99), 2, 2), key: num(0, 127), tone: num(20, 20000), fade: num(0, 1000), low: num(0, 200), wait: num(0, 600) }), 200) });
const PROJECT = shape({
  week: str(/^(\d\d|o[a-z0-9]{6,12})$/), title: TEXT, bpm: num(20, 400), key: TEXT, meter: TEXT, bar: num(0.5, 16), length: LONG, src: TEXT, master: list(UNIT, 16), samples: every(SAMPLE), scale: every(list(SOUND, 99), /^\w{1,60}$/),
  sections: list(shape({ name: TEXT, t: BEAT, len: LONG }, { i: int(0, 499), k: int(0, 1e6), m: int(0, 1) }), 500, 1),
  tracks: list(shape({ id: ID, name: TEXT, role: TEXT, kind: str(/^(notes|drums|audio)$/), color: str(/^#[0-9a-f]{6}$/i), voices: list(shape({ len: num(0, 1e4), layers: list(LAYER, 32, 1) }, { row: int(0, 99), vol: num(0, 8), pan: num(-1, 1), up: num(-36, 36), long: num(-1, 1), raw: list(LAYER, 32, 1), loop: int(1, 1) }), 5000, 1), fx: list(UNIT, 64) }, { rows: list(TEXT, 100, 1), vol: num(0, 8), tr: num(-99, 99), pan: num(-1, 1), send: num(0, 1), group: ID, strip: STRIP, rack: RACK, duck: shape({ by: ID, db: num(0, 40), ms: num(10, 2000) }, { row: int(0, 99), also: list(ID, 100) }), lines: LINES, moves: MOVES, sound: NAME, sounds: every(NAME), long: num(-1, 1), exact: int(1, 1), hand: shape({ of: ID, row: int(0, 99) }), hands: every(shape({}, { seat: int(0, 99), as: NAME, name: TEXT })) }), MOST),
  patterns: list(shape({ id: ID, track: ID, name: TEXT, len: LONG, notes: list(shape({ t: BEAT, n: num(-60, 200), l: num(0, 1e4) }, { v: num(0, 20), x: int(0, 4999), b: int(0, 63), w: TEXT, i: int(0, 1e9), s: B.valid, p: num(-1, 1), br: int(1, 2), sp: int(1, 2), h: num(0.01, 100) }), 20000) }, { part: str(/^[a-z0-9]{2,20}( [a-z0-9]{2,20}){0,7}$/), usual: num(0.001, 20), by: str(/^(me|studio|claude)( like\d{1,7})?$/), was: list(list(ANY, 2, 2), 2000) }), 5000),
  clips: list(shape({ id: ID, p: ID, t: BEAT, len: BEAT }, { fa: BEAT, fz: BEAT, off: BEAT, w: BEAT, fi: BEAT, fo: BEAT, tk: shape({ k: int(0, 99), at: list(BEAT, 100, 1) }), cut: int(0, 1), g: num(0, 20), tr: num(-99, 99), bus: list(int(-1, 63), 64), e: list(X.valid, 200), h: shape({ p: ID }, { bus: list(int(-1, 63), 64), w: BEAT }) }), 20000),
}, { groups: list(shape({ id: ID, name: TEXT }, { vol: num(0, 8), color: str(/^#[0-9a-f]{6}$/i), strip: STRIP, rack: RACK, lines: LINES, moves: MOVES }), 100), mix: shape({}, { vol: num(0, 8), strip: STRIP, rack: RACK, lines: LINES, moves: MOVES, room: shape({}, { size: num(0, 1), dark: num(0, 1), pre: num(0.001, 0.2) }) }), brain: plain, swing: num(0, 1), feel: shape({ by: int(0, 3), style: str(/^[a-z]{1,20}$/) }, { own: shape({ ms: list(num(-60, 60), 96, 4), db: list(num(-24, 24), 96, 4), at: every(num(-60, 60), /^[a-z]{1,10}$/), loose: num(0, 3) }) }), times: list(e => X.valid(e) && ID(e.id) && (e.track === undefined || ID(e.track)), 2000) });
// the mixer once wrote a "make room" for nobody: such a song is opened without it
const mended = p => { if (!Array.isArray(p?.tracks)) return p; const lost = t => t?.duck && !t.duck.by, send = p.tracks.some(t => t?.send) && p.scale && !p.scale.fx_studio_reverb; return !send && !p.tracks.some(lost) ? p : { ...p, ...(send ? { scale: { ...p.scale, fx_studio_reverb: [] } } : {}), tracks: p.tracks.map(t => lost(t) ? without(t, 'duck') : t) }; };
/// songs that were cut again and again before the names were kept short
const renamed = p => Array.isArray(p?.clips) && p.clips.some(c => c?.id?.length > 60) ? { ...p, clips: p.clips.map(c => c?.id?.length > 60 ? { ...c, id: uid('c') } : c) } : p;
/** the unpacked project, or an error if anything in it would break the page */
export function checked(raw) {
  const p = tied(mended(renamed(X.mended(unpack(raw))))), stop = what => { throw new Error(`not a project: ${what}`); }, same = (list, what) => new Set(list.map(x => x.id)).size === list.length || stop(`${what} twice`); if (!PROJECT(p)) stop('something is missing or no number');
  same([...p.tracks, ...p.groups || []], 'track'); same(p.patterns, 'loop'); same(p.clips, 'block'); const T = new Map(p.tracks.map(t => [t.id, t])), P = new Map(p.patterns.map(q => [q.id, q])); let work = 0;
  const has = (o, k) => Object.hasOwn(o, k), known = l => l.y[0] === '*' ? has(p.samples, l.y.slice(1)) && has(p.scale, l.p) : has(p.scale, l.y);
  if (![...p.master, ...p.tracks.flatMap(t => [...t.fx, ...(t.rack || [])]), ...(p.mix?.rack || []), ...(p.groups || []).flatMap(g => g.rack || [])].every(u => has(p.scale, `fx_${u.fx}`)) || !p.tracks.every(t => t.voices.every(v => v.layers.every(known)))) stop('unknown sound');
  for (const t of p.tracks) { if (t.fx.some((u, i) => (u.up ?? -1) >= i)) stop('effects in a circle'); if (t.duck && !T.has(t.duck.by)) stop('ducked by nothing'); if (t.kind === 'drums' && !(t.rows && t.voices.every(v => (v.row ?? 0) < t.rows.length))) stop('drum rows'); }
  for (const q of p.patterns) { const t = T.get(q.track) || stop('loop without a track'); if (q.notes.some(n => (n.x || 0) >= t.voices.length)) stop('note without a sound'); }
  for (const c of p.clips) { const q = P.get(c.p) || stop('block without a loop'); if ((c.bus || []).some(u => u >= T.get(q.track).fx.length)) stop('unknown effect'); work += Math.ceil(((c.off || 0) + c.len) / q.len) * (q.notes.length + 1); if (work > 1e6) stop('too large'); }
  return p;
}

/** `p` is a version of the song `o`, however much either was revised: it knows at least half of its instruments */
export const kindred = (p, o) => p.week === o.week && o.tracks.filter(t => index(p).tracks.get(t.id)?.kind === t.kind).length * 2 >= o.tracks.length;

// everything a person can change, in a fixed order: two projects with the same print are the same song
/** what a mixer channel adds to an instrument; and the instrument's own sound, as a short mark */
const SHAPING = ['pan', 'strip', 'rack', 'duck', 'lines', 'send', 'group', 'moves'], tones = new WeakMap(), hash = s => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`; };
const mark = (o, what) => { if (!tones.has(o)) tones.set(o, hash(JSON.stringify(what))); return tones.get(o); }, tone = t => mark(t.voices, t.voices), wet = t => mark(t.fx, t.fx.map(u => [u.fx, u.a, u.up ?? -1]));   // effects: without the times at which they move, those go along when bars are inserted
const prints = new WeakMap(), byId = (a, b) => a[0] < b[0] ? -1 : 1;
function print(p) {
  if (!prints.has(p)) prints.set(p, JSON.stringify([p.title || '', p.bpm, p.key, p.length, p.mix || 0, ...(p.groups ? [p.groups] : []), p.sections.map(s => [s.name, s.t, s.len]), p.brain || 0, p.swing || 0, ...(p.feel ? [p.feel] : []), p.times || 0, ...['year', 'done', 'counts', 'zero'].flatMap(k => p[k] === undefined ? [] : [k, p[k]]), p.tracks.map(t => [t.id, ...(t.exact ? ['exact'] : []), ...(t.hand ? [`${t.hand.of} ${t.hand.row}`] : []), ...(t.hands ? [t.hands] : []), t.vol ?? 1, t.tr || 0, Boolean(t.mute), Boolean(t.solo), t.name, t.color, t.rows || 0, ...SHAPING.map(k => t[k] || 0), tone(t), wet(t)]),
    p.patterns.map(q => [q.id, q.track, q.name, q.len, q.part || 0, ...(q.usual ? [q.usual] : []), [...q.notes].sort((a, b) => a.i - b.i).map(n => [n.i, n.t, n.n, n.l, n.v ?? 1, n.x || 0, n.b || 0, n.w || '', ...(n.s ? [n.s] : []), ...(n.p ? [n.p] : []), ...(n.br || n.sp ? [`${n.br || 0}${n.sp || 0}`] : []), ...(n.h ? [`h${n.h}`] : [])])]).sort(byId),
    p.clips.map(c => [c.id, c.p, c.t, c.len, c.off || 0, c.tr || 0, c.g ?? 1, Boolean(c.mute), c.bus || [-1], ...(c.fi || c.fo || c.tk ? [c.fi || 0, c.fo || 0, c.tk || 0, c.fa || 0, c.fz || 0] : []), ...(c.e ? [c.e] : [])]).sort(byId)]));
  return prints.get(p);
}
export const same = (a, b) => a === b || print(a) === print(b);

/** the numbers of `list` that did not move against each other: the longest rising row in it, preferably of those the person did not move (`moved`) */
function steady(list, moved) { const best = [], sum = row => row.reduce((n, v) => n + (moved.has(v) ? 0.99 : 1), 0); list.forEach((v, k) => { let b = [v]; for (let j = 0; j < k; j++) if (list[j] < v && sum([...best[j], v]) > sum(b)) b = [...best[j], v]; best.push(b); }); return new Set(best.reduce((m, b) => sum(b) > sum(m) ? b : m, [])); }
/** what was done to whole sections, and the original rearranged the same way: what is left to tell are the changes inside the sections */
function arrangement(a, b) {
  const known = b.sections.every(s => a.sections[s.i]?.len === s.len) && a.sections.every((s, k) => s.i === k), told = [];
  if (!known) return { told: [`Sections are now: ${b.sections.map(s => s.name).join(', ')}`], like: a };
  const row = [...new Set(b.sections.map(s => s.i))], stay = steady(row, new Set(b.sections.filter(s => s.m).map(s => s.i)));
  a.sections.forEach((s, i) => {
    const k = b.sections.filter(o => o.i === i), at = b.sections.indexOf(k[0]); if (!k.length) return told.push(`${s.name}: taken out of the song`); if (k.length > 1) told.push(`${s.name}: plays ${k.length === 2 ? 'twice' : `${k.length} times`}`);
    if (!stay.has(i)) told.push(`${s.name}: moved, now ${at ? `after ${b.sections[at - 1].name}` : 'at the start'}`); for (const o of k) if (!o.k && o.name !== s.name) told.push(`Section "${s.name}" is now called "${o.name}"`);
  });
  if (b.sections.every((s, k) => s.i === k && !s.k)) return { told, like: a };
  const over = a.clips.filter(c => c.t >= a.length - EPS).map(c => ({ ...c, t: round(c.t + b.length - a.length) }));
  const times = a.times && b.sections.flatMap(s => { const o = a.sections[s.i]; return o ? copyRange(a, o.t, o.len).times.map(e => ({ ...e, t: Math.max(round(e.t - o.t + s.t), 0) })) : []; });
  return { told, like: { ...a, ...(times ? { times } : {}), clips: inOrder([...b.sections.flatMap(s => { const o = a.sections[s.i]; return copyRange(a, o.t, o.len).clips.map(c => ({ ...c, id: copyId(c.id, s.k), t: Math.max(round(c.t - o.t + s.t), 0) })); }), ...over]) } };
}
/** what the user changed, in plain sentences (shown in the app, saved with the song); never empty when something changed */
export function changes(a, b) {
  if (same(a, b)) return []; const { told, like } = JSON.stringify(a.sections) === JSON.stringify(b.sections) ? { told: [], like: a } : arrangement(a, b);
  const out = [], A = index(like), B = index(b), key = parseKey(b.key), cut = s => s.length > 34 ? `${s.slice(0, 32)}…` : s, name = q => `"${cut(q.name || '')}"`, count = (k, one) => `${k} ${one}${k === 1 ? '' : 's'}`, beats = v => count(round(Math.abs(v)), 'beat').replace(/^(\d*\.\d\d)\d+/, '$1');
  const at = t => { const bar = barOf(t, b), beat = +(t - (bar - 1) * b.bar + 1).toFixed(2); return `bar ${bar}${beat > 1 ? `, beat ${beat}` : ''}`; }, few = l => `${l.slice(0, 6).join(', ')}${l.length > 6 ? ` and ${l.length - 6} more` : ''}`, track = id => B.tracks.get(id) || A.tracks.get(id);   // (a revised song can have other instruments)
  if (a.title !== b.title) out.push(`Called "${cut(b.title || '')}" instead of "${cut(a.title || '')}"`); if (a.bpm !== b.bpm) out.push(`Tempo ${a.bpm} to ${b.bpm} BPM`); if (a.key !== b.key) out.push(`Key ${a.key} to ${b.key}`); if (JSON.stringify(a.feel || 0) !== JSON.stringify(b.feel || 0)) out.push(feelText(a, b)); if (JSON.stringify(a.mix || 0) !== JSON.stringify(b.mix || 0)) out.push('The whole mix: volume, tone or effects changed'); if (JSON.stringify(a.brain || 0) !== JSON.stringify(b.brain || 0)) out.push('What the Brain keeps about the song changed'); if (Boolean(a.done) !== Boolean(b.done)) out.push(b.done ? 'It is done' : 'It is not done yet'); if (a.year !== b.year || a.counts !== b.counts) out.push(b.year ? `It is the song of week ${b.year}` : b.year === 0 ? 'It belongs to no week' : 'It counts for its week'); if (JSON.stringify(a.zero) !== JSON.stringify(b.zero) && a.year === b.year) out.push('Another week is the first of the year'); if ((a.swing || 0) !== (b.swing || 0)) out.push(`Swing ${Math.round((a.swing || 0) * 100)} to ${Math.round((b.swing || 0) * 100)} %`);
  out.push(...told); if (JSON.stringify(a.groups || 0) !== JSON.stringify(b.groups || 0)) out.push('Groups of instruments: members, volume, tone or effects changed');
  for (const t of b.tracks) {
    const o = A.tracks.get(t.id); if (!o) { out.push(`${t.name}: new instrument`); continue; } if (o === t) continue; const vol = x => Math.round((x.vol ?? 1) * 100), other = k => JSON.stringify(o[k] || 0) !== JSON.stringify(t[k] || 0), spot = v => v ? `${Math.round(Math.abs(v) * 100)} % ${v < 0 ? 'left' : 'right'}` : 'middle';
    if (o.name !== t.name) out.push(`${t.name}: renamed from ${o.name}`); if (o.color !== t.color) out.push(`${t.name}: another colour`);
    if (o.rows && t.rows && o.rows !== t.rows) { const l = t.rows.flatMap((r, k) => o.rows[k] !== undefined && o.rows[k] !== r ? [`${o.rows[k]} is called ${r}`] : []); if (l.length) out.push(`${t.name}: ${few(l)}`); }
    if (o.voices !== t.voices && tone(o) !== tone(t)) out.push(`${t.name}: another sound`); if (o.fx !== t.fx && wet(o) !== wet(t)) out.push(`${t.name}: the effects of its loops changed`);
    if (other('pan')) out.push(`${t.name}: from ${spot(o.pan)} to ${spot(t.pan)}`);
    if (other('strip')) out.push(`${t.name}: tone changed (equalizer, compressor)`); if (other('rack')) out.push(`${t.name}: effects changed`); if (other('duck')) out.push(`${t.name}: ${t.duck ? `makes room for ${B.tracks.get(t.duck.by)?.name || 'another instrument'}` : 'makes room for nothing any more'}`); if (other('lines')) out.push(`${t.name}: curves changed`); if (other('moves')) out.push(`${t.name}: knobs that move by themselves changed`); if (other('send')) out.push(`${t.name}: ${Math.round((t.send || 0) * 100)} % into the shared reverb`);
    if (vol(o) !== vol(t)) out.push(`${t.name}: volume ${vol(o)} to ${vol(t)} %`);
    if (Boolean(o.exact) !== Boolean(t.exact)) out.push(`${t.name}: ${t.exact ? 'plays exactly as written, without the feel' : 'plays with the feel of the band'}`);
    if ((o.tr || 0) !== (t.tr || 0)) out.push(`${t.name}: whole track ${step((t.tr || 0) - (o.tr || 0))}`);
    if (Boolean(o.mute) !== Boolean(t.mute)) out.push(`${t.name}: ${t.mute ? 'muted' : 'unmuted'}`);
    if (Boolean(o.solo) !== Boolean(t.solo)) out.push(`${t.name}: ${t.solo ? 'solo on' : 'solo off'}`);
  }
  {   // the same one: at its place with its id, or alike (a section that was copied brings its effects along); then one with the same id
    const rest = [...like.times || []], who = e => e.track ? track(e.track)?.name : 'Whole song', plain = ({ id, ...e }) => JSON.stringify(e), take = fn => { const k = rest.findIndex(fn); return k < 0 ? null : rest.splice(k, 1)[0]; };
    for (const e of (b.times || []).filter(e => !take(o => plain(o) === plain(e)))) out.push(`${who(e)} at ${at(e.t)}: ${X.words(e)} for ${beats(e.len)}${take(o => o.id === e.id) ? ', changed' : ''}`); for (const e of rest) out.push(`${who(e)} at ${at(e.t)}: ${X.words(e)} taken away`);
  }
  for (const o of a.tracks) if (!B.tracks.has(o.id)) out.push(`${o.name}: instrument removed`);
  /** loops: what is different in the notes of `q` against those of `o` */
  const notes = (o, q) => {
    const was = new Map(o.notes.map(n => [n.i, n])), t = track(q.track), drums = t.kind === 'drums', kin = o.track === q.track, row = (u, n) => u.rows?.[rowOf(u, n)], ups = [], rows = []; let add = 0, len = 0, lev = 0, mv = 0, snd = 0, line = 0, side = 0, words = 0;
    for (const n of q.notes) {
      const w = was.get(n.i); was.delete(n.i); if (!w) { add++; continue; } if (w === n) continue; if (w.t !== n.t) mv++; if (JSON.stringify(w.s) !== JSON.stringify(n.s)) line++; if ((w.v ?? 1) !== (n.v ?? 1)) lev++; if ((w.p || 0) !== (n.p || 0)) side++; if ((w.w || '') !== (n.w || '')) words++;
      const from = drums && row(A.tracks.get(o.track), w), to = drums && row(t, n); if (from !== to) { rows.push(`${from} to ${to}`); continue; } if (kin && (w.x || 0) !== (n.x || 0)) snd++; if (w.n !== n.n) ups.push({ by: round(n.n - w.n), names: `${noteName(w.n, key)} to ${noteName(n.n, key)}` }); if (w.l !== n.l) len++;
    }
    const by = new Map(); for (const u of ups) by.set(u.by, (by.get(u.by) || 0) + 1); const one = drums ? 'hit' : 'note', k = ups.length, tuned = drums || (by.size === 1 && k > 3) ? [...by].map(([d, n]) => `${n === q.notes.length && n > 1 ? `all ${n}` : n} ${one}${n === 1 ? '' : 's'} ${step(d)}`).join(', ') : `pitch ${few(ups.map(u => u.names))}`;
    return [k && tuned, rows.length && `${count(rows.length, 'hit')} moved from ${few(rows)}`, snd && `${snd} with another sound`, mv && `${mv} moved in time`, add && `${add} added`, was.size && `${was.size} removed`, len && `${len} longer or shorter`, lev && `${lev} louder or softer`, side && `${side} further left or right`, line && `pitch line of ${count(line, one)} changed`, words && `${count(words, 'syllable')} changed`, q.len !== o.len && `loop ${beats(q.len)} long instead of ${+o.len.toFixed(2)}`, kin && q.name !== o.name && `renamed from ${name(o)}`].filter(Boolean);
  };
  /** the original loop behind a block that plays with another instrument now */
  const origin = c => { const q = c.h && A.pats.get(c.h.p); return q && q.track !== B.pats.get(c.p).track ? q : null; };
  for (const q of b.patterns) {
    const o = A.pats.get(q.id), uses = B.uses.get(q.id) || [], who = `${track(q.track).name}, loop ${name(q)}${uses.length > 1 ? ` (plays ${uses.length} times)` : ''}`; if (o === q || (o && !uses.length)) continue;
    if (!o && uses.length && uses.every(origin)) { const parts = notes(origin(uses[0]), q); if (parts.length) out.push(`${who}: ${parts.join('; ')}`); continue; }   // "played by" stands with the blocks
    if (!o && track(q.track).kind === 'audio') { if (uses.length) out.push(`${track(q.track).name}: new recording ${name(q)}, ${Math.round(q.len * 60 / b.bpm)} seconds`); continue; }
    if (!o) { out.push(`${who}: new, ${count(q.notes.length, 'note')}${uses.length ? '' : ', not placed on the timeline'}`); continue; }
    const parts = notes(o, q); if (parts.length) out.push(`${who}: ${parts.join('; ')}`);
  }
  // blocks: what is different; those with the same change share a sentence
  const lost = new Map(like.clips.map(c => [c.id, c])), groups = new Map(), long = v => { const n = round(Math.abs(v) / b.bar); return Number.isInteger(n) ? count(n, 'bar') : beats(v); };
  const tell = (who, t, parts, dt = 0) => { const k = JSON.stringify([who, round(dt), parts]); if (!groups.has(k)) groups.set(k, { who, dt, parts, places: [] }); groups.get(k).places.push(t); };
  for (const c of b.clips) {
    const o = lost.get(c.id), q = B.pats.get(c.p), from = origin(c), src = from || q, who = `${track(src.track).name}, ${name(src)}`, by = from && `played by ${track(q.track).name}`; lost.delete(c.id); if (o === c) continue;
    if (!o) { tell(who, c.t, ['new block', by, c.tr && step(c.tr)].filter(Boolean)); continue; }
    const dt = c.t - o.t, dl = c.len - o.len, on = mod((c.off || 0) - (o.off || 0), q.len), inside = on > q.len / 2 ? on - q.len : on, trim = Math.abs(dt) > EPS && Math.abs(dt + dl) < EPS && mod(on - dt, q.len) < EPS, moved = Math.abs(dt) > EPS && !trim;
    const parts = [by && `now ${by}`, trim && `starts ${long(dt)} ${dt > 0 ? 'later' : 'earlier'}, its end stays`, moved && '~', !trim && Math.abs(dl) > EPS && `${beats(c.len)} long instead of ${+o.len.toFixed(2)}`, !trim && Math.abs(inside) > EPS && o.p === c.p && `starts ${beats(inside)} ${inside > 0 ? 'later' : 'earlier'} inside its loop`, (o.tr || 0) !== (c.tr || 0) && step((c.tr || 0) - (o.tr || 0)), (o.g ?? 1) !== (c.g ?? 1) && `level ${Math.round((c.g ?? 1) / (o.g ?? 1) * 100)} %`, (o.fi || 0) !== (c.fi || 0) && (c.fi ? `fades in over ${beats(c.fi)}` : 'no fade in'), (o.fo || 0) !== (c.fo || 0) && (c.fo ? `fades out over ${beats(c.fo)}` : 'no fade out'), JSON.stringify(o.e || 0) !== JSON.stringify(c.e || 0) && (c.e ? `time effects: ${c.e.map(X.words).join(', ')}` : 'no time effects any more'), o.tk?.k !== c.tk?.k && c.tk && `take ${c.tk.k + 1}`, Boolean(o.mute) !== Boolean(c.mute) && (c.mute ? 'muted' : 'unmuted'), o.p !== c.p && !by && 'has its own loop now'].filter(Boolean);
    if (parts.length) tell(who, o.t, parts, moved ? dt : 0);
  }
  for (const c of lost.values()) { const q = A.pats.get(c.p); if (!B.tracks.has(q.track)) continue; tell(`${track(q.track).name}, ${name(q)}`, c.t, ['removed']); }
  for (const { who, dt, parts, places } of groups.values()) {
    const many = places.length > 1, spots = places.map(t => barBeat(t, b).replace(/\.1$/, '')), where = many ? `bars ${spots.length > 8 ? `${spots.slice(0, 7).join(', ')} and ${spots.length - 7} more` : `${spots.slice(0, -1).join(', ')} and ${spots.at(-1)}`}` : at(places[0]);
    out.push(`${who} at ${where}: ${parts.map(s => s !== '~' ? s : many ? `moved ${long(dt)} ${dt > 0 ? 'later' : 'earlier'}` : `moved to ${at(places[0] + dt)}`).join('; ')}`);
  }
  return out.length ? out : ['Small details of blocks or loops'];
}
export const step = n => { const r = round(Math.abs(n)), o = r / 12; return `${Number.isInteger(o) && o ? `${o} octave${o > 1 ? 's' : ''}` : `${r} semitone${r === 1 ? '' : 's'}`} ${n < 0 ? 'down' : 'up'}`; };
