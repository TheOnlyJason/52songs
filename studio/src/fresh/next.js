import { SEEDS, kitOf } from '../rack/seeds.js';
import { dice, pick, seedFor } from './dice.js';
import { BANDS, MINOR, bandOf } from './bands.js';
import { beatFor, fresh, guests, modeOf, tuneOf } from './index.js';
import { outline, shapesOf } from './shapes.js';
import { parseKey } from '../theory.js';
import { line } from '../rack/styles.js';
import { chordOf } from '../rack/voicing.js';
import { bandName, wholeOf, wholes } from './whole.js';

const BEATS_TRIED = 60, SONGS_TRIED = 8, KEPT = 24, LOOKED_BACK = 4, mod = (a, n) => ((a % n) + n) % n;
function barsOf(kit, rows) { const l = kit.map(([row]) => (rows[row] || '-'.repeat(16)).split('|')), n = Math.max(...l.map(b => b.length)); return Array.from({ length: n }, (_, i) => l.map(b => b[i % b.length].replace(/[Xo]/g, 'x')).join('/')); }
const short = text => { let h = 5381; for (const c of text) h = (Math.imul(h, 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
const four = l => Array.from({ length: 4 }, (_, i) => l[i % l.length]);
function beatMark({ kit, fill, spare }) { const all = kitOf({ kit: spare }), hook = Object.fromEntries(kit.map(r => [r[0], r[2]])), rows = [hook, all.verse, all.verse2, all.build, all.build2, { ...hook, ...fill }]; return { groove: [...four(barsOf(kit, hook)), ...four(barsOf(kit, all.verse).slice(-4))].map(short), beat: [...new Set(rows.flatMap(r => barsOf(kit, r)))].map(short) }; }
/** small enough to be kept for every song somebody has made */
export function mark(own) {
  const [first] = own.seeds.turns, lead = own.seeds.parts.find(p => p.role === 'lead')?.voice, up = parseKey(own.key).tonic - parseKey(own.home).tonic;
  return { style: own.style, turn: own.turn, band: own.band || null, key: own.key, bpm: own.bpm, ...beatMark({ kit: own.kit, fill: own.fill, spare: own.seeds.kit }), tune: short(first.hook), shape: outline(first.hook), figures: figures(first), fours: fours(first), chords: short(first.chords), harmony: [...new Set(`${first.chords}|${first.verse}|${first.pre.chords}`.split(/[\s|]+/))].map(c => `${mod(chordOf(c).root + up, 12)}${/^[A-G][#b]?m(?!aj)/.test(c) ? 'm' : ''}`), lead: own.turn === null ? lead : first.lead || lead };
}
const flat = text => text.replace(/['!]/g, '').split(' | '), pace = bars => bars.map(b => b.replace(/[A-G]#?b?\d/g, 'x')).join('|');
const figures = turn => [turn.hook, turn.tune, turn.pre.tune, turn.bridge.tune].map(t => short(pace(flat(t).slice(0, 2)))), fours = turn => [turn.hook, turn.tune, turn.tune.split(' | ').map((b, i) => turn.again?.[i + 1] ?? b).join(' | '), turn.bridge.tune, turn.pre.tune].flatMap(t => { const { notes } = line(t), n = t.split(' | ').length; return Array.from({ length: n - 3 }, (_, i) => { const l = notes.filter(m => m.t >= i * 4 - 1e-6 && m.t < i * 4 + 16 - 1e-6); return short(l.map(m => `${(m.t - i * 4).toFixed(2)} ${m.n - l[0].n}`).join()); }); });
const shared = (a, b) => b.filter(x => a.includes(x)).length / b.length, sameBeat = (a, b) => Math.max(shared(b.groove, a.groove), shared(a.groove, b.groove)) + 0.4 * shared(b.beat, a.beat);
/** 0 to about 3; 9: the same tune, or four bars of it */
export const alike = (a, b, last) => a.tune === b.tune || b.fours.some(x => a.fours.includes(x)) ? 9 : [0.6, 0.5, 0.15, 0.15].reduce((c, w, i) => c + (a.figures[i] === b.figures[i] ? w : 0), 0) + sameBeat(a, b) + 1.3 * shared(b.harmony, a.harmony) ** 2 + (a.chords === b.chords ? 0.25 : 0) + (last ? (a.key === b.key ? 0.2 : 0) + (Math.abs(a.bpm - b.bpm) < 3 ? 0.15 : 0) + (a.lead === b.lead ? 0.15 : 0) : 0);

// minor as often as the style really is, counted over the songs before
const due = (style, before) => { const l = before.map(h => modeOf(h.key)), share = MINOR[style.id]; if (share === undefined) return modeOf(style.key); const few = l.filter(m => m === 'minor').length; return few < share * (l.length + 1) - 0.25 ? 'minor' : 'major'; };
const rested = (before, band) => before.findLastIndex(h => (h.band || null) === band);
// those of the hooks that have least of the last songs, of any style: another bar for the highest note first, then another beginning
const other = (l, hook, had) => { const was = had.slice(-LOOKED_BACK).filter(h => h.shape).map(h => h.shape.split(' ')).reverse(), cost = x => { const [peak, start] = outline(hook(x)).split(' '); return was.reduce((c, [p, s], i) => c + ((p === peak ? 3 : 0) + (s === start ? 1 : 0)) / (i + 1), 0); }, costs = l.map(cost), least = Math.min(...costs); return l.filter((_, i) => costs[i] < least + 0.01); };
// a tune has several shapes; who has had one of them has had the tune, which its verse tells
const everyShape = l => l.flatMap(w => [0, ...shapesOf(w.style, w.turn).map((_, i) => i + 1)].map(shape => ({ ...w, shape })));
const playersOf = (style, band) => bandOf(style.id, band)?.parts || SEEDS[style.id].parts;
// somebody who knows the person's songs may choose the mode, too, where a style is really both
const modes = (style, before, choose) => { const share = MINOR[style.id]; return choose && share > 0.25 && share < 0.75 ? ['minor', 'major'] : [due(style, before)]; };
/** options for the next song, the best first: [{option, against}]. The band that has rested longest leads; `choose` (options.js) knows what the person had and takes out, and orders them anew */
const ranked = (options, before, roll, choose) => { const l = options.map(option => ({ option, since: rested(before, option.band), by: roll() })).sort((a, b) => a.since - b.since || a.by - b.by); return choose ? choose(l.map(x => x.option)) : l; };

/** had: the marks of the songs before it, the latest last */
export function another(style, had, seed, write, choose = null) {
  const base = SEEDS[style.id]; if (!base) return null; const before = had.filter(h => h.style === style.id).slice(-KEPT), roll = dice(seedFor(seed, 'next')), used = new Set(before.map(h => h.turn)), left = base.turns.map((_, i) => i).filter(i => !used.has(i) && !had.some(h => h.tune === short(base.turns[i].hook))); 
  // the first song of a style keeps the style's own sound. With no song before it the start page plays its first seconds from a file, so it must begin like the written one
  const begins = w => tuneOf(w).hook.split(' | ').slice(0, 4).join() === tuneOf({ ...w, shape: 0 }).hook.split(' | ').slice(0, 4).join(), hookOf = w => w.hook || tuneOf(w).hook, written = before.length ? [] : everyShape(left.map(turn => ({ style: style.id, turn }))).filter(w => had.length || begins(w)), opening = written.length ? other([...written, ...(had.length ? wholes(style.id).filter(w => !had.some(h => h.tune === short(w.hook))) : [])], hookOf, had) : [], one = opening.length ? pick(roll, opening) : null; if (one && !one.hook) return fresh(style, seed, { turn: one.turn, shape: one.shape, asWritten: true });
  const twice = band => Boolean(BANDS[style.id]) && (before.at(-1)?.band || null) === (band || null), unheard = wholes(style.id).filter(w => !had.some(h => h.tune === short(w.hook)) && !twice(bandName(w)) && (!one || opening.includes(w))); if (unheard.length) { const [first] = ranked(unheard.map(w => ({ whole: w, band: bandName(w), parts: w.players || playersOf(style, w.band), mode: modeOf(w.key), key: w.key.split(' ')[0], bpm: w.bpm })), before, roll, choose); if (!first.against?.length) return wholeOf(first.option.whole, seed); }
  const known = new Set(had.flatMap(h => [h.tune, ...h.fours])), { mode, band } = ranked([null, ...(BANDS[style.id] || []).map(b => b.id)].filter(band => !twice(band)).flatMap(band => modes(style, before, choose).map(mode => ({ band, mode, parts: playersOf(style, band) }))), before, roll, choose)[0].option, unknown = w => { const t = tuneOf({ ...w, shape: 0 }); return !known.has(short(t.hook)) && !fours(t).some(x => known.has(x)); }, visit = everyShape(guests(style, style.bpm, mode).filter(unknown)), luck = roll(), mine = everyShape(left.map(turn => ({ style: style.id, turn })).filter(unknown)), own = mine.length && luck < 0.4 && modeOf(style.key) === mode ? pick(roll, other(mine, w => tuneOf(w).hook, had)) : null, turn = band || !own ? null : own.turn, tune = turn !== null ? null : own ? own : visit.length && luck < 0.88 ? pick(roll, other(visit, w => tuneOf(w).hook, had)) : null, least = (n, enough, make, cost) => { let best = null; for (let i = 0; i < n; i++) { const x = make(i), c = Math.max(0, ...before.map((h, k) => cost(x, h, k >= before.length - 2))); if (!best || c < best.c - 0.001) best = { x, c }; if (c <= enough) break; } return best.x; };
  const { beatSeed } = least(BEATS_TRIED, 0, i => { const beatSeed = seedFor(seed, `beat${i}`); return { beatSeed, ...beatMark(beatFor(style, beatSeed)) }; }, sameBeat);
  return least(turn === null && !tune ? 3 : SONGS_TRIED, 0.75, i => { const song = fresh(style, seedFor(seed, `try${i}`), { turn, tune, beatSeed, band, mode, shape: turn === null ? 0 : own.shape, ...(write ? { write } : {}) }); return { own: song, ...mark(song) }; }, alike).own;
}
const PLACE = '52songs-studio/had', MANY = 160;
// without storage (a private window) the songs of this visit still count
let here = []; export const memory = {
  all() { try { const l = JSON.parse(localStorage.getItem(PLACE)); if (Array.isArray(l)) here = l.filter(h => h?.style && ['beat', 'groove', 'harmony', 'figures', 'fours'].every(k => Array.isArray(h[k]))); } catch { } return here; },
  add(own) { here = [...this.all(), mark(own)].slice(-MANY); try { localStorage.setItem(PLACE, JSON.stringify(here)); } catch { } },
};
