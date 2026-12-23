import { inKey } from '../theory.js';

export function toNotes({ left, right, rate = 44100 }, { kind = 'auto', signal } = {}) {
  return new Promise((ok, no) => {
    signal?.throwIfAborted(); const w = new Worker(new URL('./notes-worker.js', import.meta.url), { type: 'module' }), stop = () => end(no, signal.reason), end = (f, x) => { w.terminate(); signal?.removeEventListener('abort', stop); f(x); };
    signal?.addEventListener('abort', stop); w.onmessage = ({ data }) => data.error ? end(no, new Error(data.error)) : end(ok, data); w.onerror = e => end(no, new Error(e.message || 'worker')); const l = left.slice(), r = right?.slice(); w.postMessage({ left: l, right: r, rate, kind }, [l.buffer, ...(r ? [r.buffer] : [])]);
  });
}

export function fit(times, step) {
  let a = 0, b = 0; for (const t of times) { a += Math.cos(2 * Math.PI * t / step); b += Math.sin(2 * Math.PI * t / step); } return { close: times.length ? Math.hypot(a, b) / times.length : 0, lag: Math.atan2(b, a) / (2 * Math.PI) * step };
}

export function onGrid(result, { bpm, at = 0, step, key }) {
  const k = bpm / 60, place = l => l.map(({ at: s, len, ...o }) => ({ ...o, t: at + s * k, ...(len === undefined ? {} : { l: len * k }) })), all = [...place(result.notes), ...place(result.hits)], { close, lag } = fit(all.map(o => o.t), step);
  // people sing and tap a little late, all notes alike; taken out, each note finds the line it was meant for. A spread-out rhythm has no such lag
  const late = close > 0.5 && Math.abs(lag) < 0.4 * step ? lag : 0, snap = t => Math.max(Math.round((t - late) / step) * step, 0), tidy = x => Math.round(x * 1e4) / 1e4;
  // two sung in one step of the grid stay two: the second goes half a step on, and pushes those that follow only as far as it must
  const after = (t, was) => was === undefined || t > was + step / 4 ? t : was + step / 2, ends = new Map(), hits = place(result.hits).map(h => { const t = tidy(after(snap(h.t), ends.get(h.drum))); ends.set(h.drum, t); return { ...h, t, raw: tidy(h.t) }; });
  let was; const line = place(result.notes).map(o => {
    const t = tidy(after(snap(o.t), was)), end = o.t - late + o.l; was = t; let n = o.n; if (key && !inKey(n, key)) { const p = o.p ?? n, up = [1, 2].find(d => inKey(n + d, key)), down = [1, 2].find(d => inKey(n - d, key)); n = down === undefined || up !== undefined && n + up - p < p - (n - down) ? n + up : n - down; }
    return { t, l: Math.max(end - t, step / 2), n, v: o.v, raw: tidy(o.t) };
  });
  // the breath and the consonant between two sung notes are no rests
  line.forEach((o, i) => { const room = (line[i + 1]?.t ?? Infinity) - o.t; o.l = tidy(o.l > room - 0.6 * step ? room : o.l); }); return { ...result, notes: line, hits, close, late: tidy(late) };
}
