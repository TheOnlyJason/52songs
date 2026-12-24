import { S, M, linesOf, sounding, song } from './lib.mjs';
const { ripples } = await import(`${S}/src/ghost/ripple.js`);
const sung = (p, id) => sounding(p, id).filter(h => h.m.w && h.m.w !== '~').map(h => `${h.t.toFixed(2)} ${h.m.w}`);
const p = song('w12'); const t = p.tracks.find(t => /Hummed/.test(t.name)); const n0 = new Map();
for (const q of p.patterns.filter(q => q.track === t.id)) for (const n of q.notes) { const now = M.prepare(M.setNotes(p, q.id, q.notes.map(m => m.i === n.i ? { ...m, n: m.n + 1 } : m))); const l = ripples(p, now, { track: t.id }); if (!l.length) continue; const r = l[0]; if (r.kind !== 'twin') continue; const made = r.make(now), a = sung(now, t.id), b = sung(made, t.id); const gone = a.filter(x => !b.includes(x)); if (gone.length) { const c = M.index(p).uses.get(q.id)[0]; console.log(JSON.stringify({ track: t.id, loop: q.id, name: q.name, clip: c.id, bar: c.t / p.bar + 1, note: n.i, w: n.w, first: r.text, gone })); } }
