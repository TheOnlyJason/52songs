import * as M from '../model.js';
import { refit, resampled } from './stretch.js';

export const TAIL = 1.5, RATE = 44100;
export const WAYS = [
  { id: 'plain', name: 'As it is', about: 'The same sound, as a recording' },
  { id: 'back', name: 'Backwards', about: 'It ends on the beat after it' },
  { id: 'half', name: 'Half speed', about: 'Twice as long, an octave lower' },
  { id: 'down', name: 'An octave down', about: 'Same speed' },
  { id: 'grains', name: 'Grains', about: 'Broken into small pieces' },
];
const EPS = 1e-3, sums = new WeakMap(), PLAYERS = ['mono_player', 'stereo_player'], bare = ({ mute: _, solo: __, ...t }) => t;
const short = s => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = a * 33 ^ c; b = b * 31 ^ c; } return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`; };

export const flipOf = (p, name) => p.samples[name]?.of?.flip;
export function extent(p, flip) { const l = flip.clips.map(id => M.index(p).clips.get(id)).filter(Boolean); return l.length ? { from: Math.min(...l.map(c => c.t)), to: Math.max(...l.map(c => c.t + c.len)) } : flip; }
/** what a recording was made from, as one short word: another word, and it has to be made anew */
export function sumOf(p, flip) {
  const known = sums.get(p) || sums.set(p, new Map()).get(p), key = flip.clips.join(); if (known.has(key)) return known.get(key); const x = M.index(p), clips = flip.clips.map(id => x.clips.get(id)).filter(Boolean), pats = [...new Set(clips.map(c => c.p))].map(id => x.pats.get(id)), tracks = [...new Set(pats.map(q => q.track))].map(id => x.tracks.get(id));
  const { from } = extent(p, flip), files = tracks.filter(t => t.kind === 'audio').flatMap(t => t.voices.map(v => p.samples[v.layers[0].y.slice(1)]?.src)), sum = clips.length ? short(JSON.stringify([p.bpm, p.swing || 0, p.times || 0, clips.map(c => ({ ...bare(c), t: M.round(c.t - from) })), pats, tracks.map(bare), files])) : ''; known.set(key, sum); return sum;
}
/** only what is flipped, awake, and the instruments it steps back for */
export function awake(p, flip) {
  const on = new Set(flip.clips), x = M.index(p), lane = c => x.pats.get(c.p).track, used = new Set(p.clips.filter(c => on.has(c.id)).map(lane)), pushing = new Set([...used].map(id => x.tracks.get(id).duck?.by)); return [{ ...p, tracks: p.tracks.map(({ solo: _, ...t }) => used.has(t.id) ? bare(t) : t), clips: p.clips.filter(c => on.has(c.id) || !used.has(lane(c)) && pushing.has(lane(c))).map(c => on.has(c.id) ? bare(c) : c) }, [...used]];
}

const reversed = x => Float32Array.from(x).reverse(), dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
// inside: samples between the two beats; what follows them is what rings on
export function turned(channels, way, inside, beat) {
  if (way === 'back') return channels.map(x => reversed(x.subarray(0, inside)));
  if (way === 'half') return channels.map(x => resampled(x, 0.5, 2 * inside));
  if (way === 'down') return refit(channels.map(x => x.subarray(0, inside)), RATE, { seconds: inside / RATE, to: inside / RATE, up: -12 });
  if (way === 'grains') {
    const roll = dice(7), step = Math.round(beat / 4), size = Math.round(step * 1.6), out = channels.map(() => new Float32Array(inside)); for (let a = 0; a < inside; a += step) { const round = Math.floor(a / (beat * 4)) * beat * 4, from = Math.round(round + Math.floor(roll() * 16) * step), back = roll() < 0.25, up = roll() < 0.2 ? 2 : 1; for (let i = 0; i < size && a + i < inside; i++) { const w = Math.min(i / 200, 1) * Math.min((size - i) / (size - step + 1), 1), at = from + (back ? size - 1 - i : i) * up; for (const [c, x] of channels.entries()) if (at < inside) out[c][a + i] += w * x[at]; } } return out;
  } return channels;
}

export function flipped(p, { clips, from, to, name, way = 'plain', role = 'fx' }, sound) {
  const k = p.bpm / 60, fresh = !Object.hasOwn(p.scale, PLAYERS[sound.channels > 1 ? 1 : 0]), beats = sound.dur * k; let [q, track, clip] = M.addAudio(p, { src: sound.src, dur: sound.dur, channels: sound.channels, name, t: from, role, amp: sound.gain || 1 }); q = { ...q, length: p.length, sections: p.sections };
  // The same loop flipped at two places gives the same file, but each recording has notes of its own to mind
  const taken = M.trackOf(q, clip).voices[0].layers[0].y.slice(1); let key = taken; for (let i = 2; Object.hasOwn(p.samples, key); i++) key = `${taken}_${i}`; if (key !== taken) q = { ...q, samples: { ...p.samples, [key]: { dur: sound.dur, players: [PLAYERS[sound.channels > 1 ? 1 : 0]], src: sound.src } }, tracks: q.tracks.map(t => t.id === track ? { ...t, voices: t.voices.map(v => ({ ...v, layers: v.layers.map(l => ({ ...l, y: `*${key}` })) })) } : t) };
  const flip = { clips, from, to, way, beats: Math.round(beats * 1e5) / 1e5, ...(fresh ? { fresh: 1 } : {}) }, room = Math.max(p.length - from, to - from); q = { ...q, samples: { ...q.samples, [key]: { ...q.samples[key], of: { at: p.bpm, flip: { ...flip, sum: sumOf(p, flip) } } } } };
  q = M.setClips(q, clip, c => ({ ...c, len: Math.min(c.len, room) })); const on = new Set(clips);   // the order of the blocks stays, or the way back would not give the same song
  return [{ ...q, clips: [...p.clips.map(c => on.has(c.id) ? { ...c, mute: true } : c), M.index(q).clips.get(clip)] }, clip, track];
}
const zero = c => c.t - (c.off || 0);
// Copies of the recording that the person has put elsewhere are theirs: they stay, as recordings that no longer follow the notes
export function unflipped(p, clip) {
  const me = M.index(p).clips.get(clip), q = M.patternOf(p, clip), t = M.trackOf(p, clip), name = t.voices[q.notes[0].x || 0].layers[0].y.slice(1), flip = flipOf(p, name); if (!flip) return p; const on = new Set(flip.clips), { from } = extent(p, flip), all = p.clips.filter(c => c.p === q.id), own = all.filter(c => Math.abs(zero(c) - from) < 0.02), away = new Set((own.length ? own : all.filter(c => Math.abs(zero(c) - zero(me)) < 0.02)).map(c => c.id));
  const awakened = c => { if (!on.has(c.id)) return c; const { mute: _, ...rest } = c; return rest; }, clips = p.clips.filter(c => !away.has(c.id)).map(awakened); if (all.length > away.size) { const { of: _, ...plain } = p.samples[name]; return { ...p, clips, samples: { ...p.samples, [name]: plain } }; }
  const patterns = p.patterns.filter(x => x.id !== q.id), empty = !patterns.some(x => x.track === t.id), tracks = empty ? p.tracks.filter(x => x.id !== t.id) : p.tracks, played = tracks.some(x => x.voices.some(v => v.layers.some(l => l.y === `*${name}`))) && !(!empty && t.voices.length === 1), { [name]: _, ...samples } = p.samples;
  const player = t.voices[0].layers[0].p, still = tracks.some(x => x.voices.some(v => v.layers.some(l => l.p === player))), { [player]: __, ...scale } = p.scale; let q2 = { ...p, tracks, patterns, clips, samples: played ? p.samples : samples, scale: flip.fresh && !still ? scale : p.scale }; if (!empty && Object.hasOwn(p.samples, name)) { const { of: ___, ...plain } = p.samples[name]; q2 = { ...q2, samples: { ...q2.samples, [name]: plain } }; } return q2;
}
/** the blocks of the recording after it was made anew: a whole one stays whole, a piece goes on playing what it played; `put` says where a piece has to look after bars were put in or taken out */
export function replaced(p, pattern, flip, beats) {
  const straight = !['back', 'half'].includes(flip.way || 'plain'), end = Math.min(flip.beats, flip.to - flip.from + 0.01) - 0.02;
  return M.setClips(p, p.clips.filter(c => c.p === pattern).map(c => c.id), c => { const was = c.off || 0, want = (straight ? flip.put?.[c.id] : undefined) ?? was, off = M.round(Math.max(want, 0)), late = Math.max(-want, 0), whole = was < 0.01 && c.len > end; return { ...c, ...(late ? { t: M.round(c.t + late) } : {}), ...(off > 1e-4 ? { off } : was ? { off: 0 } : {}), len: M.round(Math.max(whole ? Math.min(beats, Math.max(p.length - c.t - late, c.len - late)) : Math.min(c.len - late, beats - off), 0.05)) }; });
}

export const starts = (hits, seconds, beat) => {
  if (hits.length >= 4 && hits.length <= 16) return hits; const step = seconds / 16; return [...new Set(Array.from({ length: 16 }, (_, i) => { const at = i * step, near = hits.reduce((a, h) => Math.abs(h - at) < Math.abs(a - at) ? h : a, Infinity); return Math.abs(near - at) < Math.min(beat / 3, step / 2) ? near : at; }))].sort((a, b) => a - b);
};
