// What a change made worse, in words that Claude can act on: notes outside the key, a melody that rubs against the chord, notes nobody can sing, lost words. Pure.
import { index, lengthOf } from '../model.js';
import { inKey, noteName, parseKey } from '../theory.js';
import { counts, short, sounding, unit } from '../score.js';

const EPS = 1e-3, SUNG = new Set(['vocal', 'backing']), TUNE = new Set(['vocal', 'backing', 'lead']), UNDER = new Set(['bass', 'chords', 'pad', 'keys']);
const spot = (p, t) => { const b = Math.floor(t / p.bar + 1e-6); return `bar ${b + 1}, count ${short((t - b * p.bar) / unit(p) + 1)}`; };
const strong = (p, t) => { const c = (t % p.bar) / unit(p), half = counts(p) % 3 ? 2 : 3; return Math.abs(c / half - Math.round(c / half)) * half < 0.05; };

/** everything a listener could take for a mistake: Map mark -> {kind, text}; a mark without its place is the same after bars were moved */
function faults(p, placed) {
  const out = new Map(), key = parseKey(p.key), solo = p.tracks.some(t => t.solo), on = p.tracks.filter(t => t.kind === 'notes' && !t.mute && (!solo || t.solo)), all = new Map(on.map(t => [t.id, sounding(p, t.id)])), under = on.filter(t => UNDER.has(t.role)).flatMap(t => all.get(t.id).filter(h => h.m.l > 0.2).map(h => ({ h, t }))).sort((a, b) => a.h.t - b.h.t), long = Math.max(1, ...under.map(u => u.h.m.l));
  const put = (kind, t, h, more, text) => { const m = [kind, t.id, ((h.n - key.tonic) % 12 + 12) % 12, more, placed ? h.t.toFixed(2) : ''].join(); let k = 0; while (out.has(`${m} ${k}`)) k++; out.set(`${m} ${k}`, { kind, text }); };
  for (const t of on) {
    const l = all.get(t.id), name = h => noteName(h.n, key); let deep = null;
    for (const h of l) {
      if (!inKey(h.n, key)) put('key', t, h, '', `${t.name}, ${spot(p, h.t)}: ${name(h)} is not in ${p.key}`);
      if (t.role === 'bass') { if (deep && Math.abs(deep.t - h.t) < 0.03 && (h.n - deep.n) % 12) put('bass', t, h, '', `${t.name}, ${spot(p, h.t)}: ${name(deep)} and ${name(h)} at once`); deep = h; }
      if (!TUNE.has(t.role) || h.m.l < 0.45 * unit(p) || !(strong(p, h.t) || h.m.l >= 1)) continue; const end = h.t + Math.min(h.m.l, 1);
      let a = 0, z = under.length; while (a < z) { const m = (a + z) >> 1; if (under[m].h.t < h.t - long) a = m + 1; else z = m; }
      for (let i = a; i < under.length && under[i].h.t < h.t + 0.1; i++) { const { h: u, t: by } = under[i], both = Math.min(end, u.t + u.m.l) - Math.max(h.t, u.t); if (both < Math.min(0.4, h.m.l * 0.7)) continue; const d = ((h.n - u.n) % 12 + 12) % 12; if (d === 1 || (d === 11 && Math.abs(h.n - u.n) < 11)) { put('rub', t, h, by.id, `${t.name}, ${spot(p, h.t)}: ${name(h)} rubs against ${name(u)} in ${by.name}`); break; } }
    }
  }
  return out;
}
const range = (p, id) => { const l = sounding(p, id).map(h => h.n); return l.length ? [Math.min(...l), Math.max(...l)] : null; };

/** what is wrong in b that was not in a: short sentences, at most `most`. moved: bars have other numbers now */
export function worries(a, b, { moved = false, most = 8 } = {}) {
  const was = faults(a, !moved), groups = new Map(); for (const [m, f] of faults(b, !moved)) if (!was.has(m)) { if (!groups.has(f.kind)) groups.set(f.kind, []); groups.get(f.kind).push(f.text); }
  const out = [], key = parseKey(b.key), A = index(a), same = a.key === b.key; for (const l of groups.values()) { out.push(...l.slice(0, 3)); if (l.length > 3) out.push(`and ${l.length - 3} more like that`); }
  for (const t of b.tracks) {
    if (!SUNG.has(t.role) || t.kind !== 'notes') continue; const o = A.tracks.get(t.id), r = range(b, t.id), q = o && range(a, t.id); if (!r) continue;
    if (same && q) { if (r[1] > q[1] + 2) out.push(`${t.name} goes up to ${noteName(r[1], key)}, before it was ${noteName(q[1], key)} at most: hard to sing`); if (r[0] < q[0] - 3) out.push(`${t.name} goes down to ${noteName(r[0], key)}, before it was ${noteName(q[0], key)} at least`); }
    if (!moved && q) { const mute = (p, id) => { let last = null; return sounding(p, id).filter(h => { const again = last !== null && Math.abs(h.t - last) < 0.03; last = h.t; return !again; }); }, B = mute(b, t.id), sungBars = new Set(mute(a, t.id).filter(h => h.m.w).map(h => Math.floor(h.t / a.bar + EPS))), bare = new Map(), old = new Set(mute(a, t.id).map(h => h.t.toFixed(2)));
      for (const h of B) { const k = Math.floor(h.t / b.bar + EPS); if (sungBars.has(k)) { const e = bare.get(k) || [0, 0]; e[h.m.w ? 0 : 1]++; if (!h.m.w && !old.has(h.t.toFixed(2))) e[2] = 1; bare.set(k, e); } } const lost = [...bare].filter(([, e]) => e[1] && (e[2] || !e[0])).map(([k]) => k + 1); if (lost.length) out.push(`${t.name}: notes without a syllable in bar${lost.length > 1 ? 's' : ''} ${lost.slice(0, 6).join(', ')} (put the syllable in brackets behind each note)`); }
  }
  return out.slice(0, most);
}
/** the length, in words, when it changed */
export const length = (a, b) => Math.abs(lengthOf(a) - lengthOf(b)) > EPS ? `The song now has ${Math.round(lengthOf(b) / b.bar)} bars` : '';
