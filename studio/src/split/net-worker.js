// One or more of the four networks, in a worker of their own: magnitudes in, masks out. onnxruntime as WebAssembly with one thread: the page may not share memory between threads, so several workers do the work.
import * as ort from '../vendor/split/ort.js';
let nets = null, port = null;
onmessage = async ({ data }) => {
  try {
    ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = data.wasm; ort.env.wasm.wasmPaths = { mjs: new URL('../vendor/split/ort-wasm.js', import.meta.url).href }; ort.env.logLevel = 'error'; port = data.port;
    nets = []; for (const [k, bytes] of data.nets) nets.push([k, await ort.InferenceSession.create(new Uint8Array(bytes), { executionProviders: ['wasm'] })]);
    port.onmessage = ({ data: { i, x } }) => { queue = queue.then(() => run(i, x)).catch(fail); }; postMessage({ ready: true });
  } catch (e) { fail(e); }
};
let queue = Promise.resolve();
const fail = e => postMessage({ error: String(e?.message || e) });
async function run(i, x) {
  const t = new ort.Tensor('float32', x, [1, 2, x.length / 2048, 1024]);
  for (const [k, net] of nets) { const out = await net.run({ x: t }), mask = out.mask.data.slice(); out.mask.dispose?.(); port.postMessage({ i, k, mask }, [mask.buffer]); }
}
