import { called, names, voicesOf } from './kin.js';
import { many } from './examine.js';

const LEVEL = [[2.5, 'a little'], [6, 'clearly'], [Infinity, 'a lot']], TONE = [[2.5, 'a little'], [6, 'some'], [Infinity, 'a lot']], word = (list, n) => list.find(([to]) => n <= to)[1];
/** A number of decibels says nothing to a beginner: the plain word comes first, the number goes small behind it. {text, size} */
export function spoken(title) {
  const sizes = [], take = (list, n) => { sizes.push(`${n} dB`); return word(list, parseFloat(n)); };
  const text = title.replace(/\b(up|down) ([\d.]+) dB/g, (_, way, n) => `${way} ${take(LEVEL, n)}`).replace(/: ([\d.]+) dB quieter for a moment/g, (_, n) => `: ${take(LEVEL, n)} quieter for a moment`).replace(/\b([Tt]ake) ([\d.]+) dB out of/g, (_, verb, n) => `${verb} ${take(TONE, n)} out of`).replace(/ ([\d.]+) dB more (around|below|above)/g, (_, n, where) => ` ${take(TONE, n).replace('some', 'clearly')} more ${where}`);
  return { text, size: sizes.join(', ') };
}
export const inFull = title => { const { text, size } = spoken(title); return size ? `${text} (${size})` : text; };

const dB = x => 20 * Math.log10(Math.max(x, 0.001));
/** instrument -> [level x beats, beats] for each section, from its blocks */
function turned(p) {
  const of = new Map(p.patterns.map(q => [q.id, q.track])), out = new Map(p.tracks.map(t => [t.id, p.sections.map(() => [0, 0])]));
  for (const c of p.clips) if (!c.mute) p.sections.forEach((s, i) => { const n = Math.min(c.t + c.len, s.t + s.len) - Math.max(c.t, s.t), at = n > 0.01 && out.get(of.get(c.p))?.[i]; if (at) { at[0] += n * (c.g ?? 1); at[1] += n; } }); return out;
}
const form = p => (p.sections || []).map(s => `${s.t} ${s.len}`).join();
/** a step with a take came from a tool, not from the person's hand; but what Claude did was the person's wish. `.sections`: whole sections ("make the second verse emptier") */
export function byHand({ past, project }, takes = []) {
  const out = new Map(), sections = out.sections = new Map(), wished = new Set(takes.filter(t => t.tool === 'chat').map(t => t.id)), add = (m, k, d) => m.set(k, (m.get(k) || 0) + d);
  const pushed = (before, after) => { const was = new Map((before.groups || []).map(g => [g.id, g.vol ?? 1])); for (const g of after.groups || []) { const a = was.get(g.id) ?? 1, b = g.vol ?? 1; if (a !== b) for (const t of after.tracks) if (t.group === g.id) add(out, t.id, dB(b) - dB(a)); } };
  past.forEach((s, i) => {
    if (s.take && !wished.has(s.take)) return; const before = s.project, after = past[i + 1]?.project ?? project; if (before.groups !== after.groups) pushed(before, after); if (before.tracks !== after.tracks) { const was = new Map(before.tracks.map(t => [t.id, t.vol ?? 1])); for (const t of after.tracks) { const a = was.get(t.id), b = t.vol ?? 1; if (a !== undefined && a !== b) add(out, t.id, dB(b) - dB(a)); } }
    if (!before.clips || before.clips === after.clips || form(before) !== form(after)) return; const a = turned(before), b = turned(after);
    after.sections.forEach((_, k) => { const same = [...b].flatMap(([id, l]) => { const [x, n] = a.get(id)?.[k] || [0, 0], [y, m] = l[k]; return n > 0.1 && Math.abs(n - m) < 0.1 ? [dB(y / m) - dB(x / n)] : []; }), some = same.filter(d => Math.abs(d) > 0.5); if (same.length > 1 && some.length >= same.length * 0.6) add(sections, k, some.reduce((s, d) => s + d, 0) / some.length); });
  }); return out;
}
/** A finding that would move a level against the person's own hand or wish is only a question. */
export function against(x, hand) {
  if (x.kind === 'jump') { const d = hand.sections?.get(x.i) || 0; return Math.abs(d) >= 1 && d * x.by > 0 ? { way: d > 0 ? 'loud' : 'quiet' } : null; }
  if (['lost', 'masked'].includes(x.kind)) return hand.get(x.tracks[0]) <= -2 ? { id: x.tracks[0], way: 'quiet' } : null;
  const loud = ['boomy', 'mud', 'harsh', 'clash', 'rumble', 'forward'].includes(x.kind) && x.tracks.find(id => hand.get(id) >= 2); return loud ? { id: loud, way: 'loud' } : null;
}

/** as one says it: "the clean guitar", "your voice"; what has a number or a name of its own stays as it is written */
const spokenName = (p, id) => { const n = called(p, id); return n === 'Your voice' ? 'your voice' : /^[A-Z][a-z]+(?: [a-z]+)*$/.test(n) ? `the ${low(n)}` : n; };
const listed = l => l.length > 1 ? `${l.slice(0, -1).join(', ')}, and ${l.at(-1)}` : l[0], low = s => s.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase()), are = (n, one, more) => many(n) ? more : one;
// what one hears when a trouble is gone, in the order in which people notice it
const HEARD = [
  ['masked', (x, n, left) => `${n(0) === 'your voice' ? n(0) : 'the tune'} ${left ? 'can be followed better now' : 'stands in front now'}`],
  ['forward', (x, n) => n(0) === 'your voice' ? 'your voice no longer drowns the band' : 'the tune no longer drowns the band'],
  ['lost', (x, n) => `${n(0)} can be heard now`],
  ['limiter', () => 'nothing gets squashed any more'],
  ['boomy', () => 'the bass leaves room for the rest'],
  ['clash', () => 'the kick comes through the bass'],
  ['mud', (x, n) => x.tracks.length ? `${n(0)} ${are(n(0), 'is', 'are')} less muddy` : 'everything is clearer'],
  ['harsh', (x, n) => x.tracks.length ? `${n(0)} ${are(n(0), 'is', 'are')} softer on the ear` : 'it is softer on the ear'],
  ['dull', () => 'it is brighter'],
  ['lift', () => 'the hook comes in bigger'],
  ['jump', () => 'no part falls out of line any more'],
  ['lopsided', () => 'it sits in the middle again'],
];
const STILL = { forward: n => `${n} is still rather loud`, masked: n => n === 'your voice' ? 'your voice still has to fight for its place' : 'the tune still has to fight for its place', lost: n => `${n} still ${are(n, 'gets', 'get')} lost`, boomy: () => 'the bass is still too much', clash: () => 'kick and bass are still in each other\'s way', mud: n => `${n} still ${are(n, 'sounds', 'sound')} muddy`, harsh: n => `${n} still ${are(n, 'sounds', 'sound')} sharp`, dull: () => 'it is still a little dull', lift: () => 'the hook could still come in bigger', limiter: () => 'it is still too loud', jump: () => 'one part still falls out of line', lopsided: () => 'it still leans to one side' };
const WORTH = 0.25;   // of a trouble: what was hardly there cannot be heard to be gone
/** One sentence about what one hears after "Mix it", for somebody who does not mix: at most two things and the loudness, no numbers. What is still wrong comes along, and nothing done to the person's voice goes unsaid */
export function sentence(p, { before, after, steps, left, was, now }) {
  const gone = x => after && (after.found.find(q => q.id === x.id)?.score ?? 0) < x.score * 0.5, name = x => i => spokenName(p, x.tracks[i]), good = HEARD.flatMap(([kind, say]) => { const x = before.found.find(q => q.kind === kind && (q.score >= WORTH || steps.some(s => s.id === q.id && s.ops.some(o => Math.abs(o.db) >= 5))) && gone(q)); return x ? [say(x, name(x), left.some(l => l.id === x.id))] : []; }), voice = new Set(voicesOf(p)), sung = steps.flatMap(s => s.ops).filter(o => o.tracks?.some(id => voice.has(id))), told = good.slice(0, 2);
  if (sung.length && !told.some(t => /your voice/.test(t))) { const by = sung.filter(o => o.op === 'level').reduce((d, o) => d + o.db, 0), say = by > 0.4 ? 'your voice is a little louder' : by < -0.4 ? 'your voice is a little softer' : 'the sound of your voice has changed a little'; told.length = Math.min(told.length, 1); told.unshift(say); }
  if (now.loud > was.loud + 1.5) told.push(now.loud > -13 ? 'it is as loud as other songs' : 'it is louder'); const rest = left.find(l => !good.length || !before.found.some(q => q.id === l.id && gone(q))), still = rest && STILL[rest.kind]?.(rest.tracks[0] ? spokenName(p, rest.tracks[0]) : '');
  if (!steps.length && told.length) told.unshift('nothing was in the way'); const text = told.length ? listed(told) : 'nothing was in the way, so hardly anything has changed'; return `${text[0].toUpperCase()}${text.slice(1)}${still ? `. Only ${still}` : ''}.${left.some(x => x.kind === 'masked' && !voice.has(x.tracks[0])) ? ' Another sound for the tune would bring it out more.' : ''}`;
}

const much = d => Math.abs(d) <= 2.5 ? 'a little ' : Math.abs(d) <= 6 ? '' : 'a lot ';
const count = n => ['four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n - 4] || 'many';
/** what was done to several instruments in one step is one line, not nine */
const alike = ops => { const out = new Map(); for (const o of ops) { const { tracks, ...rest } = o, k = JSON.stringify(rest.kind === 'high cut' || /shelf$/.test(rest.kind || '') ? [rest.op, rest.kind] : rest), had = out.get(k); out.set(k, had ? { ...had, tracks: [...had.tracks, ...tracks] } : o); } return [...out.values()]; };
/** the same in full, one line for each instrument, in the past tense and without a number: what somebody wants to know who looks up what happened to the song */
export function told(p, steps, { did, was, now }) {
  const out = [], who = o => listedShort([...new Set(o.tracks.map(id => spokenName(p, id)))]), cap = t => `${t[0].toUpperCase()}${t.slice(1)}.`;
  for (const { id, ops: every } of steps) for (const o of alike(every)) {
    const kind = id.split(':')[0], all = o.tracks?.[0] === 'all', crowd = !all && names(p, o.tracks).length > 3, n = all ? 'everything' : crowd ? `${count(names(p, o.tracks).length)} instruments` : who(o), is = !all && (crowd || o.tracks.length > 1 && n.includes(' and ') || many(n)) ? 'are' : 'is', at = o.bars ? `, only in ${/^\d/.test(o.bars) ? `bars ${o.bars}` : o.bars}` : '';
    if (o.op === 'level') out.push(`${n} ${is} ${much(o.db)}${o.db > 0 ? 'louder' : 'softer'}${at}`); else if (o.op === 'duck') out.push(`${n} ${is === 'are' ? 'make' : 'makes'} room for the kick`); else if (o.op === 'pan') out.push(`${n} ${is} ${o.to ? `further ${o.to < 0 ? 'left' : 'right'}` : 'in the middle'} now`);
    else if (kind === 'mud') out.push(`${n} ${is} less muddy`); else if (kind === 'harsh') out.push(`${n} ${is} less sharp`); else if (kind === 'rumble') out.push(`a rumble that no loudspeaker plays is out of ${n}`); else if (kind === 'dull') out.push(`${n} ${is} brighter`); else if (kind === 'masked') out.push(`${n} ${is === 'are' ? 'leave' : 'leaves'} more room for ${voicesOf(p).length ? 'your voice' : 'the tune'}`); else out.push(`the sound of ${n} has changed a little`);
  }
  if (now.loud - was.loud > 0.5) out.push('the whole song is louder, and its highest peaks are held back so that nothing crackles'); if (Object.keys(did.strip || {}).length) out.push('low, middle and high sounds are in better balance'); if (did.width > 0) out.push('it is a little wider'); if (did.back) out.push('the hook still stands out as much as before');
  return [...new Set(out)].map(cap);
}
const listedShort = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0];
