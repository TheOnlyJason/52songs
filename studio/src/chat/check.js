// What a change made worse, in words that Claude can act on: notes outside the key, a melody that rubs against the chord, notes nobody can sing, lost words. Pure.
import { index, lengthOf } from '../model.js';
import { inKey, noteName, parseKey } from '../theory.js';
import { barList, counts, short, sounding, unit } from '../score.js';

const EPS = 1e-3, SUNG = new Set(['vocal', 'backing']), TUNE = new Set(['vocal', 'backing', 'lead']), UNDER = new Set(['bass', 'chords', 'pad', 'keys']);
const spot = (p, t) => { const b = Math.floor(t / p.bar + 1e-6); return `bar ${b + 1}, count ${short((t - b * p.bar) / unit(p) + 1)}`; };
const strong = (p, t) => { const c = (t % p.bar) / unit(p), half = counts(p) % 3 ? 2 : 3; return Math.abs(c / half - Math.round(c / half)) * half < 0.05; };

/** everything a listener could take for a mistake: Map mark -> {kind, text}; a mark without its place is the same after bars were moved */
function faults(p, placed, fine = () => false) {
  const out = new Map(), key = parseKey(p.key), solo = p.tracks.some(t => t.solo), on = p.tracks.filter(t => t.kind === 'notes' && !t.mute && (!solo || t.solo)), all = new Map(on.map(t => [t.id, sounding(p, t.id)])), under = on.filter(t => UNDER.has(t.role)).flatMap(t => all.get(t.id).filter(h => h.m.l > 0.2).map(h => ({ h, t }))).sort((a, b) => a.h.t - b.h.t), long = Math.max(1, ...under.map(u => u.h.m.l));
  const put = (kind, t, h, more, text) => { const m = [kind, t.id, ((h.n - key.tonic) % 12 + 12) % 12, more, placed ? h.t.toFixed(2) : ''].join(); let k = 0; while (out.has(`${m} ${k}`)) k++; out.set(`${m} ${k}`, { kind, text }); };
  for (const t of on) {
    const l = all.get(t.id), name = h => noteName(h.n, key); let deep = null;
    for (const h of l) {
      if (!inKey(h.n, key) && !fine(h)) put('key', t, h, '', `${t.name}, ${spot(p, h.t)}: ${name(h)} is not in ${p.key}`);
      if (t.role === 'bass') { if (deep && Math.abs(deep.t - h.t) < 0.03 && (h.n - deep.n) % 12) put('bass', t, h, '', `${t.name}, ${spot(p, h.t)}: ${name(deep)} and ${name(h)} at once`); deep = h; }
      if (!TUNE.has(t.role) || h.m.l < 0.45 * unit(p) || !(strong(p, h.t) || h.m.l >= 1)) continue; const end = h.t + Math.min(h.m.l, 1);
      let a = 0, z = under.length; while (a < z) { const m = (a + z) >> 1; if (under[m].h.t < h.t - long) a = m + 1; else z = m; }
      for (let i = a; i < under.length && under[i].h.t < h.t + 0.1; i++) { const { h: u, t: by } = under[i], both = Math.min(end, u.t + u.m.l) - Math.max(h.t, u.t); if (both < Math.min(0.4, h.m.l * 0.7)) continue; const d = ((h.n - u.n) % 12 + 12) % 12; if (d === 1 || (d === 11 && Math.abs(h.n - u.n) < 11)) { put('rub', t, h, by.id, `${t.name}, ${spot(p, h.t)}: ${name(h)} rubs against ${name(u)} in ${by.name}${Math.floor(u.t / p.bar + EPS) < Math.floor(h.t / p.bar + EPS) ? `, which still sounds from bar ${Math.floor(u.t / p.bar + EPS) + 1}` : ''}`); break; } }
    }
  }
  return out;
}
const range = (p, id) => { const l = sounding(p, id).map(h => h.n); return l.length ? [Math.min(...l), Math.max(...l)] : null; };

/**
 * Instruments that sound a semitone against each other much of the time, section by section: [{section, a, b, share: 0..1, bars}]. In a finished song it is 30 % at most, between fast notes and held ones; one instrument in a wrong key makes 50 to 100 %.
 */
export function rubs(p, sections = p.sections, least = 0.45) {
  const out = [], solo = p.tracks.some(t => t.solo), on = p.tracks.filter(t => t.kind === 'notes' && !t.mute && (!solo || t.solo));
  for (const s of sections) {
    const l = on.map(t => [t, sounding(p, t.id, s.t, s.t + s.len)]).filter(e => e[1].length); for (const [t, a] of l) for (const [u, b] of l) {
      if (t === u || !UNDER.has(u.role) || (UNDER.has(t.role) && p.tracks.indexOf(t) > p.tracks.indexOf(u))) continue; let bad = 0, all = 0; const bars = new Set();
      for (const h of a) { const w = b.filter(x => x.t < h.t + h.m.l * 0.5 && x.t + Math.min(x.m.l, 2) > h.t + h.m.l * 0.3); if (!w.length) continue; all += h.m.l; if (w.some(x => { const d = (Math.round(h.n - x.n) % 12 + 12) % 12; return d === 1 || d === 11; })) { bad += h.m.l; bars.add(Math.floor(h.t / p.bar + EPS) + 1); } }
      if (all > p.bar / 2 && bad / all >= least) out.push({ section: s.name, a: t.name, b: u.name, share: bad / all, bars: barList([...bars].sort((x, y) => x - y)) });
    }
  }
  return out.sort((x, y) => y.share - x.share);
}
export const rubText = r => `${r.section}: ${r.a} and ${r.b} are a semitone apart ${Math.round(r.share * 100)} % of the time they play together (bars ${r.bars})`;

/** instruments that are much louder or softer in a section than in the others of its kind ("Chorus 2" among the choruses): [{section, name, db, than}], or that are silent for much of it: {plays: bars, of}. In a finished song it is seldom, and then on purpose */
export function uneven(p, sections = p.sections, least = 6) {
  const base = s => s.name.replace(/\(.*\)/, '').replace(/[\d\s]+$/, '').trim().toLowerCase(), out = [], loud = (t, s) => { const l = sounding(p, t.id, s.t, s.t + s.len).map(h => (h.m.v ?? 1) * (h.c.g ?? 1)).sort((a, b) => a - b); return l.length ? l[Math.floor(l.length * 0.8)] : 0; }, bars = s => Math.round(s.len / p.bar), plays = (t, s) => new Set(sounding(p, t.id, s.t, s.t + s.len - 0.05).map(h => Math.floor(h.t / p.bar + EPS))).size;
  for (const s of sections) { const kin = p.sections.filter(x => x !== s && base(x) === base(s)); if (!kin.length) continue; for (const t of p.tracks) { if (t.mute || t.kind === 'audio') continue; const n = plays(t, s), than = kin.map(k => k.name).join(', '); if (kin.length > 1 && n < bars(s) * 0.65 && kin.every(k => plays(t, k) >= bars(k) * 0.85)) { out.push({ section: s.name, name: t.name, plays: n, of: bars(s), than }); continue; } const own = loud(t, s), others = kin.map(k => loud(t, k)).filter(Boolean); if (!own || !others.length) continue; const db = others.map(o => 20 * Math.log10(own / o)); if (db.every(d => d >= least) || db.every(d => d <= -least)) out.push({ section: s.name, name: t.name, db: db.reduce((m, d) => Math.abs(d) < Math.abs(m) ? d : m), than }); } }
  return out;
}
export const unevenText = u => u.of ? `${u.section}: ${u.name} ${u.plays ? `plays in only ${u.plays} of ${u.of} bars` : 'does not play'}, but nearly all the time in ${u.than}` : `${u.section}: ${u.name} is written ${Math.round(Math.abs(u.db))} dB ${u.db > 0 ? 'louder' : 'softer'} than in ${u.than}`;

/** what is wrong in b that was not in a: short sentences, at most `most`. moved: bars have other numbers now */
export function worries(a, b, { moved = false, most = 8 } = {}) {
  const had = new Set(), pc = n => (Math.round(n) % 12 + 12) % 12; if (!moved) for (const t of a.tracks) if (t.kind === 'notes') for (const h of sounding(a, t.id)) for (let k = Math.floor(h.t / a.bar + EPS); k * a.bar < h.t + h.m.l; k++) had.add(`${k} ${pc(h.n)}`);
  const was = faults(a, !moved), groups = new Map(); for (const [m, f] of faults(b, !moved, h => had.has(`${Math.floor(h.t / b.bar + EPS)} ${pc(h.n)}`))) if (!was.has(m)) { if (!groups.has(f.kind)) groups.set(f.kind, []); groups.get(f.kind).push(f.text); }
  const old = new Set(rubs(a).map(r => `${r.section} ${r.a} ${r.b}`)), out = rubs(b).filter(r => !old.has(`${r.section} ${r.a} ${r.b}`)).slice(0, 3).map(rubText), key = parseKey(b.key), A = index(a), same = a.key === b.key; for (const l of groups.values()) { out.push(...l.slice(0, 3)); if (l.length > 3) out.push(`and ${l.length - 3} more like that`); }
  const reach = a.tracks.filter(t => SUNG.has(t.role) && t.kind === 'notes').map(t => range(a, t.id)).filter(Boolean), top = Math.max(...reach.map(r => r[1])), floor = Math.min(...reach.map(r => r[0]));
  for (const t of b.tracks) {
    if (!SUNG.has(t.role) || t.kind !== 'notes') continue; const o = A.tracks.get(t.id), r = range(b, t.id), q = o && range(a, t.id); if (!r) continue;
    if (same && q) { if (r[1] > Math.max(q[1] + 2, top)) out.push(`${t.name} goes up to ${noteName(r[1], key)}, before it was ${noteName(q[1], key)} at most: hard to sing`); if (r[0] < Math.min(q[0] - 3, floor)) out.push(`${t.name} goes down to ${noteName(r[0], key)}, before it was ${noteName(q[0], key)} at least`); }
    if (!moved && q) { const mute = (p, id) => { let last = null; return sounding(p, id).filter(h => { const again = last !== null && Math.abs(h.t - last) < 0.03; last = h.t; return !again; }); }, B = mute(b, t.id), sungBars = new Set(mute(a, t.id).filter(h => h.m.w).map(h => Math.floor(h.t / a.bar + EPS))), bare = new Map(), old = new Set(mute(a, t.id).map(h => h.t.toFixed(2)));
      for (const h of B) { const k = Math.floor(h.t / b.bar + EPS); if (sungBars.has(k)) { const e = bare.get(k) || [0, 0]; e[h.m.w ? 0 : 1]++; if (!h.m.w && !old.has(h.t.toFixed(2))) e[2] = 1; bare.set(k, e); } } const lost = [...bare].filter(([, e]) => e[1] && (e[2] || !e[0])).map(([k]) => k + 1); if (lost.length) out.push(`${t.name}: notes without a syllable in bar${lost.length > 1 ? 's' : ''} ${lost.slice(0, 6).join(', ')} (put the syllable in brackets behind each note)`); }
  }
  return out.slice(0, most);
}
/** the length, in words, when it changed */
export const length = (a, b) => Math.abs(lengthOf(a) - lengthOf(b)) > EPS ? `The song now has ${Math.round(lengthOf(b) / b.bar)} bars` : '';
