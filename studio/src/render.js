// Render a project to samples, faster than real time where the browser can, and encode them as MP3.
import { Engine, STOPS } from './engine.js';
import { compile } from './compile.js';
import { Session, timeline } from './session.js';

const RATE = 44100, LOADING = 12, LEAD = 0.1, wait = ms => new Promise(r => setTimeout(r, ms));
const frame = s => Math.round(s * RATE / 128) * 128;
/** An engine for making a file. Its clock is that of its sound context, not the computer's (clock-worklet.js); `time(seconds)` turns the one into the other */
const engineIn = async (ctx, more) => { await ctx.audioWorklet.addModule(new URL('./clock-worklet.js', import.meta.url)); return Engine.create(ctx, more); };
const time = s => 1.7e9 + 2208988800 + s;

/**
 * The song as it sounds, start to last echo: {left, right, rate}. onProgress(0..1).
 * The offline context stops every few milliseconds of sound (LOADING seconds at most) until the engine has loaded, then every half second to take new events.
 * A browser that cannot do that (Firefox) has to play the song through: onSlow(seconds) tells how long that takes.
 */
export async function renderSong(project, { onProgress = () => {}, onSlow = () => {}, signal } = {}) {
  const c = compile(project), secs = c.end * c.spb + 6, stop = () => { if (signal?.aborted) throw new DOMException('cancelled', 'AbortError'); }; if (!STOPS) return record(project, c, secs, { onProgress, onSlow, stop });
  const ctx = new OfflineAudioContext(2, frame(LOADING + secs), RATE), engine = await engineIn(ctx); signal?.addEventListener('abort', () => engine.shutdown().catch(() => {}), { once: true }); let ready = false, failed = null, from = 0; engine.prepare(project).then(() => { ready = true; }, e => { failed ||= e; });
  const at = (s, fn) => ctx.suspend(frame(s) / RATE).then(async () => { try { stop(); if (!failed) await fn(); } catch (e) { failed ||= e; } ctx.resume(); });
  /** resolves when the engine has read everything sent so far: Safari would otherwise go on with the time first and read it half a second of the song later */
  const heard = () => engine.sc.callExport('heard').catch(() => {});
  /** the engine answers only while its time goes on: one small step of silence after the other, slower and slower, until everything is there */
  const loading = k => at((k + 1) * 256 / RATE, async () => {
    if (!ready) { if (ctx.currentTime > LOADING - 0.2) throw new Error('the sounds did not load'); await wait(Math.min(8 + k / 8, 100)); loading(k + 1); return; }
    from = ctx.currentTime + LEAD; const send = sender(engine, project, c, from); send(2); await heard(); for (let s = 0.5; s < secs; s += 0.5) at(from + s, async () => { send(s + 1.5); await heard(); onProgress(s / secs); });
  });
  loading(0); const buf = await ctx.startRendering(); engine.shutdown().catch(() => {}); if (failed) throw failed; stop();
  return trim(buf.getChannelData(0), buf.getChannelData(1), Math.round(from * RATE));
}
/** send(until): everything that happens before this second of the song, which begins at second `from` of the context */
function sender(engine, project, c, from) {
  const events = timeline(project, c, new Session(project, { bufs: engine.bufs, alloc: engine.alloc })); let i = 0;
  return until => { while (i < events.length && events[i][0] < until) { engine.send(events[i][1], time(from + events[i][0])); i++; } };
}

/** the song played through once, unheard, and kept */
async function record(project, c, secs, { onProgress, onSlow, stop }) {
  const ctx = new AudioContext({ sampleRate: RATE, latencyHint: 'playback' }), parts = []; let first = 0;
  try {
    const engine = await engineIn(ctx, { autoConnect: false }); await engine.prepare(project); await ctx.audioWorklet.addModule(new URL('./tape-worklet.js', import.meta.url)); await ctx.resume(); stop();
    const tape = new AudioWorkletNode(ctx, 'tape', { outputChannelCount: [2] }); tape.port.onmessage = ({ data }) => { if (data.part) parts.push(data.part); else first = data.first; }; engine.sc.node.connect(tape); tape.connect(ctx.destination);
    const from = ctx.currentTime + 1, send = sender(engine, project, c, from); onSlow(secs); for (let s = -1; s < secs + 0.5; s = ctx.currentTime - from) { send(s + 4); onProgress(Math.min(Math.max(s, 0) / secs, 1)); await wait(200); stop(); }
    const n = parts[0][0].length, whole = k => { const x = new Float32Array(parts.length * n); parts.forEach((p, j) => x.set(p[k], j * n)); return x; }; return trim(whole(0), whole(1), Math.round(from * RATE) - first);
  } finally { ctx.close().catch(() => {}); }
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
