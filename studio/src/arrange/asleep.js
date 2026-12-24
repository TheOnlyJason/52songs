import { index, round } from '../model.js';
import { extent, sumOf } from '../loop/flip.js';
import { lives } from '../loop/follow.js';

const EPS = 1e-3, near = (a, b) => Math.abs(a - b) < 0.02, soundOf = (tracks, q) => tracks.get(q.track)?.voices[q.notes[0]?.x || 0]?.layers[0]?.y.slice(1);
const free = (name, taken) => { let s = name, n = 2; while (taken.has(s)) s = `${name}_${n++}`; taken.add(s); return s; };
/** the recordings that were made from notes and still know them: {name of the sound: flip} */
export const minding = p => new Map(Object.entries(p.samples).filter(([, s]) => s.of?.flip && lives(p, s.of.flip)).map(([name, s]) => [name, s.of.flip]));

/**
 * The song p was put together anew as q. Under every place where such a recording plays now, its notes sleep again. Each place has notes and a sound of its own to mind:
 * with one for all, the way back in the second chorus would change the first.
 */
export function slept(p, q) {
  const flips = minding(p); if (!flips.size) return q; const old = index(p), clipIds = new Set(q.clips.map(c => c.id)), names = new Set(Object.keys(q.samples)); let { tracks, patterns, clips, samples } = q; const asleep = [];
  for (const [name, flip] of flips) {
    const { from } = extent(p, flip), notes = flip.clips.map(id => old.clips.get(id)).filter(Boolean), rows = new Set(notes.map(c => old.pats.get(c.p).track)), byId = new Map(tracks.map(t => [t.id, t])), own = new Set(patterns.filter(l => byId.get(l.track)?.kind === 'audio' && soundOf(byId, l) === name).map(l => l.id)), at = c => c.t - (flip.put?.[c.id] ?? (c.off || 0)); const places = [];
    for (const c of clips) if (own.has(c.p) && !c.mute) { const zero = at(c), place = places.find(x => near(x.zero, zero) && x.p === c.p); if (place) place.on.push(c); else places.push({ zero, p: c.p, on: [c] }); }
    let first = true; for (const { zero, p: loop, on } of places) {
      const a = Math.min(...on.map(c => c.t)), z = Math.max(...on.map(c => c.t + c.len)), whole = !['back', 'half'].includes(flip.way || 'plain'), by = zero - from, laid = notes.flatMap(c => {
        const start = Math.max(c.t + by, whole ? a : -Infinity), end = Math.min(c.t + by + c.len, whole ? z : Infinity); if (end - start < EPS) return []; const late = start - c.t - by, len = old.pats.get(c.p).len, off = round(((c.off || 0) + late) % len), { off: _, ...rest } = c; return [{ ...rest, t: round(start), len: round(end - start), ...(off > EPS ? { off } : {}), mute: true }];
      });
      const live = clips.some(c => { const l = old.pats.get(c.p) || patterns.find(x => x.id === c.p); return !c.mute && rows.has(l.track) && laid.some(o => o.t < c.t + c.len - EPS && o.t + o.len > c.t + EPS); }), fits = laid.length && !live && laid.every(c => c.t > -EPS) && (whole || on.length === 1 && !(on[0].off > EPS) && laid.every(c => c.t + c.len < q.length + EPS)); if (!fits) continue;
      const under = laid.map(c => { const id = free(c.id, clipIds); return { ...c, id }; }), span = { from: Math.min(...under.map(c => c.t)), to: Math.max(...under.map(c => c.t + c.len)) }, put = Object.fromEntries(on.map(c => [c.id, round(c.t - span.from)]).filter(([id, beat]) => Math.abs(beat - (on.find(c => c.id === id).off || 0)) > EPS)), { put: _, ...kept } = flip, mind = { ...kept, clips: under.map(c => c.id), ...span, ...(Object.keys(put).length ? { put } : {}) }; asleep.push([first ? name : null, name, mind, loop, on]); clips = [...clips, ...under]; first = false;
    }
    if (first) { const { of: _, ...plain } = samples[name]; samples = { ...samples, [name]: plain }; }
  }
  for (const [mine, name, mind, loop, on] of asleep) {
    if (mine) { samples = { ...samples, [name]: { ...samples[name], of: { ...p.samples[name].of, flip: mind } } }; continue; }
    const key = free(name, names), l = patterns.find(x => x.id === loop), t = tracks.find(x => x.id === l.track), id = free(l.id, new Set(patterns.map(x => x.id))), places = new Set(on.map(c => c.id)); samples = { ...samples, [key]: { ...p.samples[name], of: { ...p.samples[name].of, flip: mind } } }; const x = t.voices.length, voice = t.voices[l.notes[0].x || 0];
    tracks = tracks.map(k => k === t ? { ...t, voices: [...t.voices, { ...voice, layers: voice.layers.map(o => ({ ...o, y: `*${key}` })) }] } : k); patterns = [...patterns, { ...l, id, notes: l.notes.map(m => ({ ...m, x })) }]; clips = clips.map(c => places.has(c.id) ? { ...c, p: id } : c);
  }
  const has = new Set(patterns.map(l => l.id)), out = { ...q, tracks, samples, patterns: [...patterns, ...[...new Set(clips.map(c => c.p))].filter(id => !has.has(id)).map(id => old.pats.get(id))], clips: [...clips].sort((a, b) => a.t - b.t) };
  // the sound is the one from before: it is made anew only when somebody changes a note
  return { ...out, samples: Object.fromEntries(Object.entries(samples).map(([k, s]) => [k, s.of?.flip && lives(out, s.of.flip) ? { ...s, of: { ...s.of, flip: { ...s.of.flip, sum: sumOf(out, s.of.flip) } } } : s])) };
}
