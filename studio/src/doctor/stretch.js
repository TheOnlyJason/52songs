import { index } from '../model.js';
import { facts } from '../brain/facts.js';
import { sounding } from '../score.js';
import { made, voicesOf } from './kin.js';
import { BANDS, HOP, hear, spread } from './ear.js';

export const LONG = 20;
export function stretches(p, f = facts(p)) {
  const secs = 60 / p.bpm, cut = (key, s) => { const n = Math.max(1, Math.min(s.bars[1] - s.bars[0] + 1, Math.ceil(LONG / (p.bar * secs)))); return { key, i: s.i, name: s.name, from: s.from, to: s.from + n * p.bar, bars: [s.bars[0], s.bars[0] + n - 1], whole: s.bars }; };
  // where somebody sings is where it matters: the loudest hook without the voice says nothing about how the voice stands in the band
  const x = index(p), own = new Set(voicesOf(p).filter(id => !made(id) && !x.tracks.get(id).mute)), sung = s => p.clips.reduce((n, c) => !c.mute && own.has(x.pats.get(c.p).track) ? n + Math.max(Math.min(c.t + c.len, s.to) - Math.max(c.t, s.from), 0) : n, 0) > (s.to - s.from) * 0.4;
  const played = f.sections.filter(s => s.plays.length), most = all => { const there = all.filter(sung), l = there.length ? there : all; return [...l].sort((a, b) => b.energy - a.energy || a.i - b.i)[0]; }; if (!played.length) return [];
  const hook = most(played.filter(s => s.hook)) || most(played.filter(s => s.kind === 'hook')) || most(played), verses = played.filter(s => s.kind === 'verse' && s !== hook), verse = verses.find(sung) || verses[0] || most(played.filter(s => s !== hook && !['intro', 'outro', 'hook'].includes(s.kind) && s.energy < hook.energy));
  return [cut('hook', hook), ...(verse ? [cut('verse', verse)] : [])];
}
export function beside(into, from, track, id, row) {
  const x = index(from), t = x.tracks.get(track), mine = new Map(); const patterns = from.patterns.filter(q => q.track === track).map(q => { mine.set(q.id, `${id}:${q.id}`); return { ...q, id: `${id}:${q.id}`, track: id, notes: row === undefined ? q.notes : q.notes.filter(n => t.voices[n.x || 0]?.row === row) }; });
  return { ...into, scale: { ...into.scale, ...from.scale }, samples: { ...into.samples, ...from.samples }, tracks: [...into.tracks, { ...t, id, mute: undefined, solo: into.tracks.some(k => k.solo) || undefined }], patterns: [...into.patterns, ...patterns], clips: [...into.clips, ...from.clips.filter(c => mine.has(c.p)).map(c => ({ ...c, id: `${id}:${c.id}`, p: mine.get(c.p), h: undefined }))] };
}
export const hits = (p, track, row, from, to) => { const x = index(p).tracks.get(track), out = []; for (const h of sounding(p, track, from, to)) if (row === undefined || x.voices[h.m.x || 0]?.row === row) out.push((h.t - from) * 60 / p.bpm); return [...new Set(out)].sort((a, b) => a - b); };

export function wayOut(p) { const m = p.mix || {}; if ((m.rack || []).some(u => !u.off) || m.pan || (m.strip && Object.keys(m.strip).length) || p.master.some(u => u.fx !== 'level')) return null; return 0.3 * (m.vol ?? 1) * p.master.reduce((g, u) => g * (u.a.amp ?? 1), 1); }
export const KICK = '~kick';
const TENTH = 441;             // 10 ms, about the limiter's grip
export function heardFrom(p, s, parts, f = facts(p)) {
  const { rate } = parts, tracks = {}, l = parts.mix[0].length, sum = [new Float32Array(l), new Float32Array(l)]; let kick = null;
  for (const id in parts.tracks) { const x = hear(parts.tracks[id], rate); if (id === KICK) { kick = x; continue; } tracks[id] = x; if (x.peak > 1e-5) for (const k of [0, 1]) for (let i = 0, a = sum[k], b = parts.tracks[id][k]; i < l; i++) a[i] += b[i]; }
  const mix = hear(parts.mix, rate), n = Math.floor(l / TENTH), tops = new Float32Array(n); for (let i = 0; i < n; i++) { let m = 0; for (let k = i * TENTH; k < (i + 1) * TENTH; k++) { const a = Math.abs(sum[0][k]), b = Math.abs(sum[1][k]); if (a > m) m = a; if (b > m) m = b; } tops[i] = m; }
  let out = wayOut(p); const direct = out !== null; if (!direct) { const all = Object.values(tracks), r = []; for (let q = 0; q < mix.frames; q++) { let a = 0, b = 0; for (let k = 8; k < BANDS; k++) { const o = q * BANDS + k; a += mix.ll[o] + mix.rr[o]; for (const t of all) b += t.ll[o] + t.rr[o]; } if (b > 1e-6) r.push(Math.sqrt(a / b)); } r.sort((a, b) => a - b); out = r[Math.floor(r.length * 0.8)] || 0.3; }
  // behind effects of the whole mix, a limiter for one, the sum of the instruments says nothing about the peaks
  if (direct) for (let i = 0; i < n; i++) tops[i] *= out; else for (let i = 0; i < n; i++) { let m = 0; for (const c of parts.mix) for (let k = i * TENTH; k < (i + 1) * TENTH; k++) m = Math.max(m, Math.abs(c[k])); tops[i] = m; }
  // Instruments that play the same low notes add up or cancel, and the output takes away the deepest bass: neither shows in the sum of their powers. Kept through every foretold change.
  const heard = spread(mix), apart = new Float64Array(BANDS); for (const t of Object.values(tracks)) spread(t).forEach((v, k) => { apart[k] += v; }); const leaves = heard.map((v, k) => apart[k] > 1e-12 ? v / apart[k] : 0);
  const hit = kick && f.drums ? [...new Set(hits(p, f.drums.track, f.drums.kick, s.from, s.to).map(t => Math.round(t * rate / HOP)))].filter(q => q < mix.frames) : [];
  return { ...s, secs: l / rate, tracks, kick: hit.length ? kick : null, kickOf: f.drums?.track, hits: hit, mix, out, tops, leaves };
}
