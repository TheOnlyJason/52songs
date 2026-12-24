import { index } from '../model.js';
import { kindOf } from '../rack/groove.js';
import { isCompound } from '../theory.js';
import { colorOf } from './colors.js';
import { SIGNS, called, checked } from './signs.js';
import { nameOf } from '../naming.js';
import { chordsOf } from '../brain/harmony.js';
import { SOUND, linesOf as linesIn, sounding, written } from '../score.js';

const EPS = 1e-6, W = 1080, H = 1920, CARD = 9, clean = w => String(w || '').replace(/[-~]+$/, '').replace(/\s+/g, ' ').trim();
export const SIZE = [W, H];
export const textOf = s => s.syl.map(x => x.w + (x.join ? '' : ' ')).join('').trim();
/** what is heard: muted instruments are not, nor are the others while one plays solo */
export const heard = p => { const solo = p.tracks.some(t => t.solo); return t => !t.mute && (!solo || Boolean(t.solo)); };
const SINGS = ['vocal', 'backing'];
/** the recorded voice that is heard in this stretch */
export function share(p, from, to) { const on = heard(p), { lanes } = index(p); let most = 0; for (const t of p.tracks) if (t.kind === 'audio' && t.role === 'vocal' && on(t)) most = Math.max(most, (lanes.get(t.id) || []).reduce((n, c) => n + (c.mute ? 0 : Math.max(Math.min(c.t + c.len, to) - Math.max(c.t, from), 0)), 0)); return most / (to - from); }
export const recordedIn = (p, from, to) => { const on = heard(p), { lanes } = index(p); return p.tracks.find(t => t.kind === 'audio' && t.role === 'vocal' && on(t) && (lanes.get(t.id) || []).some(c => !c.mute && c.t < to - EPS && c.t + c.len > from + EPS)) || null; };
/** everybody who sings, recorded or not; without them, the tune is the voice */
export const singers = (p, lead) => { const l = p.tracks.filter(t => SINGS.includes(t.role)).map(t => t.id); if (!lead || l.includes(lead.id)) return new Set(l); const pats = p.patterns.filter(q => q.track === lead.id); return new Set(pats.some(q => q.notes.some(n => n.w)) ? [...l, lead.id] : recordedIn(p, 0, Infinity) ? l : [lead.id]); };
/** the notes that have the tune in this stretch: those with most words, else a lead. Whoever has sung over the guide has muted it, but its words are still theirs */
export function voiceOf(p, from, to) {
  const { lanes, pats } = index(p), sangOver = recordedIn(p, from, to), words = t => { let n = 0; for (const c of lanes.get(t.id) || []) if ((!c.mute || sangOver) && c.t < to - EPS && c.t + c.len > from + EPS) n += pats.get(c.p).notes.filter(m => m.w && m.w !== '~').length; return n; }, on = heard(p), own = p.tracks.filter(t => t.kind === 'notes' && on(t)), guides = sangOver ? p.tracks.filter(t => t.kind === 'notes' && ['vocal', 'lead'].includes(t.role)) : [];
  const sung = [...new Set([...guides, ...own])].map(t => [words(t) * (guides.includes(t) ? 9 : t.role === 'vocal' ? 3 : 1), t]).filter(x => x[0]).sort((a, b) => b[0] - a[0])[0]; return sung?.[1] || ['vocal', 'lead', 'keys', 'chords'].map(r => own.find(t => t.role === r && tuneOn(p, t.id, from, to - EPS).length)).find(Boolean) || null;
}
const phraseBars = p => p.bar * 60 / p.bpm > 2.6 ? 1 : 2;
const open_ = new WeakMap();
/** where somebody has sung over the guide its blocks are silent, but what stands on them is what is sung: the song with this instrument's blocks open */
function guide(p, id, from, to) { if (!recordedIn(p, from, to)) return p; const own = open_.get(p) || open_.set(p, new Map()).get(p); if (!own.has(id)) { const { pats } = index(p); own.set(id, { ...p, clips: p.clips.map(c => c.mute && pats.get(c.p).track === id ? { ...c, mute: false } : c) }); } return own.get(id); }
export const tuneOn = (p, id, from, to) => sounding(guide(p, id, from, to), id, from, to);
/** what is sung, in lines: [{syl: [{t, l, n, w, join}], c}]; join: the word goes on in the next syllable */
export function phrases(p, from, to, id) {
  return linesIn(p, from, to, { track: id }).map(l => { const syl = l.syl.filter(s => s.w && s.t >= from - EPS && s.t < to - EPS).map(({ t, l, n, w, join }) => ({ t, l, n, w, join })); hyphens(syl); return { c: l.c, syl, ...(l.title ? { title: true } : {}) }; }).filter(l => l.syl.length);
}
function hyphens(syl) { for (let a = 0, z; a < syl.length; a = z) { z = a + 1; while (z < syl.length && syl[z - 1].join) z++; const word = syl.slice(a, z), text = written(word.map(s => s.w)); word.forEach((s, i) => { s.w = text[i]; }); } }
/** a line with more than eight syllables is two pictures: cut where the singer breathes, holds a note or makes a comma, near the middle */
function cards(l) {
  const n = l.syl.length; if (n < CARD) return [l]; let best = null;
  for (let k = 3; k <= n - 3; k++) { const a = l.syl[k - 1], b = l.syl[k]; if (a.join) continue; const good = Math.min(Math.max(b.t - a.t - a.l, 0), 1) * 2 + Math.min(a.l, 2) + (/[,.!?;:]$/.test(a.w) ? 1.5 : 0) - (SMALL.test(a.w) ? 0.8 : 0) - Math.abs(k - n / 2) / n * 2; if (!best || good > best.good) best = { good, k }; }
  return best ? [...cards({ ...l, syl: l.syl.slice(0, best.k) }), ...cards({ ...l, syl: l.syl.slice(best.k) })] : [l];
}
export function linesOf(p, from, to, id) {
  const end = l => Math.max(...l.syl.map(s => s.t + s.l)), own = phrases(p, from, to, id), on = heard(p), said = own.map(l => [l.syl[0].t, end(l)]);
  // where the lead is silent, what the others shout is the news
  const others = p.tracks.filter(t => t.kind === 'notes' && t.id !== id && on(t) && SINGS.includes(t.role)).flatMap(t => phrases(p, from, to, t.id).map(l => ({ ...l, color: t.color }))).sort((a, b) => a.syl[0].t - b.syl[0].t).filter(l => { const a = l.syl[0].t, b = end(l); if (said.some(([x, y]) => a < y - 0.2 && b > x + 0.2)) return false; said.push([a, b]); return true; });
  const list = [...own, ...others].sort((a, b) => a.syl[0].t - b.syl[0].t).flatMap(l => { const whole = textOf(l); return cards(l).map(c => ({ ...c, whole })); }).map(({ syl, color, whole, title }) => ({ syl, whole, ...(title ? { title } : {}), from: syl[0].t, to: Math.max(...syl.map(s => s.t + s.l)), ...(color ? { color } : {}) }));
  // a line comes when it is about to be sung and goes when it is over: in between, the picture has the stage to itself
  const s = x => x * p.bpm / 60, said_ = list.some(l => !l.syl.every(x => SOUND.test(x.w.replace(/-$/, '')))) ? list.filter(l => !l.syl.every(x => SOUND.test(x.w.replace(/-$/, '')))) : list;
  said_.forEach((l, i) => { const prev = said_[i - 1]; l.on = i ? Math.min(Math.max(l.from - s(0.3), prev.syl.at(-1).t + s(0.15)), l.from) : l.from - from < s(2) ? from : l.from - s(0.3); }); said_.forEach((l, i) => { l.off = Math.min(l.to + s(0.6), said_[i + 1]?.on ?? to, to); }); return said_;
}
const SMALL = /^(a|an|the|of|to|in|on|at|and|or|but|with|for|from|by|my|your|its|it|is|was|were|be|as|so|if|that|this|i)$/i, plain = w => w.map(s => s.w).join('').replace(/[^\p{L}']/gu, '');
/**
 * Syllables -> words -> at most three rows that fill the width. Letters as large as they can be come first, then a break where the singer breathes or at a comma,
 * and no row that holds only words nobody would shout ("with a").
 */
export function rowsOf(line, measure, { width, gap, most = 3, high = 400, tall = 900 }) {
  const words = []; for (const s of line.syl) { const w = words.at(-1); if (w && w.at(-1).join) w.push(s); else words.push([s]); }
  const unit = w => w.reduce((a, s) => a + measure(s.w), 0), size = r => (width - r.length * gap * 2 - (r.length - 1) * gap) / r.reduce((a, w) => a + unit(w), 0), n = words.length; let top = null;
  const rate = rows => {
    const pack = rows.map(r => Math.min(size(r), high)); if (Math.min(...pack) < 20) return; const scale = Math.min(1, tall / pack.reduce((a, s) => a + s * 1.32, 0)); let good = Math.min(...pack) * scale + pack.reduce((a, s) => a + s, 0) / pack.length * scale * 0.2;
    rows.forEach((r, i) => { const a = r.at(-1).at(-1), b = rows[i + 1]?.[0][0]; if (r.every(w => SMALL.test(plain(w)))) good -= 110; if (!b) return; if (/[,.!?;:]$/.test(a.w)) good += 60; if (SMALL.test(plain(r.at(-1)))) good -= 25; good += Math.min(Math.max(b.t - a.t - a.l, 0), 1) * 30 + Math.min(a.l, 1.5) * 10; });
    if (!top || good > top.good) top = { good, rows, pack: pack.map(s => s * scale) };
  };
  const tries = (from, rows) => { if (from === n) return rate(rows); if (rows.length < most) for (let k = rows.length === most - 1 ? n : from + 1; k <= n; k++) tries(k, [...rows, words.slice(from, k)]); };
  tries(0, []); return top ? top.rows.map((words, i) => ({ size: top.pack[i], words })) : [];
}

const DRUMS = ['kick', 'snare', 'clap', 'hat', 'open', 'perc', 'tom', 'crash'], PLACE = { bass: 0, chords: 1, pad: 2, keys: 3, lead: 4, backing: 5, vocal: 6 }, THICK = { bass: 2, chords: 3 };
/** every sounding note as a light on a wall with a column for every eighth of the bar, and a band of rows for every instrument: {cols, rows, per: columns per beat, bands, lights: [{t, l, end, v, band, row, rows, col, color, kind, alone}]} */
export function wallOf(p, len, lead) {
  const per = isCompound(p) ? 3 : 2, cols = Math.max(Math.round(p.bar * per), 4), high = Math.round(H / (W / cols)), on = p.tracks.filter(heard(p)), hits = new Map(on.map(t => [t.id, sounding(p, t.id, 0, len - EPS)])), drums = on.filter(t => t.kind === 'drums'), tuned = on.filter(t => t.kind !== 'drums' && t.id !== lead && hits.get(t.id).length).sort((a, b) => (PLACE[a.role] ?? 3) - (PLACE[b.role] ?? 3)), bands = [], lights = [];
  const put = (t, h, band, more) => lights.push({ t: h.t, v: h.m.v ?? 1, band, color: t.color, ...more });
  for (const t of drums) { const kinds = new Set(hits.get(t.id).map(h => kindOf(t.rows[h.row]))); for (const kind of [...DRUMS, ...kinds]) if (kinds.has(kind) && !bands.some(b => b.key === kind)) bands.push({ key: kind, color: t.color, n: 1 }); }
  for (const t of tuned) bands.push({ key: t.id, name: t.name.toLowerCase(), color: t.color, n: THICK[t.role] || 2 });
  // rows that are left over go to the bands from the top down, so that the wall is full
  if (bands.length) for (let k = high - bands.reduce((a, b) => a + b.n, 0), i = 0; k > 0; k--, i++) bands[bands.length - 1 - i % bands.length].n++; let row = 0; for (const b of bands) { b.row = row; row += b.n; } const of = new Map(bands.map(b => [b.key, b]));
  for (const t of drums) for (const h of hits.get(t.id)) { const kind = kindOf(t.rows[h.row]), b = of.get(kind); put(t, h, bands.indexOf(b), { l: Math.min(h.m.l, 0.5), row: b.row, rows: b.n, kind, drum: true }); }
  for (const t of tuned) { const l = hits.get(t.id), b = of.get(t.id), lo = Math.min(...l.map(h => h.n)), hi = Math.max(...l.map(h => h.n)); for (const h of l) put(t, h, bands.indexOf(b), { l: h.m.l, row: b.row + Math.min(Math.floor((h.n - lo) / (hi - lo + 1) * b.n), b.n - 1), rows: 1, kind: t.role, n: h.n, id: t.id }); }
  for (const h of lights) { h.col = ((Math.round(h.t * per) % cols) + cols) % cols; h.end = h.t + h.l; } lights.sort((a, b) => a.t - b.t);
  // what plays alone gets more of the wall
  let first = 0; for (const h of lights) { while (lights[first].t < h.t - 8) first++; const near = new Set(); for (let k = first; k < lights.length && lights[k].t < h.t + 0.6; k++) if (lights[k].end > h.t - 0.6) near.add(lights[k].band); h.alone = near.size <= 1 ? 1 : near.size === 2 ? 0.45 : 0; } return { cols, rows: high, per, bands, lights };
}
/** a hook without words: its tune, two bars at a time */
export function tuneOf(p, len, id) {
  const step = p.bar * phraseBars(p), hits = id ? tuneOn(p, id, 0, len - EPS) : [], out = []; for (let b = 0; b < len - EPS; b += step) { const notes = hits.filter(h => h.t >= b - EPS && h.t < b + step - EPS).map(h => ({ t: h.t, l: Math.min(h.m.l, len - h.t), n: h.n })); if (notes.length) out.push({ from: b, to: Math.min(b + step, len), notes }); } return out;
}
function chordsIn(p, len) { const out = []; for (const c of chordsOf(p)) { if (c.at > len - EPS || !c.name) continue; const last = out.at(-1); if (last?.name === c.name) continue; if (last && c.at - last.t < 1 - EPS) out.pop(); out.push({ t: Math.max(c.at, 0), name: c.name }); } for (const c of out) c.name = c.name.replace(/^([A-G][b#]?)5$/, '$1'); return out; }
/** the sign that stands in a clip of this song: what the person chose ({use: 'disc' | the name of a sign | number of a drawing, own: [drawings]} in project.brain.sign), else what the words call up, else null */
export function signOf(p, lines = []) { const s = p.brain?.sign; if (s?.use === 'disc') return null; const own = Number.isInteger(s?.use) ? checked(s.own?.[s.use]) : null; if (own) return own; const said = [...new Set(lines.filter(l => !l.blank).map(textOf))]; return SIGNS.find(x => x.id === s?.use) || called(nameOf(p) || '', said); }
export const LOOKS = [{ id: 'line', name: 'One line' }, { id: 'lights', name: 'Lights' }, { id: 'dots', name: 'Dots' }, { id: 'falls', name: 'Falling notes' }, { id: 'poster', name: 'Poster' }];
/** on a film a look is only how the words are written; the others are pictures of their own */
export const FILMED = { line: 'strip', lights: 'edge' };
export const lookFor = () => 'line';

/** all that is seen in a clip, as plain data: times in beats from its start. clip: what a kind in stretch.js gives */
export function sceneOf(clip, { say = '', look, title = '', me = '', film = null } = {}) {
  const { p, len, names, turnAt } = clip, lead = voiceOf(p, 0, len), lines = lead ? linesOf(p, 0, len, lead.id) : [], worded = lines.length > 0, tune = tuneOf(p, len, lead?.id), bars = Math.round(len / p.bar);
  if (turnAt) { const early = lines.filter(l => l.from < turnAt - EPS); lines.length = 0; lines.push(...early); early.forEach(l => { l.off = Math.min(l.off, turnAt); }); if (lines.length) { const last = lines.at(-1); last.off = Math.max(turnAt - (clip.up || 0), last.syl.at(-1).t + 0.4); const again = early.map(l => ({ ...l, blank: true, syl: l.syl.map(s => ({ ...s, t: s.t + turnAt })), from: l.from + turnAt, to: l.to + turnAt, on: l.on + turnAt, off: Math.min(l.off + turnAt, len) })); again[0].on = Math.min(last.off, turnAt); lines.push(...again); } }
  let flip = clip.hookAt ?? turnAt ?? (bars > 3 ? Math.round(bars / 2) * p.bar : 0); const over = !turnAt && lines.find(l => l.on < flip - EPS && l.off > flip + EPS); if (over && over.on > EPS) flip = over.on;   // a line has one colour from its first word to its last
  if (clip.taste) for (const l of lines) if (l.from < clip.taste - EPS) l.off = Math.min(l.off, clip.taste); else l.on = Math.max(l.on, clip.taste);
  const near = (t, l) => { const at = lines.map(k => k.on).filter(x => x > EPS); return at.length ? at.reduce((a, b) => Math.abs(b - t) < Math.abs(a - t) ? b : a) : Math.round(t / p.bar) * p.bar; }, thirds = clip.hookAt !== undefined ? [clip.taste || 0, flip, near(flip + (len - flip) / 2)] : turnAt ? [turnAt] : bars > 3 ? [near(len / 3), near(len * 2 / 3)] : [], flips = [...new Set(thirds)].filter(t => t > EPS && t < len - EPS && !lines.some(l => l.on < t - EPS && l.off > t + EPS)).sort((a, b) => a - b);
  // what is still held when the clip ends is lit in full a moment before
  const over_ = len - 0.35 * p.bpm / 60; for (const l of lines) for (const x of l.syl) if (x.t + x.l > over_) x.l = Math.max(over_ - x.t, 0.1); const style = film ? 'film' : LOOKS.some(l => l.id === look) ? look : lookFor(); if (film) film = { ...film, words: FILMED[look] || 'strip' }; return { main: colorOf(p.key, p.bpm), sign: signOf(p, lines), flips, dark: clip.hookAt !== undefined && !clip.taste, taste: clip.taste || 0, me: me.trim(), chords: worded ? [] : chordsIn(p, len), len, bar: p.bar, spb: 60 / p.bpm, look: style, say: say.trim(), title, sung: Boolean(recordedIn(p, 0, len)), ink: lead?.color || '#f2b134', lines, tune: film || worded && !['falls', 'line'].includes(style) ? [] : turnAt ? tune.concat(tune.filter(f => f.from < turnAt - EPS).map(f => ({ ...f, blank: true, from: f.from + turnAt, to: f.to + turnAt, notes: f.notes.map(n => ({ ...n, t: n.t + turnAt })) }))) : tune, names, wall: wallOf(p, len, lead?.id), colors: [...new Set(p.tracks.filter(t => !t.mute).map(t => t.color))], flip, turnAt, film, facts: turnAt ? `${worded ? 'sing it yourself' : 'put your words on it'}: ${p.key}, ${Math.round(p.bpm)} BPM` : '' };
}
