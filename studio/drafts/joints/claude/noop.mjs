// what Claude reads of an instrument, written back unchanged, must change nothing
import { M, ops, score, compile, HELP } from './base.mjs'; import * as X from './songs.mjs';
const W = await import('/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/words/fit.js');
const { linesOf } = score; const songs = { one: X.one, twelve: X.twelve };
for (const s of X.styles.STYLES) if (s.id !== 'empty') { songs[s.id] = X.style(s.id); songs[`${s.id} whole`] = X.whole(s.id); }
songs['folk 6/8'] = X.style('folk', { meter: '6/8' }); songs['ballad 3/4'] = X.style('ballad', { meter: '3/4' });
{ const l = linesOf(X.one, 0, 1e9, { tune: true }); let p = X.one; for (const i of [1, 4, 6]) { const q = linesOf(p, 0, 1e9, { tune: true })[i]; p = W.lay(p, q, `${q.text} and then some more of it for you`, {}).project; } songs['one, longer words'] = p; }
songs['one, slides'] = X.need(X.one, [{ op: 'slide', track: 'Bass', bars: '35-51', kind: 'scoop' }, { op: 'slide', track: 'Lead vocal', bars: 'Verse 1', kind: 'vibrato' }]);
songs['pop loose'] = X.need(X.whole('pop'), [{ op: 'groove', tracks: 'all', swing: 40, loosen: 20 }]);
const flat = p => JSON.stringify(compile.compile(p).notes.map(n => [n.track, +n.t.toFixed(3), n.note?.n, +(n.note?.l ?? 0).toFixed(3), +(n.note?.v ?? 1).toFixed(3), n.note?.w || '', n.note?.p || 0]).sort());
let all = 0, bad = 0; const seen = new Map();
for (const [name, p] of Object.entries(songs)) for (const t of p.tracks) {
  if (t.kind === 'audio') continue; const bars = ops.barsOf(p), text = score.toText(p, t.id, [[0, bars * p.bar]]).join('\n'); if (!text.trim()) continue; all++; const r = ops.apply(p, [{ op: 'write', track: `#${t.id}`, notes: text }]); if (r.failed.length) { bad++; const k = r.failed[0].why.replace(/\d+/g, 'N').slice(0, 90); if (!seen.has(k)) { seen.set(k, 1); console.log(`${name}, ${t.name}: REFUSED ${r.failed[0].why.slice(0, 260)}`); } continue; }
  if (r.project !== p && flat(r.project) !== flat(p)) { bad++; const a = compile.compile(p).notes.filter(n => n.track === t.id), b = compile.compile(r.project).notes.filter(n => n.track === t.id); let first = ''; for (let i = 0; i < Math.max(a.length, b.length); i++) { const f = n => n && `${(n.t / p.bar + 1).toFixed(3)} n${n.note.n} l${n.note.l} v${n.note.v ?? 1} w${n.note.w || ''} p${n.note.p || 0} x${n.note.x || 0}`; if (f(a[i]) !== f(b[i])) { first = `${f(a[i])} -> ${f(b[i])}`; break; } } console.log(`${name}, ${t.name}: ${r.done[0].text} | ${a.length} -> ${b.length} | ${first}`); }
}
console.log(all, 'instruments,', bad, 'changed by writing back what was read');
