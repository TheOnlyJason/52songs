import { w01, w12, M, R, D, ST, B, C, J, track, again, O, X, SC, W, AB, AF, AC, AT, G, L, F, K, FA } from './lib.mjs';
const CL = await import('/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/clip/stretch.js');
let [p, g] = G.makeGroup(w01, ['drums', 'bass'], 'Rhythm'); p = L.setLine(p, g, [[0, 0], [40, 1]]); p = L.setLine(p, 'pad', [[0, 0], [40, 1]]);
const at = CL.choose(p, FA.facts(p)); console.log('hook taken', at);
for (const k of CL.KINDS) { const c = k.make(p, at); if (!c) continue; const lv = (id, b) => { const l = L.lineOf(c.p, id); return l.length ? L.lineAt(l, b).toFixed(2) : '1 (no curve)'; }; console.log(k.name, '| beats of the clip 0, 8, 16, 30:', 'pad', [0, 8, 16, 30].map(b => lv('pad', b)).join(' '), '| group Rhythm', [0, 8, 16, 30].map(b => lv(g, b)).join(' '), '| in the song at that place:', [0, 8, 16, 30].map(b => L.lineAt(L.lineOf(p, g), c.where(b)).toFixed(2)).join(' ')); }
const c = CL.sing(p, at), n = C.compile(c.p).lines.filter(l => l.track === g).slice(0, 5); console.log('the engine is told', J(n));
