import { imagesOf, sprites } from './paint.js';
import { soundOf } from './sound.js';

const FPS = 30, ROOM = 30.5e6, AUDIO = 192000, SHAPES = [[1080, 'avc1.640028'], [1080, 'avc1.4d0028'], [1080, 'avc1.42e028'], [720, 'avc1.64001f'], [720, 'avc1.42e01f']], home = f => new URL(f, import.meta.url).href;
export const FONTS = 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@800&display=swap';
let letters; const late = (p, ms) => Promise.race([p, new Promise(ok => setTimeout(ok, ms))]);
/** resolves true when the clip's own letters are there; without them a font of the device takes their place */
export const fonts = () => letters ||= (async () => { const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: FONTS }), there = new Promise(ok => { l.onload = l.onerror = ok; }); document.head.append(l); await late(there, 6000); await late(document.fonts.load('800 100px "Barlow Condensed"', 'It’s day one').catch(() => {}), 6000); return [...document.fonts].some(f => /Barlow Condensed/.test(f.family) && f.status === 'loaded'); })();

/** what this browser can write: {size, codec}, or null when it cannot make a video for the apps */
export async function able(secs = 24) {
  if (!globalThis.VideoEncoder || !globalThis.OffscreenCanvas) return null; for (const [size, codec] of SHAPES) try { if ((await VideoEncoder.isConfigSupported({ codec, width: size, height: size / 9 * 16, bitrate: rateFor(secs), framerate: FPS, avc: { format: 'avc' } })).supported) return { size, codec }; } catch { /* a browser may throw at what it does not know */ } return null;
}
// a file of 32 MB is what the page can keep and what every app takes
const rateFor = secs => Math.round(Math.min(9e6, ROOM * 8 / secs - AUDIO));

/** clip, scene -> {data, secs, frames, size, lufs, peak}. Nothing leaves the page */
export async function make(clip, scene, { title = '', film, signal, onProgress = () => {}, onSlow } = {}) {
  const stop = () => { if (signal?.aborted) throw new DOMException('cancelled', 'AbortError'); }, secs = clip.len * scene.spb, can = await able(secs); if (!can) throw new DOMException('no encoder', 'NotSupportedError'); await fonts(); stop();
  const [{ Output, Mp4OutputFormat, BufferTarget, AudioBufferSource, EncodedVideoPacketSource, EncodedPacket }, { registerAacEncoder }] = await Promise.all([import('../vendor/clip/mediabunny.js'), import('../vendor/clip/aac.js')]); stop(); if (!make.ready) { make.ready = true; registerAacEncoder(); }
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() }), video = new EncodedVideoPacketSource('avc'), audio = new AudioBufferSource({ codec: 'aac', bitrate: AUDIO }); output.addVideoTrack(video, { frameRate: FPS }); output.addAudioTrack(audio); if (title) output.setMetadataTags({ title }); await output.start();
  const frames = Math.round(secs * FPS), art = sprites(scene, can.size / 1080), w = new Worker(home('./pictures-worker.js'), { type: 'module' }), part = [0, 0], tell = (i, x) => { part[i] = x; onProgress(part[0] * 0.8 + part[1] * 0.2); }; const inner = new AbortController(); let halt = () => {}; const halted = new Promise((_, no) => { halt = () => { inner.abort(); no(new DOMException('cancelled', 'AbortError')); }; }); halted.catch(() => {}); signal?.addEventListener('abort', halt, { once: true });
  try {
    const pictures = new Promise((ok, no) => {
      let chain = Promise.resolve(); w.onerror = e => no(new Error(e.message || 'the pictures could not be drawn'));
      w.onmessage = ({ data: m }) => { if (m.error) return no(new Error(m.error)); if (m.at !== undefined) return tell(0, m.at); if (m.done !== undefined) return void chain.then(() => { video.close(); tell(0, 1); ok(m.done); }, no); const packet = new EncodedPacket(m.data, m.type, m.t / 1e6, (m.d || 1e6 / FPS) / 1e6); chain = chain.then(() => video.add(packet, m.config ? { decoderConfig: m.config } : undefined)); };
    }); pictures.catch(() => {}); w.postMessage({ film, scene, art, fps: FPS, frames, bitrate: rateFor(secs), ...can }, imagesOf(art));
    const heard = soundOf(clip.p, clip.len, { signal: inner.signal, onSlow, onProgress: x => tell(1, x) }).then(async s => { const b = new AudioBuffer({ length: s.sound[0].length, numberOfChannels: 2, sampleRate: s.rate }); s.sound.forEach((x, k) => b.copyToChannel(x, k)); await audio.add(b); audio.close(); return s; }); heard.catch(() => {});
    const [{ lufs, peak }] = await Promise.race([Promise.all([heard, pictures]), halted]); stop(); await output.finalize(); return { data: new Uint8Array(output.target.buffer), secs, frames, size: can.size, lufs, peak };
  } catch (e) { inner.abort(); output.cancel?.().catch?.(() => {}); throw e; } finally { w.terminate(); signal?.removeEventListener('abort', halt); }
}
