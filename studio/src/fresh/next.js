import { SEEDS, kitOf } from '../rack/seeds.js';
import { dice, pick, seedFor } from './dice.js';
import { BANDS, MINOR, bandOf } from './bands.js';
import { beatFor, fresh, guests, modeOf } from './index.js';
import { parseKey } from '../theory.js';
import { line } from '../rack/styles.js';
import { chordOf } from '../rack/voicing.js';
import { wholeOf, wholes } from './whole.js';

const BEATS_TRIED = 60, SONGS_TRIED = 8, KEPT = 24, mod = (a, n) => ((a % n) + n) % n;
function barsOf(kit, rows) { const l = kit.map(([row]) => (rows[row] || '-'.repeat(16)).split('|')), n = Math.max(...l.map(b => b.length)); return Array.from({ length: n }, (_, i) => l.map(b => b[i % b.length].replace(/[Xo]/g, 'x')).join('/')); }
const short = text => { let h = 5381; for (const c of text) h = (Math.imul(h, 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
const four = l => Array.from({ length: 4 }, (_, i) => l[i % l.length]);
function beatMark({ kit, fill, spare }) { const all = kitOf({ kit: spare }), hook = Object.fromEntries(kit.map(r => [r[0], r[2]])), rows = [hook, all.verse, all.verse2, all.build, all.build2, { ...hook, ...fill }]; return { groove: [...four(barsOf(kit, hook)), ...four(barsOf(kit, all.verse).slice(-4))].map(short), beat: [...new Set(rows.flatMap(r => barsOf(kit, r)))].map(short) }; }
/** what one has to know about a song to make the next one another one: small enough to be kept for every song somebody has made */
export function mark(own) {
  const [first] = own.seeds.turns, lead = own.seeds.parts.find(p => p.role === 'lead')?.voice, up = parseKey(own.key).tonic - parseKey(own.home).tonic;
  return { style: own.style, turn: own.turn, band: own.band || null, key: own.key, bpm: own.bpm, ...beatMark({ kit: own.kit, fill: own.fill, spare: own.seeds.kit }), tune: short(first.hook), figures: figures(first), fours: fours(first), chords: short(first.chords), harmony: [...new Set(`${first.chords}|${first.verse}|${first.pre.chords}`.split(/[\s|]+/))].map(c => `${mod(chordOf(c).root + up, 12)}${/^[A-G][#b]?m(?!aj)/.test(c) ? 'm' : ''}`), lead: own.turn === null ? lead : first.lead || lead };
}
const flat = text => text.replace(/['!]/g, '').split(' | '), pace = bars => bars.map(b => b.replace(/[A-G]#?b?\d/g, 'x')).join('|');
// the figure each part begins with, and every four bars as they are, those of the second verse too, in no key: a tune in another key is the same tune, and a whole song is moved to where it can be sung
const figures = turn => [turn.hook, turn.tune, turn.pre.tune, turn.bridge.tune].map(t => short(pace(flat(t).slice(0, 2)))), fours = turn => [turn.hook, turn.tune, turn.tune.split(' | ').map((b, i) => turn.again?.[i + 1] ?? b).join(' | '), turn.bridge.tune, turn.pre.tune].flatMap(t => { const { notes } = line(t), n = t.split(' | ').length; return Array.from({ length: n - 3 }, (_, i) => { const l = notes.filter(m => m.t >= i * 4 - 1e-6 && m.t < i * 4 + 16 - 1e-6); return short(l.map(m => `${(m.t - i * 4).toFixed(2)} ${m.n - l[0].n}`).join()); }); });
const shared = (a, b) => b.filter(x => a.includes(x)).length / b.length, sameBeat = (a, b) => Math.max(shared(b.groove, a.groove), shared(a.groove, b.groove)) + 0.4 * shared(b.beat, a.beat);
/** how much two songs have in common, 0 to about 3 */
export const alike = (a, b, last) => a.tune === b.tune || b.fours.some(x => a.fours.includes(x)) ? 9 : [0.6, 0.5, 0.15, 0.15].reduce((c, w, i) => c + (a.figures[i] === b.figures[i] ? w : 0), 0) + sameBeat(a, b) + 1.3 * shared(b.harmony, a.harmony) ** 2 + (a.chords === b.chords ? 0.25 : 0) + (last ? (a.key === b.key ? 0.2 : 0) + (Math.abs(a.bpm - b.bpm) < 3 ? 0.15 : 0) + (a.lead === b.lead ? 0.15 : 0) : 0);

// minor as often as the style really is, counted over the songs before
const due = (style, before) => { const l = before.map(h => modeOf(h.key)), share = MINOR[style.id]; if (share === undefined) return modeOf(style.key); const few = l.filter(m => m === 'minor').length; return few < share * (l.length + 1) - 0.25 ? 'minor' : 'major'; };
const rested = (before, band) => before.findLastIndex(h => (h.band || null) === band);
const playersOf = (style, band) => bandOf(style.id, band)?.parts || SEEDS[style.id].parts;
// somebody who knows the person's songs may choose the mode, too, where a style is really both
const modes = (style, before, choose) => { const share = MINOR[style.id]; return choose && share > 0.25 && share < 0.75 ? ['minor', 'major'] : [due(style, before)]; };
/** options for the next song, the best first: [{option, against}]. The band that has rested longest leads; `choose` (options.js) knows what the person had and takes out, and orders them anew */
const ranked = (options, before, roll, choose) => { const l = options.map(option => ({ option, since: rested(before, option.band), by: roll() })).sort((a, b) => a.since - b.since || a.by - b.by); return choose ? choose(l.map(x => x.option)) : l; };

/** A song nobody has had yet: `had` are the marks of those before it, the latest last. The first one is as it was written. No band plays twice in a row where a style has several. After it come the songs written whole, as they are (whole.js), then the other written tunes with beats of their own, each time with the band that has rested longest and in minor as often as the style is, also those of styles near by, and now and then one the page wrote itself; when all are used, only those. */
export function another(style, had, seed, write, choose = null) {
  const base = SEEDS[style.id]; if (!base) return null; const before = had.filter(h => h.style === style.id).slice(-KEPT), roll = dice(seedFor(seed, 'next')), used = new Set(before.map(h => h.turn)), left = base.turns.map((_, i) => i).filter(i => !used.has(i) && !had.some(h => h.tune === short(base.turns[i].hook))); if (!before.length && left.length) return fresh(style, seed, { turn: pick(roll, left), asWritten: true });
  const twice = band => Boolean(BANDS[style.id]) && (before.at(-1)?.band || null) === (band || null), unheard = wholes(style.id).filter(w => !had.some(h => h.tune === short(w.hook)) && !twice(w.band)); if (unheard.length) { const [first] = ranked(unheard.map(w => ({ whole: w, band: w.band || null, parts: playersOf(style, w.band), mode: modeOf(w.key), key: w.key.split(' ')[0], bpm: w.bpm })), before, roll, choose); if (!first.against?.length) return wholeOf(first.option.whole, seed); }
  const known = new Set(had.flatMap(h => [h.tune, ...h.fours])), { mode, band } = ranked([null, ...(BANDS[style.id] || []).map(b => b.id)].filter(band => !twice(band)).flatMap(band => modes(style, before, choose).map(mode => ({ band, mode, parts: playersOf(style, band) }))), before, roll, choose)[0].option, visit = guests(style, style.bpm, mode).filter(w => { const t = SEEDS[w.style].turns[w.turn]; return !known.has(short(t.hook)) && !fours(t).some(x => known.has(x)); }), luck = roll(), own = left.length && luck < 0.4 && modeOf(style.key) === mode ? pick(roll, left) : null, turn = band ? null : own, tune = turn !== null ? null : own !== null ? { style: style.id, turn: own } : visit.length && luck < 0.88 ? pick(roll, visit) : null, least = (n, enough, make, cost) => { let best = null; for (let i = 0; i < n; i++) { const x = make(i), c = Math.max(0, ...before.map((h, k) => cost(x, h, k >= before.length - 2))); if (!best || c < best.c - 0.001) best = { x, c }; if (c <= enough) break; } return best.x; };
  const { beatSeed } = least(BEATS_TRIED, 0, i => { const beatSeed = seedFor(seed, `beat${i}`); return { beatSeed, ...beatMark(beatFor(style, beatSeed)) }; }, sameBeat);
  return least(turn === null && !tune ? 3 : SONGS_TRIED, 0.75, i => { const own = fresh(style, seedFor(seed, `try${i}`), { turn, tune, beatSeed, band, mode, ...(write ? { write } : {}) }); return { own, ...mark(own) }; }, alike).own;
}
const PLACE = '52songs-studio/had', MANY = 160;
// without storage (a private window) the songs of this visit still count
let here = []; export const memory = {
  all() { try { const l = JSON.parse(localStorage.getItem(PLACE)); if (Array.isArray(l)) here = l.filter(h => h?.style && ['beat', 'groove', 'harmony', 'figures', 'fours'].every(k => Array.isArray(h[k]))); } catch { } return here; },
  add(own) { here = [...this.all(), mark(own)].slice(-MANY); try { localStorage.setItem(PLACE, JSON.stringify(here)); } catch { } },
};
