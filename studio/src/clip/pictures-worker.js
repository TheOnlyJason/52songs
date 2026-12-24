import { painter } from './paint.js';
import { pictures } from './film.js';
onmessage = async ({ data: { scene, art, fps, frames, bitrate, size, codec, film } }) => {
  try {
    const canvas = new OffscreenCanvas(size, size / 9 * 16), g = canvas.getContext('2d', { alpha: false }), frame = painter(scene, art, size / 1080), from = performance.now(); let failed = null; const shots = film && pictures(film, Array.from({ length: frames }, (_, i) => film.at + (i + 0.5) / fps));
    const enc = new VideoEncoder({ error: e => { failed = e; }, output: (chunk, meta) => { const data = new Uint8Array(chunk.byteLength), d = meta?.decoderConfig; chunk.copyTo(data); postMessage({ data, type: chunk.type, t: chunk.timestamp, d: chunk.duration, config: d && { codec: d.codec, codedWidth: d.codedWidth, codedHeight: d.codedHeight, colorSpace: d.colorSpace?.toJSON?.() ?? d.colorSpace, description: d.description && new Uint8Array(d.description.slice ? d.description.slice(0) : d.description) } }, [data.buffer]); } });
    enc.configure({ codec, width: canvas.width, height: canvas.height, bitrate, framerate: fps, latencyMode: 'quality', avc: { format: 'avc' } });
    for (let i = 0; i < frames; i++) {
      if (failed) throw failed; const shot = shots && (await shots.next()).value; frame(g, (i + 0.5) / fps / scene.spb, { shot }); const f = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) }); enc.encode(f, { keyFrame: i % (fps * 2) === 0 }); f.close(); if (i % 10 === 0) postMessage({ at: i / frames });
      while (enc.encodeQueueSize > 3 && !failed) await new Promise(ok => { enc.addEventListener('dequeue', ok, { once: true }); setTimeout(ok, 50); });
    }
    await shots?.return(); await enc.flush(); if (failed) throw failed; enc.close(); postMessage({ done: Math.round(performance.now() - from) });
  } catch (e) { postMessage({ error: `${e.name}: ${e.message}` }); }
};
