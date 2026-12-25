import { groupOf, makeGroup, joinGroup, membersOf } from '../mixer/groups.js';
import * as M from '../model.js';
import * as X from '../times.js';
import * as P from '../tune/plan.js';

export const IDS = { left: 'voice-left', right: 'voice-right', high: 'voice-high', low: 'voice-low', echo: 'voice-echo' }, OURS = new Set(Object.values(IDS));
export const YOURS = 'your-voice', NAME = 'Your voice';
export const isMade = id => OURS.has(id);
const EPS = 1e-3, known = new WeakMap(), nameAt = (t, x = 0) => t.voices[x]?.layers[0].y.slice(1);
/** What was made of a voice, on the rows it has: `as` in the sound says of which recording (src), of which tuning of it (by), at which level of its row (vol), and which seconds of the sung sound it goes with (spans, `at` seconds later in itself). last: only where these are sung for the last time; off: switched off */
export const madeOf = p => p.tracks.filter(t => OURS.has(t.id) && t.kind === 'audio').flatMap(t => t.voices.map((_, x) => { const name = nameAt(t, x), s = p.samples[name]; return { t, x, name, s, as: s?.of?.as }; }));
export const withParts = (p, name, more) => { const s = p.samples[name], as = Object.fromEntries(Object.entries({ ...s.of.as, ...more }).filter(([, v]) => v !== undefined)); return { ...p, samples: { ...p.samples, [name]: { ...s, of: { ...s.of, as } } } }; };
/** Songs from before do not know what belongs to what: their rows stay in sight, until "Make it a record" is pressed again */
export const older = p => madeOf(p).some(m => !m.as);

/** the row that stands for the whole voice. With two rows of recordings nobody could tell which one the doubles go with: then all are shown */
export function leadOf(p) {
  if (!p?.groups) return null; if (!known.has(p)) { const l = membersOf(p, YOURS), own = l.filter(t => !OURS.has(t.id)); known.set(p, own.length === 1 && l.length > 1 && !older(p) ? own[0].id : null); } return known.get(p);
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
export function face(p, t, open) { const ids = facing(p, t.id, open); if (ids.length < 2) return t; const g = groupOf(p, YOURS), l = membersOf(p, YOURS); return { ...t, name: g.name, vol: g.vol ?? 1, mute: Boolean(t.mute), solo: l.every(k => k.solo) }; }

const coloured = (p, color) => color ? { ...p, groups: p.groups.map(g => g.id === YOURS ? { ...g, color } : g) } : p;
/** The recording and what was made of it become one. A voice that the person has put into a group of their own stays there */
export function gathered(p, leads) {
  const x = M.index(p), own = leads.filter(id => x.tracks.has(id)), made = p.tracks.filter(t => OURS.has(t.id)).map(t => t.id); if (!made.length || own.some(id => x.tracks.get(id).group && x.tracks.get(id).group !== YOURS)) return p;
  const ids = [...own, ...made].filter(id => x.tracks.get(id).group !== YOURS); return !ids.length ? p : groupOf(p, YOURS) ? joinGroup(p, ids, YOURS) : coloured(makeGroup(p, ids, NAME, YOURS)[0], x.tracks.get(own[0])?.color);
}

/** the fader of the whole voice is that of its group: the row of the recording has been used up to bring it in front of the band */
export const volumeOf = (p, id) => id === leadOf(p) ? groupOf(p, YOURS).vol ?? 1 : M.index(p).tracks.get(id).vol ?? 1;
export const withVolume = (p, id, vol) => id === leadOf(p) ? { ...p, groups: p.groups.map(g => g.id === YOURS ? { ...g, vol } : g) } : M.setTrack(p, id, { vol });

const stamps = new WeakMap();
/** which singing this is: the same recording, tuned and timed the same. Whether its pauses are quiet does not matter to a double */
export function stampOf(of) {
  if (!of?.notes) return 'raw'; if (!stamps.has(of)) { const l = P.unpack(of.notes), plain = (of.k || 1) === 1 && l.every(P.plain); let h = 5381; if (!plain) for (const c of JSON.stringify([of.k || 1, l.map(({ m: _, ...n }) => n)])) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; stamps.set(of, plain ? 'raw' : h.toString(36)); } return stamps.get(of);
}
// a double that was taken to a row of its own is no voice that could have doubles
const loopless = s => s?.src?.startsWith('own:') && (!s.of || s.of.notes && !s.of.as);
/** the blocks that sing this recording: [{c, t, s}] */
function sung(p, src) { const x = M.index(p), out = []; for (const c of p.clips) { const q = x.pats.get(c.p), t = x.tracks.get(q.track); if (t.kind !== 'audio' || OURS.has(t.id) || !q.notes.length) continue; const s = p.samples[nameAt(t, q.notes[0].x)]; if (loopless(s) && (s.of?.src || s.src) === src) out.push({ c, t, s }); } return out; }
/** sounds that no longer go with the voice as it is sung now: silent until they are made anew (polish.js) */
export const stale = p => madeOf(p).filter(({ as }) => as && !as.off && as.spans.length && sung(p, as.src).some(({ s }) => !s.of?.due && stampOf(s.of) !== as.by));

const cut = (c, d, len) => { const e = X.halves(X.halves(c.e, d)[1], len)[0], { e: _, id: __, p: ___, tk: ____, w: _____, bus: ______, cut: _______, h: ________, ...o } = c; return X.dress(M.faded({ ...o, t: M.round(c.t + d), len: M.round(len), ...(c.fi ? { fa: (c.fa || 0) + d } : {}), ...(c.fo ? { fz: (c.fz || 0) + c.len - d - len } : {}) }), e?.map((k, i) => ({ ...k, id: `${short(k.id || 'e')}~${i}` }))); };
const short = id => { if (id.length <= 40) return id; let h = 5381; for (const c of id) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return `${id.slice(0, 30)}${h.toString(36)}`; };
/**
 * The blocks made of a voice are a consequence of the voice, never something of their own: they are worked out from its blocks after every change to the song, by whatever way it came.
 * Mostly nobody sees them, so where the voice is cut, moved, muted, faded, pitched or gone, they have to be, too. Volume, balance and effects of their rows are the person's.
 */
export function derived(p) {
  const made = madeOf(p); if (!made.length || older(p)) return p; const x = M.index(p), home = leadOf(p), lost = new Set(), clips = []; let q = p;
  const homes = new Set(p.tracks.filter(t => t.kind === 'audio' && !OURS.has(t.id)).flatMap(t => t.voices.map((_, i) => p.samples[nameAt(t, i)])).filter(loopless).map(s => s.of?.src || s.src)), rows = [...new Set(made.map(m => m.t.id))]; for (const id of rows) if (!made.some(m => m.t.id === id && homes.has(m.as.src))) lost.add(id);
  for (const { t: row, x: voice, s: own, as } of made) {
    if (lost.has(row.id) || as.off) continue; let pat = p.patterns.find(o => o.track === row.id && (o.notes[0]?.x || 0) === voice); if (!pat) continue;
    const free = as.last ? [] : null, l = sung(p, as.src).filter(({ s }) => !s.of?.due && stampOf(s.of) === as.by).sort((a, b) => b.c.t - a.c.t);
    for (const { c, t } of l) {
      const up = (c.tr || 0) + (t.tr || 0), beat = 60 / p.bpm * 2 ** (up / 12), from = (c.off || 0) * beat, to = from + c.len * beat, mute = c.mute || t.mute || t.vol === 0; let k = 0;
      for (const [a0, b0] of as.spans) {
        let parts = [[Math.max(a0, from, -as.at), Math.min(b0, to)]]; if (free) for (const [u, v] of free) parts = parts.flatMap(([a, b]) => v <= a || u >= b ? [[a, b]] : [[a, u], [v, b]]);
        for (const [a, b] of parts) {
          if ((b - a) / beat < 0.05) continue; if (free) free.push([a, b]); const { mute: __, tr: ___, g: ____, off: _____, ...o } = cut(c, (a - from) / beat, (b - a) / beat), g = M.round(Math.min((c.g ?? 1) * (t.vol ?? 1) / (as.vol || 1), 20)), tr = up - (row.tr || 0);
          clips.push({ ...o, id: `${row.id.slice(6)}${voice || ''}~${short(c.id)}~${k++}`, p: pat.id, off: M.round((a + as.at) / beat), ...(mute ? { mute: true } : {}), ...(g !== 1 ? { g } : {}), ...(tr ? { tr } : {}) });
        }
      }
    }
  }
  const had = new Map(p.clips.map(c => [c.id, c])), mine = new Set(rows), new_ = clips.map(c => { const o = had.get(c.id), n = Object.fromEntries(Object.entries(c).filter(([k, v]) => v || k === 'g' || k === 't')); return o && alike(o, n) ? o : n; }), rest = p.clips.filter(c => !mine.has(x.pats.get(c.p)?.track) && !/^(left|right|high|low|echo)\d*~.*~\d+$/.test(c.id)), now = new Set(new_), here = p.clips.filter(c => mine.has(x.pats.get(c.p)?.track));
  if (here.length !== new_.length || rest.length + here.length !== p.clips.length || here.some(c => !now.has(c))) q = { ...q, clips: [...rest, ...new_].sort((a, b) => a.t - b.t) };
  for (const id of lost) q = M.removeTrack(q, id); return waves(q, rows.filter(id => !lost.has(id)), home);
}
const alike = (a, b) => { const k = Object.keys(a).filter(i => a[i] !== undefined), l = Object.keys(b); return k.length === l.length && l.every(i => typeof b[i] === 'object' ? JSON.stringify(a[i]) === JSON.stringify(b[i]) : a[i] === b[i]); };
/** effects in time that lie on the row of the voice (a gate, a stop) hold for what was made of it */
function waves(p, rows, home) {
  const all = p.times || [], own = all.filter(e => !(OURS.has(e.track) && /~v\d$/.test(e.id))), more = home ? own.filter(e => e.track === home).flatMap(e => rows.map((id, i) => ({ ...e, id: `${short(e.id)}~v${i}`, track: id }))) : [], next = [...own, ...more].sort((a, b) => a.t - b.t);
  return next.length === all.length && JSON.stringify([...next].sort((a, b) => a.id < b.id ? -1 : 1)) === JSON.stringify([...all].sort((a, b) => a.id < b.id ? -1 : 1)) ? p : { ...p, times: next };
}
/** behind every change; what comes out as it was before is no change */
export function alongside(was, now) { if (!now || now === was || !now.tracks?.some(t => OURS.has(t.id))) return now; const q = derived(now); return q !== now && was && M.same(was, q) ? was : q; }
