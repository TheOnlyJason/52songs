import { timeline } from '../rack/voicing.js';
import { reminds } from './known.js';

const mod = (a, n) => ((a % n) + n) % n, at = (rows, t) => rows.findLast(c => c.at <= t + 0.01);
const chordsOf = text => timeline(text).map(c => ({ at: c.at, pcs: c.chord.pcs })), beats = notes => { const out = []; for (const m of notes) (out[Math.floor(m.t / 4 + 1e-6)] ||= []).push(m); return Array.from({ length: 8 }, (_, i) => out[i] || []); };
export const rhythm = bar => bar.map(m => +(m.t % 4).toFixed(2)).join(' ');
function rubs(what, notes, rows) {
  return notes.flatMap((m, i) => { const c = at(rows, m.t), pc = mod(m.n, 12); if (c.pcs.includes(pc)) return []; const rub = c.pcs.some(p => mod(pc - p, 12) === 1), next = notes[i + 1], step = next && Math.abs(next.n - m.n) <= 2 && next.t - m.t - m.l < 0.3; return m.l >= 1.5 && rub || mod(m.t, 2) < 0.01 && m.l >= 1 && !step || m.l >= 0.75 && rub && !step ? [`${what}: beat ${m.t} rubs`] : []; });
}
const line = notes => { const out = []; for (let i = 1; i < notes.length; i++) out.push(notes[i].n - notes[i - 1].n); return out; };
/** what is wrong with a set of tunes: the rules every written tune passes, too (test/tools/seeds-look.mjs), and a few against the habits of a machine */
export function faults(t, rows, key) {
  const H = chordsOf(rows.chords), V = chordsOf(rows.verse), P = chordsOf(rows.pre), B = chordsOf(rows.bridge), E = chordsOf(`${rows.chords.split(' | ').slice(0, 6).join(' | ')} | ${rows.end}`), out = [...rubs('hook', t.hook, H), ...rubs('verse', t.verse, V), ...rubs('second verse', t.verse2, V), ...rubs('pre', t.pre, P), ...rubs('second pre', t.pre2, P), ...rubs('bridge', t.bridge, B), ...rubs('last', t.last, E)];
  const high = l => Math.max(...l.map(m => m.n)), low = l => Math.min(...l.map(m => m.n)), top = high(t.hook), leaps = line(t.hook).map(Math.abs), bars = beats(t.hook), shapes = bars.map(rhythm), same = Math.max(...shapes.map(x => shapes.filter(y => y === x).length)), say = (bad, what) => bad && out.push(what);
  say(t.hook.filter(m => m.n === top).length > 2, 'many summits'); say(top - low(t.hook) > 17 || top - low(t.hook) < 7, 'range'); say(same < 2, 'nothing comes back'); say(same > 5, 'one rhythm only'); say(!leaps.some(x => x >= 5), 'no leap'); say(leaps.some(x => x > 12), 'wide leap'); say(bars.filter(b => !b.length || mod(b.at(-1).t, 4) + b.at(-1).l <= 3.51).length < 2, 'no breath');
  say(leaps.filter(x => !x).length > leaps.length * 0.45, 'one note only'); say(leaps.filter(x => x >= 5).length > leaps.length * 0.4, 'jumps about'); say(t.hook.length < 18, 'empty'); say(high(t.verse) > top - 2, 'verse too high'); say(high(t.verse2) > top - 2 || high(t.verse2) <= high(t.verse) - 1, 'second verse'); say(high(t.answer) > top - 3, 'answer too high'); say(line(t.verse).some(x => Math.abs(x) > 9), 'verse jumps'); say(line(t.verse).filter(x => !x).length > t.verse.length * 0.5, 'verse on one note');
  say(high(t.last) <= top || mod(t.last.at(-1).n, 12) !== key.tonic, 'no end'); for (const a of t.answer) for (const h of t.hook) { const held = Math.min(a.t + a.l, h.t + h.l) - Math.max(a.t, h.t), d = Math.abs(a.n - h.n); say(held > 0.4 && (d % 12 === 1 || d % 12 === 11 || d === 2 && held > 0.9), 'answer rubs'); }
  for (const [part, l] of Object.entries(t)) { const like = reminds(l); say(like, `${part} runs along with ${like}`); }
  return out;
}
