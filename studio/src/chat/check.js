import { index, lengthOf } from '../model.js';
import { belongs as inScale, clock, noteName, parseKey } from '../theory.js';
import { chordAt } from '../brain/harmony.js';
import { barList, counts, short, sounding, unit } from '../score.js';

const EPS = 1e-3, SUNG = new Set(['vocal', 'backing']), TUNE = new Set(['vocal', 'backing', 'lead']), UNDER = new Set(['bass', 'chords', 'pad', 'keys']);
const spot = (p, t) => { const b = Math.floor(t / p.bar + 1e-6); return `bar ${b + 1}, count ${short((t - b * p.bar) / unit(p) + 1)}`; };
const strong = (p, t) => { const c = (t % p.bar) / unit(p), half = counts(p) % 3 ? 2 : 3; return Math.abs(c / half - Math.round(c / half)) * half < 0.05; };

const pc = n => (Math.round(n) % 12 + 12) % 12;
/** The key of a place, not the one at the head of the song: a last chorus a semitone higher is in a key of its own. beat -> the pitch classes that belong there */
function scales(p) {
  const key = parseKey(p.key), head = new Set([...Array(12).keys()].filter(n => inScale(n, key))); const own = p.sections.map(s => {
    const len = Array(12).fill(0); for (const t of p.tracks) if (t.kind === 'notes' && !t.mute) for (const h of sounding(p, t.id, s.t, s.t + s.len)) len[pc(h.n)] += Math.min(h.m.l, p.bar); const all = len.reduce((a, b) => a + b, 0); if (!all) return head;
    const share = k => len.reduce((n, l, i) => n + (head.has(pc(i - k)) ? l : 0), 0) / all, best = [...Array(12).keys()].sort((a, b) => share(b) - share(a) || a - b)[0]; return best && share(0) < 0.85 && share(best) >= 0.88 && share(best) > share(0) + 0.1 ? new Set([...head].map(n => pc(n + best))) : head;
  }); return beat => { const i = p.sections.findLastIndex(s => s.t <= beat + EPS); return i < 0 ? head : own[i]; };
}
/** the major seventh of a chord that has one: meant, although it lies a semitone under the root */
const seventh = (p, beat, a, b) => { const [low, high] = a < b ? [a, b] : [b, a], c = chordAt(p, beat + 0.02); return pc(high - low) === 11 && c && c.root === pc(low) && /maj|M/.test(c.kind || '') && (c.full || c.pcs).has(pc(high)); };

function faults(p, placed, fine = () => false) {
  const out = new Map(), key = parseKey(p.key), belongs = scales(p), solo = p.tracks.some(t => t.solo), on = p.tracks.filter(t => t.kind === 'notes' && !t.mute && (!solo || t.solo)), all = new Map(on.map(t => [t.id, sounding(p, t.id)])), under = on.filter(t => UNDER.has(t.role)).flatMap(t => all.get(t.id).filter(h => h.m.l > 0.2).map(h => ({ h, t }))).sort((a, b) => a.h.t - b.h.t), long = Math.max(1, ...under.map(u => u.h.m.l));
  const put = (kind, t, h, more, text) => { const m = [kind, t.id, ((h.n - key.tonic) % 12 + 12) % 12, more, placed ? h.t.toFixed(2) : ''].join(); let k = 0; while (out.has(`${m} ${k}`)) k++; out.set(`${m} ${k}`, { kind, text, t: h.t }); };
  for (const t of on) {
    const l = all.get(t.id), name = h => noteName(h.n, key); let deep = null;
    for (const [k, h] of l.entries()) {
      // a note from outside belongs when somebody else plays it as well, or when it slides into the next one
      const next = l.slice(k + 1, k + 6).find(x => x.t > h.t + 0.03), slides = h.m.l <= 1.01 * unit(p) && next && next.t - h.t <= 1.6 * unit(p) && Math.abs(next.n - h.n) > 0 && Math.abs(next.n - h.n) <= 2 && belongs(next.t).has(pc(next.n)), shared = () => on.some(o => o !== t && all.get(o.id).some(x => pc(x.n) === pc(h.n) && x.t < h.t + Math.max(h.m.l, 0.3) && x.t + x.m.l > h.t));
      const odd = !belongs(h.t).has(pc(h.n)) && !fine(h) && !slides && !shared(), against = odd && UNDER.has(t.role) && h.m.l >= unit(p) && under.find(u => u.t !== t && Math.min(h.t + h.m.l, u.h.t + u.h.m.l) - Math.max(h.t, u.h.t) >= 0.45 * unit(p) && [1, 11].includes(pc(h.n - u.h.n)) && !seventh(p, Math.max(h.t, u.h.t), h.n, u.h.n));
      if (against) put('rub', t, h, against.t.id, `${t.name}, ${spot(p, h.t)}: ${name(h)} rubs against ${name(against.h)} in ${against.t.name}`); else if (odd) put('key', t, h, '', `${t.name}, ${spot(p, h.t)}: ${name(h)} is not in ${p.key}`);
      if (t.role === 'bass') { if (deep && Math.abs(deep.t - h.t) < 0.03 && (h.n - deep.n) % 12) put('bass', t, h, '', `${t.name}, ${spot(p, h.t)}: ${name(deep)} and ${name(h)} at once`); deep = h; }
      if (!TUNE.has(t.role) || h.m.l < 0.45 * unit(p) || !(strong(p, h.t) || h.m.l >= 1)) continue; const end = h.t + Math.min(h.m.l, 1);
      let a = 0, z = under.length; while (a < z) { const m = (a + z) >> 1; if (under[m].h.t < h.t - long) a = m + 1; else z = m; }
      for (let i = a; i < under.length && under[i].h.t < h.t + 0.1; i++) { const { h: u, t: by } = under[i], both = Math.min(end, u.t + u.m.l) - Math.max(h.t, u.t); if (both < Math.min(0.4, h.m.l * 0.7)) continue; const d = ((h.n - u.n) % 12 + 12) % 12; if ((d === 1 || (d === 11 && Math.abs(h.n - u.n) < 11)) && !seventh(p, h.t, h.n, u.n)) { put('rub', t, h, by.id, `${t.name}, ${spot(p, h.t)}: ${name(h)} rubs against ${name(u)} in ${by.name}${Math.floor(u.t / p.bar + EPS) < Math.floor(h.t / p.bar + EPS) ? `, which still sounds from bar ${Math.floor(u.t / p.bar + EPS) + 1}` : ''}`); break; } }
    }
  }
  return out;
}
const range = (p, id) => { const l = sounding(p, id).map(h => h.n); return l.length ? [Math.min(...l), Math.max(...l)] : null; };

// The threshold: a finished song reaches 30 % at most, between fast notes and held ones; one instrument in a wrong key makes 50 to 100 %.
export function rubs(p, sections = p.sections, least = 0.45) {
  const out = [], solo = p.tracks.some(t => t.solo), on = p.tracks.filter(t => t.kind === 'notes' && !t.mute && (!solo || t.solo));
  for (const s of sections) {
    const l = on.map(t => [t, sounding(p, t.id, s.t, s.t + s.len)]).filter(e => e[1].length); for (const [t, a] of l) for (const [u, b] of l) {
      if (t === u || !UNDER.has(u.role) || (UNDER.has(t.role) && p.tracks.indexOf(t) > p.tracks.indexOf(u))) continue; let bad = 0, all = 0; const bars = new Set();
      for (const h of a) { const w = b.filter(x => x.t < h.t + h.m.l * 0.5 && x.t + Math.min(x.m.l, 2) > h.t + h.m.l * 0.3); if (!w.length) continue; all += h.m.l; if (w.some(x => { const d = (Math.round(h.n - x.n) % 12 + 12) % 12; return (d === 1 || d === 11) && !seventh(p, Math.max(h.t, x.t), h.n, x.n); })) { bad += h.m.l; bars.add(Math.floor(h.t / p.bar + EPS) + 1); } }
      if (all > p.bar / 2 && bad / all >= least) out.push({ section: s.name, a: t.name, b: u.name, share: bad / all, bars: barList([...bars].sort((x, y) => x - y)) });
    }
  }
  return out.sort((x, y) => y.share - x.share);
}
export function oddNotes(p, sections) { return [...faults(p, true).values()].filter(f => sections.some(s => f.t >= s.t - EPS && f.t < s.t + s.len - EPS)); }
export const rubText = r => `${r.section}: ${r.a} and ${r.b} are a semitone apart ${Math.round(r.share * 100)} % of the time they play together (bars ${r.bars})`;

// Judged by the louder notes (0.8), so that a soft tail does not make a section soft; silence only against two sisters or more, because two verses often differ on purpose.
export function uneven(p, sections = p.sections, least = 6) {
  const base = s => s.name.replace(/\(.*\)/, '').replace(/[\d\s]+$/, '').trim().toLowerCase(), out = [], loud = (t, s) => { const l = sounding(p, t.id, s.t, s.t + s.len).map(h => (h.m.v ?? 1) * (h.c.g ?? 1)).sort((a, b) => a - b); return l.length ? l[Math.floor(l.length * 0.8)] : 0; }, bars = s => Math.round(s.len / p.bar), plays = (t, s) => new Set(sounding(p, t.id, s.t, s.t + s.len - 0.05).map(h => Math.floor(h.t / p.bar + EPS))).size;
  for (const s of sections) { const kin = p.sections.filter(x => x !== s && base(x) === base(s)); if (!kin.length) continue; for (const t of p.tracks) { if (t.mute || t.kind === 'audio') continue; const n = plays(t, s), than = kin.map(k => k.name).join(', '); if (kin.length > 1 && n < bars(s) * 0.65 && kin.every(k => plays(t, k) >= bars(k) * 0.85)) { out.push({ section: s.name, name: t.name, plays: n, of: bars(s), than }); continue; } const own = loud(t, s), others = kin.map(k => loud(t, k)).filter(Boolean); if (!own || !others.length) continue; const db = others.map(o => 20 * Math.log10(own / o)); if (db.every(d => d >= least) || db.every(d => d <= -least)) out.push({ section: s.name, name: t.name, db: db.reduce((m, d) => Math.abs(d) < Math.abs(m) ? d : m), than }); } }
  return out;
}
export const unevenText = u => u.of ? `${u.section}: ${u.name} ${u.plays ? `plays in only ${u.plays} of ${u.of} bars` : 'does not play'}, but nearly all the time in ${u.than}` : `${u.section}: ${u.name} is written ${Math.round(Math.abs(u.db))} dB ${u.db > 0 ? 'louder' : 'softer'} than in ${u.than}`;

/** Where a section only repeats another stretch, bar for bar: what makes it dull, and what a cut can bring about */
export function repeats(p, sections, least = 0.7) {
  const on = p.tracks.filter(t => t.kind !== 'audio' && !t.mute && t.role !== 'fx'), last = Math.round(lengthOf(p) / p.bar), bar = new Map(on.map(t => { const l = Array.from({ length: last }, () => []); for (const h of sounding(p, t.id)) { const b = Math.floor(h.t / p.bar + EPS); l[b]?.push(`${(h.t - b * p.bar).toFixed(2)} ${h.row ?? h.n}`); } return [t.id, l.map(x => x.sort().join())]; })), out = [];
  for (const s of sections) {
    const from = Math.round(s.t / p.bar), n = Math.round(s.len / p.bar); if (n < 4) continue; let best = null; for (let at = 0; at + n <= last; at++) { if (Math.abs(at - from) < n) continue; const same = on.filter(t => { const l = bar.get(t.id), mine = l.slice(from, from + n); return mine.some(Boolean) && mine.filter((x, i) => x === l[at + i]).length >= n * 0.85; }), plays = on.filter(t => bar.get(t.id).slice(from, from + n).some(Boolean)); if (plays.length && same.length / plays.length >= least && (!best || same.length > best.same.length)) best = { at, same, all: plays.length }; }
    if (best) out.push({ section: s.name, bars: `${from + 1}-${from + n}`, as: `${best.at + 1}-${best.at + n}`, who: best.same.length === best.all ? 'every instrument' : best.same.map(t => t.name).join(', ') });
  } return out;
}
export const repeatText = r => `${r.section} (bars ${r.bars}) plays the same notes as bars ${r.as}: ${r.who}`;
export function gaps(p, sections) {
  const tune = p.tracks.find(t => t.role === 'vocal' && t.kind === 'notes' && !t.mute) || p.tracks.find(t => t.role === 'lead' && t.kind === 'notes' && !t.mute); if (!tune) return []; const rest = p.tracks.filter(t => t.kind === 'notes' && !t.mute && t !== tune), out = [];
  for (const s of sections) { const l = sounding(p, tune.id, s.t, s.t + s.len); if (l.length < 4) continue; const holes = []; for (const [i, h] of l.entries()) { const end = h.t + h.m.l, next = l[i + 1]?.t ?? s.t + s.len; if (next - end < 0.9 * unit(p)) continue; if (!rest.some(t => sounding(p, t.id, end - 0.05, next - 0.05).some(x => x.t >= end - 0.05))) holes.push(spot(p, Math.round(end * 4) / 4)); } if (holes.length) out.push(`${s.name}: ${tune.name} pauses and no other instrument begins a note at ${holes.slice(0, 6).join('; ')}`); } return out;
}
/** two drums that belong together but strike a hair apart: a straight hit written beside a swung one. Only pairs with a new hit, and none like them before: a kit that was loosened, moved or copied has such pairs on purpose */
function stumbles(a, b) {
  const pairs = p => { const out = [], sec = 60 / p.bpm; for (const t of p.tracks) if (t.kind === 'drums' && !t.mute) { const l = sounding(p, t.id); for (let i = 1; i < l.length; i++) { const d = (l[i].t - l[i - 1].t) * sec; if (d > 0.025 && d < 0.045 && l[i].row !== l[i - 1].row) out.push([t, l[i - 1], l[i]]); } } return out; }, kind = ([t, x, y]) => `${t.id} ${x.row} ${y.row} ${(y.t - x.t).toFixed(2)}`;
  const had = new Map(a.tracks.filter(t => t.kind === 'drums').map(t => [t.id, sounding(a, t.id)])), fresh = (t, h) => !had.get(t.id)?.some(x => x.row === h.row && Math.abs(x.t - h.t) < 0.13), known = new Set(pairs(a).map(kind));
  const l = pairs(b).filter(x => !known.has(kind(x)) && (fresh(x[0], x[1]) || fresh(x[0], x[2]))).map(([t, x, y]) => `${t.name}, ${spot(b, x.t)}: ${t.rows[x.row]} strikes just before ${t.rows[y.row]} at count ${short((y.t % b.bar) / unit(b) + 1)}`); return l.length < 3 ? [] : [`${l[0]}, and so in ${l.length} places: hits that belong together stumble. Put the new ones where the swung ones are`];
}
export function worries(a, b, { moved = false, most = 8 } = {}) {
  const had = new Set(), light = new Set(); if (!moved) for (const t of a.tracks) if (t.kind === 'notes') for (const h of sounding(a, t.id)) for (let k = Math.floor(h.t / a.bar + EPS); k * a.bar < h.t + h.m.l; k++) had.add(`${k} ${pc(h.n)}`);
  const was = faults(a, !moved), groups = new Map(); for (const [m, f] of faults(b, !moved, h => had.has(`${Math.floor(h.t / b.bar + EPS)} ${pc(h.n)}`))) if (!was.has(m)) { if (!groups.has(f.kind)) groups.set(f.kind, []); groups.get(f.kind).push(f.text); }
  const old = new Set(rubs(a).map(r => `${r.section} ${r.a} ${r.b}`)), out = rubs(b).filter(r => !old.has(`${r.section} ${r.a} ${r.b}`)).slice(0, 3).map(rubText), key = parseKey(b.key), A = index(a), same = a.key === b.key; for (const [kind, l] of groups) { const say = [...l.slice(0, 3), ...(l.length > 3 ? [`and ${l.length - 3} more like that`] : [])]; out.push(...say); if (kind === 'key') for (const x of say) light.add(x); }
  if (!moved) out.push(...stumbles(a, b)); { const before = new Set(repeats(a, a.sections, 0.95).map(r => r.section)); if (moved) for (const r of repeats(b, b.sections, 0.95)) if (!before.has(r.section)) { out.push(`${repeatText(r)}. Before it did not`); light.add(out.at(-1)); } }
  const reach = a.tracks.filter(t => SUNG.has(t.role) && t.kind === 'notes').map(t => range(a, t.id)).filter(Boolean), top = Math.max(...reach.map(r => r[1])), floor = Math.min(...reach.map(r => r[0]));
  for (const t of b.tracks) {
    if (!SUNG.has(t.role) || t.kind !== 'notes' || (t.role !== 'vocal' && !b.patterns.some(q => q.track === t.id && q.notes.some(n => n.w)))) continue; const o = A.tracks.get(t.id), r = range(b, t.id), q = o && range(a, t.id); if (!r) continue;
    if (same && q) { if (r[1] > Math.max(q[1] + 2, top)) out.push(`${t.name} goes up to ${noteName(r[1], key)}, before it was ${noteName(q[1], key)} at most: hard to sing`); if (r[0] < Math.min(q[0] - 3, floor)) out.push(`${t.name} goes down to ${noteName(r[0], key)}, before it was ${noteName(q[0], key)} at least`); }
    if (!moved && q) { const mute = (p, id) => { let last = null; return sounding(p, id).filter(h => { const again = last !== null && Math.abs(h.t - last) < 0.03; last = h.t; return !again; }); }, B = mute(b, t.id), sungBars = new Set(mute(a, t.id).filter(h => h.m.w).map(h => Math.floor(h.t / a.bar + EPS))), bare = new Map(), old = new Set(mute(a, t.id).map(h => h.t.toFixed(2)));
      for (const h of B) { const k = Math.floor(h.t / b.bar + EPS); if (sungBars.has(k)) { const e = bare.get(k) || [0, 0]; e[h.m.w ? 0 : 1]++; if (!h.m.w && !old.has(h.t.toFixed(2))) e[2] = 1; bare.set(k, e); } } const lost = [...bare].filter(([, e]) => e[1] && (e[2] || !e[0])).map(([k]) => k + 1); if (lost.length) out.push(`${t.name}: notes without a syllable in bar${lost.length > 1 ? 's' : ''} ${lost.slice(0, 6).join(', ')} (put the syllable in brackets behind each note)`); }
  }
  const told = out.slice(0, most); told.heavy = told.filter(x => !light.has(x)); return told;   // a note outside the key is worth a word, not another round; where it rubs, it is a slip
}
export const length = (a, b) => Math.abs(lengthOf(a) - lengthOf(b)) > EPS ? `The song now has ${Math.round(lengthOf(b) / b.bar)} bars, ${clock(lengthOf(b), b)}` : '';
