import { S, M, STYLES, built, starter, typed, hooks, words, sects, linesOf, F, nameOf, song, nextSteps, apply } from './lib.mjs';
const bySect = p => p.sections.map(s => { const l = linesOf(p, s.t, s.t + s.len).filter(l => p.sections[F.sectionOf(p, l)] === s); return `${s.name}: ${l.map(x => x.text).join(' / ')}`; });
const lost = (a, b) => { const x = bySect(a), y = new Map(bySect(b).map(s => [s.split(': ')[0], s])); return x.filter(s => s.split(': ')[1] && y.get(s.split(': ')[0]) !== s).map(s => `[${s.slice(0, 80)}] -> [${(y.get(s.split(': ')[0]) || 'section gone').slice(0, 110)}]`); };
const count = p => linesOf(p).reduce((a, l) => a + l.words.length, 0);
// a loop without parts that lie ready: a tune played, drawn, hummed or by Ghostwriter over a beat
const seen = new Map();
for (const { id } of STYLES.filter(s => s.id !== 'empty')) for (const way of [0, 1, 2]) {
  let p = starter(id); p = M.prepare({ ...p, patterns: p.patterns.filter(q => !q.part) }); const st = nextSteps(p).find(s => s.id === 'song'); if (!st) { console.log(id, nextSteps(p).map(s => s.id).join()); continue; }
  let q = M.prepare(st.make(way).project); const H = hooks.hookOf(q); q = typed(q, H.track); const n = count(q);
  for (const s of nextSteps(q)) if (s.make) for (let w = 0; w < (s.ways || 1); w++) { let r; try { r = s.make(w); } catch (e) { console.log('ERR', id, s.id, e.message); continue; } if (!r) continue; const z = M.prepare(r.project), l = lost(q, z), k = s.id.split(':')[0], o = seen.get(k) || { n: 0, bad: 0, ex: null, styles: new Set() }; o.n++; if (count(z) < n) { o.bad++; o.styles.add(id); o.ex ||= `${id}: "${s.text}" (${r.name || ''}): words ${n} -> ${count(z)}; ${l.slice(0, 2).join('; ')}`; } seen.set(k, o); }
}
for (const [k, o] of seen) console.log(k, `${o.bad} of ${o.n} lose words`, [...o.styles].join(','), o.ex || '');
