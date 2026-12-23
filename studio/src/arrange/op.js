// The operation `arrange`: a plan in words, as Claude writes it or a tool passes it on. Pure functions.
import { places, register, tracksNamed } from '../ops.js';
import { kindOf } from '../brain/facts.js';
import { FORMS, plan, recast } from './forms.js';
import { RESHAPES, asPlan, part, reshape } from './again.js';
import { WAYS, waysOf } from './moves.js';
import { build } from './build.js';
import { best, read } from './cast.js';

export const ENDS = { fill: 'drum fill', bigfill: 'long drum fill', stop: 'a moment of silence', riser: 'rising noise', swell: 'cymbal backwards', ring: 'last chord rings out' };
const list = x => (Array.isArray(x) ? x : x === undefined || x === null || x === '' ? [] : String(x).split(/\s*[,+]\s*/)).map(s => String(s).trim()).filter(Boolean);
/** what was written -> a plan. kit: what ops.js hands to an operation */
export function fromWords(p, o, { say, places, tracksNamed }, mild = false) {   // mild: leave out a way or an ending that does not exist instead of refusing everything
  const shape = o.shape && (RESHAPES.find(r => r.id === o.shape || r.name.toLowerCase() === String(o.shape).toLowerCase()) || say(`"shape" is one of ${RESHAPES.map(r => r.id).join(', ')}`)), form = o.form && (FORMS.find(f => f.id === o.form || f.name.toLowerCase() === String(o.form).toLowerCase()) || say(`"form" is one of ${FORMS.map(f => f.id).join(', ')}`)), seconds = o.seconds === undefined || o.seconds === null ? undefined : Number(o.seconds); if (seconds !== undefined && !(seconds >= 8 && seconds <= 600)) say('"seconds" has to be 8 to 600');
  const place = text => { const l = places(p, text); if (l.length !== 1) say('"from" is one stretch of bars or one section'); const a = Math.round(l[0].from / p.bar) * p.bar, n = Math.round((l[0].to - l[0].from) / p.bar); if (n > 64) say('"from" can have up to 64 bars'); return [a, a + Math.max(n, 1) * p.bar]; };
  if (shape && !o.sections) return reshape(p, shape.id, seconds); const take = o.from ? place(o.from) : (({ from, to }) => [from, to])(best(p)); if (!read(p, take).own.length) say('Nothing plays in these bars: choose others with "from"'); if (!o.sections) return plan(p, { take, form: form?.id, seconds, extras: o.extras !== false });
  if (!Array.isArray(o.sections) || !o.sections.length || o.sections.length > 40) say('"sections" is a list of 1 to 40 sections: [{name, bars, play?, how?, end?}]'); const whole = asPlan(p), first = plan(p, { take, form: form?.id, seconds, extras: o.extras !== false }), used = new Map();
  const base = { ...first, sections: o.sections.map((s, i) => {
    if (!s || typeof s !== 'object') say(`Section ${i + 1} is no {name, bars}`); const keep = s.keep && (() => { const [a] = place(s.keep), k = whole.sections.find(w => w.take[0] === a || String(s.keep).toLowerCase() === w.name.toLowerCase()); return k || say(`"keep" names a section of the song as it is: ${whole.sections.map(w => w.name).join(', ')}`); })(), bars = s.bars === undefined && keep ? keep.bars : Number(s.bars); if (!(Number.isInteger(bars) && bars >= 1 && bars <= 64)) say(`Section ${i + 1} needs "bars", a whole number from 1 to 64`); const name = String(s.name || keep?.name || `Part ${i + 1}`).slice(0, 60), kind = kindOf(name) === 'other' ? 'verse' : kindOf(name);
    if (keep) { if (bars > keep.bars) say(`${keep.name} has ${keep.bars} bars: "keep" can only shorten it. Give the section twice to repeat it`); const n = used.get(keep.of.i) || 0; used.set(keep.of.i, n + 1); return { ...part(p, keep, bars, s.part !== 'start'), name, kind, ...(n ? { of: { i: keep.of.i, k: n } } : {}), ...(s.end ? { end: ends(s.end) } : {}) }; }
    return { name, kind, bars, ...(kind === 'hook' ? { hook: true } : {}), ...(s.from ? { take: place(s.from) } : {}), play: [], end: [], words: s };
  }) };
  function ends(e) { const l = list(e).filter(x => x !== 'none' && (!mild || ENDS[x])); for (const x of l) if (!ENDS[x]) say(`There is no ending "${x}". There are ${Object.keys(ENDS).join(', ')}`); return l; }
  return { ...base, sections: base.sections.map((s, i) => {
    if (!s.words) return s; const { words, ...own } = s, usual = recast(p, { ...base, sections: base.sections.map(k => ({ ...k })) }, i), M = read(p, own.take || take), out = { ...usual, ...own, play: usual.play, end: words.end === undefined ? usual.end : ends(words.end) };
    if (words.play !== undefined) { const l = tracksNamed(p, words.play); out.play = l.map(t => t.id).filter(id => M.tracks.get(id).notes.length); if (!out.play.length) say(`${l.map(t => t.name).join(', ')} ${l.length > 1 ? 'do' : 'does'} not play in the bars this is built from. There play ${M.own.map(t => t.name).join(', ')}`); }
    const ways = {}; for (const id in out.with || {}) if (out.play.includes(id)) ways[id] = out.with[id]; for (const [name, how] of Object.entries(words.how || {})) for (const t of tracksNamed(p, name)) { if (!M.tracks.get(t.id).notes.length) continue; const can = waysOf(M.tracks.get(t.id)), l = list(how).filter(w => !/^(as it is|normal|full|plain)$/.test(w) && (!mild || can.includes(w))); for (const w of l) if (!can.includes(w)) say(`${t.name} cannot play "${w}". It can play ${can.join(', ')}`); if (!out.play.includes(t.id)) out.play.push(t.id); if (l.length) ways[t.id] = l; else delete ways[t.id]; }
    const at = words.at === undefined || words.at === null ? out.at : Number(words.at) - 1; if (at !== undefined && !(Number.isInteger(at) && at >= 0 && at < M.bars)) say(`"at" is the bar of the loop in which the section begins, 1 to ${M.bars}`); delete out.at; delete out.with; return { ...out, ...(at ? { at } : {}), ...(Object.keys(ways).length ? { with: ways } : {}) };
  }) };
}
const refuse = text => { throw new Error(text); };
/** the same outside of an operation */
export const readPlan = (p, o) => fromWords(p, o, { say: refuse, places, tracksNamed }, true);
export const HOW = Object.entries(WAYS).map(([k, v]) => `${k} (${v})`).join(', ');
export function install() {
  register('arrange', (p, o, kit) => { const plan_ = fromWords(p, o, kit), q = build(p, plan_), secs = Math.round(q.length * 60 / q.bpm); return { p: q, text: `Arranged: ${q.sections.map(s => s.name).join(', ')} (${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')})`, spans: kit.all(q), moved: true }; },
    `arrange {from?: bars or section of 1 to 64 bars, form?: ${FORMS.map(f => f.id).join(' | ')}, seconds?, sections?: [{name, bars, play?: [instruments], how?: {instrument: [ways]}, end?: [${Object.keys(ENDS).join(' | ')}], at?, keep?}], shape?: ${RESHAPES.map(r => r.id).join(' | ')}}: makes a whole song out of a loop. It replaces everything on the timeline, so give it first and alone. With only a form it chooses who plays where; with sections you decide (what you leave out is chosen by the section's name: Intro, Verse, Build, Hook, Bridge, Breakdown, Outro). keep: "Chorus 1" takes that section of the song as it is; shape rearranges a finished song. Ways: ${Object.keys(WAYS).join(' ')}.`);
}
