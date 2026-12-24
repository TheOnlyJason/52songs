import { index } from '../model.js';
import { cropped, mod, read } from './cast.js';

const HARMONY = new Set(['bass', 'chords', 'pad', 'keys', 'arp']);
// loops that lie nowhere on the timeline and say in `part` what they are for; the Channel Rack puts them into the songs it starts
const SECTIONS = /^(verse|pre|hook|bridge|break|intro|outro)\d*$|^last$/, USUAL = { answer: 'hook2', ornament: 'hook2', build: 'pre' };
// a word in front of the places says what the loop is; alone it stands for its usual place
const placesOf = part => { const l = typeof part === 'string' ? part.trim().split(/\s+/) : [], at = l.filter(w => SECTIONS.test(w)); return at.length ? at : l.map(w => USUAL[w]).filter(Boolean); };
export const endings = p => { const l = p.patterns.filter(q => q.notes.length && placesOf(q.part).includes('last')).map(q => [q.track, q.id]); return l.length ? Object.fromEntries(l) : null; };
export function spares(p, kind, time) {
  const found = {}; for (const q of p.patterns) for (const word of placesOf(q.part)) {
    const m = /^([a-z]+?)(\d*)$/.exec(word), from = m && m[1] === kind ? Number(m[2] || 1) : 0; if (!from || from > time || !q.notes.length) continue; if (!found[q.track] || from >= found[q.track].from) found[q.track] = { from, id: q.id };
  }
  const ids = Object.fromEntries(Object.entries(found).map(([t, f]) => [t, f.id])); return Object.keys(ids).length ? ids : null;
}
const cache = new WeakMap();
// what was written for the hook's own chords would clash with the new cadence in the last two bars. An ending closes the song: when the hook goes round more than once, only the last round has it
export function readWith(p, take, kind, loops, ending = null, bars = 0) {
  const known = cache.get(p) || cache.set(p, new Map()).get(p), key = JSON.stringify([take, kind, loops, ending, ending && bars]); if (known.has(key)) return known.get(key);
  const x = index(p), base = read(p, take), there = l => Object.entries(l || {}).filter(([t, id]) => x.tracks.has(t) && x.pats.has(id)), own = there(loops), final = new Map(there(ending)), other = kind !== 'hook' && own.some(([t]) => HARMONY.has(x.tracks.get(t).role)), whole = base.bars * p.bar, round_ = Math.ceil(Math.max(kind === 'hook' ? whole : p.bar, ...own.map(([, id]) => x.pats.get(id).len)) / p.bar - 0.001) * p.bar, len = final.size ? Math.max(bars * p.bar, round_) : round_, closes = len - round_, clips = [];
  for (const t of p.tracks) {
    const spare = own.find(([id]) => id === t.id), T = base.tracks.get(t.id), like = x.lanes.get(t.id)[0], put = (name, id, at, long) => long > 0.01 && clips.push({ id: `${name}-${t.id}`.slice(0, 50), p: id, t: at, len: long, ...(like?.bus ? { bus: like.bus } : {}) }), coda = final.size && !final.has(t.id) && t.kind === 'notes' && kind === 'hook' && [...final.keys()].some(k => HARMONY.has(x.tracks.get(k).role)), stop = final.has(t.id) ? closes : coda ? len - 2 * p.bar : len;
    if (final.has(t.id)) put('last', final.get(t.id), closes, round_); if (spare) { put('spare', spare[1], 0, stop); continue; }
    if (other && t.kind !== 'drums') continue; for (let at = 0; at < stop - 0.01; at += whole) for (const c of T.pieces) { const from = Math.max(c.t + at, 0), to = Math.min(c.t + at + c.len, stop); if (to - from > 0.01) clips.push({ ...c, id: `${c.id.replace(/~.*/, '')}~s${at}-${from}`.slice(0, 60), t: from, len: to - from, e: cropped(c.e, from - c.t - at, to - from), off: mod((c.off || 0) + from - c.t - at, x.pats.get(c.p).len) }); }
  }
  const M = { ...read({ ...p, length: len, sections: [{ name: 'Loop', t: 0, len, i: 0 }], clips, brain: undefined }, [0, len]), loops }; known.set(key, M); return M;
}
