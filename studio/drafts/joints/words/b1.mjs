import { S, M, build, STYLES, apply, linesOf, sounding, F, nextSteps, hooks, show, sects, nameOf, song } from './lib.mjs';
const { ripples } = await import(`${S}/src/ghost/ripple.js`);
// every single edit of a sung note (one step higher), then Tab: which offers lose or change words?
const sung = (p, id) => sounding(p, id).filter(h => h.m.w && h.m.w !== '~').map(h => `${h.t.toFixed(2)} ${h.m.w}`);
for (const w of ['w01', 'w12']) {
  const p = song(w); for (const t of p.tracks.filter(t => t.kind === 'notes' && p.patterns.some(q => q.track === t.id && q.notes.some(n => n.w)))) {
    let edits = 0, offered = 0, lost = 0, sample = null;
    for (const q of p.patterns.filter(q => q.track === t.id)) for (const n of q.notes) {
      edits++; const now = M.prepare(M.setNotes(p, q.id, q.notes.map(m => m.i === n.i ? { ...m, n: m.n + 2 } : m))); let l; try { l = ripples(p, now, { track: t.id }); } catch (e) { console.log('ERR', e.message); continue; }
      for (const r of l) { offered++; const made = r.make(now), a = sung(now, t.id), b = sung(made, t.id); if (JSON.stringify(a) !== JSON.stringify(b)) { lost++; sample ||= { text: r.text, kind: r.kind, gone: a.filter(x => !b.includes(x)).slice(0, 12), fresh: b.filter(x => !a.includes(x)).slice(0, 12) }; } }
    }
    console.log(`${w} ${t.name}: ${edits} edits, ${offered} offers by Tab, ${lost} of them change the words`, sample ? JSON.stringify(sample) : '');
  }
}
