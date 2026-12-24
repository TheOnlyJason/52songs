import { nearest } from '../tune/plan.js';

const LEAST = 4, SHARE = 0.3, CLEAR = 8, SUNG = 30, WAIT = 4000, ATONCE = 4;   // notes; of the time; cents by which another take must be better; cents: more is no tune but noise or chords
/** how far the sung notes of one take lie beside the notes of the key, in cents, long notes counting more; null when it is no tune. Measured against the band's tuning, because that is what it is heard with */
export function beside(notes, secs, pcs) {
  const all = notes.reduce((s, n) => s + n.b - n.a, 0); if (notes.length < LEAST || all < secs * SHARE) return null; return notes.reduce((s, n) => s + Math.abs(nearest(n.n, pcs) - n.n) * (n.b - n.a), 0) / all * 100;
}
/** `now` plays unless another whole take is clearly closer. {k, sure: whether the pitch decided or agreed} */
export function choose(list, now) {
  const l = list.map((c, k) => ({ c, k })).filter(o => o.c !== null && o.c !== undefined && o.k <= now); if (l.length < 2 || list[now] === null || list[now] === undefined) return { k: now, sure: false };
  const best = l.reduce((a, b) => b.c < a.c ? b : a); if (best.c > SUNG) return { k: now, sure: false }; if (list[now] - best.c < CLEAR) return { k: now, sure: l.some(o => o.c - list[now] >= CLEAR) }; return { k: best.k, sure: true };
}

/** the takes that are clearly less in tune than the best one */
export function behind(list) { const l = list.filter(c => c !== null), top = Math.min(...l); return list.map((c, k) => k).filter(k => l.length > 1 && top <= SUNG && list[k] !== null && list[k] - top >= CLEAR); }

const listen = (x, rate) => new Promise(ok => { const w = new Worker(new URL('../tune/voice-worker.js', import.meta.url), { type: 'module' }), end = v => { w.terminate(); ok(v); }; w.onmessage = ({ data: d }) => { if (d.done) end(d.done.notes); else if (d.wrong) end(null); }; w.onerror = () => end(null); listen.open.add(end); w.postMessage({ id: 1, job: 'load', channels: [x], rate }, [x.buffer]); });
listen.open = new Set();
const half = (ch, a, b) => { const n = Math.max(Math.floor((b - a) / 2), 0), x = new Float32Array(n); for (let i = 0; i < n; i++) for (const c of ch) x[i] += ((c[a + 2 * i] || 0) + (c[a + 2 * i + 1] || 0)) / 2 / ch.length; return x; };
/** at: where each take begins, long: how long one is, in seconds. -> cents of each take or null. Nobody waits longer than WAIT for it */
export async function judge(ch, rate, at, long, pcs) {
  const out = at.map(() => null), next = at.map((_, k) => k), work = async () => { while (next.length) { const k = next.shift(), a = Math.round(at[k] * rate), b = Math.min(a + Math.round(long * rate), ch[0].length), l = await listen(half(ch, a, b), rate / 2); if (l) out[k] = beside(l, (b - a) / rate, pcs); } }; let timer;
  await Promise.race([Promise.all(Array.from({ length: Math.min(ATONCE, at.length) }, work)), new Promise(r => { timer = setTimeout(r, WAIT); })]); clearTimeout(timer); next.length = 0; for (const end of listen.open) end(null); listen.open.clear(); return [...out];
}
