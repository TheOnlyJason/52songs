// The notes of a song as text, for Claude to read and to write. One line per bar, positions and lengths in counts:
//
//   35: 1 E4 1 (day), 2 G#4 .5 (one,), 2.5 F#4 .5 80%        position, pitch, length, level if not usual, sung syllable
//   36-38,41: 1 E3+B3+E4 .5, 1.5 E3+B3+E4 .5                 a chord; bars with the same notes share a line
//   35-36: Kick x--- x--- x--- x--- / Snare ---- X--- ---- X---      drums: one sign per step, X loud, x usual, o soft
//   35: 1 E2 2 [E2@0 E2@1.5 G2@2]                                    the pitch line of a note (bend.js): pitch@counts after the start of the note, it slides smoothly
//                                                                    from one to the next. G2@2:straight, :late or :early, G2+.3 for 0.3 semitones above G2;
//                                                                    ~.4@1x5.5+.5 in the same brackets is vibrato: .4 semitones, from count 1 after the start,
//                                                                    5.5 times a second, growing for half a count. [] takes a line away
//   37: Tick at 1X 2.1 3.32o                                          hits beside the grid: their positions, X and o as above
//
// A bar has as many counts as people count in it: 4 quarter notes in 4/4, 6 eighths in 6/8. The first is 1. Pitches are what
// sounds, the shifts of the block and the track included. Pure functions.
import { index, rowOf, round } from './model.js';
import { tidy, valid } from './bend.js';
import { isCompound, noteName, parseKey } from './theory.js';

const EPS = 1e-4, NEAR = 0.03;   // beats: two notes this close start together
/** beats per count */
export const unit = p => isCompound(p) ? 1 / 3 : 1;
export const counts = p => Math.round(p.bar / unit(p));
/** a number as it is written: at most two decimals, no zero in front */
export const short = x => String(Math.round(x * 100) / 100).replace(/^(-?)0\./, '$1.');
/** 1.33 was meant as 1 1/3: the simplest fraction within what two decimals can tell */
export const exact = x => { for (const d of [1, 2, 3, 4, 6, 8, 12, 16, 24, 32]) { const r = Math.round(x * d) / d; if (Math.abs(r - x) < 0.0061) return r; } return x; };
/**
 * How far the notes of a track sound beyond the next one (beats; below 0: they stop before it), where most of them do it alike: a sung line in which every
 * note overlaps the next a little. Lengths are written without it, so that a note that lasts until the next one says so, and new notes are joined like the others.
 */
const tails = new WeakMap();
export function tail(p, id) {
  const known = tails.get(p) || tails.set(p, new Map()).get(p); if (known.has(id)) return known.get(id); const over = []; let all = 0;
  for (const q of p.patterns) if (q.track === id) { const at = [...new Set(q.notes.map(m => m.t))].sort((a, b) => a - b); for (const m of q.notes) { all++; const next = at.find(t => t > m.t + NEAR); if (next !== undefined && Math.abs(m.l - next + m.t) <= 0.26) over.push(m.l - next + m.t); } }
  const mid = over.sort((a, b) => a - b)[over.length >> 1], d = over.filter(x => Math.abs(x - mid) < 0.025).length >= all * 0.6 && all ? round(mid) : 0; known.set(id, d); return d;
}
/** a length as it is meant, in counts: .52 beats is half a count that overlaps the next note a little */
export const len = (p, l, over = 0) => { const c = (l - over) / unit(p), q = Math.round(c * 4) / 4; return short(q > 0 && Math.abs(q - c) <= (q < 2 ? 0.06 : 0.13) ? q : Math.max(c, 0.05)); };

/** every note that the timeline plays on a track from beat `from` to beat `to`: [{t, n, row, m: the note, c: its block, q: its loop, k: which round of the loop}] */
export function sounding(p, id, from = 0, to = Infinity) {
  // A recording is one long note, and its block nearly always begins inside it: after the count-in, where it was trimmed, or where it was cut in two.
  const x = index(p), track = x.tracks.get(id), drums = track.kind === 'drums', out = [];
  for (const c of x.lanes.get(id) || []) {
    if (c.mute || c.t >= to - EPS || c.t + c.len <= from + EPS) continue; const q = x.pats.get(c.p), off = c.off || 0, up = (c.tr || 0) + (track.tr || 0);
    for (let k = Math.floor(off / q.len + EPS); k * q.len - off < c.len - EPS; k++) for (const m of q.notes) {
      const start = k * q.len - off + m.t, late = track.kind === 'audio' && start < -EPS && start + m.l > EPS, rel = late ? 0 : start, t = round(c.t + rel); if (m.t > q.len - EPS || rel < -EPS || rel > c.len - EPS || t < from - EPS || t > to - EPS) continue;
      out.push({ t, n: m.n + up, row: drums ? rowOf(track, m) : undefined, m: late ? { ...m, l: round(m.l + start) } : m, c, q, k });
    }
  }
  return out.sort((a, b) => a.t - b.t || a.n - b.n);
}

/** the song that says how loud "usual" is for each version made of it: signs keep their meaning while a change is under way (ops.js, apply) */
const measures = new WeakMap(); export const likeIn = (p, of) => { const o = measures.get(of) || of; if (o !== p) measures.set(p, o); return p; };
/** how loud the hits of a drum row usually are */
export function usual(p, id) {
  const from = measures.get(p), old = from && index(from).tracks.get(id)?.kind === 'drums' ? usual(from, id) : null, own = usually(p, id); return (r, none = 1) => old?.(r, null) ?? own(r, none);
}
function usually(p, id) {
  const track = index(p).tracks.get(id), rows = new Map(); for (const q of p.patterns) if (q.track === id) for (const m of q.notes) { const r = rowOf(track, m); if (!rows.has(r)) rows.set(r, []); rows.get(r).push(m.v ?? 1); }
  return (r, none = 1) => { const l = rows.get(r); return l ? [...l].sort((a, b) => a - b)[l.length >> 1] : none; };
}
const sign = (v, normal) => v >= normal * 1.18 ? 'X' : v <= normal * 0.72 ? 'o' : 'x';
/** what a sign stands for, against the usual level of its row */
export const LOUD = { X: 1.3, x: 1, o: 0.55 };

const WAY = { straight: 0, late: 4, early: -4 }, wayName = c => Object.keys(WAY).find(k => WAY[k] === c) ?? short(c);
/** the pitch line of a note that sounds at pitch n, as text */
export function lineText(p, s, n, key = parseKey(p.key)) {
  const u = unit(p), pts = (s.p || []).map(([t, up, c]) => { const x = n + up, r = Math.round(x), d = short(x - r); return `${noteName(r, key)}${d === '0' || d === '-0' ? '' : `${d[0] === '-' ? '' : '+'}${d}`}@${short(t / u)}${c === undefined ? '' : `:${wayName(c)}`}`; }), v = s.v;
  return `[${[...pts, ...(v ? [`~${short(v[1])}@${short(v[0] / u)}x${short(v[2])}${v[3] ? `+${short(v[3] / u)}` : ''}`] : [])].join(' ')}]`;
}
/** the other way round; null: none ('[]'); a string: what is wrong with it */
export function readLine(p, text, n) {
  const u = unit(p), out = {}; for (const w of text.replace(/^\[|\]$/g, '').split(/[\s,]+/).filter(Boolean)) {
    const v = /^~(\d*\.?\d+)(?:@(\d*\.?\d+))?(?:x(\d*\.?\d+))?(?:\+(\d*\.?\d+))?$/.exec(w); if (v) { out.v = [exact(+(v[2] || 0)) * u, +v[1], +(v[3] || 5.5), exact(+(v[4] || 0)) * u]; continue; }
    const m = /^([A-Ga-g][#♯b♭x]*-?\d)([+-]\d*\.?\d+)?@(\d*\.?\d+)(?::(smooth|straight|late|early|-?\d*\.?\d+))?$/.exec(w), x = m && pitch(m[1]); if (!m || x === null) return `"${w}" in the pitch line is not pitch@count, as in [E2@0 G2@1.5]`;
    (out.p ||= []).push([exact(+m[3]) * u, x + +(m[2] || 0) - n, ...(m[4] && m[4] !== 'smooth' ? [WAY[m[4]] ?? +m[4]] : [])]);
  }
  if (out.p) out.p.sort((a, b) => a[0] - b[0]); return out.p || out.v ? out : null;
}

const steps = p => isCompound(p) ? [2, 4, 1] : [4, 3, 8, 6];   // per count: 16ths, then triplets, then finer
function drumBar(p, track, hits, normal, start) {
  const u = unit(p), n = counts(p), rows = new Map(); for (const h of hits) { if (!rows.has(h.row)) rows.set(h.row, []); rows.get(h.row).push(h); }
  return [...rows].sort((a, b) => a[0] - b[0]).map(([r, l]) => {
    const at = l.map(h => (h.t - start) / u), per = steps(p).find(s => at.every(c => Math.abs(c * s - Math.round(c * s)) < 0.02 * s && Math.round(c * s) < n * s)); if (!per) return `${track.rows[r]} at ${at.map((c, i) => `${short(c + 1)}${sign(l[i].m.v ?? 1, normal(r)).replace('x', '')}`).join(' ')}`;
    const row = Array(n * per).fill('-'); l.forEach((h, i) => { const k = Math.round(at[i] * per), s = sign(h.m.v ?? 1, normal(r)); if ('-oxX'.indexOf(s) > '-oxX'.indexOf(row[k])) row[k] = s; }); return `${track.rows[r]} ${group(row.join(''), per / u)}`;
  }).join(' / ');
}
const group = (s, n) => s.match(new RegExp(`.{1,${Math.round(n)}}`, 'g')).join(' ');
/** a level that is worth telling, or nothing */
export const level = m => { const v = m.v ?? 1; return Math.abs(v - 1) > 0.15 ? `${Math.round(v * 100)}%` : ''; };
export function noteBar(p, notes, key, start, over) {
  const u = unit(p), out = []; for (const h of notes) {
    const l = len(p, h.m.l, over), v = level(h.m), e = out.at(-1), s = h.m.s && lineText(p, h.m.s, h.n, key);
    if (e && Math.abs(e.t - h.t) < NEAR && e.l === l && e.v === v && !s && !e.s && !(e.w && h.m.w)) { e.n.push(noteName(h.n, key)); e.w ||= h.m.w; } else out.push({ t: h.t, n: [noteName(h.n, key)], l, v, w: h.m.w, s });
  }
  return out.map(e => `${short((e.t - start) / u + 1)} ${e.n.join('+')} ${e.l}${e.v && ` ${e.v}`}${e.s ? ` ${e.s}` : ''}${e.w ? ` (${e.w})` : ''}`).join(', ');
}
/** 35, 36, 37, 41 -> '35-37,41' */
export function barList(l) { const out = []; for (const b of l) { const r = out.at(-1); if (r && r[1] === b - 1) r[1] = b; else out.push([b, b]); } return out.map(([a, b]) => a === b ? `${a}` : `${a}-${b}`).join(','); }

/** the notes of a track in these stretches [[from, to], ...] (beats), as lines; bars in which nothing starts are left out */
export function toText(p, id, spans) {
  const track = index(p).tracks.get(id), drums = track.kind === 'drums', key = parseKey(p.key), normal = drums && usual(p, id), over = drums ? 0 : tail(p, id), lines = new Map(), done = new Set();
  for (const [from, to] of spans) {
    const bars = new Map(); for (const h of sounding(p, id, from, to)) { const b = Math.floor(h.t / p.bar + EPS); if (!bars.has(b)) bars.set(b, []); bars.get(b).push(h); }
    for (const [b, l] of bars) { if (done.has(b)) continue; done.add(b); const s = drums ? drumBar(p, track, l, normal, b * p.bar) : noteBar(p, l, key, b * p.bar, over); if (!lines.has(s)) lines.set(s, []); lines.get(s).push(b + 1); }
  }
  return [...lines].map(([s, l]) => `${barList(l.sort((a, b) => a - b))}: ${s}`);
}

// ---------------------------------------------------------------- reading what Claude wrote
const PITCH = /^([A-Ga-g])([#♯b♭x]*)(-?\d)$/, PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** 'Bb3' -> 58, or null */
export function pitch(s) { const m = PITCH.exec(s.trim()); if (!m) return null; let n = PC[m[1].toUpperCase()] + 12 * (+m[3] + 1); for (const c of m[2]) n += c === 'x' ? 2 : /[#♯]/.test(c) ? 1 : -1; return n; }
const plain = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '');
const OTHER = { hh: 'closedhat', hihat: 'closedhat', hat: 'closedhat', ch: 'closedhat', oh: 'openhat', openhihat: 'openhat', closedhihat: 'closedhat', bd: 'kick', bassdrum: 'kick', kickdrum: 'kick', sd: 'snare', snaredrum: 'snare' };
/** the drum row that is meant: its name, however it is written, or what it is usually called */
/** a row by its name, another usual name for it, or a whole word of it: "all" is not in "Falling noise". For names that may just as well mean something else */
export function rowSaid(track, name) {
  const w = plain(name), all = track.rows.map(plain); if (all.includes(w) || all.includes(OTHER[w])) return rowNamed(track, name); const one = s => String(s).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(x => x.replace(/(?<=..)s$/, '')), asked = one(name), l = track.rows.flatMap((r, k) => { const have = one(r); return asked.length && asked.every(x => have.includes(x)) ? [k] : []; }); return l.length === 1 ? l[0] : -1;
}
export function rowNamed(track, name) {
  const all = track.rows.map(plain), w = plain(name), i = all.indexOf(w); if (i >= 0) return i; const o = all.indexOf(OTHER[w]); if (o >= 0) return o;
  const part = all.flatMap((r, k) => w && (r.includes(w) || (r.length > 2 && w.includes(r))) ? [k] : []); return part.length === 1 ? part[0] : -1;
}
const value = s => { const m = /^(\d*\.?\d*)(?:\/(\d+))?$/.exec(s); return m && m[1] !== '' && m[1] !== '.' ? exact(+m[1] / (m[2] ? +m[2] : 1)) : NaN; };
/** split at separators that do not stand in brackets */
function pieces(s, sep) { const out = ['']; let deep = 0; for (const c of s) { if (c === '(') deep++; if (c === ')') deep = Math.max(deep - 1, 0); if (!deep && sep.includes(c)) out.push(''); else out[out.length - 1] += c; } return out.map(x => x.trim()).filter(Boolean); }

/**
 * Lines as toText() writes them -> {bars: Map bar number -> notes [{t, n | row, l?, v?, w?, s?}], wrong: [what could not be read, in words]}.
 * t is in beats of the song, l in beats, with the overlap that is usual on the track (tail); v is a level, for drums against the usual one (LOUD). Bars that are named without notes ('36: -') are there with an empty list.
 */
export function fromText(p, id, text) {
  const track = index(p).tracks.get(id), drums = track.kind === 'drums', u = unit(p), n = counts(p), over = drums ? 0 : tail(p, id), bars = new Map(), wrong = [], hidden = [], bad = s => { if (wrong.length < 12) wrong.push(s); };
  const veiled = String(text).replace(/\([^)\n]*\)/g, m => `\u0001${hidden.push(m) - 1}\u0002`), shown = s => s.replace(/\u0001(\d+)\u0002/g, (_, k) => hidden[k]);   // a syllable in brackets may hold anything
  const marks = [...veiled.matchAll(/(^|[\n;|]|,\s)\s*(?:bars?\s*)?(\d+(?:\s*[-–]\s*\d+)?(?:\s*,\s*\d+(?:\s*[-–]\s*\d+)?)*)\s*:/gi)]; if (!marks.length) return { bars, wrong: ['Every line begins with its bar and a colon, for example "35: 1 E4 1, 2 G#4 .5"'] };
  if (veiled.slice(0, marks[0].index).trim()) bad(`"${shown(veiled.slice(0, marks[0].index)).trim().slice(0, 60)}" stands before the first bar number`);
  marks.forEach((m, k) => {
    const body = shown(veiled.slice(m.index + m[0].length, marks[k + 1]?.index)).trim(), list = m[2].split(',').flatMap(r => { const [a, b = a] = r.split(/[-–]/).map(Number); return b >= a && b - a < 400 ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : []; });
    if (!list.length || list.some(b => b < 1 || b > 2000)) return bad(`"${m[2].trim()}" is no bar`); const at = `bar ${barList(list)}`;
    const notes = /^(-+|–|\.|silent|silence|empty|rests?|nothing)?$/i.test(body) ? [] : (drums ? hits : tones)(body, at);
    for (const b of list) bars.set(b, (bars.get(b) || []).concat(notes.map(e => ({ ...e, t: round((b - 1) * p.bar + e.t) }))));
  });
  return { bars, wrong };

  function tones(body, at) {
    const out = []; let ln; for (const s0 of pieces(body.replace(/\[[^\]\n]*\]/g, m => m.replace(/[,;]/g, ' ')), ',;\n')) {
      ln = /\[[^\]]*\]/.exec(s0)?.[0]; const s = ln === undefined ? s0 : s0.replace(ln, ' ').replace(/\s+/g, ' ').trim();
      const w = /\(([^)]*)\)\s*$/.exec(s), v = /(?:^|\s)(\d+)\s*%/.exec(s), [pos, name, l, ...rest] = s.replace(/\([^)]*\)\s*$/, '').replace(/(^|\s)\d+\s*%/, ' ').trim().split(/\s+/).join(' ').replace(/\s*\+\s*/g, '+').split(' ');
      const c = value(pos || ''); if (/^(r|rest|-|–)$/i.test(name || '') || /^(r|rest)$/i.test(pos || '')) continue;
      const ns = (name || '').split('+').map(pitch), long = l === undefined ? null : value(l);
      if (Number.isNaN(c) || !name || ns.includes(null) || Number.isNaN(long) || rest.length) { bad(`${at}: "${s.slice(0, 60)}" is not position, pitch, length, as in 1.5 E4 .5 (word)`); continue; }
      if (c < 1 || c >= n + 1) { bad(`${at}: "${s.slice(0, 60)}" begins at ${short(c)}, but the counts of a bar go from 1 to just under ${n + 1}`); continue; }
      if (ns.some(x => x < 12 || x > 115)) { bad(`${at}: ${name} is out of reach (C0 to G8)`); continue; }
      if (long !== null && !(long > 0 && long <= 400)) { bad(`${at}: "${s.slice(0, 60)}" has no usable length`); continue; }
      const line = ln === undefined ? undefined : readLine(p, ln, ns[0]); if (typeof line === 'string' || (line && !valid(tidy(line, 1e3)))) { bad(`${at}: ${typeof line === 'string' ? line : `the pitch line ${ln.slice(0, 60)} is out of reach`}`); continue; }
      ns.forEach((x, i) => out.push({ ...(line === undefined ? {} : { s: line }), t: (c - 1) * u, n: x, ...(long === null ? {} : { l: long * u }), ...(v ? { v: Math.min(+v[1] / 100, 4) } : {}), ...(w && !i ? { w: w[1].trim() } : {}) }));
    }
    const times = [...new Set(out.map(e => e.t))].sort((a, b) => a - b); for (const e of out) if (e.l === undefined) { const next = times.find(t => t > e.t + EPS); e.l = next === undefined ? u : next - e.t; }   // without a length a note lasts until the next one
    for (const e of out) { e.l = round(Math.max(e.l + over, 0.05)); if (e.s) e.s = tidy(e.s, e.l) ?? null; } return out;
  }
  function hits(body, at) {
    const out = []; for (const s of pieces(body, ',;/\n')) {
      const spots = /^(.*\S)\s+(?:at|@)\s+([\d.\sxXoO]+)$/.exec(s), m = spots || /^(.*?)[\s:=]*([xXoO.|\-_\s]+)$/.exec(s), row = m && m[1] ? rowNamed(track, m[1]) : -1;
      if (row < 0) { bad(`${at}: "${s.slice(0, 60)}" names no row of ${track.name}. The rows are ${track.rows.join(', ')}`); continue; }
      if (spots) { for (const c of spots[2].trim().split(/\s+/)) { const k = /^([\d.]+)([xXoO]?)$/.exec(c), x = k ? value(k[1]) : NaN; if (x >= 1 && x < n + 1) out.push({ t: (x - 1) * u, row, v: LOUD[(k[2] || 'x').replace('O', 'o')] }); else bad(`${at}: ${track.rows[row]} at ${c} is not in the bar`); } continue; }
      const line = m[2].replace(/[\s|]/g, ''), k = line.length; if (!k || (k % n && n % k)) { bad(`${at}: ${track.rows[row]} has ${k} steps. One bar has ${n * (isCompound(p) ? 2 : 4)}`); continue; }
      [...line].forEach((c, i) => { const v = LOUD[c === 'O' ? 'o' : c]; if (v) out.push({ t: i * p.bar / k, row, v }); });
    }
    return out;
  }
}

// ---------------------------------------------------------------- words
/** the sung words of these notes as people write them: 'It's day one, a-gain!' -> syllables joined, hyphens between the parts of a word gone */
export function wordsOf(notes) { let out = ''; for (const h of notes) { const w = (h.m || h).w; if (w && w !== '~') out += w.endsWith('-') && w.length > 1 ? w.slice(0, -1) : `${w} `; } return out.trim(); }
/** 'It's day one, a-gain! lo~ve' -> syllables, one for each note: "It's", 'day', 'one,', 'a-', 'gain!', 'lo', '' (the last goes on singing the one before). Strokes and dashes that stand alone are breaks between lines */
export function syllables(text) {
  return String(text).trim().split(/\s+/).filter(w => /[\p{L}\p{N}~]/u.test(w)).flatMap(word => word.replace(/-(?=[^\s-])/g, '-\u0001').split('\u0001')).flatMap(s => { const held = (s.match(/~/g) || []).length; return [s.replace(/~/g, ''), ...Array(held).fill('')]; });
}

const sung = m => m.w && m.w !== '~', bare = w => String(w || '').replace(/-+$/, '').trim();
/** where lines begin in a row of notes [{t, l, w, br, k}] (beats of a loop): where somebody made them begin (br), or else at rests and about every two bars, as people breathe */
function starts(p, l, len) {
  const two = p.bar * (p.bar * 60 / p.bpm > 2.6 && l.length * p.bar / len > 5.5 ? 1 : 2), out = [0], given = l.some(e => e.br); if (given) { l.forEach((e, k) => { if (k && e.br) out.push(k); }); return out; } if (len <= two * 1.3 || (len <= two * 2.2 && l.length < 15 && l.some(e => e.w))) return out;
  const gap = k => l[k].t - l[k - 1].t - l[k - 1].l, free = k => !/-$/.test(l[k - 1].w || '') && l[k].w !== '~'; for (let at = two; at < len - 0.5; at += two) {
    let best = null; for (let k = out.at(-1) + 1; k < l.length; k++) { const off = l[k].t - at; if (Math.abs(off) > two / 4 + 0.01 || !free(k)) continue; const s = Math.min(l[k].t - l[k - 1].t, 4) + Math.min(Math.max(gap(k), 0), 2) - Math.abs(off) * (off > 0 ? 0.6 : 0.9) + (/[A-Z]/.test(l[k].w?.[0] || '') ? 1 : 0); if (!best || s > best.s) best = { k, s }; } if (best) out.push(best.k);
  }
  return out;
}
const TENS = /^(twen|thir|for|fif|six|seven|eigh|nine)ty$/i, ONES = /^(one|two|three|four|five|six|seven|eight|nine)\b/i;
/** what is hummed or shouted, no words */
export const SOUND = /^(m+|h?mm+|oh+|ooh*|a+h+|whoa|la+|na+|da+|doo+|ha+|hey|yeah|uh|brr+)[,.!?]*$/i;
/** 'fifty' of 'fifty-two' */
export const isTens = (w, next) => TENS.test(w) && ONES.test(next || '');
/** the syllables of one word, with the hyphens that people write: a word that is split for singing and a real hyphen look the same in the notes */
const sounds = parts => parts.every(w => SOUND.test(w) || /^sh(a|oo)\W*$/i.test(w)) && new Set(parts.map(bareSound)).size < parts.length, bareSound = w => w.toLowerCase().replace(/[^a-z]/g, '');   // na-na, oh-la-la; but Dana and nada are words
export const written = parts => parts.map((w, i) => { const next = parts[i + 1]; return next && (sounds(parts) || isTens(parts.slice(0, i + 1).join(''), next)) ? `${w}-` : w; });
// where only a piece of a loop plays, its lines are those of the whole loop: judged by itself, its last notes would pass for a line of their own
function breaths(p, q, row) {
  const whole = []; for (const m of [...q.notes].sort((a, b) => a.t - b.t)) { const e = whole.at(-1); if (e && m.t - e.t < NEAR) { e.l = Math.max(e.l, m.l); if (m.w && !e.w) e.w = m.w; e.br = Math.max(e.br || 0, m.br || 0); } else whole.push({ t: m.t, l: m.l, w: m.w || '', br: m.br }); }
  if (row.length >= whole.length) return starts(p, row, q.len); const begin = starts(p, whole, q.len).map(k => whole[k].t); return [0, ...row.map((_, k) => k).filter(k => k && begin.some(t => Math.abs(t - row[k].t) < NEAR))];
}
const lined = new WeakMap();
/**
 * The sung lines from beat `from` to beat `to`, in time: [{i, track, c: block, q: loop, k: round of the loop, from, to, text, words: [{text, from, to, syl: [indexes]}], syl: [{t, l, n, w, join, i, m, all, held}], notes}].
 * w has no hyphen; join: the word goes on in the next one; l lasts until the last note that holds the syllable ends; all: its notes as sounding() gives them, a chord counts once.
 * title: the line that holds the title of the song (note field br 2), only where there is one.
 * guide: the instrument itself is silent, muted or because a recorded voice sings here in its place.
 * notes: every place of the line where something begins, [{t, l, w, br, all}].
 * track: only this instrument. tune: this instrument's lines without words are there, too, and so are notes without a word (w: '').
 */
export function linesOf(p, from = 0, to = Infinity, { track, tune = false } = {}) {
  const key = `${track || ''} ${tune}`, mine = lined.get(p) || lined.set(p, new Map()).get(p); if (!mine.has(key)) mine.set(key, all(p, track, tune)); return mine.get(key).filter(l => l.from < to - EPS && l.to > from + EPS).map((l, i) => ({ ...l, i }));
}
/**
 * Who has sung over the guide has silenced its blocks, but what stands on them is what they sing: the song with those blocks open, and their ids.
 * A block counts when a recorded voice covers most of it and its own instrument plays nothing else there; another take on the same instrument has words of its own.
 * An instrument that is muted as a whole still has its text: people mute the guide to sing, or to hear the beat.
 */
function awake(p) {
  const x = index(p), words = t => t.role === 'vocal' || (x.lanes.get(t.id) || []).some(c => x.pats.get(c.p).notes.some(sung)), voices = p.tracks.filter(t => t.kind === 'audio' && /^(?:vocal|backing)$/.test(t.role)).flatMap(t => (x.lanes.get(t.id) || []).filter(c => !c.mute)), ids = new Set(), off = new Set(p.tracks.filter(t => t.mute && t.kind === 'notes' && words(t)).map(t => t.id)); if (!voices.length && !off.size) return [p, ids];
  const over = (a, b) => Math.max(Math.min(a.t + a.len, b.t + b.len) - Math.max(a.t, b.t), 0); for (const T of p.tracks) if (T.kind === 'notes') { const lane = x.lanes.get(T.id) || []; for (const c of lane) if (!c.mute && off.has(T.id)) ids.add(c.id); else if ((c.mute || T.mute) && voices.reduce((n, v) => n + over(c, v), 0) > c.len * 0.4 && !(c.mute && !T.mute && lane.some(o => !o.mute && over(o, c) > 0.1))) ids.add(c.id); }
  return [ids.size ? { ...p, clips: p.clips.map(c => c.mute && ids.has(c.id) ? { ...c, mute: false } : c) } : p, ids];
}
function all(song, only, tune) {
  const [p, woken] = awake(song), out = [], x = index(p); for (const T of p.tracks) {
    if (T.kind !== 'notes' || (only ? T.id !== only : T.mute && !(x.lanes.get(T.id) || []).some(c => woken.has(c.id))) || !(x.lanes.get(T.id) || []).length || !(tune || p.patterns.some(q => q.track === T.id && q.notes.some(sung)))) continue; const rounds = new Map();
    for (const h of sounding(p, T.id)) { if (T.mute && !only && !woken.has(h.c.id)) continue; const id = `${h.c.id} ${h.k}`; if (!rounds.has(id)) rounds.set(id, []); const r = rounds.get(id), e = r.at(-1); if (e && h.t - e.t < NEAR) { e.all.push(h); e.l = Math.max(e.l, h.m.l); if (h.m.w && !e.w) e.w = h.m.w; e.br = Math.max(e.br || 0, h.m.br || 0); } else r.push({ t: h.t, l: h.m.l, w: h.m.w || '', br: h.m.br, all: [h] }); }
    for (const row of rounds.values()) {
      const { c, q, k } = row[0].all[0], base = c.t - (c.off || 0) + k * q.len, cuts = breaths(p, q, row.map(e => ({ ...e, t: e.t - base }))); cuts.forEach((a, j) => {
        const notes = row.slice(a, cuts[j + 1]), any = notes.some(e => sung(e)); if (!any && !tune) return; const syl = []; let prev = null; for (const e of notes) {
          const near = prev && e.t <= prev.z + 0.3, held = prev?.w && (e.w === '~' || (!e.w && near)); if (held) { prev.l = round(e.t + e.l - prev.t); prev.z = e.t + e.l; prev.all.push(...e.all); prev.held.push(e.t); continue; } if (!sung(e) && !tune) { prev = null; continue; }
          const high = e.all.reduce((x, h) => h.n > x.n ? h : x); prev = { t: e.t, l: e.l, z: e.t + e.l, n: high.n, w: bare(e.w === '~' ? '' : e.w), join: /[^-]-$/.test(e.w), i: high.m.i, m: high.m, all: [...e.all], held: [] }; syl.push(prev);
        }
        const words = []; syl.forEach((s, i) => { const w = words.at(-1); if (!s.w) return; if (w && syl[i - 1]?.join) { w.to = s.t + s.l; w.syl.push(i); } else words.push({ text: s.w, from: s.t, to: s.t + s.l, syl: [i] }); }); for (const w of words) w.text = written(w.syl.map(i => syl[i].w)).join(''); if (syl.length) out.push({ track: T.id, ...(woken.has(c.id) ? { guide: true } : {}), c, q, k, from: syl[0].t, to: Math.max(...syl.map(s => s.t + s.l)), text: words.map(w => w.text).join(' '), ...(notes[0].br === 2 ? { title: true } : {}), words, syl, notes });
      });
    }
  }
  return out.sort((a, b) => a.from - b.from);
}
