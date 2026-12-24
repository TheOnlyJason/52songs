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
  const key = Object.keys(q.samples).findLast(n => q.samples[n].src === sound.src), flip = { clips, from, to, way, beats: Math.round(beats * 1e5) / 1e5, ...(fresh ? { fresh: 1 } : {}) }, room = Math.max(p.length - from, to - from); q = { ...q, samples: { ...q.samples, [key]: { ...q.samples[key], of: { at: p.bpm, flip: { ...flip, sum: sumOf(p, flip) } } } } };
  q = M.setClips(q, clip, c => ({ ...c, len: Math.min(c.len, room) })); const on = new Set(clips);   // the order of the blocks stays, or the way back would not give the same song
  return [{ ...q, clips: [...p.clips.map(c => on.has(c.id) ? { ...c, mute: true } : c), M.index(q).clips.get(clip)] }, clip, track];
}
/** exactly the song from before: the notes awake, nothing left of the recording */
export function unflipped(p, clip) {
  const q = M.patternOf(p, clip), t = M.trackOf(p, clip), name = t.voices[q.notes[0].x || 0].layers[0].y.slice(1), flip = flipOf(p, name); if (!flip) return p; const on = new Set(flip.clips), { [name]: _, ...samples } = p.samples, pats = new Set(p.patterns.filter(x => x.track === t.id).map(x => x.id)), tracks = p.tracks.filter(x => x.id !== t.id);
  const player = t.voices[0].layers[0].p, still = tracks.some(x => x.voices.some(v => v.layers.some(l => l.p === player))), { [player]: __, ...scale } = p.scale; return { ...p, tracks, samples, scale: flip.fresh && !still ? scale : p.scale, patterns: p.patterns.filter(x => !pats.has(x.id)), clips: p.clips.filter(c => !pats.has(c.p)).map(c => { if (!on.has(c.id)) return c; const { mute: ___, ...rest } = c; return rest; }) };
}

export const starts = (hits, seconds, beat) => {
  if (hits.length >= 4 && hits.length <= 16) return hits; const step = seconds / 16; return [...new Set(Array.from({ length: 16 }, (_, i) => { const at = i * step, near = hits.reduce((a, h) => Math.abs(h - at) < Math.abs(a - at) ? h : a, Infinity); return Math.abs(near - at) < Math.min(beat / 3, step / 2) ? near : at; }))].sort((a, b) => a - b);
};
