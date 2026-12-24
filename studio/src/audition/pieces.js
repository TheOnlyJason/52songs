import { facts } from '../brain/facts.js';
import { index, splitClips } from '../model.js';
import { BANDS, HOP, hear, spread } from '../doctor/ear.js';
import { KICK, beside, heardFrom, hits, wayOut } from '../doctor/stretch.js';

const GAP = 0.6, EPS = 1e-3;
/** An engine takes longer to start than to play, so stretches are played one after the other in one go. Curves drawn over the song would not come along: then null. */
export function joined(p, list) {
  if (p.mix?.lines || p.tracks.some(t => t.lines) || p.times?.length || p.master.some(u => u.auto) || p.tracks.some(t => (t.fx || []).some(u => u.auto || u.on?.length))) return null;
  const clips = [], places = [], gap = Math.ceil(GAP * p.bpm / 60); let at = 0; for (const { from, to } of list) { let q = p; for (const edge of [from, to]) [q] = splitClips(q, q.clips.filter(c => c.t < edge && c.t + c.len > edge).map(c => c.id), edge); for (const c of q.clips) if (c.t >= from - EPS && c.t + c.len <= to + EPS) clips.push({ ...c, id: `${places.length}:${c.id}`, t: c.t - from + at }); places.push({ from: at, to: at + to - from }); at += to - from + gap; }
  return { project: { ...p, clips: clips.sort((a, b) => a.t - b.t), sections: [], length: at }, places };
}
export const withKick = p => { const d = facts(p).drums; return d?.kick != null && !index(p).tracks.get(d.track).mute ? [beside(p, p, d.track, KICK, d.kick), [KICK]] : [p, []]; };

/** Only what is new has to be played: [project with these instruments and whoever they duck for, ids to hear]. null when more than single instruments is different. */
export function lean(before, after, scope) {
  if (scope.whole || !scope.exact || !scope.tracks.length || scope.gone.length || after.tracks.some(t => t.solo) || before.tracks.some(t => t.solo) || JSON.stringify(before.groups || 0) !== JSON.stringify(after.groups || 0) || after.tracks.some(t => t.group && scope.tracks.some(k => k.id === t.id))) return null;
  const drums = facts(after).drums?.track, ids = new Set(scope.tracks.map(t => t.id)); for (const t of after.tracks) if (t.duck && ids.has(t.duck.by)) ids.add(t.id); const [full, aside] = ids.has(drums) ? withKick(after) : [after, []], by = new Set(full.tracks.filter(t => ids.has(t.id) && t.duck).map(t => t.duck.by)), stay = new Set([...ids, ...by, ...aside]), own = new Set(full.patterns.filter(q => stay.has(q.track)).map(q => q.id));
  return { project: { ...full, tracks: full.tracks.filter(t => stay.has(t.id)), patterns: full.patterns.filter(q => own.has(q.id)), clips: full.clips.filter(c => own.has(c.p)) }, tracks: [...ids, ...aside], aside, ids: [...ids] };
}

const powers = (tracks, frames) => { const o = new Float64Array(frames); for (const id in tracks) { const t = tracks[id]; for (let f = 0; f < frames; f++) { let s = 0; for (let k = f * BANDS; k < (f + 1) * BANDS; k++) s += t.ll[k] + t.rr[k]; o[f] += s; } } return o; };
/** The waves of these instruments added up, which is what one hears: doublings add to each other, low notes cancel. */
const summed = (list, n) => { const out = [new Float32Array(n), new Float32Array(n)]; for (const [l, r] of list) { for (let i = 0; i < n; i++) { out[0][i] += l[i] || 0; out[1][i] += r[i] || 0; } } return out; };
const together = (waves, tracks, n, rate) => { const heard = spread(hear(summed(waves, n), rate)), apart = new Float64Array(BANDS); for (const t of tracks) spread(t).forEach((v, k) => { apart[k] += v; }); return heard.map((v, k) => apart[k] > 1e-12 ? v / apart[k] : 0); };
/** The new version of a stretch, made of the old one and the instruments that are different. */
export function renewed(old, before, after, s, parts, waves) {
  const frames = old.mix.frames, f = facts(after), tracks = { ...old.tracks }, there = new Set(after.tracks.map(t => t.id)); for (const id in tracks) if (!there.has(id)) delete tracks[id]; let kick = old.kick; for (const id in parts.tracks) { const h = hear(parts.tracks[id], parts.rate); if (id === KICK) kick = h; else tracks[id] = h; }
  const p0 = powers(old.tracks, frames), p1 = powers(tracks, frames), out = wayOut(after) ?? old.out, mv = out / Math.max(old.out, 1e-6), d = f.drums, rate = parts.rate, hit = kick && d ? [...new Set(hits(after, d.track, d.kick, s.from, s.to).map(t => Math.round(t * rate / HOP)))].filter(q => q < frames) : [];
  let { leaves } = old; if (waves) { const n = waves.length, { length, ...was } = waves, now = Object.fromEntries(Object.entries(was).filter(([id]) => there.has(id))); for (const id in parts.tracks) if (id !== KICK) now[id] = parts.tracks[id]; const g0 = together(Object.values(was), Object.values(old.tracks), n, rate), g1 = together(Object.values(now), Object.values(tracks), n, rate); leaves = old.leaves.map((v, k) => g0[k] > 1e-3 ? v * g1[k] / g0[k] : v); }
  return { ...old, ...s, leaves, tracks, kick: hit.length ? kick : null, kickOf: d?.track, hits: hit, out, tops: old.tops.map((v, i) => { const q = Math.min(Math.floor(i * 441 / HOP), frames - 1); return v * mv * Math.sqrt(p1[q] / Math.max(p0[q], 1e-12)); }) };
}
export { heardFrom };
