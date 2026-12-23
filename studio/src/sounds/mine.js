// The person's own samples: what kind of sound a file is, as a hit, as an instrument or as a loop, and a loop cut into its hits. Pure; own.js reads the files.
import * as M from '../model.js';
import { envelope } from './measure.js';
import { DRUMS, library } from './library.js';
import { alike, read } from './find.js';

const FULL = ['amp_slide', 'pan_slide', 'lpf_min_slide', 'threshold_slide', 'slope_below_slide', 'slope_above_slide', 'clamp_time_slide', 'relax_time_slide', 'pre_amp_slide'], BASIC = ['amp_slide', 'pan_slide'], L2 = Math.log2, r5 = x => Math.round(x * 1e5) / 1e5;
/** seconds at which something new begins */
export function hits(left, right, rate) {
  right ||= left; const sharp = x => { const y = new Float32Array(x.length); for (let i = 2; i < x.length; i++) y[i] = x[i] - 1.6 * x[i - 1] + 0.62 * x[i - 2]; return y; }, l = sharp(left), { v, step } = envelope(l, right === left ? l : sharp(right), rate, 10), max = Math.max(...v), back = Math.max(Math.round(0.03 / step), 2), out = []; if (!(max > 1e-9)) return out;
  for (let i = 0; i < v.length; i++) { let before = 0; for (let k = Math.max(i - back - 2, 0); k < i - 1; k++) before = Math.max(before, v[k]); const now = Math.max(v[i], v[i + 1] || 0); if (now > max * 4e-3 && now > before * 3.2 && (!out.length || i * step - out.at(-1) > 0.07)) { let a = i; while (a > 0 && v[a - 1] < v[a] && v[a] > now * 0.02 && i - a < 4) a--; out.push(Math.max(a * step - 0.002, 0)); } } return out;
}
/** beats in a loop: from "95 bpm" in the name, or the number of beats that makes a usual tempo when its hits lie on that grid; null when it is no loop with a beat */
export function beatsOf(name, seconds, starts) {
  const m = /(?:^|[^\d])(\d{2,3})\s*-?_?bpm/i.exec(name) || /bpm\s*-?_?(\d{2,3})/i.exec(name); if (m && +m[1] >= 50 && +m[1] <= 200) { const b = seconds * m[1] / 60, n = Math.round(b); if (n >= 1 && Math.abs(b - n) < 0.12 * Math.sqrt(n)) return n; }
  if (seconds < 1.1 || starts.length < 4) return null; let best = null; for (const n of [2, 3, 4, 6, 8, 12, 16, 24, 32, 64]) { const bpm = n * 60 / seconds; if (bpm < 72 || bpm > 170) continue; const s = seconds / n / 4, first = starts[0] < s / 2 ? starts[0] : 0, near = starts.filter(t => Math.abs((t - first) / s - Math.round((t - first) / s)) * s < 0.022).length / starts.length, mark = near - Math.abs(Math.log2(bpm / 110)) * 0.12 - ([3, 6, 12, 24].includes(n) ? 0.1 : 0); if (near > 0.6 && (!best || mark > best.mark)) best = { n, mark }; } return best?.n || null;
}
/** the kind of sound: by the name of the file, or else that of the sounds of the library with the nearest numbers */
export function guess(name, f, seconds, starts, beats) {
  const words = read(name.replace(/\.\w{2,4}$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_\-.\d]+/g, m => /808|909/.test(m) ? ' 808 ' : ' ')).kinds, long = seconds > 1.6 && starts.length > 5; if (/\bloop|\bbreak|\d\s*bpm/i.test(name) && seconds > 1.1) return 'loop'; const k = words.find(x => x !== '808') || words[0]; if (k && !(long && beats && DRUMS.has(k))) return k; if (long && beats) return 'loop';
  if (seconds > 3 && f.len > 2.5 && (f.noise > 0.15 || !f.hz || f.attack > 300)) return 'texture'; const note = f.clear > 0.7 && f.hz > 0, d = s => { const g = s.f, same = L2((g.hz || g.bright) / (f.hz || f.bright)); return -Math.log(alike(f, g) + 1e-6) + (note !== (g.clear > 0.7 && g.hz > 0) ? 0.8 : 0) + (DRUMS.has(s.kind) && note ? Math.min(Math.abs(same), 2) : 0) * 0.8 + Math.abs(g.low - f.low) * 2 + Math.abs(g.noise - f.noise) * 1.5 + Math.abs(L2((g.attack + 8) / (f.attack + 8))) * 0.25; };
  if (f.low > 0.7 && f.len < 0.45 && f.punch > -4) return 'kick';
  const near = library().filter(s => !s.own && !['loop', 'sub'].includes(s.kind) && (s.kind !== 'texture' || seconds > 2)).map(s => ({ k: s.kind, d: d(s) })).sort((a, b) => a.d - b.d).slice(0, 7), votes = {}; for (const n of near) votes[n.k] = (votes[n.k] || 0) + Math.exp(-n.d * 1.5); return Object.keys(votes).sort((a, b) => votes[b] - votes[a])[0] || 'perc';
}
const tidy = name => { const s = name.replace(/\.\w{2,4}$/, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) || 'My sound'; return s[0].toUpperCase() + s.slice(1); };
export const asPitched = kind => !DRUMS.has(kind) && !['fx', 'loop', 'texture'].includes(kind);
/**
 * A sound of the library made from a file: about {src, name, kind, seconds, channels, f, beats?, root?}. A hit or an effect sounds as it is; an instrument is tuned to its notes and ends with them; a loop goes along with the tempo of the song.
 * level: factor that makes it as loud as the others of its kind
 */
export function soundOf(about) {
  const { src, name, kind, seconds, channels, f, beats } = about, key = src.replace(/\W/g, '_'), two = channels > 1, pitched = asPitched(kind), player = pitched ? two ? 'stereo_player' : 'mono_player' : two ? 'basic_stereo_player' : 'basic_mono_player', root = about.root || (f.hz > 25 && f.clear > 0.5 ? r5(69 + 12 * Math.log2(f.hz / 440)) : 60), level = r5(Math.min(about.level || 1, 6));
  const layer = pitched ? { y: `*${key}`, m: 's', amp: level, a: { attack: 0.003, sustain: 0.44, release: 0.05, ...(Math.abs(root - 60) > 1e-3 ? { rate: r5(2 ** ((60 - root) / 12)) } : {}) }, p: player } : { y: `*${key}`, m: 'x', amp: level, a: {}, p: player };
  return { id: src.replace(':', '-'), own: true, name: about.title || tidy(name), kind, tags: ['mine', 'own', ...name.toLowerCase().replace(/\.\w{2,4}$/, '').split(/[^a-z]+/).filter(w => w.length > 2)].slice(0, 12), ...(kind === 'loop' && beats ? { beats } : {}), bpm: 120, scale: { [player]: pitched ? FULL : BASIC }, samples: { [key]: { dur: r5(seconds), players: [player], src } }, voice: { len: pitched ? 1 : r5(Math.min(seconds * 2, 64)), layers: [layer] }, f };
}
/** a loop as single hits: an instrument with a row per hit, that plays the loop at the tempo of the song without changing its pitch. at: beat. Returns [project, track id] */
export function cut(p, sound, starts, seconds, beats, at = 0) {
  const la = sound.voice.layers[0], two = /stereo/.test(la.p), player = two ? 'stereo_player' : 'mono_player', key = la.y.slice(1), from = [...(starts[0] > 0.03 ? [0] : []), ...starts].slice(0, 64), k = beats / seconds, names = from.map((_, i) => `Hit ${i + 1}`);
  const voices = from.map((s, i) => { const e = from[i + 1] ?? seconds; return { row: i, len: r5(Math.max((e - s) * p.bpm / 60, 0.05)), layers: [{ y: la.y, m: 'x', amp: la.amp, a: { start: r5(s / seconds), finish: r5(e / seconds), ...(i < from.length - 1 ? { release: 0.004 } : {}) }, p: player }] }; });
  let [q, id] = M.addTrack(p, { name: sound.name, role: 'drums', kind: 'drums', rows: names, voices, fx: [], scale: { [player]: FULL }, samples: { [key]: { ...(sound.samples?.[key] || p.samples[key] || { dur: seconds }), players: [...new Set([...(p.samples[key]?.players || sound.samples?.[key]?.players || []), player])] } } }), pat; const len = Math.ceil(beats / p.bar - 1e-3) * p.bar; [q, pat] = M.addPattern(q, id, len, sound.name);
  q = M.setNotes(q, pat, from.map((s, i) => ({ t: r5(s * k), n: 60, l: voices[i].len, i, ...(i ? { x: i } : {}) })).filter(n => n.t < len)); [q] = M.addClip(q, pat, at); return [q, id];
}
