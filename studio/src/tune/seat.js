import { renderParts } from '../render.js';
import { BANDS, hear } from '../doctor/ear.js';
import { ZONES } from '../doctor/measure.js';
import * as M from '../model.js';

const WANT = 3, NEAR = 1.5, LONG = 12, power = (h, f) => { const o = f * BANDS; let s = 0; for (let k = 0; k < BANDS; k++) s += ZONES.lead[k] * (h.ll[o + k] + h.rr[o + k]); return s; };
/** how many dB a voice stands above the band while it sings, where a lead has to cut through (300 Hz to 5 kHz); null: nothing else plays, or it is silent */
export function stands(own, others) {
  const v = Array.from({ length: own.frames }, (_, f) => power(own, f)), top = Math.max(...v); if (!(top > 1e-9)) return null; let a = 0, b = 0;
  v.forEach((x, f) => { if (x < top / 300) return; a += x; for (const h of others) if (f < h.frames) b += power(h, f); }); return b > a * 1e-4 ? 10 * Math.log10(a / b) : null;
}
/** the level this block needs to sit in front of the band: {was, g}, or null where that cannot be told */
export async function seat(project, clip, want = WANT, near = NEAR) {
  const c = project.clips.find(k => k.id === clip), id = project.patterns.find(q => q.id === c.p).track, to = Math.min(c.t + c.len, c.t + LONG * project.bpm / 60); let r; try { r = await renderParts(project, { from: c.t, to, tail: 0.1 }); } catch (e) { if (e.name === 'NotSupportedError') return null; throw e; }
  const was = stands(hear(r.tracks[id], r.rate), Object.entries(r.tracks).filter(([k]) => k !== id).map(([, x]) => hear(x, r.rate))); if (was === null) return null; const g = c.g ?? 1; return { was, g: Math.abs(was - want) <= near ? g : Math.min(Math.max(g * 10 ** ((want - was) / 20), 0.05), 20) };
}
export const levelled = (p, pattern, g) => M.setClips(p, p.clips.filter(c => c.p === pattern).map(c => c.id), c => ({ ...c, g: Math.round(g * 1e3) / 1e3 }));
