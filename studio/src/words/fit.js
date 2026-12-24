import { index, setNotes, setPattern } from '../model.js';
import { bent, refit } from '../bend.js';
import { linesOf } from '../score.js';
import { lineOf, renamed, rework } from '../ops.js';
import { isCompound } from '../theory.js';
import { kindAt } from '../brain/facts.js';
import { spoken } from './sound.js';

const EPS = 1e-3, R = x => Math.round(x * 1e4) / 1e4, plain = s => s.toLowerCase().replace(/[’`]/g, "'").replace(/[^\p{L}\p{N}']/gu, '');
export const QUICK = 0.11;   // seconds: a syllable shorter than this cannot be sung clearly
/** how strong a place in the bar is: 1 the first beat ... 0.1 beside every eighth */
export function weight(p, t) { const near = (a, b) => Math.abs(a / b - Math.round(a / b)) * b < 0.04, u = ((t + 0.02) % p.bar + p.bar) % p.bar - 0.02; return near(u, p.bar) ? 1 : near(u, p.bar / 2) && (p.bar === 4 || p.bar === 2) ? 0.8 : near(u, 1) ? 0.6 : near(u, isCompound(p) ? 1 / 3 : 0.5) ? 0.3 : 0.1; }

/** which places of a line are said with weight, da da DUM: the long, high and strong ones, against the others of the same line */
export function beats(p, places) {
  const spb = 60 / p.bpm, top = Math.max(...places.map(e => e.n)), score = places.map((e, i) => { const next = places[i + 1]?.t ?? e.t + e.l; return weight(p, e.t) * 0.5 + Math.min(Math.min(next - e.t, e.l + 0.2) * spb, 1) * 0.7 + (e.n === top ? 0.12 : 0); }), mean = score.reduce((a, b) => a + b, 0) / score.length, least = [...score].sort((a, b) => b - a)[Math.min(Math.ceil(score.length * 0.4), score.length) - 1];
  return places.map((e, i) => ({ strong: places.length < 2 || (score[i] >= least - EPS && score[i] > mean + 0.04), long: Math.min((places[i + 1]?.t ?? e.t + e.l) - e.t, e.l + 0.2) * spb > 0.9 }));
}

/** the places of a line as the tune had them before a syllable needed more: what was split is whole again, what was added is gone */
function whole(notes) {
  const out = []; for (const e of notes) { const kind = Math.max(...e.all.map(h => h.m.sp || 0)), last = out.at(-1); if (kind === 2 && last) { last.gone.push(e); continue; } if (kind === 1 && last && e.t - last.t - last.l < 0.1 && Math.abs(e.all[0].n - last.all[0].n) < 0.01) { last.l = R(e.t + e.l - last.t); last.gone.push(e); continue; } out.push({ t: e.t, l: e.l, w: e.w, all: e.all, n: Math.max(...e.all.map(h => h.n)), gone: [] }); } return out;
}
/** the lengths into which a place is cut for k syllables: its own length, and where that is too little the rest behind it */
function pieces(e, k, room, spb) {
  let best = null; for (let more = 0; more < k; more++) { const own = k - more, span = Math.min(e.l, room), inside = span / own, free = room - e.l - 0.05, behind = more ? Math.min(free / more, Math.max(inside, 0.5)) : inside; if (more && behind < 0.12) break; const least = Math.min(inside, behind) * spb; if (!best || least > best.least + 0.03) best = { own, more, span, inside, behind, least }; if (least > 0.2) break; } return best;
}
function division(p, e, cut) {
  const step = isCompound(p) ? 1 / 6 : 0.25, own = Array.from({ length: cut.own }, (_, i) => e.t + i * cut.inside), on = own.map((t, i) => i ? Math.round(t / step) * step : t), good = on.every((t, i) => !i || t - on[i - 1] >= step - EPS) && e.t + cut.span - on.at(-1) >= step - EPS, at = good ? on : own;
  const out = at.map((t, i) => ({ t: R(t), l: R((at[i + 1] ?? e.t + e.l) - t), sp: i ? 1 : 0 })); for (let i = 0, t = e.t + e.l; i < cut.more; i++, t += cut.behind) out.push({ t: R(t), l: R(cut.behind * 0.95), sp: 2 }); return out;
}

/** which syllables go on which places: all of them, in order. `room(i)`: beats until the next place, or until the line has to end */
function deal(p, slots, syl, room) {
  const spb = 60 / p.bpm, N = slots.length, S = syl.length, top = slots.reduce((a, e, i) => e.n > slots[a].n ? i : a, 0), lean = (s, t, l) => { const w = weight(p, t); return s.heavy === 2 ? (1 - w) * 0.8 - Math.min(l * spb, 0.6) * 0.5 : s.heavy === 0 ? Math.max(w - 0.5, 0) * 0.8 + Math.min(l * spb, 0.8) * 0.4 : 0; };
  if (N === S) return { cost: 0, plan: slots.map((_, i) => ({ i, n: 1, j: i, k: 1 })) }; const memo = Array.from({ length: N + 1 }, () => Array(S + 1).fill(null)); memo[0][0] = { cost: 0 };
  const step = (i, j, ni, nj, cost, move) => { const c = memo[i][j].cost + cost, to = memo[ni][nj]; if (!to || c < to.cost) memo[ni][nj] = { cost: c, from: [i, j], move }; }, most = Math.max(Math.ceil(S / N) + 3, 4), long = N - S + 1;
  for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) {
    if (!memo[i][j]) continue; const e = slots[i]; if (S > N) {
      for (let k = 1; k <= Math.min(most, S - j); k++) { const cut = pieces(e, k, room(i), spb), at = k > 1 ? division(p, e, cut) : [e]; let c = (k - 1) * 0.9 + (k - 1) ** 2 * 0.25 + (cut.least < 0.2 ? (0.2 - cut.least) * 22 : 0) + (k > 1 && i === top ? 0.8 : 0) + (k > 1 && !i ? 0.3 : 0) + (cut.more ? 0.5 : 0); at.forEach((x, q) => { c += lean(syl[j + q], x.t, x.l); }); step(i, j, i + 1, j + k, c, { i, n: 1, j, k, cut }); }
    } else for (let n = 1; n <= Math.min(long, N - i); n++) {
      const last = j === S - 1; let c = (n - 1) * (last ? 0.45 : 0.6) + (n - 1) ** 2 * (last ? 0.05 : 0.15) + lean(syl[j], e.t, slots[i + n - 1].t + slots[i + n - 1].l - e.t); for (let q = i + 1; q < i + n; q++) { const gap = slots[q].t - slots[q - 1].t - slots[q - 1].l; c += Math.max(Math.abs(slots[q].n - slots[q - 1].n) - 2, 0) * 0.12 + (gap > 0.3 ? 1.2 : 0); } if (n > 1) c += syl[j].heavy ? -0.3 : syl[j].join ? 1 : 2.2; step(i, j, i + n, j + 1, c, { i, n, j, k: 1 });
    }
  }
  const plan = []; let at = [N, S]; while (at[0] || at[1]) { const m = memo[at[0]][at[1]]; plan.unshift(m.move); at = m.from; } return { cost: memo[N][S].cost, plan };
}
const grouped = syl => { const out = []; for (const s of syl) { if (s.w === '~') { (out.at(-1) || out[out.push({ w: '', join: false, heavy: 0, held: 0 }) - 1]).held++; continue; } out.push({ ...s, held: 0 }); } return out; };
const wordsIn = syl => { const out = []; let open = false; for (const s of syl) { if (open) out.at(-1).push(s); else out.push([s]); open = s.join; } return out; };
/** pairs of words that stayed the same, in order: [index in a, index in b] */
function kept(a, b) {
  const t = a.map(() => Array(b.length + 1).fill(0)); t.push(Array(b.length + 1).fill(0)); for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]); const out = []; for (let i = 0, j = 0; i < a.length && j < b.length;) if (a[i] === b[j]) out.push([i++, j++]); else if (t[i + 1][j] >= t[i][j + 1]) i++; else j++; return out;
}

/** the text of a line with its syllables, as it can be typed: 'a-gain' */
export const textOf = line => line.words.map(w => w.syl.map(i => line.syl[i].w).join('-')).join(' ');
/** words that were there already stay cut as they were, whoever cut them */
function remembered(line, text) {
  const key = w => w.toLowerCase().replace(/[’`]/g, "'").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''), old = new Map(line.words.filter(w => w.syl.length > 1 || /[aeiouy].*[aeiouy]/i.test(w.text)).map(w => [key(w.text), w.syl.map(i => plain(line.syl[i].w).length)])); if (!old.size) return text;
  return text.split(/\s+/).map(t => { const cuts = !t.includes('~') && old.get(key(t)); if (!cuts) return t; let out = '', k = 0, left = cuts[0]; for (const c of t) { const own = plain(c).length; if (own && !left && k < cuts.length - 1) { if (!out.endsWith('-')) out += '-'; left = cuts[++k]; } left -= own; out += c; } return cuts.length > 1 ? out : `${t}\u0002`; }).join(' ');
}

/**
 * New words for one line of linesOf(..., {tune: true}): {notes: the places as they become [{e: place, t, l, sp, w}], gone: [places], n: notes of the tune, m: syllables, kind: 'even' | 'more' | 'fewer', way, ways, split: [words], held: [words], full}.
 * way: 0 the best division; for too many also 'behind' (sung on after the last note), for too few 'last' (only the last note is held) and 'drop' (notes are left out). until: the beat where the line has to end
 */
export function fit(p, line, text, { way = 0, until = Infinity } = {}) {
  const spb = 60 / p.bpm, asked = grouped(spoken(remembered(line, text))), out = { gone: [], split: [], held: [], lean: [], full: false, way: 0, text };
  const said = asked.flatMap(s => [s, ...Array(s.held).fill({ w: '~', heavy: 0 })]), m = asked.length + asked.reduce((a, s) => a + s.held, 0), end = Math.min(until, line.c.t + line.c.len), roomOf = (l, k) => (l[k + 1]?.t ?? Math.min(Math.max(end - 0.25, l[k].t + l[k].l), end)) - l[k].t; 
  // a note may be written longer than its block, but a syllable behind the end of the block is not heard
  const was = m > whole(line.notes).length ? line.notes.map(e => e.t + e.l > end + EPS && e.t < end ? { ...e, l: R(end - e.t) } : e) : line.notes, base = whole(was); out.m = m; out.n = base.length;
  const lay = (slots, syl, last) => { const D = deal(p, slots, syl, i => i === slots.length - 1 ? last : roomOf(slots, i)); return { cost: D.cost, notes: D.plan.flatMap(o => { const e = slots[o.i]; if (o.k > 1) return division(p, e, o.cut).map((d, q) => ({ e, ...d, s: syl[o.j + q] })); return [{ e, t: e.t, l: e.l, sp: 0, s: syl[o.j] }, ...Array.from({ length: o.n - 1 }, (_, q) => { const h = slots[o.i + q + 1]; return { e: h, t: h.t, l: h.l, sp: 0, s: { w: '~', of: syl[o.j] } }; })]; }) }; };
  if (!m) { out.kind = 'none'; out.ways = [0]; out.notes = base.map(e => ({ e, t: e.t, l: e.l, sp: 0, w: '' })); out.gone = base.flatMap(e => e.gone); return out; }
  out.kind = m === base.length ? 'even' : m > base.length ? 'more' : 'fewer'; const free = roomOf(base, base.length - 1) - base.at(-1).l; out.ways = out.kind === 'more' ? [0, ...(free / (m - base.length) * spb > 0.18 && free / (m - base.length) > 0.24 ? ['behind'] : [])] : out.kind === 'fewer' ? [0, 'last', ...(m > 1 ? ['drop'] : [])] : [0]; out.way = out.ways.includes(way) ? way : 0;
  let made = null, reach = base; if (out.way === 'behind') {
    const k = m - base.length, l = Math.min(free / k, 0.5), e = base.at(-1); made = [...base.map((x, i) => ({ e: x, t: x.t, l: x.l, sp: 0, s: said[i] })), ...Array.from({ length: k }, (_, i) => ({ e, t: R(e.t + e.l + i * l), l: R(l * 0.95), sp: 2, s: said[base.length + i] }))];
  } else if (out.way === 'last') made = base.map((x, i) => ({ e: x, t: x.t, l: x.l, sp: 0, s: said[i] || { w: '~', of: asked.at(-1) } }));
  else if (out.way === 'drop') {
    const top = base.reduce((a, e, i) => e.n > base[a].n ? i : a, 0), weak = base.map((e, i) => ({ i, w: weight(p, e.t) + Math.min(e.l * spb, 1) })).filter(o => o.i && o.i !== top).sort((a, b) => a.w - b.w).slice(0, base.length - m).map(o => o.i), left = base.filter((_, i) => !weak.includes(i)); out.gone.push(...base.filter((_, i) => weak.includes(i)));
    made = left.length === m ? left.map((x, i) => ({ e: x, t: x.t, l: x.l, sp: 0, s: said[i] })) : lay(left, said, roomOf(left, left.length - 1)).notes; reach = left;
  } else if (!/~/.test(text) && line.text && m === line.syl.length && was.every(e => e.w)) { let j = -1; reach = []; made = was.map(e => ({ e: { ...e, n: Math.max(...e.all.map(h => h.n)), gone: [] }, t: e.t, l: e.l, sp: Math.max(...e.all.map(h => h.m.sp || 0)), s: e.w === '~' ? { w: '~', of: asked[Math.max(j, 0)] } : said[++j] })); if (j !== m - 1) made = lay(reach = base, said, roomOf(base, base.length - 1)).notes; }
  else made = keeping() || lay(base, said, roomOf(base, base.length - 1)).notes;
  out.gone.push(...reach.flatMap(e => e.gone.filter(g => !made.some(x => x.e === g)))); out.notes = made.map(x => ({ e: x.e, t: x.t, l: x.l, sp: x.sp, w: !x.s || x.s.w === '~' ? '~' : x.s.w ? `${x.s.w}${x.s.join ? '-' : ''}` : '' }));
  const wordOf = s => wordsIn(asked).find(w => w.includes(s))?.map(x => x.w).join('').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || ''; made.forEach((x, i) => { if (x.sp && x.s) { const w = wordOf(x.s); if (w && !out.split.includes(w)) out.split.push(w); } if (x.s?.w === '~' && x.s.of) { const w = wordOf(x.s.of); if (w && !out.held.includes(w)) out.held.push(w); } });
  const heads = made.filter(x => x.s && x.s.w && x.s.w !== '~'); let h = 0; for (const w of wordsIn(asked)) { const l = heads.slice(h, h += w.length), at = l.map(x => weight(p, x.t)), main = w.findIndex(s => s.heavy === 2), bare = s => s.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); if (l.length < w.length) break; if (w.length > 1) { if (w.some(s => /\./.test(s.w.slice(0, -1)) || /^\p{L}\.$/u.test(s.w))) continue; const k = at.reduce((a, v, i) => v > at[a] ? i : a, 0); if (main >= 0 && at[k] - at[main] >= 0.45 && l[main].l < l[k].l + 0.3) out.lean.push(w.map((s, i) => i === k ? bare(s.w).toUpperCase() : bare(s.w)).join('-')); } else { const next = heads[h]; if (/^(?:the|an?|of|to|and|at|in|on|with|for|from|by|my|your)$/i.test(bare(w[0].w)) && at[0] >= 0.8 && next?.s.heavy === 2 && weight(p, next.t) <= 0.3 && next.l <= l[0].l + 0.05) out.lean.push(bare(w[0].w)); } }
  out.quick = Math.min(...made.map((x, i) => Math.min(x.l + 0.05, (made[i + 1]?.t ?? Infinity) - x.t) * spb)); out.full = out.quick < QUICK || (m > 5 && m / ((made.at(-1).t + made.at(-1).l - made[0].t) * spb) > 9.5); return out;

  // words that stay keep their notes, so that one changed word is one changed place
  function keeping() {
    const old = []; let word = null; was.forEach((e, i) => { const w = e.w; if (!w) { word = null; return; } if (w === '~') { word?.at.push(i); return; } if (word?.open) { word.text += w; word.at.push(i); word.k++; } else old.push(word = { text: w, at: [i], k: 1 }); word.open = /[^-]-$/.test(w); }); if (!old.length || m === base.length || was.some(e => !e.w)) return null;
    const now = wordsIn(said), size = w => w.filter(s => s.w !== '~').length, name = (text, k) => `${plain(text)}/${k}`, same = kept(old.map(w => name(w.text, w.k)), now.map(w => name(w.map(s => s.w === '~' ? '' : s.w).join(''), size(w)))).filter(([, b]) => !now[b].some(s => s.w === '~')); if (same.length * 2 < Math.max(old.length, now.length)) return null;   // one little word in common does not make it the same line
   
    const runs = []; let a = 0, b = 0; for (const [x, y] of [...same, [old.length, now.length]]) { if (x > a || y > b) runs.push({ a, x, b, y }); if (x < old.length) runs.push({ a: x, x: x + 1, b: y, y: y + 1, same: true }); a = x + 1; b = y + 1; }
    const spots = r => old.slice(r.a, r.x).flatMap(w => w.at), needy = r => !r.same && (r.x === r.a || r.y === r.b || spots(r).every(i => was[i].all.some(h => h.m.sp)) || was[spots(r)[0]].all.some(h => h.m.sp === 1)), notes = []; let cost = 0;
    for (let i = 0; i < runs.length;) { const r = runs[i]; if (!needy(r)) { i++; continue; } const prev = runs[i - 1], next = runs[i + 1], n = prev || next; if (!n) return null; const from = prev ? { a: prev.a, x: r.x, b: prev.b, y: r.y } : { a: r.a, x: next.x, b: r.b, y: next.y }; runs.splice(prev ? i - 1 : i, 2, from); i = Math.max(i - 1, 0); }
    for (const [i, r] of runs.entries()) {
      const l = spots(r).map(k => was[k]), syl = now.slice(r.b, r.y).flat(); if (r.same) { let q = 0; for (const e of l) notes.push({ e, t: e.t, l: e.l, sp: Math.max(...e.all.map(h => h.m.sp || 0)), s: e.w === '~' ? { w: '~' } : syl[q++], stay: true }); continue; }
      const slots = whole(l), next = runs.slice(i + 1).flatMap(spots)[0], last = next === undefined ? roomOf(base, base.length - 1) : was[next].t - slots.at(-1).t, done = lay(slots, syl, Math.max(last, slots.at(-1).l)); cost += done.cost; notes.push(...done.notes); reach = [...(reach === base ? [] : reach), ...slots];
    }
    if (notes.some((x, i) => !x.stay && x.l * spb < 0.14 && x.sp)) { const all = lay(base, said, roomOf(base, base.length - 1)); if (Math.min(...all.notes.map(x => x.l)) > Math.min(...notes.map(x => x.l)) + 0.01) { reach = base; return all.notes; } } return notes;
  }
}

/** the notes of a loop with a fitted line, as differences: [Map number of a note -> {w?, l?, sp?, br?} or null, [{of: number, t: beats behind its start, l, sp, w}]] */
function changes(line, f, first) {
  const by = new Map(), more = [], patch = (h, d) => by.set(h.m.i, { ...by.get(h.m.i), ...d }); for (const e of f.gone) for (const h of e.all) by.set(h.m.i, null);
  const met = new Set(); for (const x of f.notes) {
    const { e } = x, lead = e.all.find(h => h.m.w && h.m.w !== '~') || e.all.reduce((a, h) => h.n > a.n ? h : a); if (met.has(e)) { for (const h of e.all) more.push({ h, of: h.m.i, t: R(x.t - e.t), l: x.l, sp: x.sp, w: h === lead ? x.w : '' }); continue; } met.add(e);
    for (const h of e.all) { const d = {}, w = h === lead ? x.w : ''; if ((h.m.w || '') !== w) d.w = w; if (Math.abs(x.l - e.l) > EPS || Math.abs(e.l - (line.notes.find(k => k.all === e.all)?.l ?? e.l)) > EPS) d.l = R(Math.min(x.l, Math.max(h.m.l, x.l))); if (by.get(h.m.i) !== null && Object.keys(d).length) patch(h, d); }
  }
  if (first) { const h = f.notes[0].e.all[0]; if (!h.m.br && by.get(h.m.i) !== null) patch(h, { br: 1 }); } return [by, more];
}

const kindOf = (p, i) => { const k = kindAt(p, i); return k === 'hook' || k === 'pre' ? k : 'own'; }, isSame = (a, b) => a.q === b.q && a.notes.length === b.notes.length && a.notes.every((e, i) => e.all[0].m === b.notes[i].all[0].m);
/** the same tune, whatever loop it stands in and however high: the last hook often has a loop of its own, or lies a semitone up */
const tuneOf = l => l.notes.map(e => `${Math.round((e.t - l.from) * 24)} ${Math.round((e.all[0].n - l.notes[0].all[0].n) * 10)} ${Math.round(Math.min(e.l, 8) * 6)}`).join();
/** the section a line belongs to: the one in which most of it is sung */
export function sectionOf(p, l) { let best = 0, most = -1; p.sections.forEach((s, i) => { const x = Math.min(l.to, s.t + s.len) - Math.max(l.from, s.t); if (x > most + EPS) { most = x; best = i; } }); return best; }
/** where else a line is sung with it. {all: every place with the same notes and the same words, usual: those that change with it unless somebody says otherwise} */
export function twins(p, line, lines = linesOf(p, 0, Infinity, { track: line.track, tune: true })) {
  const own_ = tuneOf(line), same = lines.filter(l => l.track === line.track && tuneOf(l) === own_), here = sectionOf(p, line), kind = kindOf(p, here), mine = l => l.from === line.from, sects = new Map(); for (const l of same) { const s = sectionOf(p, l); if (!sects.has(s)) sects.set(s, []); sects.get(s).push(l); }
  const words = l => l.text === line.text, usual = same.filter(mine);
  if (kind !== 'own') {   // by its place in the round, not by its pitches: a hook that comes back has other notes here and there, two of its lines often have the same tune, and a held note can join two lines or split one
    const of = i => lines.filter(l => l.track === line.track && sectionOf(p, l) === i), at = of(here), tunes = at.map(tuneOf), round = [...at.keys()].slice(2).find(r => at.length % r === 0 && tunes.every((t, j) => t === tunes[j % r])) || at.length, k = at.findIndex(mine) % round, S = p.sections[here], long = S.len / (at.length / round), begins = at.slice(0, round).map(l => l.from - S.t), away = (a, b) => { const d = Math.abs(a - b) % long; return Math.min(d, long - d); };
    p.sections.forEach((s, i) => {
      if (kindOf(p, i) !== kind) return; const l = of(i), late = s.len < long - EPS && /last line|once more/i.test(s.name) ? long - s.len : 0, rounds = new Map(); for (const x of l) { const r = Math.floor((x.from - s.t + late + 1) / long); rounds.set(r, [...(rounds.get(r) || []), x]); }   // "Last line" and "Once more" sing the end of the round, a shorter chorus its beginning
      for (const own of rounds.values()) { const timed = own.map(x => ({ x, d: begins.map(b => away(x.from - s.t + late, b)) })).filter(o => o.d.every(d => o.d[k] <= d) && o.d[k] < 1.6).sort((a, b) => a.d[k] - b.d[k])[0]?.x, to = own.length === round ? own[k] : timed; if (to && !mine(to) && words(to)) usual.push(to); }
    });
  } return { all: same.filter(l => mine(l) || (words(l) && sectionOf(p, l) !== here)), usual };
}
/** where the next line of this voice begins, so that a longer line does not run into it */
const untilOf = (lines, line) => { const n = lines.find(l => l.from > line.notes.at(-1).t + EPS); return n ? n.from : Infinity; };

/** a line gets new words: {project, fit, at: [the lines that changed]}. where: 'usual' | 'here' | 'all' */
export function lay(p, line, text, { way = 0, where = 'usual' } = {}) {
  const lines = linesOf(p, 0, Infinity, { track: line.track, tune: true }), t = twins(p, line, lines), at = where === 'here' ? [line] : where === 'all' ? t.all : t.usual, done = put(p, at.map(l => ({ line: l, fit: fit(p, l, text, { way, until: untilOf(lines, l) }) })), lines); return { project: done, at, twins: t, fit: fit(p, line, text, { way, until: untilOf(lines, line) }) };
}
/** several fitted lines at once, all of one instrument */
export function put(p, jobs, lines) {
  if (!jobs.length) return p; const id = jobs[0].line.track, byLoop = new Map(); for (const j of jobs) { const l = byLoop.get(j.line.q.id) || byLoop.set(j.line.q.id, []).get(j.line.q.id); l.push(j); }
  // every line of the loop says where it begins, or the lines that nobody has written yet would fall in with this one
  const marks = q => new Set(lines.filter(l => l.q.id === q.id).map(l => l.notes[0].all[0].m.i)), several = q => marks(q).size > 1 || q.notes.some(m => m.br); let out = p;
  for (const [pid, l] of byLoop) {
    const q = index(p).pats.get(pid), rounds = new Map(); for (const j of l) { const k = j.line.notes[0].all[0].m.i; if (!rounds.has(k)) rounds.set(k, []); rounds.get(k).push(j); } const br = several(q), begin = br ? marks(q) : new Set();
    const everywhere = [...rounds.values()].every(js => js.length === lines.filter(x => isSame(x, js[0].line)).length) && (index(p).uses.get(pid) || []).every(c => !c.mute && (c.off || 0) < EPS && c.len >= q.len - EPS) && [...rounds.values()].every(js => js.every(j => j.fit.text === js[0].fit.text && j.fit.way === js[0].fit.way && j.fit.notes.length === js[0].fit.notes.length));
    if (everywhere) {
      const name = lineOf(p, l[0].line.c.id), patch = new Map(), more = []; for (const js of rounds.values()) { const [a, b] = changes(js[0].line, js[0].fit, br); a.forEach((d, i) => patch.set(i, d)); more.push(...b); }
      let next = q.notes.reduce((m, x) => Math.max(m, x.i), -1) + 1; const old = new Map(q.notes.map(m => [m.i, m])), notes = q.notes.flatMap(m => { const d = patch.get(m.i); if (d === null) return []; const r = d ? changed(m, d) : m; return [begin.has(m.i) && !r.br ? { ...r, br: 1 } : r]; });
      for (const e of more) { const { s, br: _, sp: __, w: ___, ...m } = old.get(e.of); notes.push({ ...m, t: R(m.t + e.t), l: e.l, sp: e.sp, ...(e.w ? { w: e.w } : {}), i: next++ }); } out = setNotes(out, pid, notes.sort((a, b) => a.t - b.t || a.n - b.n)); if (name) out = renamed(out, l[0].line.c.id, name); continue;
    }
    const patches = new Map(), more = new Map(), of = c => patches.get(c.id) || patches.set(c.id, new Map()).get(c.id);
    for (const j of l) { const { c, k } = j.line, [a, b] = changes(j.line, j.fit, br); if (br) for (const x of lines) if (x.c.id === c.id) { const h = x.notes[0].all[0]; if (!h.m.br) { const key = `${x.k} ${h.m.i}`, o = of(c).get(key); if (o !== null) of(c).set(key, { ...o, br: 1 }); } } a.forEach((d, i) => { const key = `${k} ${i}`; of(c).set(key, d === null ? null : { ...of(c).get(key), ...d }); }); for (const e of b) { if (!more.has(c.id)) more.set(c.id, []); more.get(c.id).push({ t: R(e.h.t + e.t), n: e.h.n, l: e.l, v: e.h.m.v ?? 1, sp: e.sp, ...(e.w ? { w: e.w } : {}) }); } }
    out = rework(out, id, patches, more); const used = index(out).uses.get(pid); if (!used?.length && !q.part) out = { ...out, patterns: named(out.patterns.filter(x => x.id !== pid), q, p) };
  }
  return out;
}
/** the loop that takes the place of one that nobody plays any more takes its name, too */
function named(l, q, before) { const was = index(before).pats, heir = l.find(x => x.track === q.track && !was.has(x.id) && x.name.replace(/ \(\d+\)$/, '') === q.name.replace(/ \(\d+\)$/, '')); return !heir || l.some(x => x.track === q.track && x.name === q.name) ? l : l.map(x => x === heir ? { ...x, name: q.name } : x); }
function changed(m, d) { let r = { ...m }; if (d.w !== undefined) { if (d.w) r.w = d.w; else delete r.w; } if (d.br) r.br = d.br; if (d.l !== undefined) r = bent({ ...r, l: d.l }, refit(r.s, m.l, d.l)); return r; }

/** what happened to a line, in words; '' when there is nothing to tell */
export function told(f) {
  const n = (k, one) => `${k} ${one}${k === 1 ? '' : 's'}`, list = l => l.length < 3 ? l.map(w => `“${w}”`).join(' and ') : `${l.slice(0, 2).map(w => `“${w}”`).join(', ')} and others`, d = Math.abs(f.m - f.n);
  if (f.kind === 'more') return `${n(d, 'syllable')} more than notes: ${f.way === 'behind' ? 'sung on behind the last note' : `some are split, for ${list(f.split)}`}${f.full ? '. Too full to sing at this speed: try fewer words' : ''}`;
  if (f.kind === 'fewer') return `${n(d, 'note')} more than syllables: ${f.way === 'drop' ? `left ${n(d, 'note')} out` : `${list(f.held)} ${f.held.length === 1 ? 'is' : 'are'} held`}`; return f.full ? 'Too full to sing at this speed: try fewer words' : '';
}
/** the line with the title, in all places that sing it; null: none has it any more */
export function entitle(p, line) {
  const at = new Map(); if (line) for (const l of linesOf(p, 0, Infinity, { track: line.track })) if (l.text && plain(l.text) === plain(line.text)) at.set(l.q.id, new Set([...(at.get(l.q.id) || []), l.notes[0].all[0].m.i])); const lines = line ? linesOf(p, 0, Infinity, { track: line.track, tune: true }) : [];
  return p.patterns.reduce((q, x) => { const own = at.get(x.id), begins = own && new Set(lines.filter(l => l.q.id === x.id).map(l => l.notes[0].all[0].m.i)); return x.notes.some(m => m.br === 2 || own?.has(m.i)) ? setNotes(q, x.id, x.notes.map(m => { const br = own?.has(m.i) ? 2 : m.br || begins?.has(m.i) ? 1 : undefined; return m.br === br ? m : { ...m, br }; })) : q; }, p);
}
/** a line begins at this note of its loop, or no longer: for all places that play the loop */
export function mark(p, line, on, note = line.notes[0].all[0].m.i) {
  const { q } = line, begins = new Set(linesOf(p, 0, Infinity, { track: line.track, tune: true }).filter(l => l.q.id === q.id).map(l => l.notes[0].all[0].m.i)); if (on) begins.add(note); else begins.delete(note); if (!begins.size) begins.add(q.notes[0].i); return setNotes(p, q.id, q.notes.map(m => { if (Boolean(m.br) === begins.has(m.i)) return m; const { br, ...rest } = m; return begins.has(m.i) ? { ...rest, br: 1 } : rest; }));
}
/** words for a stretch, whatever their number: {project, text: what happened, for Claude and the person}. Lines of text go onto the lines of the tune; without breaks each line of the tune takes as many syllables as it has notes */
export function verse(p, track, spans, text) {
  const inside = q => linesOf(q, 0, Infinity, { track, tune: true }).filter(l => spans.some(s => { const mid = (l.from + l.to) / 2; return mid >= s.from - EPS && mid < s.to + EPS; })), tune = inside(p); let rows = text.split(/\n+|\s+[/|]+\s+/).map(s => s.trim()).filter(s => /[\p{L}\p{N}~]/u.test(s));
  if (!tune.length) return { project: p, text: 'nothing is sung there' }; if (rows.length === 1 && tune.length > 1) { const words = rows[0].split(/\s+/); rows = tune.map((l, i) => { const own = [], most = l.notes.length; let n = 0; while (words.length) { const k = spoken(words[0]).length; if (n && i < tune.length - 1 && (n >= most || n + k > most + 1)) break; own.push(words.shift()); n += k; } return own.join(' '); }).filter(Boolean); }
  if (rows.length > tune.length) rows = [...rows.slice(0, tune.length - 1), rows.slice(tune.length - 1).join(' ')]; let q = p; const said = []; rows.forEach((r, i) => { const now = inside(q).find(l => Math.abs(l.from - tune[i].from) < 0.02) || inside(q)[i]; if (!now) return; const done = lay(q, now, r, { where: 'here' }); q = done.project; const what = told(done.fit); if (what) said.push(`"${r.replace(/-(?=\S)|~/g, '')}": ${what}`); });
  return { project: q, text: `new words, ${rows.length} ${rows.length === 1 ? 'line' : 'lines'}${rows.length < tune.length ? ` on the first of ${tune.length} lines of the tune` : ''}${said.length ? `. ${said.join('. ')}` : ''}` };
}
