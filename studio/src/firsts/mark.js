import { compile } from '../compile.js';

/** changes whenever the first bars of a song sound different. What comes later, and what a loop is called, does not count */
export function markOf(p) {
  const c = compile(p, { from: 0, to: 16 }), text = JSON.stringify([p.bpm, p.mix, p.master, p.tracks.map(({ voices, name, color, sounds, ...t }) => t), c.notes.map(n => [n.t, n.end, n.track, n.unit, n.layers])]); let a = 5381, b = 52711; for (let i = 0; i < text.length; i++) { const k = text.charCodeAt(i); a = Math.imul(a, 33) ^ k; b = Math.imul(b, 31) + k | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
