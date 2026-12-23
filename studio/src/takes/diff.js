// What is different between two versions of a song. Pure functions, no page.
//   heard(x, y)   what one hears and sees in x that is not in y: blocks, notes, instruments, places
import { compile } from '../compile.js';
import { index } from '../model.js';

const EPS = 1e-4, known = fn => { const m = new WeakMap(); return p => { if (!m.has(p)) m.set(p, fn(p)); return m.get(p); }; };
export const alike = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

// ---------------------------------------------------------------- where a place of one version lies in the other
const name = s => `${s.i}/${s.k || 0}`;
/** for a beat of x: by how much the same music may lie elsewhere in y. Empty: that part of the song is not in y. A phrase can begin before its section: near the end of one the next counts, too */
export function shifts(x, y) {
  if (x.sections === y.sections || alike(x.sections.map(s => [name(s), s.t, s.len]), y.sections.map(s => [name(s), s.t, s.len]))) return () => [0];
  const there = new Map(y.sections.map(s => [name(s), s])), of = s => { const o = s && there.get(name(s)); return o ? [o.t - s.t, o.t + o.len - s.t - s.len] : []; }, last = x.sections.at(-1);
  return t => { const k = x.sections.findIndex(s => t >= s.t - EPS && t < s.t + s.len - EPS), s = k < 0 ? last : x.sections[k], n = x.sections[k + 1]; return [...new Set([...of(s), ...(n && t > n.t - x.bar - EPS ? of(n) : []), ...(k > 0 && t < s.t + x.bar ? of(x.sections[k - 1]) : [])])]; };
}

/** the sections of x that are not where they were in y: {at: number, kind: 'new' | 'moved' | 'longer' (or shorter)}; and the places in x where one of y is missing */
export function reordered(x, y) {
  const old = y.sections.map(name), row = x.sections.map(s => old.indexOf(name(s))), best = []; let top = null;
  row.forEach((v, k) => { if (v < 0) return; let b = null; for (let j = 0; j < k; j++) if (best[j] && row[j] < v && (!b || best[j].n > b.n)) b = best[j]; best[k] = { n: (b?.n || 0) + 1, k, b }; if (!top || best[k].n > top.n) top = best[k]; });
  const stay = new Set(); for (let b = top; b; b = b.b) stay.add(b.k); const now = new Set(x.sections.map(name)), gone = [];
  y.sections.forEach((s, k) => { if (now.has(name(s))) return; const next = y.sections.slice(k + 1).find(n => now.has(name(n))), at = next ? x.sections.find(n => name(n) === name(next)).t : x.length; gone.push({ s, at }); });
  const len = new Map(y.sections.map(s => [name(s), s.len]));
  return { odd: row.flatMap((v, k) => v < 0 ? [{ at: k, kind: 'new' }] : !stay.has(k) ? [{ at: k, kind: 'moved' }] : Math.abs(len.get(name(x.sections[k])) - x.sections[k].len) > EPS ? [{ at: k, kind: 'longer' }] : []), gone };
}

// ---------------------------------------------------------------- what sounds
/** every sound of the song with a mark that is the same exactly when it sounds the same; the tempo and the mixer do not count */
const sounds = known(p => {
  const x = index(p), tones = new Map(); return compile({ ...p, bpm: 120 }).notes.map(n => { const unit = typeof n.unit === 'number' ? n.unit : +/\/(\d+)@/.exec(n.unit)[1], text = JSON.stringify(n.layers); if (!tones.has(text)) tones.set(text, tones.size); const t = x.tracks.get(n.track); return { t: n.t, end: t.kind === 'drums' ? n.t + 0.1 : Math.min(n.end, n.t + Math.max(n.note.l, 0.25)), track: n.track, clip: n.clip, i: n.note.i, n: n.n, l: n.note.l, row: t.voices[n.note.x || 0]?.row ?? 0, key: `${n.track}|${unit}|${n.note.w || ''}|${text}` }; });
});
const spot = t => Math.round(t * 500 + 0.137), audible = p => { const solo = p.tracks.some(t => t.solo); return t => !t.mute && (!solo || Boolean(t.solo)); };
/** the sounds of x that y does not have at the same place of the song */
function only(x, y) {
  const there = new Set(sounds(y).map(n => `${spot(n.t)}|${n.key}`)), by = shifts(x, y); return sounds(x).filter(n => !by(n.t).some(d => [0, 1, -1].some(e => there.has(`${spot(n.t + d) + e}|${n.key}`))));
}
const SETTINGS = ['vol', 'pan', 'strip', 'rack', 'duck', 'lines'];
/** instruments that are set differently as a whole */
export const reset = (x, y) => { const Y = index(y).tracks, on = audible(x), was = audible(y); return x.tracks.filter(t => { const o = Y.get(t.id); return o && o !== t && ((t.vol ?? 1) !== (o.vol ?? 1) || SETTINGS.slice(1).some(k => !alike(t[k] || 0, o[k] || 0)) || on(t) !== was(o) || (t.fx !== o.fx && !alike(t.fx.map(u => [u.fx, u.a, u.auto]), o.fx.map(u => [u.fx, u.a, u.auto])))); }).map(t => t.id); };

/** stretches, whole bars, of what lies in `list` [[from, to]]; those less than two bars apart are one */
export function bars(p, list) {
  const out = []; for (const [a, b] of [...list].sort((m, n) => m[0] - n[0])) { const f = Math.max(Math.floor(a / p.bar + EPS) * p.bar, 0), t = Math.max(Math.ceil((b - 0.3) / p.bar) * p.bar, f + p.bar), l = out.at(-1); if (l && f <= l[1] + p.bar + EPS) l[1] = Math.max(l[1], t); else out.push([f, t]); } return out;
}
/**
 * What x has and y has not. {clips: block id -> 'new' | 'changed', notes: Set of 'block id note number', tracks: ids of instruments set differently, sections: numbers -> 'new' | 'moved' | 'longer',
 *   gone: [{track, t, l, n, row, clip}] what y had there (t in beats of x), lost: blocks of y without a place now [{track, t, len}], whole: tempo or the mix changed, spans: [[from, to]] where it is heard}
 */
export function heard(x, y) {
  const X = index(x), Y = index(y), clips = new Map(), notes = new Set(), mine = only(x, y), theirs = only(y, x), on = audible(x), back = shifts(y, x), at = [], tracks = [...reset(x, y), ...x.tracks.filter(t => !Y.tracks.has(t.id)).map(t => t.id)], order = x.sections === y.sections ? { odd: [], gone: [] } : reordered(x, y), sections = new Map(order.odd.map(o => [o.at, o.kind]));
  for (const n of mine) { notes.add(`${n.clip} ${n.i}`); clips.set(n.clip, 'changed'); if (on(X.tracks.get(n.track))) at.push([n.t, n.end]); }
  const all = new Map(), left = new Map(); for (const n of sounds(x)) all.set(n.clip, (all.get(n.clip) || 0) + 1); for (const n of mine) left.set(n.clip, (left.get(n.clip) || 0) + 1); for (const id of clips.keys()) if (left.get(id) === all.get(id) && !Y.clips.has(id)) clips.set(id, 'new');
  const gone = theirs.flatMap(n => { const d = back(n.t)[0]; return d === undefined ? [] : [{ ...n, t: n.t + d, end: n.end + d }]; }), had = new Map(); for (const n of theirs) had.set(n.clip, (had.get(n.clip) || 0) + 1);
  for (const n of gone) { const c = X.lanes.get(n.track)?.find(k => !k.mute && n.t >= k.t - EPS && n.t < k.t + k.len - EPS); if (c && !clips.has(c.id)) clips.set(c.id, 'changed'); const t = X.tracks.get(n.track) || Y.tracks.get(n.track); if (X.tracks.has(n.track) ? on(t) : true) at.push([n.t, n.end]); }
  const full = new Map(); for (const n of sounds(y)) full.set(n.clip, (full.get(n.clip) || 0) + 1);
  const lost = [...had].flatMap(([id, k]) => { const c = Y.clips.get(id), track = Y.pats.get(c.p).track, d = back(c.t)[0]; if (k !== full.get(id) || d === undefined || (X.lanes.get(track) || []).some(o => !o.mute && o.t < c.t + d + c.len - EPS && c.t + d < o.t + o.len - EPS)) return []; return [{ track, t: c.t + d, len: c.len }]; });
  for (const o of order.odd) at.push([x.sections[o.at].t, x.sections[o.at].t + x.sections[o.at].len]); for (const g of order.gone) at.push([Math.max(g.at - x.bar, 0), g.at + x.bar]);
  for (const id of tracks) for (const n of sounds(x)) if (n.track === id) at.push([n.t, n.end]);
  const whole = x.bpm !== y.bpm || !alike(x.mix || 0, y.mix || 0) || !alike(x.master, y.master); return { clips, notes, tracks, sections, gone, lost, whole, spans: whole ? [[0, x.length]] : bars(x, at) };
}
/** where to begin listening, close to beat `near`: null when the change is heard right there. Something that is heard all over is best heard in the hook */
export function spotFor(p, what, near = -1) {
  const s = what.spans; if (!s.length || s.some(([a, b]) => near >= a - EPS && near < b - 0.5)) return null;
  const long = s.reduce((n, [a, b]) => n + b - a, 0) > p.length * 0.4, hook = long && p.sections.find(k => k.hook), at = hook && s.find(([a, b]) => a < hook.t + hook.len - EPS && b > hook.t + EPS); return at ? Math.max(at[0], hook.t) : s[0][0];
}
export { assembled, graft, grafted, redone, hunks, mixed } from './pieces.js';
