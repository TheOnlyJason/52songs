// What Ghostwriter learns by itself: how busy the kept ideas were against the skipped ones, and which way is kept first. Only as long as the Brain does not say it (app.brain.taste). Pure but for `store`.
const MOST = 60, ok = r => r && typeof r.kind === 'string' && Number.isFinite(r.ratio);
/** records: [{what: 'kept' | 'skipped', kind, way, ratio: density of the idea against the bars that were there}], newest last */
export const remember = (list, r) => ok(r) ? [...list, r].slice(-MOST) : list;
/** 1 = as busy as before; undefined without enough evidence */
export function density(list) { const l = list.filter(ok), kept = l.filter(r => r.what === 'kept'), left = l.filter(r => r.what === 'skipped'); if (kept.length < 6) return undefined; const mean = a => a.reduce((s, r) => s + Math.min(Math.max(r.ratio, 0.3), 2), 0) / a.length, k = mean(kept), d = left.length >= 3 ? k - mean(left) : 0; return Math.abs(d) < 0.12 ? undefined : Math.min(Math.max(1 + d, 0.7), 1.35); }
/** the way to begin with for this kind of loop: the one that is kept clearly more often than the others; else 0 */
export function first(list, kind) { const kept = list.filter(r => ok(r) && r.what === 'kept' && r.kind === kind && r.way >= 0 && r.way < 3).slice(-20); if (kept.length < 5) return 0; const n = [0, 1, 2].map(w => kept.filter(r => r.way === w).length), best = n.indexOf(Math.max(...n)); return n[best] / kept.length >= 0.6 ? best : 0; }
export const store = { key: '52songs-studio/ghost/learned', get() { try { const l = JSON.parse(localStorage.getItem(this.key) || '[]'); return Array.isArray(l) ? l.filter(ok) : []; } catch { return []; } }, put(l) { try { localStorage.setItem(this.key, JSON.stringify(l)); } catch { /* fine */ } } };
