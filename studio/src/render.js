// Render a project to samples faster than real time, and encode them as MP3.
import { Engine } from './engine.js';
import { compile } from './compile.js';
import { Session, timeline } from './session.js';

const RATE = 44100, SETUP = 1, wait = ms => new Promise(r => setTimeout(r, ms));
const frame = s => Math.round(s * RATE / 128) * 128;

/**
 * The song as it sounds, start to last echo: {left, right, rate}. onProgress(0..1).
 * The offline context stops every few milliseconds of sound until the engine has loaded, then every half second to take new events.
 */
export async function renderSong(project, { onProgress = () => {}, signal } = {}) {
  const c = compile(project), secs = c.end * c.spb + 6, ctx = new OfflineAudioContext(2, frame(SETUP + secs), RATE);
  const engine = await Engine.create(ctx), stop = () => { if (signal && signal.aborted) throw new DOMException('cancelled', 'AbortError'); };
  let ready = false, failed = null, events = null, i = 0, t0 = 0;
  const loading = engine.prepare(project).then(() => { ready = true; }, e => { failed = e; });
  const start = engine.now(), sent = until => { while (i < events.length && events[i][0] < until) { engine.send(events[i][1], t0 + events[i][0]); i++; } };
  const at = (s, fn) => ctx.suspend(frame(s) / RATE).then(async () => { try { await fn(); } catch (e) { failed ||= e; } ctx.resume(); });
  for (let k = 1; k * 1024 < SETUP * RATE - 2048; k++) at(k * 1024 / RATE, () => ready || failed ? null : wait(8));
  at(SETUP, async () => {
    await loading; if (failed) return;
    events = timeline(project, c, new Session(project, { bufs: engine.bufs, alloc: engine.alloc }));
    t0 = start + ctx.currentTime + 0.5; sent(2); await wait(20);
  });
  for (let s = SETUP + 0.5; s < SETUP + secs; s += 0.5) at(s, () => { stop(); if (failed) return; sent(ctx.currentTime - SETUP + 1.5); onProgress(Math.min((ctx.currentTime - SETUP) / secs, 1)); });
  const buf = await ctx.startRendering(); engine.shutdown().catch(() => {});
  if (failed) throw failed; stop();
  return trim(buf.getChannelData(0), buf.getChannelData(1), Math.round((SETUP + 0.5) * RATE));
}

/** from the first event to where the last echo falls below -66 dB, with a short fade */
function trim(l, r, from) {
  let to = l.length; const quiet = 0.0005; while (to > from + RATE && Math.abs(l[to - 1]) < quiet && Math.abs(r[to - 1]) < quiet) to--;
  to = Math.min(to + RATE / 5, l.length); const left = l.slice(from, to), right = r.slice(from, to), n = left.length, f = Math.min(RATE / 4, n);
  for (let i = 0; i < f; i++) { const g = i / f; left[n - 1 - i] *= g; right[n - 1 - i] *= g; }
  return { left, right, rate: RATE };
}

/** {left, right, rate} -> Uint8Array of an MP3 file with a title tag; runs in a worker. onProgress(0..1) */
export function encodeMp3(audio, { kbps = 192, title = '', signal, onProgress = () => {} } = {}) {
  return new Promise((ok, bad) => {
    const w = new Worker(new URL('./mp3-worker.js', import.meta.url)), end = (fn, x) => { w.terminate(); fn(x); };
    if (signal) signal.addEventListener('abort', () => end(bad, new DOMException('cancelled', 'AbortError')), { once: true });
    w.onerror = e => end(bad, new Error(e.message || 'the MP3 encoder did not start'));
    w.onmessage = ({ data }) => data.progress !== undefined ? onProgress(data.progress) : end(ok, concat([id3(title), ...data.parts]));
    w.postMessage({ left: audio.left, right: audio.right, rate: audio.rate, kbps }, [audio.left.buffer, audio.right.buffer]);
  });
}
function concat(parts) { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let k = 0; for (const p of parts) { out.set(p, k); k += p.length; } return out; }
function id3(title) {
  if (!title) return new Uint8Array(0);
  const text = [1, 0xff, 0xfe, ...[...title].flatMap(ch => { const c = ch.codePointAt(0); return c > 0xffff ? [63, 0] : [c & 255, c >> 8]; })], n = text.length, total = n + 10;
  return new Uint8Array([73, 68, 51, 3, 0, 0, (total >> 21) & 127, (total >> 14) & 127, (total >> 7) & 127, total & 127, 84, 73, 84, 50, n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255, 0, 0, ...text]);
}
