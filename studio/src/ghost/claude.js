// A deeper idea from Claude, in the same form as the quick ones: question() says what is there and what is wanted, answered() reads what comes back and lets only notes through that fit. Pure.
import { round } from '../model.js';
import { level, pitch, rowNamed, unit } from '../score.js';
import { noteName } from '../theory.js';
import { EPS, around, clamp, harmony, pc, planned, read } from './context.js';
import { range } from './melody.js';
import { tidy } from './suggest.js';

const num = x => String(Math.round(x * 100) / 100), KIND = { melody: 'a melody, one note at a time', bass: 'a bass line, one note at a time', chords: 'chords', arp: 'a broken chord figure', drums: 'a drum groove' };
const about = (p, { pattern, clip, at, bars }) => { const c = read(p, { pattern, clip, at }), len = bars * p.bar, h = c.drums ? null : harmony(c, len); return { c, h, len, plan: h && planned(c, h.past, bars, 0, null) }; };
/** where: {pattern, clip, at, bars}, as place() gives it */
export function question(p, where) {
  const { c, h, plan } = about(p, where), u = unit(p), { bars } = where, name = n => noteName(n, c.key), note = (m, from) => `[${num((m.t - from) / u + 1)}, "${c.drums ? c.track.rows[m.row] : name(m.n)}", ${num(m.l / u)}, ${num(m.v)}]`, [lo, hi] = c.drums ? [] : range(c, 2);
  const were = c.bars.map((b, k) => b.length ? `Bar ${k + 1}${h?.past[k] ? ` (${h.past[k].name})` : ''}: ${b.map(m => note(m, 0)).join(' ')}` : `Bar ${k + 1}: nothing`).slice(-8), clash = around(c, bars * p.bar), others = c.drums ? [] : Array.from({ length: bars }, (_, k) => { const a = c.at + k * p.bar, l = clash(a, a + p.bar).filter(s => s.a >= a - EPS && s.role !== 'fx').slice(0, 14); return l.length ? `Bar ${c.next + k + 1}: ${l.map(s => `${num((s.a - a) / u + 1)} ${name(s.n)} ${num((s.z - s.a) / u)}`).join(', ')}` : ''; }).filter(Boolean);
  return `You write the next ${bars === 1 ? 'bar' : `${bars} bars`} of a loop in a song. The loop is ${KIND[c.kind]}, played by "${c.track.name}".
Key ${p.key}, ${p.bpm} beats per minute, ${num(p.bar / u)} counts in a bar${c.compound ? ' (eighth notes, felt in groups of three)' : ''}. The first count is 1.

What is there, each note as [position in the bar, ${c.drums ? 'drum' : 'pitch'}, length in counts, level where 1 is usual]:
${were.join('\n')}
${c.drums ? `\nThe drums of this kit: ${c.track.rows.map(r => `"${r}"`).join(', ')}.` : `\nChords in the new bars: ${Array.from({ length: bars }, (_, k) => `bar ${c.next + k + 1} ${h.next[k]?.name || (plan[k]?.name || 'yours to choose, in the key')}`).join(', ')}.\nThe notes stay between ${name(Math.max(lo, 0))} and ${name(hi)}.`}${others.length ? `\n\nWhat the others play in the new bars (position, pitch, length):\n${others.join('\n')}` : ''}

Write ${bars === 1 ? `bar ${c.next + 1} so that it belongs` : `bars ${c.next + 1} to ${c.next + bars} so that they belong`} to what is there and ${bars === 1 ? 'takes' : 'take'} it somewhere: keep its rhythm and its motif recognizable, change one thing with a purpose, build toward one high point, and leave room to breathe. ${c.drums ? 'Keep the groove; a fill only where a phrase ends.' : 'Heavy counts and long notes take notes of the chord. No semitone against a note that the others hold in the new bars (what still rings from the bars above does not count). New notes may ring as long as the ones above.'} About as busy as before. Do not just repeat. ${(c.used + bars) % 4 === 0 ? 'The last bar ends a phrase: let it arrive.' : ''} It must be your own, never a line from an existing song.

Answer with JSON only: {"title": "what this idea does, in at most five plain words", "bars": [[[1, "${c.drums ? c.track.rows[0] : name(c.notes.at(-1)?.n ?? 60)}", 1, 1], ...], ...]} with exactly ${bars} ${bars === 1 ? 'bar' : 'bars'}, notes in order.`;
}

export class Misfit extends Error {}
/** what Claude answered -> an idea like those of suggest(), with by: 'claude'. A few slips are put right (into the key, into reach); an answer that does not fit throws Misfit */
export function answered(p, where, answer) {
  const { c, h, len, plan } = about(p, where), u = unit(p), { bars } = where, l = Array.isArray(answer?.bars) ? answer.bars : null; if (!l || l.length < bars || l.length > bars + 1) throw new Misfit('bars'); const [lo, hi] = c.drums ? [] : range(c, 4), clash = c.drums ? null : around(c, len), notes = []; let all = 0, slips = 0;
  l.slice(0, bars).forEach((b, k) => { if (!Array.isArray(b)) throw new Misfit('bar'); for (const m of b.slice(0, 64)) {
    all++; const [at, what, long, v] = Array.isArray(m) ? m : [], pos = (Number(at) - 1) * u; if (!Number.isFinite(pos) || pos < -EPS || pos >= p.bar - EPS || typeof what !== 'string') { slips++; continue; } const t = round(c.at + k * p.bar + pos), one = { t, l: round(clamp(Number(long) * u || 0.5, 0.06, len)), v: round(clamp(Number(v) || 1, 0.2, 1.4)) };
    if (c.drums) { const row = rowNamed(c.track, what); if (!(row >= 0)) { slips++; continue; } notes.push({ ...one, l: 0.25, row }); continue; }
    let n = pitch(what); if (n === null) { slips++; continue; } const chord = h.get(t) || plan[k], fits = x => c.key.pcs.has(pc(x)) || chord?.pcs.has(pc(x)), held = x => clash(t, t + one.l).some(s => { const d = Math.abs(s.n - x); return (d === 1 || d === 13) && Math.min(s.z, t + one.l) - Math.max(s.a, t) > 0.45; }); if (n < lo - 5 || n > hi + 5) { slips++; while (n > hi && n - 12 >= lo) n -= 12; while (n < lo && n + 12 <= hi) n += 12; if (n < lo - 5 || n > hi + 5) continue; }
    if (!fits(n) || held(n)) { slips++; const to = [1, -1, 2, -2, 3, -3].map(d => n + d).find(x => fits(x) && !held(x)); if (to === undefined) continue; n = to; } notes.push({ ...one, n });
  } });
  const out = tidy(c, notes, len).filter(m => m.t > -EPS), was = c.notes.length / Math.max(c.used, 1), per = out.length / bars; if (!out.length || slips > Math.max(all * 0.25, 1) || (c.used && (per > was * 3 + 4 || per < was * 0.15))) throw new Misfit(`${slips} of ${all}`);
  const before = c.notes.filter(m => m.t >= c.at - len - EPS), copy = !c.drums && before.length === out.length && before.every((m, i) => Math.abs(m.t + len - out[i].t) < 0.05 && m.n === out[i].n); if (copy) throw new Misfit('the same again');
  const title = typeof answer.title === 'string' && answer.title.trim() ? answer.title.trim().replace(/\s+/g, ' ').slice(0, 48) : 'An idea from Claude'; return { kind: c.kind, title, by: 'claude', at: Math.max(c.at, 0), len: round(len + Math.min(c.at, 0)), bars, idea: 0, notes: out.map(m => c.drums ? m : { ...m, n: round(m.n - c.shift) }) };
}
