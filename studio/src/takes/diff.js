import { compile } from '../compile.js';
import { index } from '../model.js';
import { curved } from './pieces.js';
import { without } from '../players/feel.js';
import { all as effects } from '../times.js';

const EPS = 1e-4;
// only of the last songs: Undo keeps hundreds of them, and what is worked out from one is larger than itself
const known = fn => { let l = []; return p => { let x = l.find(o => o.p === p); if (!x) l = [x = { p, is: fn(p) }, ...l].slice(0, 8); return x.is; }; };
export const alike = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

const name = s => `${s.i}/${s.k || 0}`;
// a phrase can begin before its section: near the end of one the next counts, too
export function shifts(x, y) {
  if (x.sections === y.sections || alike(x.sections.map(s => [name(s), s.t, s.len]), y.sections.map(s => [name(s), s.t, s.len]))) return () => [0];
  const there = new Map(y.sections.map(s => [name(s), s])), of = s => { const o = s && there.get(name(s)); return o ? [o.t - s.t, o.t + o.len - s.t - s.len] : []; }, last = x.sections.at(-1);
  return t => { const k = x.sections.findIndex(s => t >= s.t - EPS && t < s.t + s.len - EPS), s = k < 0 ? last : x.sections[k], n = x.sections[k + 1]; return [...new Set([...of(s), ...(n && t > n.t - x.bar - EPS ? of(n) : []), ...(k > 0 && t < s.t + x.bar ? of(x.sections[k - 1]) : [])])]; };
}

export function reordered(x, y) {
  const old = y.sections.map(name), row = x.sections.map(s => old.indexOf(name(s))), best = []; let top = null;
  row.forEach((v, k) => { if (v < 0) return; let b = null; for (let j = 0; j < k; j++) if (best[j] && row[j] < v && (!b || best[j].n > b.n)) b = best[j]; best[k] = { n: (b?.n || 0) + 1, k, b }; if (!top || best[k].n > top.n) top = best[k]; });
  const stay = new Set(); for (let b = top; b; b = b.b) stay.add(b.k); const now = new Set(x.sections.map(name)), gone = [];
  y.sections.forEach((s, k) => { if (now.has(name(s))) return; const next = y.sections.slice(k + 1).find(n => now.has(name(n))), at = next ? x.sections.find(n => name(n) === name(next)).t : x.length; gone.push({ s, at }); });
  const len = new Map(y.sections.map(s => [name(s), s.len]));
  return { odd: row.flatMap((v, k) => v < 0 ? [{ at: k, kind: 'new' }] : !stay.has(k) ? [{ at: k, kind: 'moved' }] : Math.abs(len.get(name(x.sections[k])) - x.sections[k].len) > EPS ? [{ at: k, kind: 'longer' }] : []), gone };
}

// Writing out the synths of five thousand notes holds a phone up for a tenth of a second. A note that comes again in the same voice has them written already
const written = new WeakMap(); let texts = new Map(), count = 0;
const idOf = text => { let id = texts.get(text); if (id === undefined) texts.set(text, id = count++); return id; };
function toneOf(p, n, voice, recorded) {
  if (recorded) return idOf(JSON.stringify(n.layers));   // its fades belong to the block, not to the note
  const had = written.get(n.note), amp = n.layers[0]?.a.amp; if (had && had.texts === texts && had.voice === voice && had.n === n.n && had.amp === amp && had.many === n.layers.length && had.scale === p.scale && had.samples === p.samples) return had.id;
  const id = idOf(JSON.stringify(n.layers)); written.set(n.note, { texts, voice, n: n.n, amp, many: n.layers.length, scale: p.scale, samples: p.samples, id }); return id;
}
const soundsOf = p => {
  const x = index(p); return compile({ ...without(p), bpm: 120 }).notes.map(n => { const unit = typeof n.unit === 'number' ? n.unit : +/\/(\d+)@/.exec(n.unit)[1], t = x.tracks.get(n.track), voice = t.voices[n.note.x || 0]; return { t: n.t, end: t.kind === 'drums' ? n.t + 0.1 : Math.min(n.end, n.t + Math.max(n.note.l, 0.25)), track: n.track, clip: n.clip, i: n.note.i, n: n.n, l: n.note.l, row: voice?.row ?? 0, ...((tone => ({ tone: `${n.track}|${unit}|${tone}`, key: `${n.track}|${unit}|${n.note.w || ''}|${tone}` }))(toneOf(p, n, voice, t.kind === 'audio'))) }; });
};
let sounds = known(soundsOf);
// numbers of two rounds must not be compared, so everything that carries one goes together
const forget = () => { if (texts.size > 20000) { texts = new Map(); sounds = known(soundsOf); } };
const spot = t => Math.round(t * 500 + 0.137), audible = p => { const solo = p.tracks.some(t => t.solo); return t => !t.mute && (!solo || Boolean(t.solo)); };
/** whether the instruments play the same in both, whatever words are sung to it */
export function sameNotes(x, y) { forget(); const l = p => sounds(p).map(n => `${spot(n.t)}|${spot(n.end)}|${n.tone}`).sort(); return x.bpm === y.bpm && alike(l(x), l(y)); }
function only(x, y) {
  const there = new Set(sounds(y).map(n => `${spot(n.t)}|${n.key}`)), by = shifts(x, y); return sounds(x).filter(n => !by(n.t).some(d => [0, 1, -1].some(e => there.has(`${spot(n.t + d) + e}|${n.key}`))));
}
const SETTINGS = ['vol', 'pan', 'strip', 'rack', 'duck', 'send', 'group', 'moves', 'exact'], plain = mix => { const { lines, ...rest } = mix || {}; return rest; };
export const reset = (x, y) => { const Y = index(y).tracks, on = audible(x), was = audible(y); return x.tracks.filter(t => { const o = Y.get(t.id); return o && o !== t && ((t.vol ?? 1) !== (o.vol ?? 1) || SETTINGS.slice(1).some(k => !alike(t[k] || 0, o[k] || 0)) || on(t) !== was(o) || (t.fx !== o.fx && !alike(t.fx.map(u => [u.fx, u.a, u.auto]), o.fx.map(u => [u.fx, u.a, u.auto])))); }).map(t => t.id); };

export function bars(p, list) {
  const out = []; for (const [a, b] of [...list].sort((m, n) => m[0] - n[0])) { const f = Math.max(Math.floor(a / p.bar + EPS) * p.bar, 0), t = Math.max(Math.ceil((b - 0.3) / p.bar) * p.bar, f + p.bar), l = out.at(-1); if (l && f <= l[1] + p.bar + EPS) l[1] = Math.max(l[1], t); else out.push([f, t]); } return out;
}
export function heard(x, y) {
  forget();
  const X = index(x), Y = index(y), clips = new Map(), notes = new Set(), mine = only(x, y), theirs = only(y, x), on = audible(x), back = shifts(y, x), at = [], bent = curved(y, x), set = reset(x, y), tracks = [...new Set([...set, ...x.tracks.filter(t => bent.has(t.id)).map(t => t.id)]), ...x.tracks.filter(t => !Y.tracks.has(t.id)).map(t => t.id)], order = x.sections === y.sections ? { odd: [], gone: [] } : reordered(x, y), sections = new Map(order.odd.map(o => [o.at, o.kind]));
  for (const n of mine) { notes.add(`${n.clip} ${n.i}`); clips.set(n.clip, 'changed'); if (on(X.tracks.get(n.track))) at.push([n.t, n.end]); }
  const all = new Map(), left = new Map(); for (const n of sounds(x)) all.set(n.clip, (all.get(n.clip) || 0) + 1); for (const n of mine) left.set(n.clip, (left.get(n.clip) || 0) + 1); for (const id of clips.keys()) if (left.get(id) === all.get(id) && !Y.clips.has(id)) clips.set(id, 'new');
  const gone = theirs.flatMap(n => { const d = back(n.t)[0]; return d === undefined ? [] : [{ ...n, t: n.t + d, end: n.end + d }]; }), had = new Map(); for (const n of theirs) had.set(n.clip, (had.get(n.clip) || 0) + 1);
  for (const n of gone) { const c = X.lanes.get(n.track)?.find(k => !k.mute && n.t >= k.t - EPS && n.t < k.t + k.len - EPS); if (c && !clips.has(c.id)) clips.set(c.id, 'changed'); const t = X.tracks.get(n.track) || Y.tracks.get(n.track); if (X.tracks.has(n.track) ? on(t) : true) at.push([n.t, n.end]); }
  const full = new Map(); for (const n of sounds(y)) full.set(n.clip, (full.get(n.clip) || 0) + 1);
  const lost = [...had].flatMap(([id, k]) => { const c = Y.clips.get(id), track = Y.pats.get(c.p).track, d = back(c.t)[0]; if (k !== full.get(id) || d === undefined || (X.lanes.get(track) || []).some(o => !o.mute && o.t < c.t + d + c.len - EPS && c.t + d < o.t + o.len - EPS)) return []; return [{ track, t: c.t + d, len: c.len }]; });
  for (const o of order.odd) at.push([x.sections[o.at].t, x.sections[o.at].t + x.sections[o.at].len]); for (const g of order.gone) at.push([Math.max(g.at - x.bar, 0), g.at + x.bar]);
  for (const n of sounds(x)) { const c = bent.get(n.track); if (tracks.includes(n.track) && (set.includes(n.track) || !c || (n.end > c.at[0] && n.t < c.at[1]))) at.push([n.t, n.end]); } if (bent.has('mix')) at.push(bent.get('mix').at);
  const spun = p => effects(p).map(f => { const { id, t, len, ...e } = f.e; return { f, key: `${f.clip ? index(p).pats.get(f.clip.p).track : e.track || ''} ${JSON.stringify([+len.toFixed(3), e])}` }; }), ex = spun(x), ey = spun(y), like = (o, l, by) => l.some(k => k.key === o.key && by(o.f.t).some(d => Math.abs(k.f.t - o.f.t - d) < 1e-3)), there = shifts(x, y);
  for (const o of ex) if (!like(o, ey, there)) { at.push([o.f.t, o.f.t + o.f.len]); if (o.f.clip && !clips.has(o.f.clip.id)) clips.set(o.f.clip.id, 'changed'); } for (const o of ey) if (!like(o, ex, back)) { const d = back(o.f.t)[0]; if (d !== undefined) at.push([o.f.t + d, o.f.t + d + o.f.len]); if (o.f.clip && X.clips.has(o.f.clip.id) && !clips.has(o.f.clip.id)) clips.set(o.f.clip.id, 'changed'); }
  const whole = x.bpm !== y.bpm || !alike(plain(x.mix), plain(y.mix)) || !alike(x.master, y.master) || !alike(x.feel || 0, y.feel || 0); return { clips, notes, tracks, sections, gone, lost, whole, spans: whole ? [[0, x.length]] : bars(x, at) };
}
export function spotFor(p, what, near = -1) {
  const s = what.spans; if (!s.length || s.some(([a, b]) => near >= a - EPS && near < b - 0.5)) return null;
  const long = s.reduce((n, [a, b]) => n + b - a, 0) > p.length * 0.4, hook = long && p.sections.find(k => k.hook), at = hook && s.find(([a, b]) => a < hook.t + hook.len - EPS && b > hook.t + EPS); return at ? Math.max(at[0], hook.t) : s[0][0];
}
export { assembled, graft, grafted, redone, hunks, mixed } from './pieces.js';
