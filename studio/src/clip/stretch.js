import { index, round } from '../model.js';
import { runOf } from '../compile.js';
import { sounding } from '../score.js';
import { newId, taken } from '../times.js';
import { woven } from '../mixer/lines.js';
import { heard, phrases, share, singers, textOf, tuneOn, voiceOf } from './scene.js';

const EPS = 1e-6, LEAST = 15, MOST = 30, EARLY = 0.12;
export const LIMITS = { least: LEAST, most: MOST };
const flat = s => String(s).toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]+/gu, '');
export const secondsOf = (p, beats) => beats * 60 / p.bpm;

/** the clip as a song of its own that begins at beat 0. parts: [{from, len, at, only?: (track id) => bool}] in beats; only: these instruments, the others are silent there */
export function lay(p, parts, len) {
  const { pats, tracks } = index(p), clips = [], ids = new Set(), times = []; let n = 0;
  for (const s of parts) {
    const end = s.from + s.len, plays = s.only || (() => true);
    for (const c of p.clips) {
      const q = pats.get(c.p); if (c.t >= end - EPS || c.t + c.len <= s.from + EPS || !plays(q.track)) continue;
      const t = Math.max(c.t, s.from), late = t - c.t, over = c.t + c.len - Math.min(c.t + c.len, end), run = runOf(tracks.get(q.track), c), o = { ...c, id: `k${n++}`, t: round(s.at + t - s.from), len: round(c.len - late - over) };
      if (late > EPS) o.off = round(((c.off || 0) + late) % q.len); if (run !== undefined) o.w = round(run + late);
      if (c.fi && late > EPS) o.fa = round((c.fa || 0) + late); if (c.fo && over > EPS) o.fz = round((c.fz || 0) + over); if (c.e && (late > EPS || over > EPS)) o.e = taken(c.e, late, o.len).map(e => ({ ...e, t: round(e.t - late) }));
      clips.push(o);
    }
    for (const e of p.times?.length ? taken(p.times, s.from, s.len) : []) if (e.track ? plays(e.track) : !s.aside) { const id = e.id && !ids.has(e.id) ? e.id : newId(); ids.add(id); times.push({ ...e, id, t: round(e.t - s.from + s.at) }); }
  }
  const whole = parts.filter(s => !s.aside), curves = o => { if (!o?.lines) return o; const { lines, ...rest } = o, l = Object.fromEntries(Object.entries(lines).map(([k, l]) => [k, woven(whole.map((s, i) => ({ l, from: s.from, to: s.at, len: i < whole.length - 1 ? s.len : Infinity })))]).filter(([, l]) => l.length)); return Object.keys(l).length ? { ...rest, lines: l } : rest; };
  const { times: _, ...rest } = p;
  // an effect window belongs to a place in the song: here every block brings along how far into it it was (w)
  return { ...rest, length: len, clips: clips.sort((a, b) => a.t - b.t), sections: [{ name: 'Clip', t: 0, len, hook: true, i: 0 }], tracks: p.tracks.map(t => curves(t.fx.some(u => u.on) ? { ...t, fx: t.fx.map(u => u.on ? { ...u, on: [] } : u) } : t)), ...(p.groups ? { groups: p.groups.map(curves) } : {}), ...(p.mix ? { mix: curves(p.mix) } : {}), ...(times.length ? { times: times.sort((a, b) => a.t - b.t) } : {}) };
}
/** where in the song a beat of the clip comes from */
export const placeIn = parts => beat => { const s = parts.findLast(k => !k.aside && beat >= k.at - EPS) || parts[0]; return s.from + Math.min(Math.max(beat - s.at, 0), s.len - EPS); };

const down = (p, b) => { const at = Math.floor(b + 0.02), early = p.tracks.flatMap(t => t.kind === 'audio' ? [] : sounding(p, t.id, at - EARLY, at - EPS)).map(h => h.t); return Math.max(Math.min(at, ...early), 0); };
const holds = (p, s) => { if (s.title) return true; const name = flat(p.title.replace(/\(.*?\)/g, '')); return name.length > 2 && flat(textOf(s)).includes(name); };
/** the line with the title in this stretch, or the first one that is sung: {t, title: bool} */
function opening(p, from, to) {
  const lead = voiceOf(p, from, to), l = lead ? phrases(p, from, to, lead.id) : []; if (!lead) return null; const title = l.find(s => holds(p, s)); if (title) return { t: title.syl[0].t, title: true };
  const t = l[0]?.syl[0].t ?? tuneOn(p, lead.id, from, to - EPS)[0]?.t; return t === undefined ? null : { t, title: false };
}
/** the stretch of the song that makes the best clip: a hook that somebody has sung, else the fullest one, whole bars, 15 to 30 s if it has them, with the title line in it */
export function choose(p, facts, among) {
  const known = s => facts?.sections?.find(f => Math.abs(f.from - s.t) < EPS), hooks = p.sections.filter(s => known(s)?.hook ?? s.hook), list = among ? [among] : hooks.length ? hooks : p.sections, bar = p.bar, bars = s => Math.max(Math.round(s.len / bar), 1), secs = n => secondsOf(p, n * bar);
  const energy = s => known(s)?.energy ?? 0, good = s => energy(s) + (secs(bars(s)) >= LEAST && secs(bars(s)) <= MOST ? 0.3 : 0) - (secs(bars(s)) < LEAST / 2 ? 0.5 : 0) + (opening(p, s.t, s.t + s.len)?.title ? 0.2 : 0) + (share(p, s.t, s.t + s.len) > 0.3 ? 3 : 0), s = [...list].sort((a, b) => good(b) - good(a) || a.t - b.t)[0];
  let from = s.t, n = bars(s); if (secs(n) > MOST) { const most = Math.max(Math.floor(MOST / secs(1)), 1), keep = most >= 8 ? most - most % 4 : most >= 4 ? most - most % 2 : most, at = opening(p, s.t, s.t + s.len); if (at?.title) from = s.t + Math.min(Math.floor((at.t - s.t) / bar + 0.02), n - keep) * bar; n = keep; }
  return { from, to: from + n * bar, name: s.name };
}

/** a line of the voice that only begins at the very end of the stretch belongs to what comes next */
const silentFrom = (p, lead, to) => { const h = lead ? tuneOn(p, lead.id, to - p.bar, to - EPS).filter(x => x.c.t >= to - p.bar && x.c.t + x.c.len > to + 0.5) : []; return h.length ? Math.min(...h.map(x => x.t)) : to; };
/** beats the voice comes in before the stretch */
const pickup = (p, lead, from) => { const h = lead ? tuneOn(p, lead.id, Math.max(from - p.bar, 0), from - EPS).filter(x => x.c.t + x.c.len > from + 0.1 && x.c.t >= from - p.bar - EPS) : []; return h.length ? from - Math.min(...h.map(x => x.t)) : 0; };
/** a stretch with its voice: the upbeat before it comes along, the one at its end stays out. mute: without the voice */
function stretch(p, lead, from, to, at, { mute, clear = 0, open } = {}) {
  if (!lead) return [{ from, len: to - from, at }]; const voices = singers(p, lead), up = Math.min(pickup(p, lead, from), at - clear), end = open ? to : silentFrom(p, lead, to), band = { from, len: to - from, at, only: id => !voices.has(id) };
  return mute ? [band] : [band, { from: from - Math.max(up, 0), len: end - from + Math.max(up, 0), at: at - Math.max(up, 0), only: id => voices.has(id), aside: true }];
}
const done = (p, parts, len, more = {}) => ({ p: lay(p, parts, len), len, where: placeIn(parts), names: [], ...more });

/** the hook with its words. first: begins with the title line, and what stood before it goes to the end */
export function sing(p, { from, to, first = true }) {
  const lead = voiceOf(p, from, to), len = to - from, o = opening(p, from, to), up = pickup(p, lead, from), late = o && (o.title || o.t - from >= p.bar - 0.02), a = !first ? from : late && !(up && !o.title) ? down(p, o.t) : up ? down(p, from - up) : from;
  const turned = a > from + EPS, round_ = at => turned ? [...stretch(p, lead, a, to, at), ...stretch(p, lead, from, a, at + to - a)] : stretch(p, lead, a, a + len, at), twice = first && secondsOf(p, len) < LEAST && secondsOf(p, len * 2) <= MOST + 1;
  return done(p, twice ? [...round_(0), ...round_(len)] : round_(0), twice ? len * 2 : len, { turned: turned && o.title, twice });
}

const ORDER = ['drums', 'perc', 'bass', 'chords', 'keys', 'pad', 'lead', 'backing', 'vocal'], playing = (p, from, to) => { const on = heard(p); return new Set(p.tracks.filter(t => on(t) && sounding(p, t.id, from, to - EPS).length).map(t => t.id)); };
/** the first bar with the whole band: a bar of clicks before the hook is no beginning for these two */
const bandIn = (p, from, to) => { for (let b = from; b < to - p.bar; b += p.bar) if (playing(p, b, b + p.bar).size > 2) return b; return from; };
/** as many bars as fit into `most` seconds and do not end inside a line that is sung */
function lengths(p, lead, a, to, most) {
  const n = Math.max(Math.min(Math.floor((to - a) / p.bar + 0.02), Math.floor(most / secondsOf(p, p.bar))), 1), lines = lead ? phrases(p, a, to, lead.id).filter(l => l.syl[0].w).map(l => [l.syl[0].t, l.syl.at(-1).t]) : [];
  const good = k => { const end = a + k * p.bar, cut = lines.some(([x, y]) => x < end - EPS && y > end - EPS && end - x > p.bar * 0.5), said = !lines.length || lines.some(([, y]) => y < end); return k - (cut ? 100 : 0) - (said ? 0 : 200) - (k % 2 ? 1.5 : 0) - (k % 4 ? 1 : 0); }; let best = n; for (let k = n; k > 0; k--) if (good(k) > good(best)) best = k; return best;
}
/** the bars of the hook that a clip can begin with before the hook is taken apart: {from, n}, or null. With words it has to hold the whole first line */
function taste(p, lead, a, to) {
  const { bar } = p, one = secondsOf(p, bar), all = Math.floor((to - a) / bar + 0.02), first = lead && phrases(p, Math.max(a - bar / 2, 0), to, lead.id).find(l => l.syl.at(-1).t > a); if (first) { const from = down(p, first.syl[0].t), n = Math.ceil((first.syl.at(-1).t + Math.min(first.syl.at(-1).l, 0.5) - from) / bar - 0.05); return n > 0 && n < all && n * one <= 4.8 && from - a < bar ? { from, n } : null; }
  const n = Math.max(Math.round(2.2 / one), 1), full = b => playing(p, b, b + bar).size * 2 + (lead ? 3 * Math.min(tuneOn(p, lead.id, b, b + n * bar / 2 - EPS).length, 3) + Math.min(tuneOn(p, lead.id, b, b + n * bar - EPS).length, 4) : 0); if (n >= all) return null; let best = 0; for (let k = n; k + n <= Math.min(all, 8); k += n) if (full(a + k * bar) > full(a + best * bar) + 1) best = k; return { from: a + best * bar, n, open: true };
}
/** a taste of the whole hook, then instrument by instrument, each with its name, then the whole hook */
export function built(p, { from, to }) {
  const lead = voiceOf(p, from, to), { bar } = p, o = opening(p, from, to), a = o?.title ? Math.min(Math.max(from + Math.ceil((o.t - from) / bar - 0.5) * bar, from), to - bar) : bandIn(p, from, to), one = secondsOf(p, bar), step = one > 1.6 ? 1 : 2, here = playing(p, a, a + step * bar), voices = singers(p, lead);
  let band = p.tracks.filter(t => !voices.has(t.id) && here.has(t.id) && ORDER.includes(t.role)).sort((x, y) => ORDER.indexOf(x.role) - ORDER.indexOf(y.role)); const try_ = taste(p, lead, a, to), begun = try_ ? try_.n : 0, room = MOST - begun * one, hook = lengths(p, lead, a, to, Math.min(room - step * one * Math.min(band.length, 3), 17)); band = band.slice(0, Math.max(Math.min(5, Math.floor((room - hook * one) / (step * one))), 1)); if (band.length < 2) return null;
  const on = new Set(), parts = [], names = []; let at = begun * bar; if (try_) parts.push(...stretch(p, lead, try_.from, try_.from + at, 0, { open: try_.open })); band.forEach((t, i) => { on.add(t.id); const now = new Set(on); parts.push({ from: a, len: step * bar, at, only: id => now.has(id) }); names.push({ from: at, to: at + step * bar, text: `${i ? '+ ' : ''}${/^answer/i.test(t.name) ? 'second tune' : t.name.toLowerCase()}`, color: t.color, track: t.id }); at += step * bar; });
  const end = a + hook * bar, up = Math.min(pickup(p, lead, a), bar / 2); parts.push(...stretch(p, lead, a, end, at, { clear: at - bar / 2 })); names.at(-1).to -= up; return done(p, parts, at + end - a, { names, hookAt: at, taste: begun * bar });
}
/** the hook, then the same bars without the voice, for somebody who answers with a video of their own */
export function turn(p, { from, to }) {
  const lead = voiceOf(p, from, to); if (!lead) return null; const o = opening(p, from, to), a = o?.title ? down(p, o.t) : bandIn(p, from, to), voices = singers(p, lead), n = lengths(p, lead, a, to, MOST / 2 + 0.6), len = n * p.bar, up = pickup(p, lead, a); if (![...playing(p, a, a + len)].some(id => !voices.has(id))) return null;
  return done(p, [...stretch(p, lead, a, a + len, 0), ...stretch(p, lead, a, a + len, len, { mute: true })], len * 2, { turnAt: len, lead: lead.id, voices, up });
}
/** what a kind is called for this song: nobody can sing along with a hook that has no words */
export const kindFor = (kind, worded) => { const k = KINDS.find(x => x.id === kind); return worded || !k.plain ? k : { ...k, name: k.plain[0], about: k.plain[1] }; };
export const KINDS = [
  { id: 'sing', name: 'Sing it', about: 'The words on the tune', plain: ['The hook', 'The hook as it is, with its chords'], make: sing },
  { id: 'built', name: 'Built up', about: 'A taste of the hook, one instrument after the other, then all of it', make: built },
  { id: 'turn', name: 'Your turn', about: 'With the voice, then without it, for people to answer', make: turn },
];
