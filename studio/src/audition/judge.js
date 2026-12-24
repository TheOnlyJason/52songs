import { facts } from '../brain/facts.js';
import { checks } from '../brain/checks.js';
import { mend } from '../brain/mend.js';
import { standsOut } from '../brain/insight.js';
import { foretell } from '../doctor/change.js';
import { BANDS, HOP, db, spread } from '../doctor/ear.js';
import { examine, many, weigh } from '../doctor/examine.js';
import { ZONES, dot, measure } from '../doctor/measure.js';
import { plain, price, tries, words } from '../doctor/remedy.js';
import { index, setTrack } from '../model.js';
import { apply } from '../ops.js';
import { sounding } from '../score.js';
import { density, doubles, given } from './scope.js';
import { granted, wishOf } from './wish.js';

export const LIMIT = { low: 0.05, buried: 1.5, front: 1, setting: 1, along: [-10, -3.5], trouble: 0.25, lift: 1 };
const GOAL_ALONG = -6, DEEPEST = 9, STEPS = 5, MOST = 9, half = x => Math.round(x * 2) / 2, signed = x => { const v = Math.round(x * 10) / 10; return `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)} dB`; }, verb = (who, one, more) => many(who) ? more : one;
const whole = l => l.reduce((a, b) => a + b, 0), lower = s => s.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase()), bare = s => s.replace(/\s*\([^)]*\)/g, '').trim() || s;

/** How far an instrument stands out where one listens for a tune, in dB against everything else while it plays. */
function stands(h, id) {
  const t = h.tracks[id]; if (!t || t.peak < 1e-4) return null; const n = h.mix.frames, own = new Float64Array(n), z = ZONES.lead; let top = 0; for (let f = 0; f < n; f++) { let s = 0; for (let k = 0, o = f * BANDS; k < BANDS; k++, o++) s += z[k] * (t.ll[o] + t.rr[o]); own[f] = s; top = Math.max(top, s); }
  let mine = 0, rest = 0; for (let f = 0; f < n; f++) if (own[f] > top * 0.03) { mine += own[f]; for (const id2 in h.tracks) if (id2 !== id) { const x = h.tracks[id2]; for (let k = 0, o = f * BANDS; k < BANDS; k++, o++) rest += z[k] * (x.ll[o] + x.rr[o]); } } return db(mine / Math.max(rest, 1e-12));
}
export function portrait(p, h) {
  const f = facts(p), m = measure(h, p, f), own = Object.fromEntries(Object.entries(m.tracks).map(([id, t]) => [id, t.silent ? null : t.loud])), bass = f.tracks.filter(t => t.part === 'bass' && own[t.id] !== null && own[t.id] !== undefined);
  const parts = Object.fromEntries(Object.entries(m.tracks).filter(([, t]) => !t.silent).map(([id, t]) => [id, { loud: t.loud, low: db(Math.max(dot(ZONES.low, t.sum), 1e-9)), bright: db(Math.max(dot(ZONES.top, t.sum) / Math.max(dot(ZONES.warm, t.sum), 1e-9), 1e-6)) }]));
  // a curve over the whole mix lies behind the instruments, so only the finished sound has it
  const drawn = p.mix?.lines ? db(whole(spread(h.mix)) / Math.max(Object.values(h.tracks).reduce((s, t) => s + whole(spread(t)), 0) * h.out ** 2, 1e-12)) : 0;
  // a mix without any sides would count as the wider the softer it is
  return { parts, loud: m.loud + drawn, wide: Math.min(m.sides.wide, 30), low: m.out.rumble + m.out.low, bright: 10 * Math.log10(Math.max(dot(ZONES.top, m.sum) / Math.max(dot(ZONES.warm, m.sum), 1e-9), 1e-6)), dense: density(p, h), tracks: own, tune: m.lead?.track ?? null, bass: bass.map(t => t.id) };
}

const key = c => `${c.kind}:${c.tracks.join()}:${c.notes.join()}`;
const newNotes = (a, b, spans) => { const had = new Set(checks(a).map(key)); return checks(b, spans).filter(c => !had.has(key(c))); };
/** Hits that miss the grid that everybody else keeps, told for instruments whose notes are new. */
function late(p, id) {
  const x = index(p), secs = 60 / p.bpm, at = (x.lanes.get(id) || []).flatMap(c => x.pats.get(c.p).notes.map(m => m.t)); if (at.length < 6) return 0;
  const by = beat => { const off = at.map(t => (t / beat - Math.round(t / beat)) * beat * secs * 1000).sort((a, b) => a - b), mid = off[off.length >> 1]; return off.filter(v => Math.abs(v - mid) < 12).length > off.length * 0.6 ? mid : 0; }, straight = by(0.25), swung = by(1 / 6); return Math.abs(straight) < Math.abs(swung) ? straight : swung;
}

/** What only plays the tune along is there to blend in. */
const blends = (p, h, id, ctx) => Boolean(ctx.a.tune && ctx.touched.some(t => t.id === id && t.fresh) && index(p).tracks.has(ctx.a.tune) && doubles(p, id, ctx.a.tune, h));
/** One version against the song before: everything that got worse, the heaviest first, and what it would cost to leave it. */
export function faults(ctx, p, h, v, extra = []) {
  const { before, hb, a, notes, touched, wishes, less, isNew } = ctx, b = portrait(p, h), out = [], x = index(p), name = id => x.tracks.get(id)?.name ?? index(before).tracks.get(id)?.name, add = (id, score, text, more = {}) => { if (score > 0) out.push({ id, score: Math.min(score, 3), text, ...more }); };
  const verse = v ? [v] : [], was = ctx.was ||= new Map(weigh(before, [hb, ...(ctx.verseWas ? [ctx.verseWas] : [])], notes).map(t => [t.id, t.score])); if (!less) for (const t of examine(p, [h, ...verse], notes)) { if (t.kind === 'lift' && ctx.down) continue; const had = was.get(t.id) || 0; if (t.score - had > (was.has(t.id) ? LIMIT.trouble : 0)) add(`mix:${t.id}`, (t.score - had + 0.2) * (t.kind === 'lost' && blends(p, h, t.tracks[0], ctx) ? 0.6 : 1), t.title, { trouble: t, tracks: t.tracks, bars: t.bars }); }
  const lost = a.low - b.low; if (lost > LIMIT.low && !less && !isNew && !wishes.includes('lean') && !wishes.includes('bright')) add('low', 0.4 + (lost - LIMIT.low) * 12, `The low end is lost: ${Math.round(a.low * 100)} % of the sound before, ${Math.round(b.low * 100)} % now`, { tracks: b.bass });
  if (!isNew && a.tune && b.tracks[a.tune] != null) { const s0 = ctx.stood ??= stands(hb, a.tune), s1 = stands(h, a.tune); if (s0 !== null && s1 !== null && s0 - s1 > LIMIT.buried && s1 < LIMIT.front) add('tune', 0.3 + (s0 - s1 - LIMIT.buried) / 3, `${name(a.tune)} no longer ${verb(name(a.tune), 'stands', 'stand')} out: ${signed(s0)} against the others before, ${signed(s1)} now`, { tracks: [a.tune] }); }
  // taken out on purpose is not lost: it has to play here and be silent all the same
  if (!isNew && !less && a.tune && b.tracks[a.tune] == null && a.tracks[a.tune] != null && x.tracks.get(a.tune) && !x.tracks.get(a.tune).mute && sounding(p, a.tune, h.from, h.to - 1e-3).length) add('gone', 1.5, `${name(a.tune)} ${verb(name(a.tune), 'plays', 'play')} the tune and cannot be heard any more`, { tracks: [a.tune], cannot: true });
  for (const t of touched) {
    const l0 = a.tracks[t.id], l1 = b.tracks[t.id]; if (l1 == null) continue;
    if (!isNew && !t.fresh && t.set && !t.notes && !t.ducked && l0 != null && !ctx.settled.has(t.id)) { const goal = 20 * Math.log10(Math.max(given(p, t.id, h), 1e-4) / Math.max(given(before, t.id, hb), 1e-4)), d = l1 - l0 - goal; if (Math.abs(d) > LIMIT.setting && !(d * ctx.wanted[t.id] > 0)) add(`setting:${t.id}`, 0.3 + (Math.abs(d) - 1) / 3, `${name(t.id)} got ${Math.abs(d).toFixed(1)} dB ${d > 0 ? 'louder' : 'softer'} only through ${verb(name(t.id), 'its', 'their')} new settings`, { tracks: [t.id], by: -d }); }
    const tune = a.tune && a.tune !== t.id && b.tracks[a.tune] != null ? a.tune : null; if (t.fresh && tune && doubles(p, t.id, tune, h)) { const d = l1 - b.tracks[tune], [lo, hi] = LIMIT.along; if (d < lo || d > hi) add(`along:${t.id}`, 0.3 + Math.max(lo - d, d - hi) / 4, `${name(t.id)} ${verb(name(t.id), 'doubles', 'double')} the tune and ${verb(name(t.id), 'is', 'are')} ${d > 0 ? 'louder than' : d > hi ? 'as loud as' : 'hardly heard behind'} ${name(tune)}`, { tracks: [t.id], by: GOAL_ALONG - d }); }
  }
  for (const c of extra) add(`notes:${key(c)}`, 0.3 + c.weight, c.text, { tracks: c.tracks, bars: [c.bar, c.bar], cannot: true }); for (const w of answers(ctx, b)) if (!w.ok) add(`wish:${w.wish}`, w.wish === 'big' ? 1 : 0.6, `Not yet what was asked for. ${w.text}`, { wish: w.wish });
  if (v && ctx.verseWas && ctx.hook && !ctx.down && !less && !isNew) { const l0 = a.loud - ctx.verseLoud, l1 = b.loud - measure(v, p, facts(p)).loud; if (l0 - l1 > LIMIT.lift && l1 < 3) add('lift', 0.3 + (l0 - l1 - 1) / 3, `The hook rises less over the verse than before: ${signed(l0)} before, ${signed(l1)} now`, {}); }
  return { list: out.sort((u, v) => v.score - u.score), b };
}
const PART = { drums: /\bdrums?\b|\bbeat\b/i, bass: /\b(bass|808|sub)\b/i, lead: /\b(melody|lead|tune)\b/i, vocal: /\b(vocals?|voice)\b/i, chords: /\bchords?\b/i, keys: /\bkeys\b/i, pad: /\bpads?\b/i };
const WHOLE = /\b(hook|chorus|drop|verse|bridge|intro|outro|song|track|mix|everything|whole|all|it)\b/i;
/** "Softer keys" is about the keys: then their own level is the answer, and nothing else about the whole is asked. */
const aboutOne = (p, wish, touched) => { const f = facts(p), l = f.tracks.filter(t => new RegExp(`\\b${t.name.replace(/[^\p{L}\p{N} ]/gu, '.')}\\b`, 'iu').test(wish)); const named = (l.length ? l : f.tracks.filter(t => PART[t.part]?.test(wish))).map(t => t.id); const mine = named.filter(id => touched.some(t => t.id === id)); return mine.length ? mine : !WHOLE.test(wish) && touched.length < 3 && !touched.some(t => t.fresh) ? touched.map(t => t.id) : []; };
const dB = (p, q, id, s, was = s) => 20 * Math.log10(Math.max(given(q, id, s), 1e-4) / Math.max(given(p, id, was), 1e-4));
/** What was asked for stays: what was turned down on purpose is never turned up again by a repair, nor the other way round. {moved: dB by fader or block, way: {id: 1 | -1}, whole: 1 | -1 | 0} */
function chosen({ before, after, a, about, touched }, wish, s, was) {
  const moved = Object.fromEntries(touched.filter(t => !t.fresh).map(t => [t.id, dB(before, after, t.id, s, was)]).filter(([, d]) => Math.abs(d) > 0.5)), all = Object.values(moved), whole = all.length > 1 && all.length >= Object.values(a.tracks).filter(v => v !== null).length && all.every(d => Math.sign(d) === Math.sign(all[0])) ? Math.sign(all[0]) : 0, way = whole ? {} : Object.fromEntries(Object.entries(moved).map(([id, d]) => [id, Math.sign(d)]));
  const named = /\b(less|softer|quieter|down|reduce|lower|thinner|leaner|smaller)\b/i.test(wish) ? -1 : /\b(more|louder|up front|up|forward|deeper|fatter|bigger|heavier|thicker)\b/i.test(wish) ? 1 : 0; if (named) for (const id of about) way[id] ??= named; return { moved, way, whole };
}
const SECTION = { hook: /\b(hook|chorus|drop|refrain)\b/i, verse: /\bverse\b/i }, ONE = { loud: ['loud', 1, 'louder', 0.7], soft: ['loud', -1, 'softer', 0.7], bright: ['bright', 1, 'brighter', 1], dark: ['bright', -1, 'darker', 1], deep: ['low', 1, 'deeper', 1], lean: ['low', -1, 'leaner', 1] };
/** Whether the wish came true, judged by what it names. A wish about other bars than these cannot be judged here. */
function answers(ctx, b) {
  const { a, wish } = ctx; if (ctx.isNew || ctx.key !== 'part' && !SECTION[ctx.key].test(wish) && Object.values(SECTION).some(re => re.test(wish))) return []; if (!ctx.about.length || ctx.wishes.includes('big')) return granted(ctx.wishes, a, b);
  const here = ctx.about.filter(id => ctx.touched.some(t => t.id === id && (t.notes || t.set || t.ducked)) || ctx.moved[id]).filter(id => a.parts[id] && b.parts[id]); if (!here.length) return []; const x = index(ctx.after).tracks;
  return ctx.wishes.filter(w => ONE[w]).map(w => { const [k, way, word, least] = ONE[w], d = Math.max(...here.map(id => (b.parts[id][k] - a.parts[id][k]) * way)), who = x.get(here[0]).name; return { wish: w, ok: d >= least, text: `${who} ${verb(who, 'is', 'are')} ${d >= least ? '' : 'not '}${word} than before` }; });
}
const cost = l => l.reduce((s, x) => s + x.score, 0);

const levelOp = (id, d) => ({ op: 'level', tracks: [id], db: half(d) });
/** A level that a ready setting has moved is put right where the setting makes it, and the fader of the person stays where it was. */
const makeup = (p, id, d) => ({ ...p, tracks: p.tracks.map(t => { if (t.id !== id) return t; const c = t.strip?.comp || [0, 1, 10, 100, 0]; return { ...t, strip: { ...t.strip, comp: [...c.slice(0, 4), Math.round(Math.max(-24, Math.min(24, (c[4] || 0) + d)) * 10) / 10] } }; }) });

const powers = h => { const o = new Float64Array(h.mix.frames); for (const id in h.tracks) { const t = h.tracks[id]; for (let f = 0; f < o.length; f++) for (let k = f * BANDS; k < (f + 1) * BANDS; k++) o[f] += t.ll[k] + t.rr[k]; } return o; };
function turned(h, id, d) {
  const t = h.tracks[id]; if (!t) return h; const g = 10 ** (d / 10), up = t => { const by = l => l.map(x => x * g); return { ...t, ll: by(t.ll), rr: by(t.rr), lr: by(t.lr), peak: t.peak * Math.sqrt(g) }; }, next = { ...h, tracks: { ...h.tracks, [id]: up(t) }, kick: h.kick && h.kickOf === id ? up(h.kick) : h.kick }, was = powers(h), now = powers(next);
  return { ...next, tops: h.tops.map((v, i) => { const f = Math.min(Math.floor(i * 441 / HOP), was.length - 1); return v * Math.sqrt(now[f] / Math.max(was[f], 1e-12)); }) };
}

const step = (p, ops, title) => { const r = ops && ops.length ? apply(p, ops) : null; return r && !r.failed.length && r.project !== p ? { project: r.project, title, ops, size: ops.reduce((s, o) => s + Math.abs(o.db || 2), 0) } : null; };
const by = (who, d) => d ? `${who} ${Math.abs(d)} dB ${d > 0 ? 'louder' : 'softer'}` : '', chain = l => l.filter(Boolean).map((w, i) => i ? lower(w) : w).join(', ');
function* balances(ctx, p, name) {
  const fresh = ctx.touched.filter(t => t.fresh && t.id !== ctx.a.tune).map(t => t.id), bass = ctx.a.bass.filter(id => index(p).tracks.has(id)), tune = ctx.a.tune, who = fresh.length > 2 ? `${fresh.length} new instruments` : fresh.map(name).join(' and ');
  for (const f of fresh.length ? [0, 2, -2, -4, -6, -9] : [0]) for (const t of tune ? [0, 1.5, 3] : [0]) for (const b of bass.length ? [0, 1.5, 3] : [0]) { const r = step(p, [...(f ? fresh.map(id => levelOp(id, f)) : []), ...(t ? [levelOp(tune, t)] : []), ...(b ? bass.map(id => levelOp(id, b)) : [])], chain([by(who, f), by(tune && name(tune), t), by(bass.map(name).join(' and '), b)])); if (r) yield { ...r, size: Math.abs(f) * 0.5 + t + b * 0.7 }; }
}
/** Making room at every kick is a good idea; too much of it is what costs the low end. */
function* lessRoom(ctx, p, name) {
  if (/\b(pump\w*|duck\w*|side.?chain\w*|room for the kick)\b/i.test(ctx.wish)) return;
  const wet = ctx.touched.filter(t => t.ducked).map(t => index(p).tracks.get(t.id)).filter(t => t?.duck?.db > 3); if (!wet.length) return;
  for (const k of [0.66, 0.5, 0.33]) for (const d of [0, 1.5, 3]) { const q = wet.reduce((q, t) => setTrack(q, t.id, { duck: { ...t.duck, db: Math.round(t.duck.db * k * 2) / 2, ms: Math.min(t.duck.ms, 180) } }), p), ops = d ? wet.map(t => levelOp(t.id, d)) : [], r = d ? apply(q, ops) : { project: q, failed: [] }; if (!r.failed.length) yield { project: r.project, title: `${wet.map(t => name(t.id)).join(' and ')} ${wet.length > 1 || many(name(wet[0].id)) ? 'step' : 'steps'} back less at every kick${d ? `, ${d} dB louder` : ''}`, ops, tracks: wet.map(t => t.id), size: 1 + d * 0.7 }; }
}
function* ways(ctx, p, x, name) {
  const side = ctx.touched.filter(t => t.id !== ctx.a.tune && !ctx.a.bass.includes(t.id)), fresh = side.filter(t => t.fresh), others = fresh.length ? fresh : x.id === 'tune' ? side : [], all = d => others.length && others.map(t => levelOp(t.id, d));
  const kind = x.trouble ? 'tune' : x.id.split(':')[0], who = others.map(t => name(t.id)), said = who.length > 2 ? `${who.length} instruments` : who.map((n, i) => i ? lower(n) : n).join(' and ');
  if (kind === 'along') { yield step(p, [levelOp(x.tracks[0], x.by)], `${name(x.tracks[0])} placed below the tune`); return; }
  if (kind === 'low') for (const t of ctx.touched.filter(t => t.set && !t.fresh)) { const s = index(p).tracks.get(t.id).strip || {}, [hz, had] = s.low || [100, 0]; for (const d of [2, 4, 6]) for (const b of [0, 1.5]) { const bass = b ? ctx.a.bass.filter(id => id !== t.id) : []; yield step(p, [{ op: 'eq', tracks: [t.id], kind: 'low shelf', hz, db: had + d }, ...bass.map(id => levelOp(id, b))], chain([`${name(t.id)} ${verb(name(t.id), 'gets', 'get')} ${d} dB of low end back`, by(bass.map(name).join(' and '), bass.length ? b : 0)])); } }
  if (x.wish === 'bright' || x.wish === 'dark') for (const t of ctx.touched.filter(t => !t.fresh && (!ctx.about.length || ctx.about.includes(t.id)))) { const [hz, had] = index(p).tracks.get(t.id).strip?.high || [4000, 0]; for (const d of [2, 4, 6]) { const by = x.wish === 'bright' ? d : -d; yield step(p, [{ op: 'eq', tracks: [t.id], kind: 'high shelf', hz, db: Math.max(-12, Math.min(12, had + by)) }], `${name(t.id)} ${d} dB ${by > 0 ? 'brighter' : 'darker'}`); } }
  if (['low', 'tune', 'wish', 'lift'].includes(kind)) {
    if (kind !== 'lift' && kind !== 'wish') for (const d of [-1.5, -3, -4.5, -6, -8, -10]) yield step(p, all(d), `${said} ${-d} dB softer`); const bass = ctx.a.bass.filter(id => index(p).tracks.has(id));
    if (kind === 'low') for (const d of [1.5, 3, 4.5]) { yield step(p, bass.map(id => levelOp(id, d)), `${bass.map(name).join(' and ')} ${d} dB louder`); for (const e of [-1.5, -3, -4.5, -6]) yield step(p, [...(all(e) || []), ...bass.map(id => levelOp(id, d))], `${bass.map(name).join(' and ')} ${d} dB louder, ${lower(said || 'the others')} ${-e} dB softer`); }
    if (kind === 'tune' && ctx.a.tune) for (const d of [1.5, 3, 4.5]) { yield step(p, [levelOp(ctx.a.tune, d)], `${name(ctx.a.tune)} ${d} dB louder`); for (const e of [-1.5, -3, -4.5]) yield step(p, [...(all(e) || []), levelOp(ctx.a.tune, d)], `${name(ctx.a.tune)} ${d} dB louder, ${lower(said || 'the others')} ${-e} dB softer`); }
    if (kind === 'lift' || x.wish === 'big' || x.wish === 'loud') { const h = ctx.h; for (const d of [1, 1.5, 2, 3]) yield step(p, [{ op: 'level', tracks: ['all'], bars: `${h.whole[0]}-${h.whole[1]}`, db: d }], `${bare(h.name)} ${d} dB louder as a whole`); }
  }
}

/**
 * Listens to the version with ears that know the song before it, and puts right what it can by itself, the heaviest first. A repair stays only when it makes the whole better, not just its own point.
 */
export async function judge({ before, after, a: ha, b: hb1, verse, verseWas, scope, wish = '', notes = [], repair = true, last = false }) {
  const wishes = wishOf(wish), a = portrait(before, ha);
  const ctx = { settled: new Set(), wish, key: scope.main.key, isNew: scope.isNew, about: aboutOne(after, wish, scope.tracks), before, after, hb: ha, h: hb1, a, notes, wishes, touched: scope.tracks, verseWas, hook: scope.main.key === 'hook', verseLoud: verseWas ? measure(verseWas, before, facts(before)).loud : null }, name = id => index(after).tracks.get(id)?.name ?? id;
  ctx.chosen = chosen(ctx, wish, scope.main, scope.same); ctx.moved = ctx.chosen.moved; ctx.wanted = ctx.chosen.way;
  const quiet = after.tracks.filter(t => { const l = scope.tracks.find(k => k.id === t.id); return l && t.mute; }).length, onlyLess = !scope.added && !scope.whole && (scope.gone.length || quiet || scope.tracks.some(t => t.notes)) && scope.tracks.every(t => !t.fresh && !t.set && !t.ducked && !ctx.moved[t.id]); ctx.less = Boolean(onlyLess) || scope.alone; ctx.down = ctx.chosen.whole < 0 || wishes.includes('soft') && !ctx.about.length;
  const against = q => { const X = index(q).tracks, l = after.tracks.filter(t => X.has(t.id)).map(t => [t.id, dB(after, q, t.id, scope.main)]); return l.some(([id, d]) => d * ctx.wanted[id] < -0.01 || Math.abs(d) > MOST + 0.01 && !ctx.touched.some(t => t.id === id && t.fresh)) || Boolean(ctx.chosen.whole) && l.every(([, d]) => d * ctx.chosen.whole < -0.01); };
  if (Object.values(portrait(after, hb1).tracks).every(l => l === null)) { const b = portrait(after, hb1); return { ok: true, silent: true, unsure: false, found: [], left: [], done: [], steps: [], project: after, wishes: [], numbers: { before: slimmed(a), after: slimmed(b), now: slimmed(b), lift: null }, where: { name: bare(scope.main.name), bars: scope.main.bars }, thought: 0 }; }
  const t0 = performance.now(); let p = after, h = hb1, v = verse; const done = [], timed = [];
  // what doubles the tune is not a second tune: Mix Doctor and the Arranger would take the louder of them for the one to follow
  if (repair) for (const t of scope.tracks) if (t.fresh && a.tune && index(p).tracks.has(a.tune) && ['lead', 'vocal'].includes(facts(p).tracks.find(k => k.id === t.id)?.part) && doubles(p, t.id, a.tune, h)) p = setTrack(p, t.id, { role: 'backing' });
  const first = faults(ctx, p, h, v, newNotes(before, p, scope.spans)), found = first.list; let now = first;
  if (repair) {
    for (let k = 0; k < STEPS; k++) {
      const c = newNotes(before, p, scope.spans)[0]; if (!c) break; const item = standsOut(p).find(s => s.id === `check:${key(c)}`), r = item && mend(p, item); if (!r) break; if (newNotes(before, r.project, scope.spans).length >= newNotes(before, p, scope.spans).length) break; p = r.project; done.push({ for: c.text, title: r.title, project: p, notes: true });
    }
    for (const t of scope.tracks) if (t.fresh) { const ms = late(p, t.id); if (Math.abs(ms) > 25) { const r = apply(p, [{ op: 'groove', tracks: [t.id], push: -Math.round(ms) }]); if (!r.failed.length && r.project !== p) { p = r.project; const text = `${name(t.id)} ${verb(name(t.id), 'comes', 'come')} ${Math.abs(Math.round(ms))} ms ${ms > 0 ? 'after' : 'before'} the beat`; timed.push({ id: `time:${t.id}`, text, tracks: [t.id], score: 0.5 }); done.push({ for: text, title: `${name(t.id)} moved onto the beat`, project: p, notes: true }); } } }
    now = faults(ctx, p, h, v, newNotes(before, p, scope.spans));
    for (const t of now.list.filter(q => q.id.startsWith('setting:') && !(q.by * ctx.wanted[q.tracks[0]] < 0))) { const [id] = t.tracks; p = makeup(p, id, t.by); h = turned(h, id, t.by); v = v && turned(v, id, t.by); done.push({ for: t.text, title: `${name(id)} as loud as before`, tracks: [id], project: p }); } if (done.some(d => / as loud as before$/.test(d.title))) now = faults(ctx, p, h, v, newNotes(before, p, scope.spans));
    const settle = best => { p = best.project; h = best.h; v = best.v; now = best.next; done.push({ for: best.for, title: best.title, ops: best.ops, tracks: best.tracks, project: p }); };
    const tried = r => { if (against(r.project)) return { ...r, next: now, worth: -Infinity }; const nh = foretell(h, p, r.project), nv = v && foretell(v, p, r.project); const next = faults(ctx, r.project, nh, nv, newNotes(before, r.project, scope.spans)); return { ...r, h: nh, v: nv, next, worth: cost(now.list) - cost(next.list) - 0.04 * r.size }; };
    if (now.list.length) { let best = null; for (const r of lessRoom(ctx, p, name)) { const t = tried(r); if (t.worth > 0.1 && (!best || t.worth > best.worth)) best = t; } if (best) settle({ ...best, for: now.list[0].text }); }
    // Low end, tune and what is new pull at each other: they are weighed together before single points are looked at
    if (now.list.some(q => /^(low|tune|along|mix:(masked|clash|mud|boomy))/.test(q.id))) { let best = null; for (const r of balances(ctx, p, name)) { const t = tried(r); if (t.worth > 0.1 && (!best || t.worth > best.worth)) best = t; } if (best) settle({ ...best, for: now.list.filter(q => !best.next.list.some(k => k.id === q.id)).map(q => q.text).join('; ') || now.list[0].text }); }
    const skipped = new Set(); for (let k = 0; k < STEPS * 2; k++) {
      const s = now.list.find(q => !skipped.has(q.id) && !q.cannot && !q.id.startsWith('setting:')); if (!s) break; let best = null; const take = r => { if (!r) return; const t = tried({ size: 4, ...r }), left = t.next.list.find(q => q.id === s.id); if ((!left || left.score < s.score * 0.85) && t.worth > 0.08 && (!best || t.worth > best.worth)) best = { ...t, for: s.text }; };
      if (s.trouble) for (const long of tries(p, [h, ...(v ? [v] : [])], s.trouble)) {
        const cure = plain(long); if (cure.some(o => o.op === 'duck' && o.db > DEEPEST)) continue; const r = apply(p, cure); if (r.failed.length || r.project === p) continue; const own = s.trouble.tracks[0], set = own && !ctx.settled.has(own) && cure.some(o => o.op !== 'level' && o.tracks?.includes(own)); if (set) ctx.settled.add(own); const title = words(p, long), size = price(long) * 5 + 1;
        take({ project: r.project, title, ops: cure, size }); if (s.trouble.kind === 'clash') for (const d of [1.5, 3]) { const up = apply(r.project, [levelOp(own, d)]); if (!up.failed.length) take({ project: up.project, title: `${title}, ${lower(name(own))} ${d} dB louder`, ops: [...cure, levelOp(own, d)], size: size + d }); } if (set) ctx.settled.delete(own);
      }
      for (const r of ways(ctx, p, s, name)) take(r);
      if (best) { settle(best); if (s.trouble) ctx.settled.add(s.trouble.tracks[0]); } else skipped.add(s.id);
    }
  }
  if (!done.length) p = after;
  const gone = now.b, answer = answers(ctx, gone), hook = ctx.hook && verse ? gone.loud - measure(v, p, facts(p)).loud : null, slim = x => ({ id: x.id, text: x.text, tracks: x.tracks || [], bars: x.bars || scope.main.bars, score: Math.round(x.score * 100) / 100 });
  const A2 = index(after), unsure = !last && done.length > 0 && p.tracks.some(t => { const o = A2.tracks.get(t.id), eq = x => { const { comp, ...rest } = x?.strip || {}; return JSON.stringify([rest, x?.duck || 0]); }; return o && eq(o) !== eq(t); });
  return { ok: !now.list.length, unsure, found: [...found, ...timed].map(slim), left: now.list.map(slim), done: done.map(({ project, ...d }) => d), steps: done.map(d => d.project), project: p, wishes: answer, numbers: { before: slimmed(a), after: slimmed(first.b), now: slimmed(gone), lift: hook === null ? null : Math.round(hook * 10) / 10 }, where: { name: bare(scope.main.name), bars: scope.main.bars, isNew: scope.isNew }, thought: Math.round(performance.now() - t0) };
}
const slimmed = x => ({ loud: Math.round(x.loud * 10) / 10, low: Math.round(x.low * 100) / 100, wide: Math.round(x.wide * 10) / 10, dense: Math.round(x.dense * 100) / 100, bright: Math.round(x.bright * 10) / 10 });
