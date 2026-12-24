import { nearest } from '../tune/plan.js';

const LEAST = 4, SHARE = 0.3, CLEAR = 8, SUNG = 30, WAIT = 4000, ATONCE = 4;   // notes; of the time; cents by which another take must be better; cents: more is no tune but noise or chords
/** how far the sung notes of one take lie beside the notes of the key, in cents, long notes counting more; null when it is no tune. Measured against the band's tuning, because that is what it is heard with */
export function beside(notes, secs, pcs) {
  const all = notes.reduce((s, n) => s + n.b - n.a, 0); if (notes.length < LEAST || all < secs * SHARE) return null; return notes.reduce((s, n) => s + Math.abs(nearest(n.n, pcs) - n.n) * (n.b - n.a), 0) / all * 100;
}
/** `now` plays unless another whole take is clearly closer. {k, sure: whether the pitch decided or agreed} */
export function choose(list, last, odd = []) {
  const known = k => list[k] !== null && list[k] !== undefined, l = list.map((c, k) => ({ c, k })).filter(o => known(o.k) && o.k <= last && !odd.includes(o.k)), now = odd.includes(last) && l.length ? l.at(-1).k : last;
  if (!known(now) || odd.includes(now)) return { k: now, sure: false }; const best = l.reduce((a, b) => b.c < a.c ? b : a); if (best.c > SUNG) return { k: now, sure: odd.length > 0 };
  return list[now] - best.c >= CLEAR ? { k: best.k, sure: true } : { k: now, sure: odd.length > 0 || l.some(o => o.c - list[now] >= CLEAR) };
}

/** the takes that are clearly less in tune than the best one */
export function behind(list, odd = []) { const l = list.map((c, k) => ({ c, k })).filter(o => o.c !== null && !odd.includes(o.k)), top = Math.min(...l.map(o => o.c)); return l.length > 1 && top <= SUNG ? l.filter(o => o.c - top >= CLEAR).map(o => o.k) : []; }

const STEP = 0.1, SAME = 0.7, ALIKE = 0.6, APART = 0.55, TOGETHER = 10;   // seconds; semitones; share of the time both sing in which two takes of one tune agree; of the best share, below which a take is another; steps both must sing, else a take that begins late would count as another tune
/** The takes that sing something else than the rest: a wrong note that belongs to the key is in tune by itself, only the other takes tell. notes: per take [{a, b, n}] in seconds, or null. Needs three; two could each be the right one */
export function strays(notes, secs) {
  const n = Math.ceil(secs / STEP), lines = notes.map(l => { if (!l?.length) return null; const o = new Array(n).fill(null); for (const x of l) for (let i = Math.max(Math.round(x.a / STEP), 0); i < Math.min(Math.round(x.b / STEP), n); i++) o[i] = x.n; return o; }), sung = lines.map((l, k) => k).filter(k => lines[k]); if (sung.length < 3) return [];
  const near = (x, l, i) => [i, i - 1, i + 1].some(j => { const y = l[j]; if (y === null || y === undefined) return false; const d = Math.abs(x - y) % 12; return Math.min(d, 12 - d) < SAME; });
  const share = (p, q) => { const both = p.map((v, i) => i).filter(i => p[i] !== null && q[i] !== null), least = Math.min(...[p, q].map(l => l.filter(v => v !== null).length)); return both.length < Math.max(TOGETHER, least / 3) ? null : both.filter(i => near(p[i], q, i)).length / both.length; };
  const best = new Map(); for (const k of sung) { const l = sung.filter(j => j !== k).map(j => share(lines[k], lines[j])).filter(v => v !== null); if (l.length) best.set(k, Math.max(...l)); } const top = Math.max(0, ...best.values()); return top < ALIKE ? [] : [...best.keys()].filter(k => best.get(k) < APART * top);
}

const listen = (x, rate) => new Promise(ok => { const w = new Worker(new URL('../tune/voice-worker.js', import.meta.url), { type: 'module' }), end = v => { w.terminate(); ok(v); }; w.onmessage = ({ data: d }) => { if (d.done) end(d.done.notes); else if (d.wrong) end(null); }; w.onerror = () => end(null); listen.open.add(end); w.postMessage({ id: 1, job: 'load', channels: [x], rate }, [x.buffer]); });
listen.open = new Set();
const half = (ch, a, b) => { const n = Math.max(Math.floor((b - a) / 2), 0), x = new Float32Array(n); for (let i = 0; i < n; i++) for (const c of ch) x[i] += ((c[a + 2 * i] || 0) + (c[a + 2 * i + 1] || 0)) / 2 / ch.length; return x; };
/** at: where each take begins, long: how long one is, in seconds. -> {tunes: cents of each take or null, odd: strays()}. Nobody waits longer than WAIT for it */
export async function judge(ch, rate, at, long, pcs) {
  const out = at.map(() => null), all = at.map(() => null), next = at.map((_, k) => k), work = async () => { while (next.length) { const k = next.shift(), a = Math.round(at[k] * rate), b = Math.min(a + Math.round(long * rate), ch[0].length), l = await listen(half(ch, a, b), rate / 2); if (l) { out[k] = beside(l, (b - a) / rate, pcs); if (out[k] !== null && b - a > 0.9 * long * rate) all[k] = l; } } }; let timer;
  await Promise.race([Promise.all(Array.from({ length: Math.min(ATONCE, at.length) }, work)), new Promise(r => { timer = setTimeout(r, WAIT); })]); clearTimeout(timer); next.length = 0; for (const end of listen.open) end(null); listen.open.clear(); return { tunes: [...out], odd: strays(all, long) };
}
