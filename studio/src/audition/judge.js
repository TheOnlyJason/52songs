import { facts } from '../brain/facts.js';
import { BANDS, db, spread } from '../doctor/ear.js';
import { examine, many, weigh } from '../doctor/examine.js';
import { ZONES, dot, measure } from '../doctor/measure.js';
import { index, setTrack } from '../model.js';
import { sounding } from '../score.js';
import { Hand, dB, newNotes } from './repair.js';
import { density, doubles, given } from './scope.js';
import { granted, wishOf } from './wish.js';

export const LIMIT = { low: 0.05, buried: 1.5, front: 1, setting: 1, along: [-10, -3.5], trouble: 0.25, lift: 1 };
const GOAL_ALONG = -6, signed = x => { const v = Math.round(x * 10) / 10; return `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)} dB`; }, verb = (who, one, more) => many(who) ? more : one;
const whole = l => l.reduce((a, b) => a + b, 0), bare = s => s.replace(/\s*\([^)]*\)/g, '').trim() || s;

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
/** What only plays the tune along is there to blend in. */
const blends = (p, h, id, ctx) => Boolean(ctx.a.tune && ctx.touched.some(t => t.id === id && t.fresh) && index(p).tracks.has(ctx.a.tune) && doubles(p, id, ctx.a.tune, h));
/** What the words ask for is not a fault of its own: louder drums may drown others, a brighter guitar may be sharp. */
const LOUD = ['boomy', 'harsh', 'mud', 'rumble', 'limiter', 'hollow', 'lopsided'], TONE = { bright: ['harsh'], dark: ['dull'], deep: ['boomy', 'rumble', 'mud'], lean: ['lift'], wide: ['hollow'], big: ['limiter', 'harsh'], loud: ['limiter'] };
function asked(ctx, t) { const way = ctx.wanted[t.tracks[0]]; return way > 0 && LOUD.includes(t.kind) || way < 0 && ['masked', 'lost'].includes(t.kind) || ctx.wishes.some(w => TONE[w]?.includes(t.kind)) && (!ctx.about.length || !t.tracks.length || t.tracks.some(id => ctx.about.includes(id))); }
/** One version against the song before: everything that got worse, the heaviest first, and what it would cost to leave it. */
export function faults(ctx, p, h, v, extra = []) {
  const { before, hb, a, notes, touched, wishes, less, isNew } = ctx, b = portrait(p, h), out = [], x = index(p), name = id => x.tracks.get(id)?.name ?? index(before).tracks.get(id)?.name, add = (id, score, text, more = {}) => { if (score > 0) out.push({ id, score: Math.min(score, 6), text, ...more }); };
  const verse = v ? [v] : [], was = ctx.was ||= new Map(weigh(before, [hb, ...(ctx.verseWas ? [ctx.verseWas] : [])], notes).map(t => [t.id, t.score])); if (!less) for (const t of examine(p, [h, ...verse], notes)) { if (t.kind === 'lift' && ctx.down || asked(ctx, t)) continue; const had = was.get(t.id) || 0; if (t.score - had > (was.has(t.id) ? LIMIT.trouble : 0)) add(`mix:${t.id}`, (t.score - had + 0.2) * (t.kind === 'lost' && blends(p, h, t.tracks[0], ctx) ? 0.6 : 1), t.title, { trouble: t, tracks: t.tracks, bars: t.bars }); }
  const lost = a.low - b.low; if (lost > LIMIT.low && !ctx.ownLow && !less && !isNew && !wishes.includes('lean') && !wishes.includes('bright')) add('low', 0.4 + (lost - LIMIT.low) * 12, `The low end is lost: ${Math.round(a.low * 100)} % of the sound before, ${Math.round(b.low * 100)} % now`, { tracks: b.bass, say: 'The low end is thinner than before' });
  if (!isNew && a.tune && b.tracks[a.tune] != null && !(ctx.wanted[a.tune] < 0)) { const s0 = ctx.stood ??= stands(hb, a.tune), s1 = stands(h, a.tune); if (s0 !== null && s1 !== null && s0 - s1 > LIMIT.buried && s1 < LIMIT.front) add('tune', 0.3 + (s0 - s1 - LIMIT.buried) / 3, `${name(a.tune)} no longer ${verb(name(a.tune), 'stands', 'stand')} out: ${signed(s0)} against the others before, ${signed(s1)} now`, { tracks: [a.tune], say: `${name(a.tune)} ${verb(name(a.tune), 'stands', 'stand')} out less than before` }); }
  // taken out on purpose is not lost: it has to play here and be silent all the same
  if (!isNew && !less && a.tune && b.tracks[a.tune] == null && a.tracks[a.tune] != null && x.tracks.get(a.tune) && !x.tracks.get(a.tune).mute && sounding(p, a.tune, h.from, h.to - 1e-3).length) add('gone', 1.5, `${name(a.tune)} ${verb(name(a.tune), 'plays', 'play')} the tune and cannot be heard any more`, { tracks: [a.tune], cannot: true });
  for (const t of touched) {
    const l0 = a.tracks[t.id], l1 = b.tracks[t.id]; if (l1 == null) continue;
    if (!isNew && !t.fresh && t.set && !t.notes && !t.ducked && l0 != null) { const goal = 20 * Math.log10(Math.max(given(p, t.id, h), 1e-4) / Math.max(given(before, t.id, hb), 1e-4)), d = l1 - l0 - goal; if (Math.abs(d) > LIMIT.setting && !(d * ctx.wanted[t.id] > 0)) add(`setting:${t.id}`, 0.3 + (Math.abs(d) - 1) / 3, `${name(t.id)} got ${Math.abs(d).toFixed(1)} dB ${d > 0 ? 'louder' : 'softer'} only through ${verb(name(t.id), 'its', 'their')} new settings`, { tracks: [t.id], by: -d, say: `${name(t.id)} got ${d > 0 ? 'louder' : 'softer'} only through ${verb(name(t.id), 'its', 'their')} new settings` }); }
    const tune = a.tune && a.tune !== t.id && b.tracks[a.tune] != null ? a.tune : null; if (t.fresh && tune && doubles(p, t.id, tune, h)) { const d = l1 - b.tracks[tune], [lo, hi] = LIMIT.along; if (d < lo || d > hi) add(`along:${t.id}`, 0.3 + Math.max(lo - d, d - hi) / 4, `${name(t.id)} ${verb(name(t.id), 'doubles', 'double')} the tune and ${verb(name(t.id), 'is', 'are')} ${d > 0 ? 'louder than' : d > hi ? 'as loud as' : 'hardly heard behind'} ${name(tune)}`, { tracks: [t.id], by: GOAL_ALONG - d }); }
  }
  for (const c of extra) add(`notes:${key(c)}`, 0.3 + c.weight, c.text, { tracks: c.tracks, bars: [c.bar, c.bar], cannot: true }); for (const w of answers(ctx, b)) if (!w.ok) add(`wish:${w.wish}`, w.wish === 'big' ? 1 : 0.6, `Not yet what was asked for. ${w.text}`, { wish: w.wish, say: w.text });
  if (v && ctx.verseWas && ctx.hook && !ctx.down && !less && !isNew) { const l0 = a.loud - ctx.verseLoud, l1 = b.loud - measure(v, p, facts(p)).loud; if (l0 - l1 > LIMIT.lift && l1 < 3) add('lift', 0.3 + (l0 - l1 - 1) / 3, `The hook rises less over the verse than before: ${signed(l0)} before, ${signed(l1)} now`, { say: 'The hook rises less over the verse than before' }); }
  return { list: out.sort((u, v) => v.score - u.score), b };
}
const PART = { drums: /\bdrums?\b|\bbeat\b/i, bass: /\b(bass|808|sub)\b/i, lead: /\b(melody|lead|tune)\b/i, vocal: /\b(vocals?|voice)\b/i, chords: /\bchords?\b/i, keys: /\bkeys\b/i, pad: /\bpads?\b/i };
const WHOLE = /\b(hook|chorus|drop|verse|bridge|intro|outro|song|track|mix|everything|whole|all|it)\b/i;
/** "Softer keys" is about the keys: then their own level is the answer, and nothing else about the whole is asked. */
const aboutOne = (p, wish, touched) => { const f = facts(p), l = f.tracks.filter(t => new RegExp(`\\b${t.name.replace(/[^\p{L}\p{N} ]/gu, '.')}\\b`, 'iu').test(wish)); const named = (l.length ? l : f.tracks.filter(t => PART[t.part]?.test(wish))).map(t => t.id); const mine = named.filter(id => touched.some(t => t.id === id)); return mine.length ? mine : !WHOLE.test(wish) && touched.length < 3 && !touched.some(t => t.fresh) ? touched.map(t => t.id) : []; };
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

const LOW = /\b(bass|808s?|sub|low end|bottom|kicks?|drums?|beat)\b/i;
/**
 * Listens to the version with ears that know the song before it. By itself it puts right only small things, only in the instruments of the change and only in its bars (repair.js);
 * the one other thing that matters most becomes an offer.
 */
export async function judge({ before, after, a: ha, b: hb, verse, verseWas, scope, wish = '', notes = [], repair = true }) {
  const t0 = performance.now(), wishes = wishOf(wish), a = portrait(before, ha), name = id => index(after).tracks.get(id)?.name ?? id, where = { name: bare(scope.main.name), bars: scope.main.bars, isNew: scope.isNew };
  const heardNow = portrait(after, hb); if (Object.values(heardNow.tracks).every(l => l === null)) return { ok: true, silent: true, found: [], left: [], done: [], steps: [], offer: null, project: after, wishes: [], numbers: { before: slimmed(a), after: slimmed(heardNow), now: slimmed(heardNow), lift: null }, where, thought: 0 };
  const ctx = { wish, key: scope.main.key, isNew: scope.isNew, about: aboutOne(after, wish, scope.tracks), before, after, hb: ha, a, notes, wishes, touched: scope.tracks, verseWas, hook: scope.main.key === 'hook', verseLoud: verseWas ? measure(verseWas, before, facts(before)).loud : null };
  const { moved, way, whole: all } = chosen(ctx, wish, scope.main, scope.same); Object.assign(ctx, { moved, wanted: way });
  const quiet = after.tracks.some(t => t.mute && scope.tracks.some(k => k.id === t.id)), onlyLess = !scope.added && !scope.whole && (scope.gone.length || quiet || scope.tracks.some(t => t.notes)) && scope.tracks.every(t => !t.fresh && !t.set && !t.sound && !t.ducked && !moved[t.id]); ctx.less = Boolean(onlyLess) || scope.alone; ctx.down = all < 0 || wishes.includes('soft') && !ctx.about.length;
  // another bass or other drums, or words about them: then the low end is what was asked for
  const part = id => facts(after).tracks.find(t => t.id === id)?.part; ctx.ownLow = LOW.test(wish) || scope.gone.length > 0 || scope.tracks.some(t => !t.fresh && ['bass', 'drums'].includes(part(t.id)) && (t.notes || t.sound || moved[t.id]));
  const against = q => { const X = index(q).tracks, l = after.tracks.filter(t => X.has(t.id)).map(t => [t.id, dB(after, q, t.id, scope.main)]); return l.some(([id, d]) => d * way[id] < -0.01) || Boolean(all) && l.every(([, d]) => d * all < -0.01); };
  const weighed = (p, h, v) => faults(ctx, p, h, v, newNotes(before, p, scope.spans)), first = weighed(after, hb, verse), hand = new Hand({ before, after, scope, h: hb, v: verse, faults: weighed, against }); let timed = [], offer = null;
  if (repair) {
    // what doubles the tune is not a second tune: Mix Doctor and the Arranger would take the louder of them for the one to follow
    for (const t of scope.tracks) if (t.fresh && a.tune && index(after).tracks.has(a.tune) && ['lead', 'vocal'].includes(part(t.id)) && doubles(after, t.id, a.tune, hb)) { hand.p = setTrack(hand.p, t.id, { role: 'backing' }); hand.h = { ...hand.h }; hand.v = hand.v && { ...hand.v }; hand.now = weighed(hand.p, hand.h, hand.v); }
    timed = hand.notes(); hand.levels(); const m = measure(hand.h, hand.p, facts(hand.p)), { sections } = facts(after), kind = sections.find(s => s.i === scope.main.i)?.kind, alike = ['hook', 'verse'].includes(scope.main.key) ? sections.filter(s => s.kind === kind && scope.spans.some(([a, z]) => a < s.to - 1e-3 && z > s.from + 1e-3)) : [], several = alike.length > 1, title = several ? `the ${/^hook/i.test(scope.main.name) ? 'hooks' : /^drop/i.test(scope.main.name) ? 'drops' : scope.main.key === 'verse' ? 'verses' : 'choruses'}` : bare(scope.main.name); offer = hand.offer({ tune: a.tune && index(after).tracks.has(a.tune) ? a.tune : null, bass: a.bass, against: m.lead?.against.slice(0, 3), section: { bars: (several ? alike.map(s => s.bars) : [scope.main.whole]).map(b => b.join('-')).join(', '), title } });
  }
  const { done, now, v } = hand, hook = ctx.hook && v ? now.b.loud - measure(v, hand.p, facts(hand.p)).loud : null, slim = x => ({ id: x.id, text: x.text, tracks: x.tracks || [], bars: x.bars || scope.main.bars, score: Math.round(x.score * 100) / 100 });
  return { ok: !now.list.length, found: [...first.list, ...timed].map(slim), left: now.list.map(slim), offer, done: done.map(({ project, ...d }) => d), steps: done.map(d => d.project), project: done.length ? hand.p : after, wishes: answers(ctx, now.b), numbers: { before: slimmed(a), after: slimmed(first.b), now: slimmed(now.b), lift: hook === null ? null : Math.round(hook * 10) / 10 }, where, thought: Math.round(performance.now() - t0) };
}
const slimmed = x => ({ loud: Math.round(x.loud * 10) / 10, low: Math.round(x.low * 100) / 100, wide: Math.round(x.wide * 10) / 10, dense: Math.round(x.dense * 100) / 100, bright: Math.round(x.bright * 10) / 10 });
