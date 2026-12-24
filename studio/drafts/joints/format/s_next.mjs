import { w01, w12, M, R, D, ST, B, C, J, track, again, O, X, SC, W, AB, AF, AC, S as _ } from './lib.mjs';
const N = await import('/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/ghost/next.js'), RI = await import('/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/ghost/ripple.js');
const count = (p, id) => { const l = SC.sounding(p, id); return { notes: l.length, words: l.filter(h => h.m.w).length, slides: l.filter(h => h.m.s).length, sides: l.filter(h => h.m.p).length, br: l.filter(h => h.m.br).length }; };
const inSec = (p, id, s) => { const l = SC.sounding(p, id, s.t, s.t + s.len); return `${l.length} notes, ${l.filter(h => h.m.w).length} with words, ${l.filter(h => h.m.s).length} slides, ${l.filter(h => h.m.p).length} to a side`; };
for (const style of ['trap', 'pop', 'rnb', 'house', 'boombap', 'ballad', 'lofi', 'synthwave', 'poppunk']) for (const turn of [0, 1]) {
  const t0 = ST.build({ style, turn, bpm: ST.styleOf(style).bpm, key: ST.styleOf(style).key, meter: '4/4', title: 'T', week: `o${style}00${turn}`.slice(0, 12).padEnd(7, '0') });
  const take = AC.best(t0), full = AB.build(t0, AF.plan(t0, { take: [take.from, take.to], form: 'pop' })); let p = M.prepare(full);
  const lead = p.tracks.find(t => t.role === 'lead' || t.role === 'vocal'); if (!lead) continue;
  // words on every hook's tune
  const hook = p.sections.filter(s => s.hook); let n = 0; for (const l of SC.linesOf(p, 0, Infinity, { track: lead.id, tune: true })) { const now = SC.linesOf(p, 0, Infinity, { track: lead.id, tune: true }).find(x => Math.abs(x.from - l.from) < 0.01); if (!now || now.text) continue; const k = now.notes.length, text = Array.from({ length: k }, (_, i) => ['love', 'you', 'now', 'and', 'then'][i % 5]).join(' '); p = W.lay(p, now, text, { where: 'here' }).project; n++; }
  // the chosen drums stand to the side
  const drums = p.tracks.find(t => t.kind === 'drums' && t.role === 'drums').id; for (const q of p.patterns.filter(q => q.track === drums)) p = M.sideNotes(p, q.id, q.notes.filter(x => M.rowOf(track(p, drums), x) === 2).map(x => x.i), 0.4);
  p = again(p); const steps = N.nextSteps(p), last = hook.at(-1);
  for (const s of steps) { if (!s.make) continue; const r = s.make(0); if (!r) continue; const q = r.project, lost = count(p, lead.id).words - count(q, lead.id).words, side = count(p, drums).sides - count(q, drums).sides; if (s.id === 'summit' || s.id === 'fill' || lost > 0) console.log(`${style} ${turn} | ${s.id}: "${s.text}" | words sung ${count(p, lead.id).words} -> ${count(q, lead.id).words} | hits to a side ${count(p, drums).sides} -> ${count(q, drums).sides}${s.id === 'summit' ? ` | in ${last.name}: ${inSec(p, lead.id, last)} -> ${inSec(q, lead.id, last)}` : ''}`); }
}
