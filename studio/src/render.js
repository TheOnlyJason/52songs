import { Engine, STOPS } from './engine.js';
import { compile, defOf } from './compile.js';
import { SHARED, Session, timeline } from './session.js';

const RATE = 44100, LOADING = 12, LEAD = 0.1, TAIL = 1, wait = ms => new Promise(r => setTimeout(r, ms));
const frame = s => Math.round(s * RATE / 128) * 128;
/** An engine for making a file. Its clock is that of its sound context, not the computer's (clock-worklet.js); `time(seconds)` turns the one into the other */
const engineIn = async (ctx, more) => { await comeIn(() => ctx.audioWorklet.addModule(new URL('./clock-worklet.js', import.meta.url))); return Engine.create(ctx, { ...more, live: false }); };
const time = s => 1.7e9 + 2208988800 + s;

// Every render has an engine of its own with all the recordings of the song in it, and up to 32 channels of sound. What Mix it begins at once took 6.4 GB with 44 instruments, and in the end it gave up. So a song that large is computed one piece after the other
const LARGE = 24, SIGN = 5000;
let line = Promise.resolve();
/** onProgress(0) now and then while a render waits for its turn */
async function inLine(project, { onProgress = () => {}, signal }, go) {
  if (project.tracks.length <= LARGE) return go(); const before = line, sign = setInterval(() => onProgress(0), SIGN); let over; line = new Promise(r => { over = r; });
  try {
    await new Promise((ok, no) => { const stop = () => no(new DOMException('cancelled', 'AbortError')); if (signal?.aborted) return stop(); signal?.addEventListener('abort', stop, { once: true }); before.then(ok); });
    clearInterval(sign); return await go();
  } finally { clearInterval(sign); before.then(over); }
}

/**
 * The song as it sounds, start to last echo: {left, right, rate}. onProgress(0..1).
 * The offline context stops every few milliseconds of sound (LOADING seconds at most) until the engine has loaded, then every half second to take new events.
 * A browser that cannot do that (Firefox) has to play the song through: onSlow(seconds) tells how long that takes.
 */
export const renderSong = (project, how = {}) => inLine(project, how, () => wholeSong(project, how));
async function wholeSong(project, { onProgress = () => {}, onSlow = () => {}, signal }) {
  const c = compile(project), secs = c.end * c.spb + 6, stop = () => { if (signal?.aborted) throw new DOMException('cancelled', 'AbortError'); }; if (!STOPS) return record(project, c, secs, { onProgress, onSlow, stop });
  return offline(project, c, secs, { signal, onProgress, stop, read: (channel, from) => trim(channel(0), channel(1), from) });
}

/**
 * Safari never lets go of an offline context with a worklet, not even with the frame it was made in: neither of the sound it computed nor of the engine's memory, some 300 MB each time, until an iPhone closes the page.
 * But the thread of the worklet still answers when the file is done. So it lets go of the engine and is asked several times to use up memory, since only that makes it clear away what nobody holds any more. An open port would keep the context for good.
 */
const SAFARI = /^Apple/.test(globalThis.navigator?.vendor || ''), TURNS = 8;
async function clear(end, engine) {
  for (let i = 0; i < (SAFARI ? TURNS : 1); i++) { const answer = new Promise(r => { end.port.onmessage = r; }); end.port.postMessage(SAFARI); await Promise.race([answer, wait(1000)]); }
  end.port.close(); await engine.shutdown().catch(() => {});
}
/** a buffer that was given away takes no memory any more, whoever still holds the context it came from */
const giveAway = buf => { for (let k = 0; k < buf.numberOfChannels; k++) try { const { buffer } = buf.getChannelData(k); structuredClone(buffer, { transfer: [buffer] }); } catch { return; } };
let cleared = Promise.resolve(), lit = null;
// The thread that all offline worklets share ends with the last of their contexts. A render that comes while it does makes Chrome's page wait for the end, up to half a second, so one empty context stays
// All offline worklets share one thread, and making another one holds Chrome's page up until that thread has time: up to half a second while a song is computed. So a new one comes in while those that run stand still
const running = new Set(), still = new Map(); let door = [], busy = false;
const comeIn = begin => new Promise((ok, no) => { door.push(() => Promise.resolve().then(begin).then(ok, no)); letIn(); });
async function letIn() {
  if (busy) return; busy = true; try { while (door.length && [...running].every(me => still.has(me))) await Promise.all(door.splice(0).map(f => f())); } finally { busy = false; }
  if (!door.length || !running.size) { for (const go of still.values()) go(); still.clear(); }
}
/** where a render stands still anyway, it waits for those who want to come in */
function pause(me) { if (!door.length && !busy) return null; const p = new Promise(go => { still.set(me, go); }); letIn(); return p; }
function leave(me) { running.delete(me); still.get(me)?.(); still.delete(me); if (door.length) letIn(); }
function keepLit() { if (!STOPS || SAFARI) return null; if (!lit) { const ctx = new OfflineAudioContext(1, 128, RATE); lit = { ctx, ready: comeIn(() => ctx.audioWorklet.addModule(new URL('./clock-worklet.js', import.meta.url))).catch(() => { lit = null; }) }; } return lit.ready; }

/** read(channel, from): takes what it wants of the sound, as copies; channel(k) is a Float32Array that is gone afterwards, `from` the sample at which the song begins */
async function offline(project, c, secs, { outs = 2, make = Session, signal, onProgress, stop, read }) {
  await cleared; await keepLit(); stop();
  const ctx = new OfflineAudioContext(outs, frame(LOADING + secs), RATE), me = {}, engine = await engineIn(ctx, { outs }), end = new AudioWorkletNode(ctx, 'studio-end'); signal?.addEventListener('abort', () => engine.shutdown().catch(() => {}), { once: true }); let ready = false, failed = null, from = 0; engine.prepare(project).then(() => { ready = true; }, e => { failed ||= e; });
  const at = (s, fn) => ctx.suspend(frame(s) / RATE).then(async () => { try { stop(); if (!failed) await fn(); } catch (e) { failed ||= e; } await pause(me); ctx.resume(); });
  /** resolves when the engine has read everything sent so far: Safari would otherwise go on with the time first and read it half a second of the song later */
  const heard = () => engine.sc.callExport('heard').catch(() => {});
  /** the engine answers only while its time goes on: one small step of silence after the other, slower and slower, until everything is there */
  const loading = k => at((k + 1) * 256 / RATE, async () => {
    if (!ready) { if (ctx.currentTime > LOADING - 0.2) throw new Error('the sounds did not load'); await wait(Math.min(8 + k / 8, 100)); loading(k + 1); return; }
    from = ctx.currentTime + LEAD; const send = sender(engine, project, c, from, make); send(2); await heard(); for (let s = 0.5; s < secs; s += 0.5) at(from + s, async () => { send(s + 1.5); await heard(); onProgress(s / secs); });
  });
  loading(0); let buf; try { running.add(me); buf = await ctx.startRendering(); stop(); if (failed) throw failed; return read(k => buf.getChannelData(k), Math.round(from * RATE)); } finally { leave(me); if (buf) giveAway(buf); cleared = clear(end, engine); }
}

class Apart extends Session {
  open(levels) { const m = super.open(levels); if (this.whole) m.push(['/s_new', 'sonic-pi-basic_mixer', this.node(), 3, this.mixer, 'in_bus', this.songBus, 'out_bus', 2, 'amp', 1]); return m; }
  openRoom() {
    const fresh = !this.room, m = super.openRoom(), k = this.apart.indexOf(SHARED), s = m[0]; if (!fresh || !s || k < 0) return m; const own = this.bus(), i = s.indexOf('out_bus'), to = s[i + 1]; s[i + 1] = own;
    for (const out of [to, 2 + 2 * k + (this.whole ? 2 : 0)]) m.push(['/s_new', 'sonic-pi-basic_mixer', this.node(), 3, this.room.id, 'in_bus', own, 'out_bus', out, 'amp', 1]); return m;
  }
  /** heard apart, an instrument goes through a copy of its group's effects, so that it is what the song has of it */
  grouped(t, g, from, m) {
    const band = t.group && this.bands().find(b => b.id === t.group); if (!band) return from; const chain = { id: band.id, units: [] }; for (const u of this.slots(band)) { const to = this.bus(), id = this.node(); m.push(['/s_new', defOf(`fx_${u.fx}`), id, TAIL, g, ...Object.entries(u.a).filter(([, v]) => typeof v === 'number').flat(), 'in_bus', from, 'out_bus', to]); chain.units.push({ ...u, id }); from = to; }
    const to = this.bus(); chain.strip = this.node(); m.push(this.strip(band, chain.strip, TAIL, g, { in_bus: from, out_bus: to, amp: band.vol ?? 1 })); (this.copies ||= []).push(chain); return to;
  }
  get chains() { return [...super.chains, ...this.copies || []]; }
  openTrack(t, level) {
    const m = super.openTrack(t, level), k = this.apart.indexOf(t.id), strip = m.find(x => x[0] === '/s_new' && x[2] === this.lanes.get(t.id).chain.strip); if (k < 0 && !this.aside?.includes(t.id)) return m;
    let own = this.bus(); const i = strip.indexOf('out_bus'), to = strip[i + 1], g = strip[4]; strip[i + 1] = own; if (k < 0) return m;   // heard in another run, and never in the mix
    if (!this.aside?.includes(t.id)) m.push(['/s_new', 'sonic-pi-basic_mixer', this.node(), TAIL, g, 'in_bus', own, 'out_bus', to, 'amp', 1]); own = this.grouped(t, g, own, m); m.push(['/s_new', 'sonic-pi-basic_mixer', this.node(), TAIL, g, 'in_bus', own, 'out_bus', 2 + 2 * k + (this.whole ? 2 : 0), 'amp', 1]); return m;
  }
}
export const MOST = 15;   // instruments in one go: browsers compute at most 32 channels
/** The first run gives the mix, so any other one plays only its own instruments. When they step back for others, and which knobs follow others, stands in the compiled song */
function alone(p, c, ids) {
  const own = new Set(ids), rows = new Set(p.tracks.map(t => t.id)), stays = x => own.has(x.track) || !rows.has(x.track), patterns = p.patterns.filter(q => own.has(q.track)), there = new Set(patterns.map(q => q.id)), solo = p.tracks.some(t => t.solo);
  return [{ ...p, tracks: p.tracks.filter(t => own.has(t.id)).map(t => solo && !t.solo ? { ...t, mute: true } : t), patterns, clips: p.clips.filter(k => there.has(k.p)) }, { ...c, notes: c.notes.filter(stays), insts: c.insts.filter(stays), dips: c.dips.filter(stays), ...(c.lines ? { lines: c.lines.filter(stays) } : {}) }];
}
/**
 * A stretch of the song (beats) with every instrument apart: {rate, from, to, mix: [left, right], tracks: {id: [left, right]}}, Float32Arrays that begin at `from` and end `tail` seconds after `to`.
 * tracks: which ones (all). More than MOST take several runs. Muted ones are silent. aside: tracks that are heard apart only and are not in the mix (another version of an instrument, to compare). whole: true gives {whole: [left, right]} as well, the mix with its effects but before its level and before Sonic Pi's output stage with its filters and limiter; for at most 14 tracks. Not in a browser without STOPS (Firefox): rejects with name 'NotSupportedError'.
 */
export const renderParts = (project, how = {}) => inLine(project, how, () => stretch(project, how));
async function stretch(project, { from = 0, to, tracks, aside, whole = false, tail = 1, onProgress = () => {}, signal }) {
  if (!STOPS) throw new DOMException('this browser cannot compute instruments apart', 'NotSupportedError'); const stop = () => { if (signal?.aborted) throw new DOMException('cancelled', 'AbortError'); };
  const all = tracks || project.tracks.map(t => t.id), c = compile(project, { from, to, chase: true }), end = to ?? c.end, n = Math.round((end - from) * c.spb * RATE + tail * RATE), out = { rate: RATE, from, to: end, mix: null, tracks: {} }, more = whole ? 2 : 0, runs = Math.max(Math.ceil(all.length / MOST), 1);
  for (let r = 0; r < runs; r++) {
    const apart = all.slice(r * MOST, (r + 1) * MOST), make = class extends Apart { get apart() { return apart; } get aside() { return aside; } get whole() { return whole; } };
    await offline(...(r && !apart.includes(SHARED) ? alone(project, c, apart) : [project, c]), n / RATE, { outs: 2 + 2 * apart.length + more, make, signal, stop, onProgress: x => onProgress((r + x) / runs), read: (channel, a) => {
      const cut = k => channel(k).slice(a, a + n); out.mix ||= [cut(0), cut(1)]; if (whole) out.whole ||= [cut(2), cut(3)]; apart.forEach((id, k) => { out.tracks[id] = [cut(2 + more + 2 * k), cut(3 + more + 2 * k)]; });
    } });
  }
  onProgress(1); return out;
}
function sender(engine, project, c, from, Make = Session) {
  const events = timeline(project, c, new Make(project, { bufs: engine.bufs, alloc: engine.alloc })); let i = 0;
  return until => { while (i < events.length && events[i][0] < until) { engine.send(events[i][1], time(from + events[i][0])); i++; } };
}

async function record(project, c, secs, { onProgress, onSlow, stop }) {
  const ctx = new AudioContext({ sampleRate: RATE, latencyHint: 'playback' }), parts = []; let first = 0;
  try {
    const engine = await engineIn(ctx, { autoConnect: false }); await engine.prepare(project); await ctx.audioWorklet.addModule(new URL('./tape-worklet.js', import.meta.url)); await ctx.resume(); stop();
    const tape = new AudioWorkletNode(ctx, 'tape', { outputChannelCount: [2] }); tape.port.onmessage = ({ data }) => { if (data.part) parts.push(data.part); else first = data.first; }; engine.sc.node.connect(tape); tape.connect(ctx.destination);
    const from = ctx.currentTime + 1, send = sender(engine, project, c, from); onSlow(secs); for (let s = -1; s < secs + 0.5; s = ctx.currentTime - from) { send(s + 4); onProgress(Math.min(Math.max(s, 0) / secs, 1)); await wait(200); stop(); }
    const n = parts[0][0].length, whole = k => { const x = new Float32Array(parts.length * n); parts.forEach((p, j) => x.set(p[k], j * n)); return x; }; return trim(whole(0), whole(1), Math.round(from * RATE) - first);
  } finally { ctx.close().catch(() => {}); }
}

function trim(l, r, from) {
  let to = l.length; const quiet = 0.0005; while (to > from + RATE && Math.abs(l[to - 1]) < quiet && Math.abs(r[to - 1]) < quiet) to--;
  to = Math.min(to + RATE / 5, l.length); const left = l.slice(from, to), right = r.slice(from, to), n = left.length, f = Math.min(RATE / 4, n);
  for (let i = 0; i < f; i++) { const g = i / f; left[n - 1 - i] *= g; right[n - 1 - i] *= g; }
  return { left, right, rate: RATE };
}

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
