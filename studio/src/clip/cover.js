import { CREAM, INK, colorOf, hues } from './colors.js';
import { signPainter } from './line-look.js';
import { fonts } from './make.js';
import { FONT } from './paint.js';
import { linesOf, signOf, tuneOf, voiceOf } from './scene.js';
import { choose, sing } from './stretch.js';
import { nameOf } from '../naming.js';

const css = (c, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`, UNSEEN = new Set(['a', 'an', 'the', 'of', 'to', 'in', 'on', 'my', 'and', 'or', 'i']);

/** the title in at most four rows, as large as the box allows. measure(text): its width at size 1 */
export function titled(title, measure, width, height) {
  const words = title.split(/\s+/).filter(Boolean); let best = { size: 0, rows: [] };
  const rate = rows => { const size = Math.min(width / Math.max(...rows.map(measure)), height / (rows.length * 0.92), width * 0.42) * (rows.some((r, i) => i < rows.length - 1 && UNSEEN.has(r.split(' ').at(-1).toLowerCase())) ? 0.94 : 1); if (size > best.size + 1e-6) best = { size, rows }; };
  const split = (from, rows) => { if (from === words.length) return rate(rows); if (rows.length < 4) for (let k = rows.length === 3 ? words.length : from + 1; k <= words.length; k++) split(k, [...rows, words.slice(from, k).join(' ')]); };
  if (words.length > 12) words.splice(11, words.length - 11, '…'); if (words.length) split(0, []); return best;
}
/** what the cover of a song shows, from the song alone: no clip that somebody has set up, no measured sound, so it is the same everywhere */
export function coverIs(p) {
  const sounds = p.patterns.some(q => q.notes.length) && p.clips.length > 0, clip = sounds ? sing(p, { ...choose(p), first: false }) : null, lead = clip && voiceOf(clip.p, 0, clip.len);
  return { title: nameOf(p), main: colorOf(p.key, p.bpm), night: /min|phryg|dor/i.test(p.key), sign: signOf(p, lead ? linesOf(clip.p, 0, clip.len, lead.id) : []), notes: clip ? tuneOf(clip.p, Math.min(clip.len, p.bar * 4), lead?.id).flatMap(f => f.notes) : [], len: clip ? Math.min(clip.len, p.bar * 4) : 1 };
}
function tuneIn(g, { notes, len }, color, soft) {
  g.fillStyle = css(soft); g.beginPath(); g.arc(0.5, 0.5, 0.42, 0, Math.PI * 2); g.fill(); const l = notes.filter((m, i) => !i || m.t > notes[i - 1].t + 1e-3).slice(0, 14); if (!l.length) return;
  const ns = l.map(m => m.n), lo = Math.min(...ns), span = Math.max(Math.max(...ns) - lo, 5), from = l[0].t, long = Math.max(l.at(-1).t + l.at(-1).l, l.length > 1 ? 0 : len) - from, x = t => (t - from) / long * 0.92 + 0.04, y = m => 0.74 - (m.n - lo) / span * 0.48; g.strokeStyle = css(color); g.lineWidth = 0.075; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x(from), y(l[0]));
  l.forEach((m, i) => { const next = l[i + 1], z = x(next ? Math.min(m.t + m.l * 0.6, next.t - 0.02) : m.t + m.l); g.lineTo(z, y(m)); if (next) { const to = x(next.t + Math.min(next.l * 0.3, 0.2)), mid = (z + to) / 2; g.bezierCurveTo(mid, y(m), mid, y(next), to, y(next)); } }); g.stroke();
}
/** The cover of a song as a canvas, upright like a clip or square, bare: without the title, for a place too small to read it; the same every time, without a sound being loaded or played */
export async function coverOf(p, { w = 180, square = false, bare = false, scale = Math.min(globalThis.devicePixelRatio || 1, 2) } = {}) {
  if (!bare) await fonts(); const is = coverIs(p), h = square ? w : Math.round(w / 9 * 16), c = document.createElement('canvas'), g = c.getContext('2d'), phase = is.night ? 0 : 1, { back, main, soft } = hues(is.main)[phase], type = is.night ? CREAM : INK; c.width = Math.round(w * scale); c.height = Math.round(h * scale); g.scale(scale, scale); g.fillStyle = css(back); g.fillRect(0, 0, w, h);
  const edge = w * 0.08; g.textBaseline = 'alphabetic'; g.font = `800 100px ${FONT}`; const { size, rows } = titled(bare ? '' : is.title, s => g.measureText(s).width / 100, w - edge * 2, h * (square ? 0.36 : 0.34)), top = edge + rows.length * size * 0.92, room = h - top, z = Math.min(w * (rows.length ? 0.86 : 1), room * 0.94);
  g.save(); g.translate((w - z) / 2, top + (room - z) * 0.5); g.scale(z, z); if (is.sign) signPainter(is.sign, {}, 0, 1, 1)(g, 0, { phase, main: is.main, back, soft }); else tuneIn(g, is, is.night ? main : INK, soft(0.3)); g.restore();
  g.fillStyle = css(type); g.font = `800 ${size}px ${FONT}`; rows.forEach((r, i) => g.fillText(r, edge, edge + size * (0.76 + i * 0.92))); return c;
}
