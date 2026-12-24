// the pictures of a clip and their encoder, off the page's thread
import { painter } from '/clip/paint.mjs';
onmessage = async ({ data: { scene, art, fps, secs, bitrate, size, codec } }) => {
  try {
    const canvas = new OffscreenCanvas(size, size / 9 * 16), g = canvas.getContext('2d', { alpha: false }), whole = size === 1080 ? null : new OffscreenCanvas(1080, 1920), wg = whole?.getContext('2d', { alpha: false }), frame = painter(scene, art), frames = Math.round(secs * fps), t0 = performance.now(); let draw = 0, failed = null;
    const enc = new VideoEncoder({ output: (chunk, meta) => { const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data); const d = meta?.decoderConfig; postMessage({ data, type: chunk.type, t: chunk.timestamp, d: chunk.duration, config: d && { codec: d.codec, codedWidth: d.codedWidth, codedHeight: d.codedHeight, description: d.description && new Uint8Array(d.description.slice ? d.description.slice(0) : d.description), colorSpace: d.colorSpace } }, [data.buffer]); }, error: e => { failed = e; } });
    enc.configure({ codec, width: canvas.width, height: canvas.height, bitrate, framerate: fps, latencyMode: 'quality', ...(codec.startsWith('avc') ? { avc: { format: 'avc' } } : {}) });
    for (let i = 0; i < frames; i++) { if (failed) throw failed; const d = performance.now(); frame(wg || g, scene.from + i / fps / scene.spb); if (whole) g.drawImage(whole, 0, 0, canvas.width, canvas.height); const f = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) }); draw += performance.now() - d; enc.encode(f, { keyFrame: i % (fps * 2) === 0 }); f.close(); if (i % 15 === 0) postMessage({ at: i / frames }); while (enc.encodeQueueSize > 3) await new Promise(ok => { enc.addEventListener('dequeue', ok, { once: true }); setTimeout(ok, 50); }); }
    await enc.flush(); if (failed) throw failed; enc.close(); postMessage({ done: { ms: Math.round(performance.now() - t0), draw: Math.round(draw), frames } });
  } catch (e) { postMessage({ error: `${e.name}: ${e.message}` }); }
};
