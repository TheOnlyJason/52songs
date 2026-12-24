import { w01, w12, M, R, D, ST, B, C, J, track, again, O, X, SC, W, AB, AF, AC, AT } from './lib.mjs';
const RI = await import('/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/ghost/ripple.js');
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, any = l => l[Math.floor(rnd() * l.length)];
const tell = (p, id) => { const l = SC.sounding(p, id); return { words: l.filter(h => h.m.w && h.m.w !== '~').length, slides: l.filter(h => h.m.s).length, sides: l.filter(h => h.m.p).length, slots: l.filter(h => h.m.b).length, n: l.length }; };
const out = new Map();
for (const [name, p0] of [['week 1', w01], ['week 12', w12]]) for (const t of p0.tracks.filter(t => ['notes', 'drums'].includes(t.kind))) {
  // give a few notes a side and a slide first, as somebody would by hand
  let p = p0; for (const q of p.patterns.filter(q => q.track === t.id)) { if (t.kind === 'drums') p = M.sideNotes(p, q.id, q.notes.filter((_, k) => k % 3 === 0).map(n => n.i), 0.5); }
  let tries = 0, lost = 0, offers = 0, eg = null; for (let k = 0; k < 60; k++) {
    const lane = M.index(p).lanes.get(t.id).filter(c => !c.mute && M.patternOf(p, c.id).notes.length > 2); if (!lane.length) break; const c = any(lane); let q = M.uniqueClips(p, c.id); const id = M.index(q).clips.get(c.id).p, l = M.index(q).pats.get(id), n = any(l.notes.filter(n => n.t < l.len - 0.01)); if (!n) continue;
    q = t.kind === 'drums' ? (rnd() < 0.5 ? M.removeNotes(q, id, n.i) : M.velocity(q, id, n.i, 1.4)) : M.pitchNotes(q, id, n.i, v => v + any([-2, -1, 1, 2, 3])); if (q === p) continue; tries++;
    for (const o of RI.ripples(p, q, { track: t.id })) { offers++; const made = o.make(q), a = tell(q, t.id), b = tell(made, t.id), less = Object.keys(a).filter(k => k !== 'n' && b[k] < a[k]); if (less.length) { lost++; if (!eg || less.includes('words')) eg = `"${o.text}" (${o.kind}): ${less.map(k => `${k} ${a[k]} -> ${b[k]}`).join(', ')}, notes ${a.n} -> ${b.n}`; } }
  }
  console.log(`${name} ${t.name}: ${tries} edits, ${offers} offers, ${lost} of them lose something. ${eg || ''}`);
}
