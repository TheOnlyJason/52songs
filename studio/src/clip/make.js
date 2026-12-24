import { bring } from '../arrive.js';
import { imagesOf, sprites } from './paint.js';
import { soundOf } from './sound.js';
import { tape, tapeKind } from './live-tape.js';

const FPS = 30, ROOM = 31e6, AIMED = 28.5e6, AUDIO = 192000, SHAPES = [[1080, 'avc1.640028'], [1080, 'avc1.4d0028'], [1080, 'avc1.42e028'], [720, 'avc1.64001f'], [720, 'avc1.42e01f'], [1080, 'vp09.00.40.08'], [1080, 'vp8'], [720, 'vp8']], home = f => new URL(f, import.meta.url).href;
export const FONTS = 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@800&display=swap';
let letters; const late = (p, ms) => Promise.race([p, new Promise(ok => setTimeout(ok, ms))]);
/** resolves true when the clip's own letters are there; without them a font of the device takes their place */
export const fonts = () => letters ||= (async () => { const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: FONTS }), there = new Promise(ok => { l.onload = l.onerror = ok; }); document.head.append(l); await late(there, 6000); await late(document.fonts.load('800 100px "Barlow Condensed"', 'It’s day one').catch(() => {}), 6000); return [...document.fonts].some(f => /Barlow Condensed/.test(f.family) && f.status === 'loaded'); })();

const setup = (size, codec, bitrate) => ({ codec, width: size, height: size / 9 * 16, bitrate, framerate: FPS, ...(codec.startsWith('avc') ? { avc: { format: 'avc' } } : {}) });
/** what this browser can write: {size, codec, odd: not the kind that every app takes, tape: only by recording it as it runs}, or null */
export async function able(secs = 24) {
  if (globalThis.VideoEncoder && globalThis.OffscreenCanvas) for (const [size, codec] of SHAPES) try { if ((await VideoEncoder.isConfigSupported(setup(size, codec, rateFor(secs)))).supported) return { size, codec, odd: !codec.startsWith('avc') }; } catch { /* a browser may throw at what it does not know */ } const kind = tapeKind(); return kind ? { tape: true, odd: !/avc1/.test(kind) } : null;
}
// a file of 32 MB is what the page can keep and what every app takes; the sound comes on top of ROOM, and encoders miss what they aim at by a few percent
const rateFor = secs => Math.round(Math.min(9e6, AIMED * 8 / secs - AUDIO));

/** clip, scene -> {data, secs, frames, size, lufs, peak}. Nothing leaves the page */
export async function make(clip, scene, { title = '', film, ctx, signal, room = ROOM, onProgress = () => {}, onSlow } = {}) {
  const stop = () => { if (signal?.aborted) throw new DOMException('cancelled', 'AbortError'); }, secs = clip.len * scene.spb, can = await able(secs); if (!can) throw new DOMException('no encoder', 'NotSupportedError'); await fonts(); stop(); if (can.tape) { if (film) throw new DOMException('no film here', 'FilmHereError'); return tape(clip, scene, { ctx, bitrate: Math.min(rateFor(secs), 6e6), signal, onProgress, onSlow }); }
  const lib = await Promise.all([bring('vendor/clip/mediabunny.js', { same: true }), bring('vendor/clip/aac.js', { same: true })]).then(([m, a]) => { if (!make.ready) { make.ready = true; a.registerAacEncoder(); } return m; }); stop();
  // not every encoder keeps to the size it is asked for: WebKit's VP9 makes 360 MB out of 25 s of grain. What grows too large is given up at once and made again, calmer and then smaller
  const inner = new AbortController(), halt = () => inner.abort(), part = [0, 0], tell = (i, x) => { part[i] = Math.max(part[i], x); onProgress(part[0] * 0.8 + part[1] * 0.2); }; signal?.addEventListener('abort', halt, { once: true }); const heard = soundOf(clip.p, clip.len, { signal: inner.signal, onSlow, onProgress: x => tell(1, x) }); heard.catch(() => {});
  try {
    const usual = rateFor(secs), ways = [...(can.odd ? [] : [{ size: can.size, rate: usual }]), { size: can.size, rate: usual / 2, calm: true }, { size: 720, rate: usual / 4, calm: true }, { size: 720, rate: usual / 10, calm: true }];
    for (const [i, way] of ways.entries()) try { const { sound, rate, lufs, peak } = await heard, r = await pictured({ lib, scene: way.calm ? { ...scene, grain: false } : scene, film, title, can: { ...can, size: way.size }, bitrate: Math.round(way.rate), secs, room, sound, rate, signal: inner.signal, onProgress: x => tell(0, x) }); return { ...r, secs, lufs, peak, ext: 'mp4', odd: can.odd }; } catch (e) { stop(); if (e.name !== 'TooLargeError' || i === ways.length - 1) throw e; part[0] = 0; }
  } catch (e) { stop(); throw e; } finally { inner.abort(); signal?.removeEventListener('abort', halt); }
}
async function pictured({ lib, scene, film, title, can, bitrate, secs, room, sound, rate, signal, onProgress }) {
  const { Output, Mp4OutputFormat, BufferTarget, AudioBufferSource, EncodedVideoPacketSource, EncodedPacket } = lib, output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() }), video = new EncodedVideoPacketSource(can.codec.startsWith('avc') ? 'avc' : can.codec.startsWith('vp09') ? 'vp9' : 'vp8'), audio = new AudioBufferSource({ codec: 'aac', bitrate: AUDIO }); output.addVideoTrack(video, { frameRate: FPS }); output.addAudioTrack(audio); if (title) output.setMetadataTags({ title }); await output.start();
  const frames = Math.round(secs * FPS), art = sprites(scene, can.size / 1080), w = new Worker(home('./pictures-worker.js'), { type: 'module' }); let halt = () => {}, bytes = 0; const halted = new Promise((_, no) => { halt = () => no(new DOMException('cancelled', 'AbortError')); }); halted.catch(() => {}); if (signal.aborted) halt(); signal.addEventListener('abort', halt, { once: true });
  try {
    const pictures = new Promise((ok, no) => {
      let chain = Promise.resolve(); w.onerror = e => no(new Error(e.message || 'the pictures could not be drawn'));
      w.onmessage = ({ data: m }) => { if (m.error) return no(new Error(m.error)); if (m.at !== undefined) return onProgress(m.at); if (m.done !== undefined) return void chain.then(() => { video.close(); onProgress(1); ok(m.done); }, no); if ((bytes += m.data.length) > room) return no(new DOMException('the file is too large', 'TooLargeError')); const packet = new EncodedPacket(m.data, m.type, m.t / 1e6, (m.d || 1e6 / FPS) / 1e6); chain = chain.then(() => video.add(packet, m.config ? { decoderConfig: m.config } : undefined)); };
    }); pictures.catch(() => {}); w.postMessage({ film, scene, art, fps: FPS, frames, setup: setup(can.size, can.codec, bitrate), size: can.size }, imagesOf(art));
    const b = new AudioBuffer({ length: sound[0].length, numberOfChannels: 2, sampleRate: rate }); sound.forEach((x, k) => b.copyToChannel(x, k)); const added = audio.add(b).then(() => audio.close()); added.catch(() => {}); await Promise.race([Promise.all([added, pictures]), halted]); await output.finalize(); return { data: new Uint8Array(output.target.buffer), frames, size: can.size };
  } catch (e) { output.cancel?.().catch?.(() => {}); throw e; } finally { w.terminate(); signal.removeEventListener('abort', halt); }
}
