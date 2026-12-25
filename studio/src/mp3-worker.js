// Classic worker: float samples in, MP3 out (LAME as WebAssembly, three times as fast as the same in JavaScript)
importScripts('./vendor/lame.js');
const core = async () => { const s = atob(await (await fetch('./vendor/lame.txt')).text()), b = Uint8Array.from(s, c => c.charCodeAt(0)); return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); };
onmessage = async ({ data: { left, right, rate, kbps } }) => {
  try {
    const enc = await WasmMediaEncoder.createEncoder('audio/mpeg', await core()), parts = [], N = 1152 * 40, n = left.length; enc.configure({ channels: 2, sampleRate: rate, bitrate: kbps }); const whole = x => { for (let i = 0; i < x.length; i++) x[i] = Math.max(-1, Math.min(1, x[i])); return x; };
    for (let i = 0; i < n; i += N) { const b = enc.encode([whole(left.subarray(i, i + N)), whole(right.subarray(i, i + N))]); if (b.length) parts.push(b.slice()); postMessage({ progress: Math.min((i + N) / n, 1) }); }
    const last = enc.finalize(); if (last.length) parts.push(last.slice()); postMessage({ parts });
  } catch (e) { setTimeout(() => { throw e; }); }   // out of the promise, so that the page hears of it
};
