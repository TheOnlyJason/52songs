// "A darker 808 that fits this kick": what the words ask for, where the sound would go, and which sounds of the library answer it, each with its reason in plain words. Pure and at once.
import * as M from '../model.js';
import { noteName } from '../theory.js';
import { chordsOf } from '../brain/harmony.js';
import { BANDS, ear, moved } from './measure.js';
import { DRUMS, EVENTS, REF, get, library, played } from './library.js';
import { kindAt, now, pitchesOf } from './now.js';

const L2 = Math.log2, clamp = (x, a, b) => Math.min(Math.max(x, a), b), pow = d => 10 ** (d / 10), round = Math.round, hzOf = n => 440 * 2 ** ((n - 69) / 12);
/** Hz and seconds as people say them */
export const inHz = f => f >= 1000 ? `${f >= 9950 ? round(f / 1000) : (f / 1000).toFixed(1).replace(/\.0$/, '')} kHz` : `${f < 100 ? round(f) : round(f / 10) * 10} Hz`;
export const inSec = s => s < 0.995 ? `${Math.max(s < 0.1 ? round(s * 100) / 100 : round(s * 20) / 20, 0.01)} s` : `${(round(s * 10) / 10)} s`;

// ---------------------------------------------------------------- numbers in which sounds differ, and the words for them
const sum = (f, a, b) => { let n = 1e-9; f.bands.forEach((d, i) => { if (BANDS[i] >= a && BANDS[i] < b) n += pow(d) * ear(BANDS[i]); }); return n; }, dB = x => 10 * Math.log10(x);
const base = f => f.hz > 25 ? f.hz : 60;
export const METRIC = {
  bright: f => L2(f.bright), len: f => L2(f.len + 0.03), punch: f => f.punch + 3 * L2(30 / (f.attack + 6)), soft: f => L2(f.attack + 4) * 2 - L2(f.bright) - f.punch / 6,
  warm: f => dB(sum(f, 100, 520)) - dB(sum(f, 1800, 2e4)), dirt: f => dB(sum(f, base(f) * 2.8, 2e4)) - dB(sum(f, 20, base(f) * 1.5)), wide: f => f.width, pitch: f => f.hz ? L2(f.hz) : L2(f.bright), low: f => f.low * 3 - L2(Math.max(f.hz || f.bright, 30)) / 2,
};
const WISH = { __proto__: null,   // word: [number, direction]
  darker: ['bright', -1], dark: ['bright', -1], duller: ['bright', -1], dull: ['bright', -1], muffled: ['bright', -1], mellow: ['bright', -1], mellower: ['bright', -1], brighter: ['bright', 1], bright: ['bright', 1], crisp: ['bright', 1], crisper: ['bright', 1], sharper: ['bright', 1], airy: ['bright', 1], shiny: ['bright', 1],
  shorter: ['len', -1], short: ['len', -1], tighter: ['len', -1], tight: ['len', -1], dry: ['len', -1], drier: ['len', -1], longer: ['len', 1], long: ['len', 1], ringing: ['len', 1], sustained: ['len', 1],
  punchier: ['punch', 1], punchy: ['punch', 1], punch: ['punch', 1], snappier: ['punch', 1], snappy: ['punch', 1], harder: ['punch', 1], hard: ['punch', 1], knock: ['punch', 1], attack: ['punch', 1], click: ['punch', 1], softer: ['soft', 1], soft: ['soft', 1], gentle: ['soft', 1], gentler: ['soft', 1], smoother: ['soft', 1], smooth: ['soft', 1], round: ['soft', 1], rounder: ['soft', 1],
  warmer: ['warm', 1], warm: ['warm', 1], warmth: ['warm', 1], colder: ['warm', -1], cold: ['warm', -1], thinner: ['warm', -1], thin: ['warm', -1], dirtier: ['dirt', 1], dirty: ['dirt', 1], dirt: ['dirt', 1], distorted: ['dirt', 1], grittier: ['dirt', 1], gritty: ['dirt', 1], fuzzier: ['dirt', 1], distortion: ['dirt', 1], fuzz: ['dirt', 1], aggressive: ['dirt', 1], cleaner: ['dirt', -1], clean: ['dirt', -1], purer: ['dirt', -1], pure: ['dirt', -1], simpler: ['dirt', -1],
  wider: ['wide', 1], wide: ['wide', 1], bigger: ['wide', 1], big: ['wide', 1], width: ['wide', 1], narrower: ['wide', -1], narrow: ['wide', -1], mono: ['wide', -1], higher: ['pitch', 1], lower: ['pitch', -1], deeper: ['low', 1], deep: ['low', 1], fatter: ['low', 1], fat: ['low', 1], low: ['low', 1], bass: ['low', 1], weight: ['low', 1],
};
const REL = /(er|ier)$|^(more|less|punch|warmth|dirt|width|weight)$/;
/** how a number differs, in one word: [less, more] */
const THAN = { bright: ['darker', 'brighter'], len: ['shorter', 'longer'], punch: ['less punch', 'more punch'], soft: ['harder', 'softer'], warm: ['thinner', 'warmer'], dirt: ['cleaner', 'dirtier'], wide: ['narrower', 'wider'], pitch: ['lower', 'higher'], low: ['less low end', 'deeper'] }, than = w => THAN[w.m][w.d > 0 ? 1 : 0];
const two = (a, b) => inSec(a) === inSec(b) ? [a, b].map(x => `${x.toFixed(2)} s`) : [inSec(a), inSec(b)];
/** the reason in words, with what plays now to compare */
const SAY = {
  bright: (d, f, g) => `${d < 0 ? 'darker' : 'brighter'}: centred at ${inHz(f.bright)}, yours at ${inHz(g.bright)}`, len: (d, f, g) => { const [a, b] = two(f.len, g.len); return `${d < 0 ? 'shorter' : 'longer'}: ${a}, yours ${b}`; },
  punch: (d, f, g) => d < 0 ? `less punch: its start stands out by ${Math.max(f.punch, 0)} dB, yours by ${Math.max(g.punch, 0)}` : f.punch > g.punch ? `more punch: its start stands out by ${f.punch} dB, yours by ${Math.max(g.punch, 0)}` : `more punch: at its loudest after ${f.attack} ms, yours after ${g.attack}`,
  soft: (d, f, g) => d < 0 ? `harder: there after ${f.attack} ms, centred at ${inHz(f.bright)}` : f.attack > g.attack + 3 ? `softer: it comes in over ${f.attack} ms, yours over ${g.attack}` : f.punch < g.punch - 1 ? 'softer: its start stands out less' : `softer: centred at ${inHz(f.bright)}, yours at ${inHz(g.bright)}`,
  warm: d => d > 0 ? 'warmer: more between 100 and 500 Hz, less on top' : 'thinner: less between 100 and 500 Hz', dirt: (d, f) => d > 0 ? `dirtier: more overtones above ${inHz(base(f) * 2.8)}` : `cleaner: fewer overtones above ${inHz(base(f) * 2.8)}`, wide: d => d > 0 ? 'wider: more of it left and right' : 'narrower: more of it in the middle',
  pitch: (d, f, g) => f.hz && g.hz ? `${d > 0 ? 'higher' : 'lower'}: ${inHz(f.hz)}, yours ${inHz(g.hz)}` : `${d > 0 ? 'higher' : 'lower'}: centred at ${inHz(f.bright)}`, low: (d, f, g) => d < 0 ? 'less low end' : f.hz && g.hz && f.hz < g.hz * 0.97 ? `deeper: ${inHz(f.hz)}, yours ${inHz(g.hz)}` : `more low end: ${round(f.low * 100)} % of it below 150 Hz`,
};
const PLAIN = { bright: (d, f) => `${d < 0 ? 'dark' : 'bright'}: centred at ${inHz(f.bright)}`, len: (d, f) => `${d < 0 ? 'short' : 'long'}: ${inSec(f.len)}`, punch: (d, f) => d < 0 ? 'little punch' : `at its loudest after ${f.attack} ms`, soft: (d, f) => d < 0 ? 'hard' : `soft: it comes in over ${f.attack} ms`, warm: d => d > 0 ? 'warm: much of it between 100 and 500 Hz' : 'thin: little between 100 and 500 Hz', dirt: d => d > 0 ? 'many overtones' : 'few overtones', wide: d => d > 0 ? 'wide' : 'in the middle', pitch: (d, f) => `${d > 0 ? 'high' : 'low'}: ${inHz(f.hz || f.bright)}`, low: (d, f) => `deep: ${f.hz ? inHz(f.hz) : `${round(f.low * 100)} % below 150 Hz`}` };

// ---------------------------------------------------------------- the words for kinds
const KINDS = [['open hat', /\bopen (hi ?)?hats?\b|\bohh?\b/], ['hat', /\b(closed )?(hi ?)?hats?\b|\bhihats?\b/], ['808', /\b808s?\b/], ['sub', /\bsubs?( ?bass(es)?)?\b/], ['kick', /\bkicks?( drums?)?\b|\bbass drums?\b/], ['snare', /\bsnares?( drums?)?\b/], ['clap', /\bclaps?\b|\bfinger snaps?\b|\bsnaps\b/], ['rim', /\brims?( ?shots?| clicks?)?\b|\bside ?sticks?\b/], ['tom', /\btoms?\b/], ['cowbell', /\bcowbells?\b/], ['cymbal', /\bcymbals?\b|\bcrash(es)?\b|\brides?\b|\bsplash(es)?\b/], ['shaker', /\bshakers?\b|\btambourines?\b|\bmaracas?\b/], ['perc', /\bperc(ussion)?s?\b|\bcongas?\b|\bbongos?\b|\btablas?\b|\bclaves?\b/],
  ['piano', /(?<!electric |thumb )\bpianos?\b/], ['keys', /\bkeys\b|\belectric pianos?\b|\be ?pianos?\b|\brhodes\b|\bkeyboards?\b|\bclavinets?\b|\bharpsichords?\b/], ['organ', /\borgans?\b/], ['pad', /\bpads?\b/], ['strings', /\bstrings?\b|\bviolins?\b|\bcellos?\b|\borchestras?\b/], ['pluck', /\bplucks?\b|\bharps?\b|\bkotos?\b|\bsitars?\b/], ['bell', /\bbells?\b|\bkalimbas?\b|\bmarimbas?\b|\bvib(es|raphones?)\b|\bglockenspiels?\b|\bmallets?\b|\bmusic box(es)?\b|\bxylophones?\b|\bsteel (drum|pan)s?\b|\bthumb pianos?\b/], ['lead', /\bleads?\b|\bwhistles?\b|\btheremins?\b/], ['brass', /\bbrass\b|\btrumpets?\b|\bhorns?\b|\btrombones?\b/], ['choir', /\bchoirs?\b|\bvoices?\b|\bvocals?\b(?= sound)/], ['guitar', /(?<!bass )\bguitars?\b/], ['wind', /\bwinds?\b|\bflutes?\b|\bsax(ophone)?s?\b|\bclarinets?\b|\bocarinas?\b|\bwoodwinds?\b/],
  ['fx', /\bfx\b|\beffects?\b|\brisers?\b|\bwhoosh(es)?\b|\bimpacts?\b|\bsweeps?\b|\btransitions?\b/], ['texture', /\btextures?\b|\batmospheres?\b|\bambien(t|ce)\b|\bvinyl\b|\bcrackles?\b/], ['loop', /\bloops?\b|\bbreak(beat)?s?\b/], ['bass', /\bbass(es)?( guitars?)?\b/]];
const FAMILY = [['808', 'sub', 'bass'], ['piano', 'keys', 'organ', 'guitar', 'pluck', 'bell'], ['pad', 'strings', 'choir'], ['lead', 'wind', 'brass', 'pluck', 'bell'], ['snare', 'clap', 'rim'], ['hat', 'open hat', 'shaker'], ['fx', 'texture']], related = (a, b) => a === b || FAMILY.some(f => f.includes(a) && f.includes(b));
const SPECIFIC = new Set('conga congas bongo bongos tabla claves tambourine tamb rhodes harpsichord clavinet harp koto sitar violin kalimba marimba vibes vibraphone glockenspiel xylophone celesta whistle theremin trumpet horn flute sax saxophone clarinet ocarina riser whoosh impact vinyl crackle ride crash splash snap stick rain sea choir steel electric church break'.split(' '));
const FILLER = new Set('a an the some something sound sounds find me give want need i for my this that these those which it its and or with but please in of to one ones more less than like as is be bit little much very really kind same song track part beat drum drums instrument instruments show search look get use any new good nice yours mine now at all other another similar better best fits fit goes go works work under over against matching match room are am was were been being too so not no without very just into on from sits sit mix mixed kit kits loud louder quiet quieter volume level leaves leave playing plays play notes note melody chords chord line'.split(' '));
const bareWord = w => w.replace(/(?<=\w{3})s$/, ''), JOIN = [[/\blo fi\b/g, 'lofi'], [/\brnb\b|\br n b\b|\br and b\b/g, 'r&b'], [/\bwood ?blocks?\b/g, 'wood block'], [/\bbreak ?beats?\b/g, 'break'], [/\bboom bap\b/g, 'boombap'], [/\bhip hop\b/g, 'hiphop'], [/\bsynth bass\b/g, 'bass']], clean = t => String(t).toLowerCase().replace(/hi-hat/g, 'hi hat').replace(/[^a-z0-9& ]+/g, ' ').replace(/\s+/g, ' ').trim();

const same = (a, b) => { a = bareWord(a); b = bareWord(b); return a === b || (a.length > 3 && b.length > 3 && (b.startsWith(a) || a.startsWith(b)) && Math.abs(a.length - b.length) < 3); }, wordsOf = s => [...s.tags.flatMap(x => x.split('-')), ...clean(s.name).split(' '), ...s.kind.split(' ')];
/** the words of a sound's name; a number behind the name of an own file (Fat Kick 01) need not be typed */
const called = s => clean(s.name).split(' ').filter((w, i) => !s.own || !i || /\D/.test(w));
/** the words of the person, taken apart: {kinds, wishes: [{m, d, rel, word}], tags, fits: words after "fits", like: whether they want something similar} */
export function read(text) {
  let t = clean(text), fits = null; for (const [a, b] of JOIN) t = t.replace(a, b); const m = /\b(?:(?:that|which) )?(?:(?:would |will |should )?(?:fits?|suits?|match(?:es)?|goes? (?:well )?(?:with|under|over)|works? (?:well )?(?:with|under)|sits? (?:well )?(?:with|under|over)|leaves? room for)|to go with|against|under|on top of|next to|beside|for)\b\s*(?:in |to |with )?(.*)$/.exec(t); if (m) { fits = m[1] || 'song'; t = t.slice(0, m.index).trim(); }
  const like = /\b(similar|(?:more |something |sounds? |one )?like (this|that|it|mine|these)|same kind)\b/.test(t); t = t.replace(/\bmore like (this|that|it|these)\b|\blike (this|that|it|mine|these)\b/g, ' '); const kinds = []; let rest = ` ${t} `; for (const [k, re] of KINDS) if (re.test(rest)) { kinds.push(k); rest = rest.replace(new RegExp(re.source, 'g'), ' '); } const eight = kinds.length > 1 && kinds.includes('808') && kinds.find(k => DRUMS.has(k)); if (eight) kinds.splice(kinds.indexOf('808'), 1);   // an 808 snare is a snare
 
  const words = t.split(' ').filter(Boolean), wishes = [], minus = []; let left = rest.split(' ').filter(Boolean); left.forEach((w, i) => { const x = WISH[w]; if (!x) return; const less = ['less', 'not', 'no', 'without'].includes(left[i - 1]) || (['so', 'as', 'too'].includes(left[i - 1]) && ['less', 'not', 'too'].includes(left[i - 2] || left[i - 1])); wishes.push({ m: x[0], d: x[1] * (less ? -1 : 1), rel: REL.test(w) || /^(more|less|not|too|no|without)$/.test(left[i - 1] || ''), word: w }); });
  left = left.filter((w, i) => { const no = ['no', 'without', 'less', 'not'].includes(left[i - 1]) && !WISH[w] && !FILLER.has(w); if (no) minus.push(w); return !no; }); const tags = left.filter(w => !FILLER.has(w) && !WISH[w]); if (eight) tags.push('808'); const named = words.filter(w => !minus.includes(w) && (SPECIFIC.has(w) || SPECIFIC.has(bareWord(w)))); return { kinds, wishes, minus, loud: words.some(w => /^(loud|quiet)(er)?$/.test(w)), tags: [...new Set([...tags, ...named])], named, words, fits, like, some: words.some(w => !FILLER.has(w) || /^(loud|quiet)|^(drums?|kits?|chords?|melody|beat)$/.test(w)) || Boolean(fits) || like };
}

/** letters by which two words differ (two swapped ones count once), at most `most` */
function apart(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return 9; let old = [], row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const now = [i]; for (let k = 1; k <= b.length; k++) { now[k] = Math.min(row[k] + 1, now[k - 1] + 1, row[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1)); if (i > 1 && k > 1 && a[i - 1] === b[k - 2] && a[i - 2] === b[k - 1]) now[k] = Math.min(now[k], old[k - 2] + 1); } old = row; row = now; } return row[b.length];
}
const KINDWORDS = 'kick snare clap hat hats rim tom cowbell cymbal shaker percussion conga piano keys organ pad strings violin cello pluck harp bell kalimba marimba lead whistle brass trumpet horn trombone choir voice guitar flute saxophone clarinet effect riser impact texture vinyl loop bass'.split(' ');
/** slips of the keyboard put right: "sanre" is a snare. Only words that nothing in the list or the song is called */
function spelled(text, p) {
  const words = clean(text).split(' '), names = new Set([...library().flatMap(wordsOf), ...(p ? p.tracks.flatMap(t => [t.name, ...(t.rows || [])]) : []).flatMap(n => clean(n).split(' ')), ...(p?.sections || []).flatMap(s => clean(s.name).split(' '))]), fine = w => w.length < 3 || /\d/.test(w) || FILLER.has(w) || WISH[w] || SPECIFIC.has(w) || names.has(w) || names.has(bareWord(w)) || KINDWORDS.includes(bareWord(w)) || KINDS.some(([, re]) => re.test(w)) || JOIN.some(([re]) => new RegExp(re.source).test(w)) || GLUE.has(w);
  let changed = false; const out = words.map(w => { if (fine(w)) return w; const most = w.length > 4 ? 2 : 1; let best = null, d = most + 0.5; const look = (l, extra) => { for (const x of l) { if (x.length < 3 || x[0] !== w[0]) continue; const n = apart(w, x, most) + extra; if (n < d) { d = n; best = x; } } }; look(KINDWORDS, 0); if (w.length > 3) look(Object.keys(WISH), 0.25 + (w.length > 5 ? 0 : 1)); if (!best || w.length > 3 && d > 1) look([...names].filter(x => !/\d/.test(x)), 0.4 + (w.length > 5 ? 0 : 1)); if (!best && w.length === 4) look(Object.keys(WISH), 0.25); if (best) { changed = true; return best; } return w; }); return changed ? out.join(' ') : null;
}
const GLUE = new Set('chords fits fit suits match matches goes over under against chorus verse intro outro bridge drop hook song kick'.split(' '));

// ---------------------------------------------------------------- places in the song
/** what a sound is to fit: {what: 'kick' | 'row' | 'track' | 'notes' | 'song', track?, row?, name} */
function meant(p, words, track, row) {
  const x = M.index(p), t = track && x.tracks.get(track), w = clean(words || ''); if (/\b(notes?|melody|chords?|line|part|riff)\b/.test(w) && t && t.kind === 'notes' && !p.tracks.some(k => k !== t && clean(k.name) && w.includes(clean(k.name)))) return { what: 'notes', track: t.id, name: 'these notes' };
  const kinds = read(w.replace(/\b(for|under|against|fits?)\b/g, ' ')).kinds, all = p.tracks.flatMap(k => k.kind === 'drums' ? k.rows.map((r, i) => ({ track: k.id, row: i, name: r, kind: kindAt(k, i) })) : k.kind === 'notes' ? [{ track: k.id, name: k.name, kind: kindAt(k) }] : []).filter(o => played(p, x.tracks.get(o.track), o.row).length), here = o => o.track === track && (row === undefined || o.row === row);
  for (const k of kinds) { const l = all.filter(o => o.kind === k), o = l.find(here) || l[0] || (k === 'choir' && all.find(a => x.tracks.get(a.track).role === 'vocal')) || (['808', 'sub', 'bass'].includes(k) && all.find(a => x.tracks.get(a.track).role === 'bass')); if (o) return { what: o.kind === 'kick' ? 'kick' : o.row === undefined ? 'track' : 'row', ...o }; }
  const byName = all.find(o => clean(o.name).split(' ').some(n => n.length > 2 && w.split(' ').some(k => bareWord(k) === bareWord(n)))) || (/\b(vocals?|voice|singer|singing)\b/.test(w) && all.find(o => x.tracks.get(o.track).role === 'vocal')); if (byName) return { what: byName.kind === 'kick' ? 'kick' : byName.row === undefined ? 'track' : 'row', ...byName };
  const part = (/\b(pre ?chorus|chorus|verse|intro|outro|bridge|breakdown|break|drop|hook|ending|end)\b/.exec(w) || [])[1]; if (part && !kinds.length) { const re = { drop: /drop|hook|chorus/i, hook: /hook|chorus/i, ending: /outro|end/i, end: /outro|end/i, break: /break|bridge/i, 'pre chorus': /pre.?chorus/i, prechorus: /pre.?chorus/i }[part] || new RegExp(part, 'i'), l = p.sections.filter(s => re.test(s.name) && (part !== 'chorus' || !/pre.?chorus/i.test(s.name))); if (l.length) return { what: 'song', name: `the ${part}`, bars: l.flatMap(s => Array.from({ length: Math.max(Math.round(s.len / p.bar), 1) }, (_, i) => Math.floor(s.t / p.bar + 1e-3) + i)) }; }
  return kinds.length ? null : { what: 'song', name: 'the song' };
}
/** of several rows of one kind the one whose name has most of the words */
const nearest = (l, words) => { const w = clean(words).split(' ').map(bareWord), hits = o => clean(o.name).split(' ').filter(n => w.includes(bareWord(n))).length; return l.reduce((a, o) => !a || hits(o) > hits(a) ? o : a, null); };
/** the instrument or drum row whose sound would be replaced by one of this kind: the chosen one if it plays that part, else the only one that does; null: it would be a new instrument */
export function seat(p, kind, track, row, words = '') {
  if (!p) return null; const x = M.index(p), t = track && x.tracks.get(track), of = (k, r) => ({ track: k.id, ...(r === undefined ? {} : { row: r }), name: r === undefined ? k.name : k.rows[r], kind: kindAt(k, r) });
  if (t && t.kind !== 'audio') { if (!kind) return t.kind === 'drums' ? row === undefined ? null : of(t, row) : of(t); if (t.kind === 'notes' && !EVENTS.has(kind) && related(kindAt(t), kind)) return of(t); if (t.kind === 'drums') { if (row !== undefined && related(kindAt(t, row), kind)) return of(t, row); const r = nearest(t.rows.map((_, i) => of(t, i)).filter(o => o.kind === kind), words); if (r) return r; } }
  if (!kind) return null; for (const same of [k => k === kind, k => ['808', 'sub', 'bass'].includes(kind) && related(k, kind)]) { const l = p.tracks.flatMap(k => k.kind === 'drums' ? k.rows.map((_, i) => of(k, i)) : k.kind === 'notes' ? [of(k)] : []).filter(o => same(o.kind) && played(p, x.tracks.get(o.track), o.row).length); if (l.length === 1 || (l.length && DRUMS.has(kind))) return nearest(l, words); } return null;
}

// ---------------------------------------------------------------- fitting
const refOf = s => REF[s.kind] || 60, share = (b, w) => { const x = b.map((d, i) => pow(d) * w(BANDS[i])), n = x.reduce((a, v) => a + v, 1e-12); return x.map(v => v / n); }, flat = () => 1;
/** a sound's spectrum at the pitches it would play: [{n, w}] */
const at = (f, bands, ref, notes) => { if (!notes?.length || !f) return bands; const n = notes.reduce((a, x) => a + x.w, 0), out = bands.map(() => 0); for (const { n: k, w } of notes.slice(0, 8)) moved(bands, k - ref).forEach((d, i) => { out[i] += pow(d) * w / n; }); return out.map(x => 10 * Math.log10(x + 1e-9)); };
const common = (a, b) => a.reduce((n, v, i) => n + Math.min(v, b[i]), 0);
/** a low sound and a kick: how much they get into each other's way in the kick's first moment, and why. low, kick: {f, notes}. Returns {score 0..1, why: [..], worst} */
export function withKick(low, kick) {
  const f = low.f, k = kick.f, notes = low.notes, start = share(at(f, f.hit || f.bands, low.ref, notes), flat), both = common(start, share(k.hit || k.bands, flat)), hz = notes.length ? notes.slice(0, 6).map(x => hzOf(x.n + (low.up || 0))) : [f.hz], lo = Math.min(...hz), hi = Math.max(...hz);
  const over = share(at(f, f.bands, low.ref, notes), ear).reduce((n, v, i) => n + (BANDS[i] > k.hz * 2.2 ? v : 0), 0), later = clamp((f.attack - k.attack) / 25, -0.4, 1), rival = clamp((f.punch - 2) / 12, 0, 1), rest = k.len < f.len, why = [], span = hi / lo > 1.06 ? `${round(lo)}–${inHz(hi)}` : inHz(lo), near = hz.every(h => Math.abs(L2(h / k.hz)) > 0.22);
  if (rival < 0.2 && f.attack >= 5) why.push('no click of its own, so the kick keeps the hit'); else if (rival > 0.6) why.push('its own click competes with the kick'); if (over > 0.15) why.push(`overtones above ${inHz(k.hz * 2.2)} keep it audible`);
  if (near && hi < k.hz) why.push(`lies under the kick: its notes at ${span}, the kick at ${inHz(k.hz)}`); else if (near && lo > k.hz) why.push(`lies above the kick: its notes at ${span}, the kick at ${inHz(k.hz)}`); else why.push(rest ? `its notes at ${span} carry on when the kick (${inHz(k.hz)}) is gone after ${inSec(k.len)}` : `as short as the kick: ${inSec(f.len)}; both at about ${inHz(k.hz)}`);
  return { score: clamp(0.75 - both * 0.5 + later * 0.1 - rival * 0.3 + Math.min(over, 0.35) * 0.55 + (rest ? 0.1 : -0.15) + (near ? 0.12 : 0), 0, 1), why };
}
/** a kick for the low instrument that is there */
function asKick(kick, low) {
  const k = kick.f, n = low.notes, hz = n.length ? n.slice(0, 6).map(x => hzOf(x.n)) : [low.f.hz || 55], main = hz[0], d = k.hz ? L2(k.hz / main) : 1, why = [], apart = Math.min(...hz.map(h => Math.abs(L2((k.hz || 200) / h)))); if (Math.abs(d) > 0.28) why.push(`${d > 0 ? 'above' : 'under'} ${low.name || 'the bass'}: the kick at ${inHz(k.hz)}, its main note at ${inHz(main)}`); else if (Math.abs(d) < 0.045) why.push(`in tune with its main note: both at ${inHz(main)}`); else why.push(`the kick at ${inHz(k.hz)}, its main note at ${inHz(main)}`);
  if (k.len < 0.3) why.push(`gone after ${inSec(k.len)}, then the low end is free`); else if (k.len > 0.6) why.push(`rings for ${inSec(k.len)}, into the bass`); return { score: clamp(0.45 + Math.min(apart, 0.7) * 0.45 + (Math.abs(d) < 0.045 ? 0.2 : 0) - clamp((k.len - 0.25) * 0.7, 0, 0.45) + clamp(k.punch / 25, 0, 0.2), 0, 1), why };
}
/** whether the notes lie where the sound is at its best */
function holds(s, notes, bpm) {
  const why = [], l = notes.map(m => m.n), f = s.f; if (!l.length || EVENTS.has(s.kind)) return { score: 0.5, why }; const lo = Math.min(...l), hi = Math.max(...l), [a, b] = s.range || SPAN[s.kind] || [36, 90], out = l.filter(n => n < a || n > b).length / l.length, lens = notes.map(m => m.l * 60 / bpm).sort((x, y) => x - y), mid = lens[lens.length >> 1], held = s.voice.layers[0].m === 's', slow = f.attack / 1000 > mid * 0.4; let v = 0.8 - out * 0.9;
  if (out > 0.1) why.push(`some notes are too ${lo < a ? 'low' : 'high'} for it: they go ${lo < a ? `down to ${noteName(lo)}` : `up to ${noteName(hi)}`}`); else why.push(`the notes ${noteName(lo)} to ${noteName(hi)} lie where it is at its best`);
  if (slow) { v -= 0.35; why.push(`it needs ${f.attack} ms to come in, the notes last ${inSec(mid)}`); } else if (mid < 0.3) why.push(`there ${f.attack < 4 ? 'at once' : `after ${f.attack} ms`}, quick enough for notes of ${inSec(mid)}`); else if (!held && f.len < mid * 0.6) { v -= 0.2; why.push(`gone after ${inSec(f.len)}, the notes last ${inSec(mid)}`); } else if (mid > 0.7) { v += 0.1; why.push(`carries notes of ${inSec(mid)}`); }
  const poly = notes.length / new Set(notes.map(m => round(m.t * 24))).size; if (poly > 2 && (['808', 'sub', 'bass'].includes(s.kind) || METRIC.dirt(f) > 6)) v -= 0.25; return { score: clamp(v, 0, 1), why };
}
const SPAN = { 808: [24, 48], sub: [24, 45], bass: [26, 55], piano: [28, 96], keys: [36, 88], organ: [36, 84], pad: [36, 84], strings: [40, 88], pluck: [40, 88], bell: [48, 96], lead: [48, 91], brass: [40, 79], choir: [45, 84], guitar: [40, 79], wind: [55, 91], texture: [36, 84] };
/** where the others leave room: others [{f, notes, ref, gain dB}]; the share of the sound that lies there */
function room(s, notes, others, where = '') {
  if (!others.length) return { score: 0.5, why: [] }; const all = BANDS.map(() => 1e-9); for (const o of others) { const b = share(at(o.f, o.f.bands, o.ref, o.notes), ear), g = pow((o.f.db || -20) + 20 + (o.gain || 0)); b.forEach((v, i) => { all[i] += v * g; }); }
  const most = Math.max(...all), mine = share(at(s.f, s.f.bands, refOf(s), EVENTS.has(s.kind) ? null : notes), ear), free = mine.reduce((n, v, i) => n + v * clamp(-10 * Math.log10(all[i] / most) / 14, 0, 1), 0); let i = 0; mine.forEach((v, k) => { if (v > mine[i]) i = k; });
  let b = -1, best = 0; mine.forEach((v, k) => { const x = v * clamp(-10 * Math.log10(all[k] / most) / 14, 0, 1); if (x > best) { best = x; b = k; } }); return { score: free, why: b < 0 || free < 0.4 ? [`much of it lies at ${inHz(BANDS[i])}, where others already are`] : [`strongest where there is room${where}, at about ${inHz(BANDS[b])}`] };
}

// ---------------------------------------------------------------- the search
const spreads = new Map();
/** how far sounds of a kind usually are apart in a number */
function spread(kind, m) { const key = `${library().length} ${kind} ${m}`; if (!spreads.has(key)) { const v = library().filter(s => s.kind === kind).map(s => METRIC[m](s.f)).sort((a, b) => a - b), q = x => v[Math.min(Math.floor(x * v.length), v.length - 1)]; spreads.set(key, { mid: q(0.5), dev: Math.max((q(0.85) - q(0.15)) / 2, m === 'wide' ? 0.03 : 0.08), v }); } return spreads.get(key); }
const placed = (s, m) => { const { v } = spread(s.kind, m), x = METRIC[m](s.f); let n = 0; for (const y of v) n += y < x ? 1 : y === x ? 0.5 : 0; return n / v.length; };
/** how much alike two sounds are, 0..1 */
export function alike(f, g) { let n = 0; for (const [m, dev] of [['bright', 0.5], ['len', 0.8], ['punch', 5], ['warm', 8], ['dirt', 9], ['wide', 0.12]]) n += Math.min(Math.abs(METRIC[m](f) - METRIC[m](g)) / dev, 3) ** 2; const b = f.bands.reduce((a, v, i) => a + Math.min(Math.abs(Math.max(v, -40) - Math.max(g.bands[i], -40)), 30) / 28, 0); return Math.exp(-(n / 6 + (b / 9) ** 2) / 2.2); }

/**
 * Sounds for these words, the best first: [{sound, why, own: why without what is true of all of them, score}], and on the list itself: `shared` (that), `kind`, `seat` (whose sound it would replace, or null), `fits` (what it was fitted to), `unknown` (words that nothing has).
 *   project      the song it is for; without it only words and kinds count
 *   track, row   the instrument (and drum row) the person has chosen
 *   kind         only this kind, whatever the words say
 *   like         a sound (or its id) to stay close to
 *   own          only the person's own samples
 */
export function find(text, { project: p, track, row, kind, like, own, limit = 6 } = {}) {
  const right = spelled(text, p), q = read(right || text), out = Object.assign([], { kind: null, seat: null, fits: null, unknown: [], ...(right ? { meant: right } : {}), ...(q.loud ? { hint: 'All sounds of a kind are equally loud here: how loud one is in the song, its volume says' } : {}) }), whole = q.words.join(' '), exact = kind ? [] : library().filter(s => clean(s.name) === whole || (s.own && whole && called(s).join(' ') === whole)); let kinds = kind ? [kind] : q.kinds; if (typeof like === 'string') like = get(like); const t = p && track && M.index(p).tracks.get(track);
  for (const s of exact) if (!kinds.includes(s.kind)) kinds = q.words.length === 1 && kinds.length ? [...kinds, s.kind] : [s.kind, ...kinds]; const needy = q.fits || q.wishes.some(w => w.rel) || q.like; if (!q.some && !kind && !like && !own) return out;
  if (kinds.length > 1 && kinds.at(-1) === 'bass' && kinds.some(k => ['808', 'sub'].includes(k))) kinds = kinds.filter(k => k !== 'bass'); const drums = !kinds.length && /\b(drums?|beat|kit)\b/.test(q.words.join(' '));
  const fits = q.fits && p ? meant(p, q.fits, track, row) : null; if (!kinds.length && like) kinds = [like.kind]; const here = p && seat(p, null, track, row);
  if (!kinds.length && !drums && here && (needy || (!q.tags.length && q.wishes.length)) && !(fits && fits.track === here.track && fits.row === here.row && fits.what !== 'notes' && !q.wishes.length)) kinds = [here.kind];
  let open = false; if (!kinds.length && !drums && !kind) { const w = clean(right || text); if (fits?.what === 'kick') kinds = ['808', 'sub', 'bass']; else if (/\bchords?\b/.test(w) && !fits) kinds = ['keys', 'piano', 'pad', 'organ', 'guitar']; else if (/\b(melody|tune|riff|topline)\b/.test(q.words.join(' '))) kinds = ['lead', 'wind', 'bell', 'pluck', 'brass']; else if (fits && !q.tags.length) kinds = ['pad', 'keys', 'piano', 'strings', 'pluck', 'bell', 'lead', 'guitar', 'organ', 'choir', 'brass', 'wind']; open = kinds.length > 3; }
  out.kind = kinds[0] || null; const place = out.seat = p && !open ? seat(p, kinds[0], track, row, q.words.join(' ')) : null, was = place && now(p, place.track, place.row), g = like ? like.f : was?.f || null, sure = like || (was && !was.guess); out.fits = fits;
  let list = library(); if (own) list = list.filter(s => s.own); if (kinds.length) list = list.filter(s => kinds.includes(s.kind)); else if (drums) list = list.filter(s => DRUMS.has(s.kind)); if (q.named.length) q.tags = q.tags.filter(w => !q.named.includes(w) || list.some(s => wordsOf(s).some(x => same(x, w)))); const known = new Set(list.flatMap(wordsOf)), has = (s, w) => wordsOf(s).some(x => same(x, w)); out.unknown = q.tags.filter(w => ![...known].some(k => same(k, w)));
  const tags = q.tags.filter(w => !out.unknown.includes(w)); if (!kinds.length && !drums && !tags.length && !q.wishes.length && !fits && !own) return out; if (q.tags.length && !tags.length && !kinds.length && !q.wishes.length && !fits) return out;
  // what it would play, and beside what
  const src = fits?.what === 'notes' ? M.index(p).tracks.get(fits.track) : place && M.index(p).tracks.get(place.track), mine = src ? played(p, src, src.kind === 'drums' ? place.row : undefined) : [], heard = src && src.kind === 'notes' ? pitchesOf({ notes: mine }) : [], other = o => { const n = now(p, o.track, o.row); return n?.f && { ...n, name: o.name, ref: n.n, notes: n.t.kind === 'drums' ? [] : pitchesOf(n), gain: 20 * Math.log10(Math.max(n.t.vol ?? 1, 0.01)) }; };
  const beside = !fits || !p ? [] : (fits.what === 'song' || fits.what === 'notes' ? around(p, src || t, place, fits.bars).map(other) : [other(fits)]).filter(Boolean), low = k => ['808', 'sub', 'bass'].includes(k), guess = p && !heard.length ? tonic(p) : null;
  const all = list.map(sound => {
    const f = sound.f, why = []; let n = 0, ok = true;
    for (const w of q.wishes) {
      const { dev } = spread(sound.kind, w.m), x = METRIC[w.m](f); if (g && (w.rel || like) && sound.kind === (like || was).kind) { const z = (x - METRIC[w.m](g)) * w.d / dev; if (z < 0.12) ok = false; n += clamp(z, -1, 1.2) * 2.2 - Math.max(z - 2.4, 0) * 0.25; if (z >= 0.12) why.push(sure ? SAY[w.m](w.d, f, g) : PLAIN[w.m](w.d, f)); }
      else { const r = placed(sound, w.m), z = w.d > 0 ? r : 1 - r; n += (z - 0.5) * 3; if (z > 0.6) why.push(w.rel ? [`${than(w)} than most`, /: (.*)$/.exec(PLAIN[w.m](w.d, f))?.[1] || (w.m === 'punch' && w.d > 0 ? PLAIN.punch(1, f) : '')].filter(Boolean).join(': ') : PLAIN[w.m](w.d, f)); else if (z <= (w.rel ? 0.5 : 0.4)) ok = ok && has(sound, w.word); } if (has(sound, w.word)) n += w.d === WISH[w.word]?.[1] ? 0.6 : -2;
    }
    if (q.minus.some(w => has(sound, w))) ok = false; const hits = tags.filter(w => has(sound, w)); n += hits.length * 2 + (hits.length && clean(sound.name).split(' ').some(w => w !== 'real' && hits.includes(w)) ? 0.8 : 0) + (kinds[0] === sound.kind ? 0.5 : 0); if (tags.length && !hits.length) ok = false; if (hits.some(w => SPECIFIC.has(w))) n += 2; if (exact.includes(sound)) { n += sound.own ? 51 : 50; ok = true; } else if (q.words.length && called(sound).every(w => q.words.includes(w))) n += sound.own ? 2 : 1.5;
    if (q.like || like) { const ref = like || was; if (ref) { if ((like && sound.id === like.id) || (was?.sound === sound)) return null; const a = alike(f, ref.f); n += a * 4; if (!q.wishes.length) why.push(...close(f, ref.f)); } } else if (g && (q.wishes.length || fits || !q.some)) n += alike(f, g) * 0.8;
    if (fits) {
      const notes = heard.length ? heard : guess || []; let r = null;
      if (fits.what === 'kick' && low(sound.kind)) r = withKick({ f, ref: refOf(sound), notes }, beside[0]); else if (sound.kind === 'kick' && beside.length === 1 && low(beside[0].kind)) r = asKick({ f }, beside[0]);
      else { const a = heard.length ? holds(sound, mine, p.bpm) : { score: 0.5, why: [] }, b = room(sound, heard, beside, fits.bars ? ` in ${fits.name}` : ''); r = fits.what === 'notes' ? { score: a.score * 0.7 + b.score * 0.3, why: [...a.why, ...b.why.slice(0, b.score > 0.4 ? 1 : 0)] } : { score: b.score, why: [...b.why, ...(heard.length ? a.why.slice(0, 1) : [])] }; }
      if (r) { n += r.score * (q.wishes.length ? 3 : 4); why.push(...r.why); }
    }
    if (was?.sound === sound && !like) return null; if (!why.length || (hits.length && why.length < 2)) why.push(...(hits.length || !why.length ? [sound.own ? 'yours' : sound.tags.slice(0, 4).join(', ')] : [])); if (why.length < 2 && !fits) why.push(facts(sound, why.join())); return { sound, score: Math.round(n * 1000) / 1000, why: [...new Set(why.filter(Boolean))].slice(0, 3), ok };
  }).filter(Boolean);
  const good = all.filter(x => x.ok), w = q.wishes.find(w => w.rel); if (!good.length && w && g) out.none = `Nothing here ${/^(more|less)/.test(than(w)) ? 'has' : 'is'} ${than(w)} than ${like ? like.name : place.name}`; const few = good.length && good.length < 6 && kinds.length && tags.length && !q.wishes.length && !q.minus.length ? all.filter(x => !x.ok && x.sound.kind === kinds[0]) : [];   // only one is called that: the others of the kind behind it
  out.push(...(few.length ? [...good, ...few.map(x => ({ ...x, score: x.score - 20 }))] : good.length || q.wishes.length || tags.length || q.minus.length ? good : all).sort((a, b) => b.score - a.score).slice(0, limit)); const first = out.slice(0, 12), shared = first.length > 2 ? first[0].why.filter(w => first.every(x => x.why.includes(w))) : [], say = l => l.map(w => w[0].toUpperCase() + w.slice(1)).join('. ');
  out.shared = say(shared); for (const x of out) { delete x.ok; x.own = say(x.why.filter(w => !shared.includes(w))); x.why = say(x.why); } return out;
}
/** in what two sounds are close */
function close(f, g) { const out = []; if (Math.abs(L2(f.bright / g.bright)) < 0.35) out.push(`as bright: centred at ${inHz(f.bright)}`); else out.push(`${f.bright < g.bright ? 'a little darker' : 'a little brighter'}: ${inHz(f.bright)}, not ${inHz(g.bright)}`); if (Math.abs(L2((f.len + 0.03) / (g.len + 0.03))) < 0.4) out.push(`about as long: ${inSec(f.len)}`); else out.push(`${f.len < g.len ? 'shorter' : 'longer'}: ${inSec(f.len)}`); return out; }
/** a sound in a few numbers */
export function facts(s, said = '') { const { f } = s; return [f.hz && EVENTS.has(s.kind) ? inHz(f.hz) : '', `centred at ${inHz(f.bright)}`, s.voice.layers[0].m === 's' ? '' : inSec(f.len)].filter(x => x && !said.includes(x)).join(', '); }
/** the instruments that play where this one does */
function around(p, t, place, bars) {
  const x = M.index(p), on = new Set(bars); if (t && !bars) for (const m of played(p, t, t.kind === 'drums' ? place?.row : undefined)) on.add(Math.floor(m.t / p.bar)); const out = []; for (const k of p.tracks) { if (k.kind === 'audio' || k.mute || (t && k.id === t.id && k.kind !== 'drums')) continue; for (const r of k.kind === 'drums' ? k.rows.keys() : [undefined]) { if (t && k.id === t.id && r === place?.row) continue; const l = played(p, x.tracks.get(k.id), r); if (l.length && (!on.size || l.filter(m => on.has(Math.floor(m.t / p.bar))).length * 3 > on.size)) out.push({ track: k.id, row: r, name: r === undefined ? k.name : k.rows[r] }); } } return out;
}
/** low notes for a bass that has none yet: the roots of the song's chords */
function tonic(p) { const c = p.clips.length ? chordsOf(p) : [], roots = c.map(x => x.root).filter(x => x !== null && x !== undefined), l = roots.length ? roots : [0]; const k = new Map(); for (const r of l) { const n = 28 + ((r - 28) % 12 + 12) % 12; k.set(n, (k.get(n) || 0) + 1); } return [...k].sort((a, b) => b[1] - a[1]).map(([n, w]) => ({ n, w })); }
