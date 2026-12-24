import { RATE, STEMS } from './core.js';
const at = name => new URL(`../vendor/split/${name}`, import.meta.url).href, ENGINE = 'ort-wasm.bin', SIZES = { [ENGINE]: 3.8e6, vocals: 7.2e6, drums: 7.2e6, bass: 7.3e6, other: 7.3e6 }, ALL = Object.values(SIZES).reduce((a, b) => a + b);
export const MOST = 7 * 60;   // four parts of this length are what the sound engine can hold
export const ROOM = 1800;     // the 768 MB of the sound engine, as seconds in stereo
export const MEGABYTES = Math.round(ALL / 1e6);
const gone = () => new DOMException('cancelled', 'AbortError');

async function unpacked(name, tell, signal) {
  const r = await fetch(at(name), { signal }); if (!r.ok || !r.body) throw new Error(`${name} did not arrive`);
  const count = new TransformStream({ transform(part, c) { tell(part.byteLength); c.enqueue(part); } }); return new Response(r.body.pipeThrough(count).pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
}
let kept = null;   // kept because the next song needs these 54 MB again
export async function load(tell = () => {}, signal) {
  if (kept) return kept; let sum = 0; const more = n => { sum += n; tell(Math.min(sum / ALL, 1)); };
  const [wasm, ...nets] = await Promise.all([unpacked(ENGINE, more, signal), ...STEMS.map(s => unpacked(`${s}.bin`, more, signal))]); return kept = { wasm, nets };
}
// One core stays free for the page; a phone or a small computer has memory for two.
export const crew = (cores = navigator.hardwareConcurrency || 2, small = matchMedia('(pointer: coarse)').matches || navigator.deviceMemory < 4) => Math.min(Math.max(cores - 1, 1), small ? 2 : 4);

export async function decode(bytes, skip = 0) {
  let b; try { b = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(bytes); } catch { throw new DOMException('no sound file', 'EncodingError'); } const first = Math.min(Math.round(skip * RATE), b.length), n = Math.min(b.length - first, MOST * RATE), of = c => { const x = new Float32Array(n); b.copyFromChannel(x, c, first); return x; }, left = of(0); return { left, right: b.numberOfChannels > 1 ? of(1) : left.slice(), seconds: n / RATE, skip: first / RATE, cut: b.length > n };
}

export async function split({ left, right }, { want = STEMS, onProgress = () => {}, signal, workers = crew(), per = 4, like = 0 } = {}) {
  const seconds = left.length / RATE, stop = () => { if (signal?.aborted) throw gone(); }; stop(); const { wasm, nets } = await load(done => onProgress({ stage: 'load', done, left: null }), signal); stop(); onProgress({ stage: 'start', done: 0, left: null });
  const all = [], make = file => { const w = new Worker(new URL(file, import.meta.url), { type: 'module' }); all.push(w); return w; };
  try {
    return await new Promise((ok, bad) => {
      signal?.addEventListener('abort', () => bad(gone()), { once: true }); const wrong = e => bad(new Error(e.message || 'a worker did not start')), ports = []; let ready = 0, t0 = 0, t1 = 0;
      const boss = make('./worker.js'); boss.onerror = wrong; boss.onmessage = ({ data }) => {
        if (data.error) bad(new Error(data.error)); else if (data.files) { const took = (performance.now() - t0) / 1000; remember(took / Math.max(seconds, 12)); ok({ files: data.files, found: data.found, scale: data.scale, over: data.over, took }); }
        else if (data.listening) onProgress({ stage: 'listen', done: 1, left: null });
        else { const now = performance.now(), known = guess(seconds); if (data.done === 1) t1 = now; onProgress({ stage: 'split', done: data.done / data.of, left: data.done > 1 ? (now - t1) / 1000 / (data.done - 1) * (data.of - data.done) : known && known * (1 - data.done / data.of) }); }   // the first piece takes longer: the others are on their way while it is finished
      };
      for (let w = 0; w < workers; w++) {
        const net = make('./net-worker.js'), { port1, port2 } = new MessageChannel(), mine = STEMS.map((_, k) => k).filter(k => k % workers === w); ports.push(port1); net.onerror = wrong;
        net.onmessage = ({ data }) => { if (data.error) return bad(new Error(data.error)); if (++ready === workers) { t0 = performance.now(); onProgress({ stage: 'split', done: 0, left: guess(seconds) }); boss.postMessage({ left, right, want, ports, per, like }, [left.buffer, right.buffer, ...ports]); } };
        net.postMessage({ wasm: wasm.slice(0), nets: mine.map(k => [k, nets[k].slice(0)]), port: port2 }, [port2]);
      }
    });
  } finally { for (const w of all) w.terminate(); }
}

const PLACE = '52songs-studio/split-speed'; const remember = x => { try { localStorage.setItem(PLACE, x.toFixed(4)); } catch { /* without storage the time is simply not known */ } };
export function guess(seconds) { try { const x = Number(localStorage.getItem(PLACE)); return x > 0 ? x * Math.max(seconds, 12) : null; } catch { return null; } }
