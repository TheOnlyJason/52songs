import { index, round } from './model.js';
import { printOf, untouched } from './rack/print.js';
import { sounding } from './score.js';

// A hum is never on the grid: straightened, loosened or pushed a little it is still the same tune. Below half a sixteenth, or neighbours would pass for each other
const EPS = 0.12, TUNES = ['vocal', 'lead', 'backing'], WHO = { chat: 'claude', record: 'me', play: 'me', sing: 'me', split: 'me' };
/** who wrote what a tool brings */
export const writerOf = tool => WHO[tool] || 'studio';
export const signed = ({ was: _, ...q }, who) => ({ ...q, by: who === 'me' ? who : `${who} ${printOf(q.notes)}` });

/** who wrote the tune of a loop: {who: 'me' | 'studio' | 'claude', changed}, or null: not known. Songs from before `by` still tell what a style brought */
export function makerOf(q) {
  if (q.by) { const [who, print] = q.by.split(' '); return { who, changed: print ? print !== printOf(q.notes) : Boolean(q.was) }; }
  return /\blike\d+\b/.test(q.part || '') ? { who: 'studio', changed: !untouched(q) } : null;
}

/** how much of a tune is still the other one, 0 to 1: bar by bar, wherever that bar stood, also in another key, with a second voice beside it, and also when the whole tune begins earlier or later */
export function kept(q, of, bar) {
  const from = x => Math.min(...x.notes.map(m => m.t)), by = q.notes.length && of.notes.length ? from(q) - from(of) : 0, still = share(q, of, bar); return Math.abs(by) < 0.02 || still >= 0.5 ? still : Math.max(still, share({ notes: q.notes.map(m => ({ ...m, t: m.t - by })) }, of, bar));
}
// Moved into another key, a tune is moved as a whole. If every bar could choose its key, two tunes with a common rhythm would pass for one
function share(q, of, bar) {
  if (!q.notes.length || !of.notes.length) return 0; const bars = x => { const out = new Map(); for (const m of x.notes) { const b = Math.floor((m.t + 0.03) / bar); if (!out.has(b)) out.set(b, []); out.get(b).push([m.t - b * bar, m.n]); } return [...out.values()]; }, mine = bars(q), theirs = bars(of);
  const pairs = mine.flatMap((a, i) => theirs.map(b => { const by = new Map(); for (const [t, n] of a) for (const k of new Set(b.filter(([u]) => Math.abs(u - t) < EPS).map(([, m]) => Math.round(n - m)))) by.set(k, (by.get(k) || 0) + 1); return { i, by, a: a.length, b: b.length }; })), still_ = by => { const fits = new Set(); for (const x of pairs) { const s = x.by.get(by) || 0; if (s >= 3 && s >= x.b * 0.9 || s / Math.max(x.a, x.b * 0.6) >= 0.6) fits.add(x.i); } return [...fits].reduce((n, i) => n + mine[i].length, 0); };
  return Math.max(0, ...[...new Set(pairs.flatMap(x => [...x.by.keys()]))].map(still_)) / q.notes.length;
}

// Changed little by little a tune is always almost the one before, so it is compared with what was signed. A loop keeps that (`was`: [[beat, pitch]]) from the first change on
const origin = q => q.was ? { ...q, notes: q.was.map(([t, n]) => ({ t, n })) } : q, marked = (q, o) => ({ ...q, was: (o.was || o.notes.map(m => [round(m.t), m.n])).slice(0, 2000) });
/** `after` with every new or changed tune signed. A tune that is still half the old one stays with whoever wrote that; everything else is by `who` */
export function credited(before, after, who) {
  if (after.patterns === before.patterns) return after; const x = index(before), tracks = new Map(after.tracks.filter(t => t.kind === 'notes' && TUNES.includes(t.role)).map(t => [t.id, t])); let any = false;
  const patterns = after.patterns.map(q => {
    const t = tracks.get(q.track), was = x.pats.get(q.id); if (!t || !q.notes.length || was?.notes === q.notes || q.by && !makerOf(q).changed && q.by !== 'me') return q;
    const own = before.patterns.filter(o => o.track === q.track && o.notes.length), from = was?.notes.length || was?.was ? [was] : own.length ? own : before.patterns.filter(o => o.notes.length && x.tracks.get(o.track)?.kind === 'notes' && TUNES.includes(x.tracks.get(o.track).role)), best = from.map(o => ({ o, k: kept(q, o === was ? origin(o) : o, after.bar) })).sort((a, b) => b.k - a.k)[0]; let by;
    if (best?.k >= 0.5) { const m = makerOf(best.o); if (!m) return q; if (m.who === who && (who === 'me' || !m.changed)) { const now = signed(q, who); if (now.by === q.by && !q.was) return q; any = true; return now; }   // whoever goes on with a tune of their own has written what it is now
      by = m.changed || who === 'me' ? best.o.by || `studio ${/\blike\d+\b/.exec(best.o.part)[0]}` : signed(q, m.who).by; if (best.o === was) { any = true; return { ...marked(q, was), by }; } } else by = signed(q, who).by;
    const strange = !was && who !== 'me' && !(best?.k >= 0.5) && own.some(o => makerOf(o)?.who === 'me') && q.name.startsWith(`${t.name}, `), [, rest, twice] = strange ? /^(.*?)( \(\d+\))?$/.exec(q.name.slice(t.name.length + 2)) : []; if (by === q.by && !strange) return q; any = true;
    const { was: _, ...plain } = q; return { ...plain, by, ...(strange ? { name: `${rest[0].toUpperCase()}${rest.slice(1)} tune, by ${who === 'claude' ? 'Claude' : 'the studio'}${twice || ''}` } : {}) };
  });
  return any ? { ...after, patterns } : after;
}

/** a recorded voice, also the one beside a hummed tune (its role says effects, so that nobody mixes it as a voice): {track, name}s of p that sing between two beats */
export const voicesIn = (p, from, to) => p.tracks.filter(t => t.kind === 'audio' && !t.mute && (t.aside || TUNES.includes(t.role)) && sounding(p, t.id, from, to).length);

/** who wrote the tunes of an instrument, in the order in which they play: [{who, changed, bars: [numbers]}] */
export function makersOf(p, id) {
  const x = index(p), out = new Map(); for (const c of x.lanes.get(id) || []) { const m = !c.mute && makerOf(x.pats.get(c.p)); if (!m) continue; const k = `${m.who} ${m.changed}`; if (!out.has(k)) out.set(k, { ...m, bars: new Set() }); for (let b = Math.floor(c.t / p.bar + 1e-4); b * p.bar < c.t + c.len - 1e-4; b++) out.get(k).bars.add(b + 1); }
  return [...out.values()].map(m => ({ ...m, bars: [...m.bars].sort((a, b) => a - b) }));
}
