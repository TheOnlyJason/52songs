// Classic worker: float samples in, MP3 frames out (lamejs, LGPL).
importScripts('./vendor/lame.js');
onmessage = ({ data: { left, right, rate, kbps } }) => {
  const enc = new lamejs.Mp3Encoder(2, rate, kbps), parts = [], N = 1152 * 40, n = left.length;
  const pcm = x => { const o = new Int16Array(x.length); for (let i = 0; i < x.length; i++) o[i] = Math.max(-1, Math.min(1, x[i])) * 32767; return o; };
  for (let i = 0; i < n; i += N) { const b = enc.encodeBuffer(pcm(left.subarray(i, i + N)), pcm(right.subarray(i, i + N))); if (b.length) parts.push(new Uint8Array(b)); postMessage({ progress: Math.min((i + N) / n, 1) }); }
  const last = enc.flush(); if (last.length) parts.push(new Uint8Array(last));
  postMessage({ parts });
};
