import { painter, sprites } from './paint.js';
import { soundOf } from './sound.js';

const KINDS = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=h264,opus', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'], FPS = 30;
export const tapeKind = () => globalThis.MediaRecorder && HTMLCanvasElement.prototype.captureStream ? KINDS.find(k => MediaRecorder.isTypeSupported(k)) || null : null;
/** For browsers that cannot compute a video: the clip runs through once, unheard, and the browser records it. That takes as long as the clip, and the page has to stay in front */
export async function tape(clip, scene, { ctx, bitrate, signal, onProgress = () => {}, onSlow = () => {} }) {
  const type = tapeKind(), sound = await soundOf(clip.p, clip.len, { signal, onSlow, onProgress: x => onProgress(x * 0.3) }), secs = clip.len * scene.spb, size = 720, canvas = Object.assign(document.createElement('canvas'), { width: size, height: size / 9 * 16 }), g = canvas.getContext('2d', { alpha: false }), frame = painter(scene, sprites(scene, size / 1080), size / 1080), out = ctx.createMediaStreamDestination(), b = ctx.createBuffer(2, sound.sound[0].length, sound.rate), play = ctx.createBufferSource(); sound.sound.forEach((x, k) => b.copyToChannel(x, k)); play.buffer = b; play.connect(out);
  if (ctx.state !== 'running') await ctx.resume(); frame(g, 0); const stream = new MediaStream([...canvas.captureStream(FPS).getVideoTracks(), ...out.stream.getAudioTracks()]), rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: bitrate, audioBitsPerSecond: 192000 }), parts = []; rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); }; onSlow();
  try {
    await new Promise((ok, no) => {
      const stop = () => no(new DOMException('cancelled', 'AbortError')), hidden = () => { if (document.hidden) no(new DOMException('the page went out of sight', 'HiddenError')); }; if (signal?.aborted) return stop(); signal?.addEventListener('abort', stop, { once: true }); document.addEventListener('visibilitychange', hidden); hidden(); rec.onerror = e => no(e.error || new Error('the recording broke off')); rec.onstop = ok;
      const from = ctx.currentTime + 0.05; rec.start(1000); play.start(from); let done = false; const draw = () => { if (done) return; const t = ctx.currentTime - from; frame(g, Math.max(Math.min(t, secs - 0.001), 0) / scene.spb); onProgress(0.3 + 0.7 * Math.min(Math.max(t, 0) / secs, 1)); if (t >= secs) { done = true; document.removeEventListener('visibilitychange', hidden); rec.stop(); } else requestAnimationFrame(draw); }; signal?.addEventListener('abort', () => { done = true; }, { once: true }); draw();
    });
  } finally { try { play.stop(); } catch { /* it never began */ } if (rec.state !== 'inactive') rec.stop(); for (const t of stream.getTracks()) t.stop(); }
  const data = new Uint8Array(await new Blob(parts).arrayBuffer()); if (!data.length) throw new Error('nothing was recorded'); return { data, secs, frames: Math.round(secs * FPS), size, lufs: sound.lufs, peak: sound.peak, ext: /mp4/.test(type) ? 'mp4' : 'webm', odd: !/avc1/.test(type) };
}
