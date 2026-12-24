import { S, M, STYLES, built, starter, typed, hooks, words, sects, linesOf, F, nameOf, song, nextSteps, apply } from './lib.mjs';
const three = await import(`${S}/src/arrange/three.js`);
const bySect = p => p.sections.map(s => { const l = linesOf(p, s.t, s.t + s.len).filter(l => p.sections[F.sectionOf(p, l)] === s); return `${s.name}: ${l.map(x => x.text).join(' / ')}`; });
const lost = (a, b) => { const x = bySect(a), y = new Map(bySect(b).map(s => [s.split(': ')[0], s])); return x.filter(s => s.split(': ')[1] && y.get(s.split(': ')[0]) !== s).map(s => `[${s.slice(0, 60)}] -> [${(y.get(s.split(': ')[0]) || 'section gone').slice(0, 90)}]`); };
const count = p => linesOf(p).reduce((a, l) => a + l.words.length, 0);
const full = (id) => { let p = built(id); const H = hooks.hookOf(p); return [typed(p, H.track), H.track]; };
console.log('--- steps of Next in songs with words in every section');
const seen = new Map();
for (const { id } of STYLES.filter(s => s.id !== 'empty')) { const [p] = full(id), n = count(p); for (const s of nextSteps(p)) if (s.make) for (let way = 0; way < (s.ways || 1); way++) { let r; try { r = s.make(way); } catch (e) { console.log('ERR', id, s.id, e.message); continue; } if (!r) continue; const q = M.prepare(r.project), l = lost(p, q), k = s.id.split(':')[0], o = seen.get(k) || { n: 0, bad: 0, ex: null, styles: new Set() }; o.n++; if (count(q) < n) { o.bad++; o.styles.add(id); o.ex ||= `${id}: "${s.text}" (${r.name || ''}): words ${n} -> ${count(q)}; ${l.slice(0, 2).join('; ')}`; } seen.set(k, o); } }
for (const [k, o] of seen) console.log(k, `${o.bad} of ${o.n} lose words`, [...o.styles].join(','), o.ex || '');
