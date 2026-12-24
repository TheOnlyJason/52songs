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

/** by how many dB the person has moved the level of each instrument by hand: every step that Undo knows, except those a tool proposed */
export function byHand({ past, project }) {
  const out = new Map(); past.forEach((s, i) => { if (s.take) return; const before = s.project, after = past[i + 1]?.project ?? project; if (before.tracks === after.tracks) return; const was = new Map(before.tracks.map(t => [t.id, t.vol ?? 1])); for (const t of after.tracks) { const a = was.get(t.id), b = t.vol ?? 1; if (a !== undefined && a !== b) out.set(t.id, (out.get(t.id) || 0) + 20 * Math.log10(Math.max(b, 0.001) / Math.max(a, 0.001))); } }); return out;
}
/** The instrument whose level this finding would move against the person's own hand, or null: then the finding is a question. */
export function against(x, hand) {
  if (['lost', 'masked'].includes(x.kind)) return hand.get(x.tracks[0]) <= -2 ? { id: x.tracks[0], way: 'quiet' } : null;
  const loud = ['boomy', 'mud', 'harsh', 'clash', 'rumble', 'forward'].includes(x.kind) && x.tracks.find(id => hand.get(id) >= 2); return loud ? { id: loud, way: 'loud' } : null;
}

/** as one says it: "the clean guitar", "your voice"; what has a number or a name of its own stays as it is written */
const spokenName = (p, id) => { const n = called(p, id); return n === 'Your voice' ? 'your voice' : /^[A-Z][a-z]+(?: [a-z]+)*$/.test(n) ? `the ${low(n)}` : n; };
const listed = l => l.length > 1 ? `${l.slice(0, -1).join(', ')}, and ${l.at(-1)}` : l[0], low = s => s.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase()), are = (n, one, more) => many(n) ? more : one;
// what one hears when a trouble is gone, in the order in which people notice it
const HEARD = [
  ['masked', (x, n) => n(0) === 'your voice' ? 'your voice stands in front now' : 'the tune stands in front now'],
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
  const gone = x => after && (after.found.find(q => q.id === x.id)?.score ?? 0) < x.score * 0.5, name = x => i => spokenName(p, x.tracks[i]), good = HEARD.flatMap(([kind, say]) => { const x = before.found.find(q => q.kind === kind && (q.score >= WORTH || steps.some(s => s.id === q.id && s.ops.some(o => Math.abs(o.db) >= 5))) && gone(q)); return x ? [say(x, name(x))] : []; }), voice = new Set(voicesOf(p)), sung = steps.flatMap(s => s.ops).filter(o => o.tracks?.some(id => voice.has(id))), told = good.slice(0, 2);
  if (sung.length && !told.some(t => /your voice/.test(t))) { const by = sung.filter(o => o.op === 'level').reduce((d, o) => d + o.db, 0), say = by > 0.4 ? 'your voice is a little louder' : by < -0.4 ? 'your voice is a little softer' : 'the sound of your voice has changed a little'; told.length > 1 ? told.splice(1, 1, say) : told.push(say); }
  if (now.loud > was.loud + 1.5) told.push(now.loud > -13 ? 'it is as loud as other songs' : 'it is louder'); const still = left[0] && STILL[left[0].kind]?.(left[0].tracks[0] ? spokenName(p, left[0].tracks[0]) : '');
  if (!steps.length && told.length) told.unshift('nothing was in the way'); const text = told.length ? listed(told) : 'nothing was in the way, so hardly anything has changed'; return `${text[0].toUpperCase()}${text.slice(1)}${still ? `. Only ${still}` : ''}.`;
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
