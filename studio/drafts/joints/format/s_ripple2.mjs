// one note moved by hand (no other step), then what Tab offers: are words, slides, sides and effect ways of the bars it changes still there?
import { w01, w12, M, J, track, SC, W } from './lib.mjs';
const RI = await import('/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/ghost/ripple.js');
for (const [name, p0] of [['week 1', w01], ['week 12', w12]]) for (const t of p0.tracks.filter(t => ['vocal', 'backing', 'lead', 'chords'].includes(t.role) || t.kind === 'drums')) {
  let edits = 0, offers = 0, bad = 0, words = 0, slides = 0, slots = 0, sides = 0, eg = '';
  let p = p0; if (t.kind === 'drums') for (const q of p.patterns.filter(q => q.track === t.id)) p = M.sideNotes(p, q.id, q.notes.filter((_, k) => k % 2 === 0).map(n => n.i), 0.5);
  const seen = new Set(); for (const c of M.index(p).lanes.get(t.id).filter(c => !c.mute)) { const l = M.patternOf(p, c.id); if (seen.has(l.id)) continue; seen.add(l.id); for (const n of l.notes.filter((_, k) => k % 3 === 0)) {
    const q = t.kind === 'drums' ? M.moveNotes(p, l.id, n.i, 0.25, 0) : M.pitchNotes(p, l.id, n.i, v => v + 2); if (q === p) continue; edits++;
    for (const o of RI.ripples(p, q, { track: t.id })) { offers++; const made = o.make(q), a = SC.sounding(q, t.id), b = SC.sounding(made, t.id); if (a.length !== b.length) continue; const f = (l, k) => l.filter(h => h.m[k]).length, d = ['w', 's', 'b', 'p'].map(k => f(a, k) - f(b, k)); if (d.some(x => x > 0)) { bad++; words += d[0]; slides += d[1]; slots += d[2]; sides += d[3]; if (!eg && d[0] > 0) { const was = SC.linesOf(q, 0, Infinity, { track: t.id }).map(l => l.text), now = SC.linesOf(made, 0, Infinity, { track: t.id }).map(l => l.text); eg = `moved ${n.n} in "${l.name}" (block at bar ${c.t / p.bar + 1}); "${o.text}": gone ${J(was.filter(x => !now.includes(x)).slice(0, 2))}, now ${J(now.filter(x => !was.includes(x)).slice(0, 2))}`; } } }
  } }
  console.log(`${name} ${t.name}: ${edits} edits, ${offers} offers, ${bad} lose something: words ${words}, slides ${slides}, effect ways ${slots}, sides ${sides}. ${eg}`);
}
