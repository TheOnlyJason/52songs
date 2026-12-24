import { S, M, linesOf, sounding, song } from './lib-try.mjs';
const { ripples } = await import(`${S}/src/ghost/ripple.js`);
const sung = (p, id) => sounding(p, id).filter(h => h.m.w && h.m.w !== '~').map(h => `${h.t.toFixed(2)} ${h.m.w}`);
for (const w of ['w01', 'w12']) { const p = song(w); for (const t of p.tracks.filter(t => t.kind === 'notes' && p.patterns.some(q => q.track === t.id && q.notes.some(n => n.w)))) for (const up of [1, 2, -2]) {
  const by = { twin: [0, 0], figure: [0, 0], chord: [0, 0] }, ex = [];
  for (const q of p.patterns.filter(q => q.track === t.id)) for (const n of q.notes) { const now = M.prepare(M.setNotes(p, q.id, q.notes.map(m => m.i === n.i ? { ...m, n: m.n + up } : m)));
    for (const r of ripples(p, now, { track: t.id })) { const made = r.make(now), a = sung(now, t.id), b = sung(made, t.id); by[r.kind][1]++; if (JSON.stringify(a) !== JSON.stringify(b)) { by[r.kind][0]++; ex.push({ loop: q.name, note: n.w, t: n.t, clip: M.index(p).uses.get(q.id)?.map(c => c.t / p.bar + 1).join(), text: r.text, gone: a.filter(x => !b.includes(x)).join(' | ') }); } } }
  console.log(w, t.name, up, JSON.stringify(by)); if (up === 2) for (const e of ex.slice(0, 6)) console.log('    ', JSON.stringify(e)); } }
