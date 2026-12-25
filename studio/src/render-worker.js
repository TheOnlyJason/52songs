// Classic worker: the sound part of the engine, made for an AudioWorklet, in a worker (side.js). Here it has everything that it finds in a sound thread, and only that
const EPOCH = 1.7e12, BLOCK = 128;   // the same number as in side.js. The time is what has been computed so far, however long that took: the engine compares its sound clock with the computer's, and would otherwise change the song's speed
Date.now = () => EPOCH + currentTime * 1000;
// with `crypto` the engine would begin its random numbers elsewhere each time, and the same song would never give the same file twice
Object.defineProperty(globalThis, 'crypto', { value: undefined });
let Kind, engine, port, out, tape, at = 0;
Object.assign(globalThis, { sampleRate: 44100, currentFrame: 0, currentTime: 0, AudioWorkletProcessor: class { constructor() { this.port = port; } }, registerProcessor: (_, K) => { Kind = K; } });
function run(blocks, kept) {
  for (let i = 0; i < blocks; i++) { engine.process([[]], [out], {}); if (kept) { for (let k = 0; k < out.length; k++) tape[k].set(out[k], at); at += BLOCK; } globalThis.currentFrame += BLOCK; globalThis.currentTime = currentFrame / sampleRate; }
}
const jobs = {
  begin({ url, outs, talks }) { out = Array.from({ length: outs }, () => new Float32Array(BLOCK)); port = { postMessage: (d, t) => { if (d.type === 'error') postMessage({ failed: d.error }); else if (talks) postMessage({ port: d }, t || []); } }; importScripts(url); engine = new Kind(); return {}; },
  idle({ blocks }) { run(blocks, false); return { frame: currentFrame }; },
  tape({ frames }) { tape = out.map(() => new Float32Array(frames)); at = 0; },
  run({ blocks }) { run(blocks, true); return {}; },
  end({ from, to }) { const l = tape.map(x => x.slice(from, to)); tape = null; return { tape: l }; },
};
// what the engine is told and the time that passes come in one line, so that whatever was sent before a stretch is known when it is computed
let line = Promise.resolve();
onmessage = ({ data }) => { line = line.then(async () => { if ('port' in data) return port.onmessage({ data: data.port, ports: [] }); const r = await jobs[data.job](data); if (r) postMessage(r, r.tape?.map(x => x.buffer) || []); }).catch(e => postMessage({ failed: String(e?.stack || e) })); };
