// Which part of the song the Mix Doctor listens to, and copies of instruments that are heard beside the mix. Pure.
import { index } from '../model.js';
import { facts } from '../brain/facts.js';
import { sounding } from '../score.js';
import { BANDS, HOP, hear } from './ear.js';

export const LONG = 20;   // seconds of a section are enough to judge it
/** [{key: 'hook' | 'verse', i, name, from, to, bars: [first, last]}], the hook first; a song without sections of these kinds: its fullest and its thinnest part that has enough in it. Beats */
export function stretches(p, f = facts(p)) {
  const secs = 60 / p.bpm, cut = (key, s) => { const n = Math.max(1, Math.min(s.bars[1] - s.bars[0] + 1, Math.ceil(LONG / (p.bar * secs)))); return { key, i: s.i, name: s.name, from: s.from, to: s.from + n * p.bar, bars: [s.bars[0], s.bars[0] + n - 1], whole: s.bars }; };
  const played = f.sections.filter(s => s.plays.length), most = l => [...l].sort((a, b) => b.energy - a.energy || a.i - b.i)[0]; if (!played.length) return [];
  const hook = most(played.filter(s => s.hook)) || most(played.filter(s => s.kind === 'hook')) || most(played), verses = played.filter(s => s.kind === 'verse' && s !== hook), verse = verses[0] || most(played.filter(s => s !== hook && !['intro', 'outro', 'hook'].includes(s.kind) && s.energy < hook.energy));
  return [cut('hook', hook), ...(verse ? [cut('verse', verse)] : [])];
}
/** `into` with one instrument of `from` once more, under another id; row: only this drum. The copy is never muted and ends up behind the others */
export function beside(into, from, track, id, row) {
  const x = index(from), t = x.tracks.get(track), mine = new Map(); const patterns = from.patterns.filter(q => q.track === track).map(q => { mine.set(q.id, `${id}:${q.id}`); return { ...q, id: `${id}:${q.id}`, track: id, notes: row === undefined ? q.notes : q.notes.filter(n => t.voices[n.x || 0]?.row === row) }; });
  return { ...into, scale: { ...into.scale, ...from.scale }, samples: { ...into.samples, ...from.samples }, tracks: [...into.tracks, { ...t, id, mute: undefined, solo: into.tracks.some(k => k.solo) || undefined }], patterns: [...into.patterns, ...patterns], clips: [...into.clips, ...from.clips.filter(c => mine.has(c.p)).map(c => ({ ...c, id: `${id}:${c.id}`, p: mine.get(c.p), h: undefined }))] };
}
/** seconds after `from` at which a drum is hit (or an instrument plays) */
export const hits = (p, track, row, from, to) => { const x = index(p).tracks.get(track), out = []; for (const h of sounding(p, track, from, to)) if (row === undefined || x.voices[h.m.x || 0]?.row === row) out.push((h.t - from) * 60 / p.bpm); return [...new Set(out)].sort((a, b) => a - b); };

/** how much louder or softer the sound of all instruments together gets on its way to the limiter: known when only level effects lie between, else null */
export function wayOut(p) { const m = p.mix || {}; if ((m.rack || []).some(u => !u.off) || m.pan || (m.strip && Object.keys(m.strip).length) || p.master.some(u => u.fx !== 'level')) return null; return 0.3 * (m.vol ?? 1) * p.master.reduce((g, u) => g * (u.a.amp ?? 1), 1); }
export const KICK = '~kick';   // the id of the copy that plays the kick alone
const TENTH = 441;             // 10 ms: the limiter's grip
/**
 * What renderParts() gave, as numbers: {key, name, from, to, bars, secs, tracks: {id: hear()}, kick, hits, mix, out, tops}
 * hits: frames in which the kick is hit; out: the factor from the sum of the instruments to the limiter; tops: the highest point of every 10 ms on arriving there (1 = full scale)
 */
export function heardFrom(p, s, parts, f = facts(p)) {
  const { rate } = parts, tracks = {}, l = parts.mix[0].length, sum = [new Float32Array(l), new Float32Array(l)]; let kick = null;
  for (const id in parts.tracks) { const x = hear(parts.tracks[id], rate); if (id === KICK) { kick = x; continue; } tracks[id] = x; if (x.peak > 1e-5) for (const k of [0, 1]) for (let i = 0, a = sum[k], b = parts.tracks[id][k]; i < l; i++) a[i] += b[i]; }
  const mix = hear(parts.mix, rate), n = Math.floor(l / TENTH), tops = new Float32Array(n); for (let i = 0; i < n; i++) { let m = 0; for (let k = i * TENTH; k < (i + 1) * TENTH; k++) { const a = Math.abs(sum[0][k]), b = Math.abs(sum[1][k]); if (a > m) m = a; if (b > m) m = b; } tops[i] = m; }
  let out = wayOut(p); if (out === null) { const all = Object.values(tracks), r = []; for (let q = 0; q < mix.frames; q++) { let a = 0, b = 0; for (let k = 8; k < BANDS; k++) { const o = q * BANDS + k; a += mix.ll[o] + mix.rr[o]; for (const t of all) b += t.ll[o] + t.rr[o]; } if (b > 1e-6) r.push(Math.sqrt(a / b)); } r.sort((a, b) => a - b); out = r[Math.floor(r.length * 0.8)] || 0.3; }
  for (let i = 0; i < n; i++) tops[i] *= out;
  const hit = kick && f.drums ? [...new Set(hits(p, f.drums.track, f.drums.kick, s.from, s.to).map(t => Math.round(t * rate / HOP)))].filter(q => q < mix.frames) : [];
  return { ...s, secs: l / rate, tracks, kick: hit.length ? kick : null, kickOf: f.drums?.track, hits: hit, mix, out, tops };
}
