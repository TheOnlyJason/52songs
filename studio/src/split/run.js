// Runs a split on the person's own computer: loads the networks (once, when the tool is used), starts the workers, reports, stops.
import { RATE, STEMS } from './core.js';
const at = name => new URL(`../vendor/split/${name}`, import.meta.url).href, ENGINE = 'ort-wasm.bin', SIZES = { [ENGINE]: 3.8e6, vocals: 7.2e6, drums: 7.2e6, bass: 7.3e6, other: 7.3e6 }, ALL = Object.values(SIZES).reduce((a, b) => a + b);
export const MOST = 7 * 60;   // seconds of a song that are split: four parts of this length are what the sound engine can hold
export const ROOM = 1800;     // seconds of stereo recordings that fit into it altogether (768 MB)
export const MEGABYTES = Math.round(ALL / 1e6);
const gone = () => new DOMException('cancelled', 'AbortError');

/** a packed file of the page, unpacked; tell(bytes that came) */
async function unpacked(name, tell, signal) {
  const r = await fetch(at(name), { signal }); if (!r.ok || !r.body) throw new Error(`${name} did not arrive`);
  const count = new TransformStream({ transform(part, c) { tell(part.byteLength); c.enqueue(part); } }); return new Response(r.body.pipeThrough(count).pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
}
let kept = null;   // what was loaded, for the next song: 54 MB
export async function load(tell = () => {}, signal) {
  if (kept) return kept; let sum = 0; const more = n => { sum += n; tell(Math.min(sum / ALL, 1)); };
  const [wasm, ...nets] = await Promise.all([unpacked(ENGINE, more, signal), ...STEMS.map(s => unpacked(`${s}.bin`, more, signal))]); return kept = { wasm, nets };
}
/** how many networks work side by side: one core stays free for the page; a phone or a small computer has memory for two */
export const crew = (cores = navigator.hardwareConcurrency || 2, small = matchMedia('(pointer: coarse)').matches || navigator.deviceMemory < 4) => Math.min(Math.max(cores - 1, 1), small ? 2 : 4);

/** a file -> {left, right, seconds, cut}: at 44.1 kHz, as the networks want it; cut: it was longer than MOST */
export async function decode(bytes) {
  let b; try { b = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(bytes); } catch { throw new DOMException('no sound file', 'EncodingError'); } const n = Math.min(b.length, MOST * RATE), of = c => { const x = new Float32Array(n); b.copyFromChannel(x, c); return x; }, left = of(0); return { left, right: b.numberOfChannels > 1 ? of(1) : left.slice(), seconds: n / RATE, cut: b.length > n };
}

/**
 * The parts of a song: {files: {name: ArrayBuffer of a WAV file}, scale: the level they are written at (1 = as in the song), took: seconds, found: tempo, first bar and key (find.js) or null}. per: beats of a bar; like: the tempo of the open song. want: names of STEMS, or 'backing' (everything but the vocals).
 * onProgress({stage: 'load' | 'start' | 'split' | 'listen', done: 0..1, left: seconds still to go, or null}). `left` and `right` are used up.
 */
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

// how long it takes: measured on this computer the last time, never made up
const PLACE = '52songs-studio/split-speed'; const remember = x => { try { localStorage.setItem(PLACE, x.toFixed(4)); } catch { /* fine */ } };
/** seconds a song of this length will take here, or null before the first one */
export function guess(seconds) { try { const x = Number(localStorage.getItem(PLACE)); return x > 0 ? x * Math.max(seconds, 12) : null; } catch { return null; } }
