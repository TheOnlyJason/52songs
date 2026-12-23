// Takes a song through the networks piece by piece (core.js); the networks sit in workers of their own (net-worker.js), reached through ports.
import { Splitting } from './core.js';
import { find } from './find.js';
const AHEAD = 2;   // pieces on their way at once: the networks go on while the last piece becomes sound
onmessage = ({ data: { left, right, want, ports, per, like } }) => {
  try {
    const s = new Splitting(left, right, want), waiting = new Map(); let sent = 0, done = 0;
    const send = () => { while (sent < s.pieces && sent < done + AHEAD) { const x = s.piece(sent), i = sent++; waiting.set(i, []); ports.forEach((p, k) => { const y = k === ports.length - 1 ? x : x.slice(); p.postMessage({ i, x: y }, [y.buffer]); }); } };
    const got = ({ data: { i, k, mask } }) => {
      try {
        const m = waiting.get(i); m[k] = mask; while (done < s.pieces) { const n = waiting.get(done); if (!n || n.filter(Boolean).length < 4) break; s.take(done, n); waiting.delete(done); done++; postMessage({ done, of: s.pieces }); send(); }
        if (done === s.pieces && !waiting.has(-1)) { waiting.set(-1, []); postMessage({ listening: true }); let found = null; try { found = find(Object.fromEntries(want.map((k, i) => [k, s.out[i]])), { per, like }); } catch (e) { console.warn(`split: ${e.stack || e}`); } const files = s.files(); postMessage({ files, found, scale: s.scale, over: s.over }, Object.values(files)); }
      } catch (e) { postMessage({ error: String(e?.message || e) }); }
    };
    for (const p of ports) p.onmessage = got; if (s.silent) throw new Error('silent'); send();
  } catch (e) { postMessage({ error: String(e?.message || e) }); }
};
