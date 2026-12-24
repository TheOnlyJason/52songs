import { SEEDS, kitOf } from '../rack/seeds.js';
import { dice, pick, seedFor } from './dice.js';
import { beatFor, fresh } from './index.js';
import { parseKey } from '../theory.js';
import { styleOf } from '../rack/styles.js';
import { chordOf } from '../rack/voicing.js';

const BEATS_TRIED = 60, SONGS_TRIED = 12, KEPT = 24, mod = (a, n) => ((a % n) + n) % n;
function barsOf(kit, rows) { const l = kit.map(([row]) => (rows[row] || '-'.repeat(16)).split('|')), n = Math.max(...l.map(b => b.length)); return Array.from({ length: n }, (_, i) => l.map(b => b[i % b.length].replace(/[Xo]/g, 'x')).join('/')); }
const short = text => { let h = 5381; for (const c of text) h = (Math.imul(h, 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
const four = l => Array.from({ length: 4 }, (_, i) => l[i % l.length]);
function beatMark({ kit, fill, spare }) { const all = kitOf({ kit: spare }), hook = Object.fromEntries(kit.map(r => [r[0], r[2]])), rows = [hook, all.verse, all.verse2, all.build, all.build2, { ...hook, ...fill }]; return { groove: [...four(barsOf(kit, hook)), ...four(barsOf(kit, all.verse).slice(-4))].map(short), beat: [...new Set(rows.flatMap(r => barsOf(kit, r)))].map(short) }; }
/** what one has to know about a song to make the next one another one: small enough to be kept for every song somebody has made */
export function mark(own) {
  const [first] = own.seeds.turns, lead = own.seeds.parts.find(p => p.role === 'lead')?.voice, up = parseKey(own.key).tonic - parseKey(styleOf(own.style).key).tonic;
  return { style: own.style, turn: own.turn, key: own.key, bpm: own.bpm, ...beatMark({ kit: own.kit, fill: own.fill, spare: own.seeds.kit }), tune: short(first.hook), chords: short(first.chords), harmony: [...new Set(`${first.chords}|${first.verse}|${first.pre.chords}`.split(/[\s|]+/))].map(c => `${mod(chordOf(c).root + up, 12)}${/^[A-G][#b]?m(?!aj)/.test(c) ? 'm' : ''}`), lead: own.turn === null ? lead : first.lead || lead };
}
const shared = (a, b) => b.filter(x => a.includes(x)).length / b.length, sameBeat = (a, b) => Math.max(shared(b.groove, a.groove), shared(a.groove, b.groove)) + 0.4 * shared(b.beat, a.beat);
/** how much two songs have in common, 0 to about 2.5 */
export const alike = (a, b, last) => a.tune === b.tune ? 9 : sameBeat(a, b) + 1.3 * shared(b.harmony, a.harmony) ** 2 + (a.chords === b.chords ? 0.25 : 0) + (last ? (a.key === b.key ? 0.2 : 0) + (Math.abs(a.bpm - b.bpm) < 3 ? 0.15 : 0) + (a.lead === b.lead ? 0.15 : 0) : 0);

/** A song nobody has had yet: `had` are the marks of those before it, the latest last. The written tunes come first and then among the others, with beats of their own from the second time on. */
export function another(style, had, seed, write) {
  const base = SEEDS[style.id]; if (!base) return null; const before = had.filter(h => h.style === style.id).slice(-KEPT), roll = dice(seedFor(seed, 'next')), used = new Set(before.map(h => h.turn)), left = base.turns.map((_, i) => i).filter(i => !used.has(i)); if (!before.length) return fresh(style, seed, { turn: pick(roll, left), asWritten: true });
  const turn = left.length && roll() < 0.5 ? pick(roll, left) : null, least = (n, make, cost) => { let best = null; for (let i = 0; i < n; i++) { const x = make(i), c = Math.max(...before.map((h, k) => cost(x, h, k >= before.length - 2))); if (!best || c < best.c - 0.001) best = { x, c }; if (!c) break; } return best.x; };
  const { beatSeed } = least(BEATS_TRIED, i => { const beatSeed = seedFor(seed, `beat${i}`); return { beatSeed, ...beatMark(beatFor(style, beatSeed)) }; }, sameBeat);
  return least(SONGS_TRIED, i => { const own = fresh(style, seedFor(seed, `try${i}`), { turn, beatSeed, ...(write ? { write } : {}) }); return { own, ...mark(own) }; }, alike).own;
}
const PLACE = '52songs-studio/had', MANY = 160;
// without storage (a private window) the songs of this visit still count
let here = []; export const memory = {
  all() { try { const l = JSON.parse(localStorage.getItem(PLACE)); if (Array.isArray(l)) here = l.filter(h => h?.style && Array.isArray(h.beat) && Array.isArray(h.harmony) && Array.isArray(h.groove)); } catch { } return here; },
  add(own) { here = [...this.all(), mark(own)].slice(-MANY); try { localStorage.setItem(PLACE, JSON.stringify(here)); } catch { } },
};
