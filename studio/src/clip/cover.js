import { KINDS, choose } from './stretch.js';
import { painter, sprites } from './paint.js';
import { SIZE, sceneOf } from './scene.js';
import { fonts } from './make.js';

/** the cover of a song that need not be open, on a square canvas: what the panel shows for the stretch it would choose, without the title. False when there is nothing to draw */
export async function coverOf(p, canvas, look) {
  if (!p.clips.length || !p.patterns.some(q => q.notes.length)) return false; const w = choose(p), span = { from: w.from, to: w.to, first: true }; let clip = KINDS[0].make(p, span), s = clip && sceneOf(clip, { say: '', title: '', ...(look ? { look } : {}) }); if (!clip) return false; if (!s.lines.length) { const built = KINDS.find(k => k.id === 'built')?.make(p, span); if (built) { clip = built; s = sceneOf(clip, { say: '', title: '', ...(look ? { look } : {}) }); } }
  await fonts(); const l = s.lines[0], b = l ? Math.min(l.syl.at(-1).t + l.syl.at(-1).l * 0.85, l.off - 0.02) : Math.min(p.bar, clip.len / 2), k = canvas.width / SIZE[0], scene = { ...s, names: s.names.filter(n => b >= n.from - 1e-6 && b < n.to), lines: s.lines.filter(m => b >= m.on - 1e-6 && b < m.off) }, tall = new OffscreenCanvas(canvas.width, Math.round(SIZE[1] * k));
  painter(scene, sprites(scene, k), k)(tall.getContext('2d'), b, { still: true }); canvas.getContext('2d').drawImage(tall, 0, -340 * k); return true;
}
