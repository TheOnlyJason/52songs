import { cutAt, index, lengthOf, round, rowOf, splitClips } from '../model.js';
import { runOf } from '../compile.js';
import { facts, kindOf } from '../brain/facts.js';
import { chordsOf } from '../brain/harmony.js';
import { halves } from '../times.js';
import { untouched } from '../rack/print.js';
import { parseKey } from '../theory.js';
import { hearKey, inside } from '../brain/keys.js';
import { counts, unit } from '../score.js';

export const EPS = 1e-4;
export const mod = (a, n) => ((a % n) + n) % n;
const SUNG = new Set(['vocal', 'backing', 'lead']);

function kit(p, track, notes, bars) {
  const name = s => /kick|bass drum|\bbd\b|boom|808/i.test(s) ? 'kick' : /snare|clap|rim|snap|\bsn\b/i.test(s) ? 'snare' : /open|ride/i.test(s) ? 'open' : /crash|splash|cymbal/i.test(s) ? 'crash' : /hat|\bhh\b/i.test(s) ? 'hat' : /tom/i.test(s) ? 'tom' : /shak|tamb|maraca|conga|bongo|cowbell|block|perc|click/i.test(s) ? 'perc' : null;
  const rows = track.rows || ['Hit'], own = rows.map((r, i) => name(rows.length === 1 ? `${r} ${track.name}` : r)), at = i => notes.filter(m => rowOf(track, m) === i);
  rows.forEach((r, i) => { if (own[i]) return; const l = at(i), rate = l.length / bars, first = l.filter(m => mod(m.t, p.bar) < 0.05).length, back = l.filter(m => mod(m.t, p.bar) >= p.bar / 4).length; own[i] = rate && rate <= 2.2 && back > l.length * 0.8 && !own.includes('snare') ? 'snare' : rate && rate <= 5 && first >= bars * 0.6 && !own.includes('kick') ? 'kick' : rate >= 3 && !own.includes('hat') ? 'hat' : 'perc'; });
  const rowsOf = part => own.flatMap((o, i) => o === part ? [i] : []), voice = i => Math.max(track.voices.findIndex(v => (v.row ?? 0) === i), 0);
  return { part: own, rows: rowsOf, has: part => own.includes(part), voice };
}

export const cropped = (e, from, len) => { if (!e?.length) return []; const right = from > EPS ? halves(e, from)[1] : e; return halves(right, len)[0]; };
const cache = new WeakMap();
export function read(p, [from, to]) {
  const known = cache.get(p) || cache.set(p, new Map()).get(p), key = `${from} ${to}`; if (!known.has(key)) known.set(key, reading(p, from, to)); return known.get(key);
}
// The name of the key can be wrong, or left over from another song. The notes are right.
function heardKey(p, tracks) {
  const said = parseKey(p.key), tones = Array(12).fill(0); let sum = 0; for (const t of tracks) for (const m of t.notes) { const l = Math.min(m.l, 4); tones[mod(Math.round(m.n + (t.track.tr || 0)), 12)] += l; sum += l; }
  if (sum < 8) return said; const best = hearKey(tones), fits = k => inside(tones, k); if (!best || fits(said) > 0.97) return said; const name = typeof best === 'string' ? best : best.name || best.key, k = typeof name === 'string' ? parseKey(name) : name; return k?.pcs && fits(k) > fits(said) + 0.03 ? k : said;
}
/** did somebody write or change what this instrument plays? */
export const written = (p, id) => (index(p).lanes.get(id) || []).some(c => !untouched(index(p).pats.get(c.p)));
function reading(p, from, to) {
  const bars = Math.max(Math.round((to - from) / p.bar), 1), end = from + bars * p.bar, tracks = new Map(), chords = chordsOf(p);
  for (const t of p.tracks) tracks.set(t.id, { id: t.id, name: t.name, track: t, mine: t.kind === 'notes' && written(p, t.id), ...material(p, t, from, end) });
  const key = heardKey(p, [...tracks.values()].filter(t => t.track.kind === 'notes' && t.track.role !== 'fx'));
  const all = [...tracks.values()].filter(t => t.notes.length), silent = t => t.track.mute && all.some(k => !k.track.mute); let own = all; const part = t => {
    const { role, kind } = t.track, said = `${t.name} ${role}`, l = t.notes, mean = l.reduce((s, m) => s + m.n, 0) / l.length + (t.track.tr || 0), poly = l.length / new Set(l.map(m => Math.round(m.t * 24))).size;
    if (role === 'fx') return 'fx'; if (kind === 'drums') return role === 'perc' ? 'perc' : 'drums'; if (kind === 'audio') return role === 'drums' || role === 'bass' ? role : SUNG.has(role) ? 'melody' : 'chords';
    if (role === 'backing') return 'backing'; if (role === 'vocal' || role === 'lead') return 'melody'; if (role === 'bass' || (/bass|808|sub/i.test(said) && mean < 55)) return 'bass';
    if (poly < 1.3 && mean < 48) return 'bass'; if (role === 'pad') return 'pad'; if (poly > 1.7) return 'chords'; return /arp|chord|piano|pluck/i.test(said) || role === 'chords' ? 'chords' : 'line';
  };
  for (const t of own) { t.place = p.tracks.indexOf(t.track) / p.tracks.length; t.part = part(t); t.rate = t.notes.length / bars; t.hits = new Set(t.notes.map(m => Math.round(m.t * 24))).size / bars; if (t.track.kind === 'drums') t.kit = kit(p, t.track, t.notes, bars); }
  // somebody who hums or plays a tune on a piano has made the tune, whatever the instrument is called
  if (!own.some(t => ['melody', 'line'].includes(t.part) && !silent(t))) { const sung = facts(p).tracks.filter(f => ['lead', 'vocal'].includes(f.part)).map(f => f.id), T = own.find(t => t.part === 'chords' && t.track.kind === 'notes' && !silent(t) && sung.includes(t.id)); if (T) T.part = 'melody'; }
  const lines = own.filter(t => (t.part === 'melody' || t.part === 'line') && !silent(t)).sort((a, b) => rank(b) - rank(a)); lines.forEach((t, i) => { t.part = !i ? 'melody' : t.part === 'line' && t.rate > 5 ? 'chords' : 'counter'; });
  for (const t of own) if (t.part === 'line') t.part = 'counter'; own = own.filter(t => !silent(t));
  if (!lines.length) { const b = own.filter(t => t.part === 'backing'); if (b.length) b[0].part = 'melody'; }
  const drums = own.filter(t => t.part === 'drums'); if (!drums.length) { const x = own.filter(t => t.part === 'perc').sort((a, b) => b.rate - a.rate)[0]; if (x) x.part = 'drums'; }
  // several instruments with one drum each are one kit to the listener: what one lacks another may have
  const has = what => own.some(t => t.kit?.has(what) && t.part !== 'fx');
  const order = { melody: 0, counter: 1, backing: 2, chords: 3, pad: 4, bass: 5, drums: 6, perc: 7, fx: 8 }; own.sort((a, b) => order[a.part] - order[b.part]);
  return { p, key, from, to: end, bars, bar: p.bar, unit: unit(p), counts: counts(p), compound: unit(p) < 1, tracks, own, has, of: part => own.filter(t => t.part === part),
    chord(beat) { const b = from + mod(beat, bars * p.bar) + 0.01; let a = 0, z = chords.length; while (z - a > 1) { const m = (a + z) >> 1; if (chords[m].at <= b) a = m; else z = m; } const c = chords[a]; return c && c.name ? c : null; } };
}
// of two leads the later one leads: it is what the person added to a beat that was there
const rank = t => (t.track.role === 'vocal' ? 4 : t.track.role === 'lead' ? 3 : 1) + (t.track.role === 'vocal' ? Math.min(t.notes.length / 40, 0.9) : Math.min(t.notes.length / 40, 0.9) * 0.3 + 0.6 * t.place);

function material(p, t, from, end) {
  const lineal = t.kind === 'notes' && SUNG.has(t.role), pats = index(p).pats, all = p.clips.filter(c => !c.mute && pats.get(c.p)?.track === t.id), starts = (c, a) => all.some(k => k.p === c.p && Math.abs(k.t - a) < EPS); let q = { ...p, clips: all };
  const held = c => { const over = c.t + c.len - end, l = pats.get(c.p); return over > EPS && over < p.bar - EPS && c.t < end - EPS && !l.notes.some(m => { const x = mod(m.t - (c.off || 0) - (end - c.t) + EPS, l.len) - EPS; return m.t < l.len - EPS && x > -EPS && x < over - EPS; }); };   // only the last note of a phrase goes on: it may ring to its end
  const upbeat = (c, at) => lineal && c.t < at - EPS && at - c.t < p.bar - EPS && c.t + c.len - at > at - c.t + EPS, lead = new Set(all.filter(c => upbeat(c, from)).map(c => c.id)), away = new Set(all.filter(c => upbeat(c, end)).map(c => c.id));
  [q] = splitClips(q, q.clips.filter(c => !lead.has(c.id)).map(c => c.id), from, (c, d) => `${c.id}~c${round(d)}`); [q] = splitClips(q, q.clips.filter(c => !held(c)).map(c => c.id), end, (c, d) => `${c.id}~c${round(d)}`);
  const pieces = q.clips.filter(c => !away.has(c.id) && c.len > EPS && c.t < end - EPS && (c.t >= from - EPS || lead.has(c.id))).map(c => { const o = index(p).clips.get(c.id) || all.find(k => c.id.startsWith(`${k.id}~c`)), w = o && runOf(t, o), at = w === undefined ? undefined : round(w + c.t - o.t); return { ...c, t: round(c.t - from), ...(at === undefined ? {} : { w: Math.max(at, 0) }) }; });
  const notes = []; for (const c of pieces) {
    const pat = pats.get(c.p), off = c.off || 0, stop = c.t + c.len, inside = Math.abs((off + c.len) / pat.len - Math.round((off + c.len) / pat.len)) * pat.len > 1e-3, goes = inside && pieces.some(k => k.p === c.p && Math.abs(k.t - stop) < EPS && Math.abs(mod((k.off || 0) - off - c.len + 1e-3, pat.len) - 1e-3) < 2e-3);
    for (let k = Math.floor(off / pat.len + EPS); k * pat.len - off < c.len - EPS; k++) for (const m of pat.notes) {
      const rel = k * pat.len - off + m.t, begun = t.kind === 'audio' && rel < 0 && rel + m.l > EPS; if (m.t > pat.len - EPS || (rel < -EPS && !begun) || rel > c.len - EPS) continue; const at = round(c.t + (begun ? 0 : rel)), u = c.bus ? c.bus[m.b || 0] ?? -1 : -1;
      notes.push({ t: at, n: m.n + (c.tr || 0), l: inside && !goes ? Math.min(m.l, Math.max(round(stop - at), 0.05)) : m.l, v: round((m.v ?? 1) * (c.g ?? 1)), x: m.x || 0, u, w: m.w, ...(inside && !goes && m.l > stop - at ? { whole: m.l } : {}), ...(m.h ? { h: m.h } : {}), ...(m.p ? { p: m.p } : {}), ...(m.br ? { br: m.br } : {}), ...(m.sp ? { sp: m.sp } : {}), ...(m.s ? { s: m.s, sl: m.l, sn: m.n + (c.tr || 0) } : {}), ...(c.w === undefined ? {} : { run: round(c.w + rel) }) });
    }
  }
  return { pieces, notes: notes.sort((a, b) => a.t - b.t || a.n - b.n), part: null, rate: 0, kit: null };
}

export function best(p, max = 8) {
  const total = Math.round(lengthOf(p) / p.bar), hook = p.sections.find(s => s.hook) || p.sections.find(s => kindOf(s.name) === 'hook'), s = hook || (total > 2 * max ? p.sections.reduce((a, b) => b.len > a.len ? b : a) : { t: 0, len: total * p.bar }), a = Math.round(s.t / p.bar), n = Math.max(Math.round(s.len / p.bar), 1);
  const load = Array.from({ length: n }, () => new Set()), x = index(p); for (const t of p.tracks) for (const c of x.lanes.get(t.id)) if (!c.mute && t.role !== 'fx') for (const m of x.pats.get(c.p).notes) for (let k = 0; ; k++) { const at = c.t - (c.off || 0) + k * x.pats.get(c.p).len + m.t; if (at >= c.t + c.len - EPS) break; const b = Math.floor(at / p.bar + EPS) - a; if (at >= c.t - EPS && b >= 0 && b < n) load[b].add(t.id); }
  const full = load.map(l => l.size); let first = 0, last = n; while (first < n - 1 && full[first] < Math.max(...full) * 0.5) first++; while (last > first + 1 && !full[last - 1]) last--;
  const len = last - first, take = [max, 4, 2].find(k => k <= len) ?? len, want = len <= max ? (len >= 4 && len % 2 ? (len === max - 1 ? len : len) : len) : take; return { from: (a + first) * p.bar, to: (a + first + want) * p.bar };
}
