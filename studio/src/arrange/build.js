import { runUps } from './runup.js';
import { addTrack, faded, index, prepare, round, splitClips } from '../model.js';
import { named, transposed } from '../brain/corrections.js';
import { said } from '../brain/harmony.js';
import { facts, kindOf } from '../brain/facts.js';
import { tidy } from '../bend.js';
import { isSampler, zoned } from '../zones.js';
import { followed } from './onward.js';
import { newId, taken as within } from '../times.js';
import { HARMONIC } from '../ghost/compose.js';
import { makerOf } from '../maker.js';
import { homeAt } from './home.js';
import { linesOf, sounding } from '../score.js';
import { inKey, parseKey } from '../theory.js';
import { minding, slept } from './asleep.js';
import { EPS, cropped, mod, read, written } from './cast.js';
import { readWith } from './spare.js';
import { gapsIn, maybeTune } from './band.js';
import { SUNG, beneath, fill, echoed, faded as dying, heldEnd, hush, onWord, landing, leadIn, movedTo, newChord, played, says, ring, stabs, stir, together, turn, turnUp, whole } from './moves.js';
const LEVEL = { quiet: 0.72, soft: 0.85 }, FILTER = { muffled: [58, 112], dull: [76, 76] }, OWN = 'transitions';
export const isOwn = t => t.id === OWN;
// A tune and a held chord that never met in the loop can rub: the chord gives way, for it has other notes
function settle(p, S, M, k, parts) {
  const pc = (T, m) => mod(Math.round(m.n + (T.track.tr || 0)), 12), of = part => p.tracks.map(t => M.tracks.get(t.id)).filter(T => T.part === part && !T.kit && T.track.kind !== 'audio' && parts.get(T.id)[k]), tunes = of('melody').concat(of('counter')).flatMap(T => parts.get(T.id)[k].filter(m => m.l >= 0.4 && Math.abs(m.t - Math.round(m.t)) < 0.05).map(m => ({ t: m.t, z: m.t + m.l, pc: pc(T, m) }))); if (!tunes.length) return;
  const loop = new Set(M.own.filter(T => ['melody', 'counter'].includes(T.part) && !T.kit).flatMap(T => T.notes.map(m => pc(T, m))));
  for (const T of of('chords').concat(of('pad'))) {
    const l = parts.get(T.id)[k], own = new Set((S.with?.[T.id] || []).length ? [] : T.notes); if (own.size && loop.size && !S.order) continue; const size = new Map(); for (const m of l) size.set(Math.round(m.t * 24), (size.get(Math.round(m.t * 24)) || 0) + 1);
    const rubs = m => m.l >= 0.4 && size.get(Math.round(m.t * 24)) >= 3 && tunes.some(q => q.t < m.t + m.l - 0.3 && q.z > m.t + 0.3 && [1, 11].includes(mod(q.pc - pc(T, m), 12)));
    parts.get(T.id)[k] = l.filter(m => { if (!rubs(m)) return true; const at = Math.round(m.t * 24); if (size.get(at) < 3) return true; size.set(at, size.get(at) - 1); return false; });
  }
}
// Drums that roll towards the hook are as loud as the hook itself, and the tune, which has long notes there, drowns: the roll climbs from below, and the tune comes forward
function under(S, H, M, k, parts) {
  const beat = M.of('drums').filter(T => parts.get(T.id)?.[k] && parts.get(T.id)[k + 1]), hits = (T, l) => l.filter(m => ['kick', 'snare', 'clap'].includes(T.kit?.part[T.track.voices[m.x || 0]?.row ?? 0])).reduce((n, m) => n + m.v ** 2, 0), here = beat.reduce((n, T) => n + hits(T, parts.get(T.id)[k]), 0) / S.bars, there = beat.reduce((n, T) => n + hits(T, parts.get(T.id)[k + 1]), 0) / H.bars; if (!(here > there * 0.8) || !there) return;
  const by = Math.max(Math.sqrt(there * 0.5 / here), 0.5), louder = f => (T, l) => parts.get(T.id)[k] = l.map(m => ({ ...m, v: round(m.v * f(m)) }));
  for (const T of beat) louder(m => by + (1 - by) * 0.7 * Math.min(Math.max(m.t / (S.bars * M.bar), 0), 1) ** 2)(T, parts.get(T.id)[k]); for (const T of M.of('melody')) if (T.track.kind === 'notes' && !T.mine && parts.get(T.id)?.[k]) louder(() => 1.25)(T, parts.get(T.id)[k]);
}
// A phrase of the page's tune that is put under other chords, or has other notes there than in its loop, must not lie a semitone beside the band. What the loop itself has is meant like that, and what somebody wrote is theirs
function agree(p, S, M, k, parts) {
  const all = p.tracks.map(t => M.tracks.get(t.id)).filter(T => T && !T.kit && T.track.kind !== 'audio' && parts.get(T.id)?.[k]), pitch = (T, m) => Math.round(m.n + (T.track.tr || 0)), band = all.filter(T => ['chords', 'pad', 'bass'].includes(T.part)).flatMap(T => parts.get(T.id)[k].map(m => ({ t: m.t, z: m.t + m.l, n: pitch(T, m) }))), long = M.bars * M.bar;
  for (const T of all.filter(T => T.part === 'melody' && !T.mine)) {
    const x = context(asWritten(S), T, M), rubs = (m, n) => band.some(o => Math.min(o.z, m.t + m.l) - Math.max(o.t, m.t) >= 0.4 && [1, 11].includes(mod(n - o.n, 12))), known = m => T.notes.some(o => o.n === m.n && Math.abs(mod(m.t - o.t + long / 2, long) - long / 2) < 0.05);
    parts.get(T.id)[k] = parts.get(T.id)[k].map(m => { const n = pitch(T, m); if (m.l < 0.45 || !rubs(m, n) || known(m)) return m; const c = x.chord(m.t), by = c && [-1, 1, -2, 2, -3, 3, -4].find(d => c.pcs.has(mod(n + d, 12)) && inKey(n + d, M.key) && n + d + (S.lift || 0) <= SUNG && !rubs(m, n + d)); return by ? { ...m, n: m.n + by } : m; });
  }
}
const text = m => `${Math.round(m.t * 1000)}|${m.n}|${Math.round(m.l * 1000)}|${m.v}|${m.x}|${m.u}|${m.p || 0}|${m.h || 0}|${m.w || ''}${m.s ? JSON.stringify(m.s) : ''}`, inOrder = l => [...l].sort((a, b) => a.t - b.t || a.n - b.n);
export const takeOf = (plan, s) => s.take || plan.take;
export const sourceOf = (p, plan, s) => s.loops || s.ending ? readWith(p, takeOf(plan, s), s.kind, s.loops, s.ending, s.bars) : read(p, takeOf(plan, s));

// counted from the end, so that a section whose length is changed by hand still leads into the next one. A beat goes on through its own bars
// a bar in which everybody holds their breath comes on top of the bars of the music, and a section that is cut short stops before its last one
const played_ = S => S.bars - (S.breath || 0) + (S.early || 0), asWritten = S => { const { breath, early, ...rest } = S; return breath || early ? { ...rest, bars: played_(S) } : S; };
const takeBar = (S, M, b, T) => S.order?.length && !T?.kit ? S.order[mod(b - played_(S), S.order.length)] % M.bars : mod((S.at || 0) + b, M.bars);
function lay(S, T, M) {
  const { bar } = M, out = []; let l = []; const bars = Array.from({ length: M.bars }, () => []), lead = T.notes.filter(m => m.t < -EPS); for (const m of T.notes) if (m.t >= -EPS) bars[Math.min(Math.floor(m.t / bar + EPS), M.bars - 1)].push(m);
  for (let b = 0; b < S.bars; b++) {
    const sb = takeBar(S, M, b, T), d = (b - sb) * bar; if (!sb && lead.length && !(b && b === S.bars - 1 && [S.end || []].flat().includes('ring'))) { const a = round(b * bar + lead[0].t); l = l.filter(m => m.t < a - EPS).map(m => m.t + m.l > a && !T.kit ? { ...m, l: round(a - m.t) } : m); for (const m of lead) l.push({ ...m, t: round(b * bar + m.t) }); }
    for (const m of bars[sb]) l.push({ ...m, t: round(m.t + d) });
  }
  out.push(...l); return out;
}
const context = (S, T, M, bars = S.bars) => ({ S, T, M, bars, bar: M.bar, len: bars * M.bar, key: M.key, tr: T.track.tr || 0, chord: t => { const b = Math.floor(t / M.bar + EPS); return M.chord(takeBar(S, M, b) * M.bar + Math.max(t - b * M.bar, 0)); }, alone: S.play.filter(id => { const k = M.tracks.get(id); return k?.notes.length && !k.kit; }).length < 2 });

// Where somebody has sung, the tune is silent, but its words are the ones that are sung: they go wherever the recording goes
function guided(p, clips, used, ids, id) {
  const x = index(p), trackOf = c => x.tracks.get(x.pats.get(c.p)?.track), guides = p.clips.filter(c => trackOf(c).kind === 'notes' && x.pats.get(c.p).notes.some(m => m.w)); if (!guides.length) return; const flips = minding(p), live = clips.filter(c => !c.mute).map(c => [trackOf(c)?.id, c]);
  for (const n of [...clips]) {
    if (trackOf(n)?.kind !== 'audio' || flips.has(trackOf(n).voices[x.pats.get(n.p).notes[0]?.x || 0]?.layers[0].y.slice(1))) continue; const o = p.clips.find(c => c.p === n.p && !c.mute && (n.off || 0) >= (c.off || 0) - EPS && (n.off || 0) < (c.off || 0) + c.len); if (!o) continue; const by = round(n.t - o.t - (n.off || 0) + (o.off || 0)), from = Math.floor(n.t / p.bar + EPS) * p.bar, to = Math.ceil((n.t + n.len) / p.bar - EPS) * p.bar;
    for (const g of guides) {
      if (g.t >= o.t + o.len - EPS || g.t + g.len <= o.t + EPS) continue; const a = Math.max(g.t + by, from), z = Math.min(g.t + by + g.len, to), track = trackOf(g).id, over = c => c.t < z - EPS && c.t + c.len > a + EPS; if (z - a < EPS || live.some(([t, c]) => t === track && over(c)) || clips.some(c => c.p === g.p && over(c))) continue;
      const late = round(a - g.t - by), { off: _, fi: __, fo: ___, bus, e: ____, ...rest } = g, off = round(mod((g.off || 0) + late, x.pats.get(g.p).len)); used.add(g.p); clips.push({ ...rest, ...(bus ? { bus } : {}), id: id(g.id.replace(/~.*$/, '').slice(0, 45), ids), t: round(a), len: round(z - a), ...(off > EPS ? { off } : {}), mute: true });
    }
  }
}
// Every sung note knows its line: a line is sung whole or not at all, and never cut by a loop that begins in its middle. A tune without words is not cut there either: it may get them later, and then the same line has to be found in every hook
function lined(p, M, T) {
  const sung = T.notes.some(m => m.w); if (T.track.kind !== 'notes' || !sung && T.part !== 'melody') return null; const cross = Array(M.bars).fill(false);
  linesOf(p, M.from, M.to, { track: T.track.id, tune: !sung }).forEach((l, i) => { const own = T.notes.filter(m => (m.w || !sung) && m.t >= l.from - M.from - 0.05 && m.t < l.to - M.from - 0.02).sort((a, b) => a.t - b.t); if (sung) own.forEach((m, k) => { m.ln = i + 1; m.lk = k; m.lz = own.length; }); if (own.length) for (let b = Math.floor(own[0].t / M.bar + EPS); b < Math.floor(own.at(-1).t / M.bar + EPS); b++) if (b >= 0) cross[b] = true; }); return cross;
}
function wholeLines(l) {
  const runs = []; let run = null; for (const m of inOrder(l)) { if (!m.ln) continue; if (!run || run.ln !== m.ln || m.lk <= run.k) runs.push(run = { ln: m.ln, k: -1, notes: new Set(), z: m.lz }); run.k = m.lk; run.notes.add(m); } const torn = new Set(runs.filter(x => x.notes.size < x.z).flatMap(x => [...x.notes])); return torn.size ? l.map(m => { if (!torn.has(m)) return m; const { w: _, br: __, ln: ___, ...rest } = m; return rest; }) : l;
}
const LOW = 57, sungIn = q => q.tracks.filter(t => t.kind === 'notes' && !t.mute && ['lead', 'vocal'].includes(t.role)).flatMap(t => sounding(q, t.id).map(m => m.n)), topOf = q => Math.max(0, ...sungIn(q)), lowOf = q => Math.min(...sungIn(q));
/**
 * The song of a plan. A tune of a style that would climb beyond G5 is for nobody's voice: while no word is written and nobody has sung, the whole song goes a few steps lower, and what is still too high turns round below.
 * What somebody wrote or sang stays in its key.
 */
export function build(p, plan) {
  const q = make(p, plan), over = topOf(q) - SUNG, x = index(p), tunes = p.tracks.filter(t => ['lead', 'vocal'].includes(t.role)); if (over <= 0 || plan.sections.some(s => s.same || s.home) || !tunes.length || p.tracks.some(t => t.kind === 'audio' && !['drums', 'perc', 'fx'].includes(t.role)) || p.patterns.some(k => k.notes.some(m => m.w || m.s)) || tunes.some(t => written(p, t.id))) return q;
  // exactly as low as it has to be would put all songs of a style into one key; but its verses are to stay above A3
  const more = mod(p.patterns.filter(k => k.track === tunes[0].id).reduce((n, k) => n + k.notes.reduce((a, m, i) => a + Math.round(m.n) * (i % 7 + 1), 0), Math.round(p.bpm)), 3); const room = Math.max(lowOf(q) - over - LOW, 0); return make(lower(p, Math.min(over + Math.min(more, room), 6)), plan, SUNG);
}
// the bass goes along down to where small speakers still have it, else it goes up instead
function lower(p, by) {
  const key = parseKey(p.key), name = `${NAMES[mod(key.tonic - by, 12)]} ${p.key.split(' ').slice(1).join(' ') || 'major'}`, low = new Map(p.tracks.filter(t => t.kind === 'notes' && t.role !== 'fx').map(t => { const l = p.patterns.filter(q => q.track === t.id).flatMap(q => q.notes.map(m => m.n + (t.tr || 0))); return [t.id, t.role === 'bass' && Math.min(...l) - by < 24 ? 12 - by : -by]; }));
  return prepare(transposed({ ...p, key: name, patterns: p.patterns.map(q => low.has(q.track) ? { ...q, notes: q.notes.map(m => ({ ...m, n: m.n + low.get(q.track) })) } : q) }, -by));
}
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
function make(p, plan, roof = null) {
  const { bar } = p, secs = [], extra = [], tapes = [], written = p.patterns.some(q => q.part); let at = 0;
  plan.sections.forEach((S, i) => { const M = sourceOf(p, plan, S), end = new Set([S.end || []].flat()); secs.push({ S: { ...S, n: plan.sections.slice(0, i).filter(k => k.kind === S.kind).length }, M, end, t: at, len: S.bars * bar }); at = round(at + S.bars * bar); });
  const crossing = new Map(); for (const { M } of secs) for (const T of M.tracks.values()) if (T.notes.length && !crossing.has(T)) crossing.set(T, lined(p, M, T));
  // the last round of a section may go another way home: one other chord that the tune can live with
  const roads = new Map(secs.filter(({ S }) => ['other', 'quick'].includes(S.turn)).flatMap(({ S, M }) => { const W = asWritten(S), T = M.of('melody')[0], b = W.bars - 2, c = T && b > 3 ? newChord(context(W, T, M), b) : null; return c ? [[S, { b, c, half: S.turn === 'quick' }]] : []; }));
  const roadOf = S => [...roads].find(([k]) => k === S || k.name === S.name && k.turn === S.turn)?.[1], otherwise = x => { const r = roadOf(x.S); if (!r) return x; const { chord } = x, from = (r.b + (r.half ? 0.5 : 0)) * bar, there = { root: r.c[0], pcs: new Set(r.c) }; return { ...x, chord: t => t >= from - EPS && t < (r.b + 1) * bar - EPS ? there : chord(t) }; };
  const parts = new Map(); for (const t of p.tracks) parts.set(t.id, secs.map(({ S, M }) => {
    const T = M.tracks.get(t.id); if (!S.play.includes(t.id) || !T.notes.length) return null; const W = asWritten(S), raw = lay(W, T, M); const ways = S.with?.[t.id] || []; if ((S.same && !ways.length) || t.kind === 'audio') return raw; const x = otherwise(context(W, T, M)), l = played(raw, ways.filter(w => !LEVEL[w]), x); return S.same || S.loops?.[t.id] || S.ending?.[t.id] ? l : S.hook && S.n && !written && x.M.own.some(k => k.part === 'bass' && k.track.kind !== 'audio') ? together(stir(turn(l, x), x), x) : stir(turn(l, x), x);
  }));
  secs.forEach(({ S, M }, k) => {
    const T = M.of('melody')[0], ways = S.with?.[T?.id] || []; if (S.same || !T || !ways.some(w => ['line', 'crown'].includes(w)) || !parts.get(T.id)[k]) return; const was = lay(S, T, M), now = parts.get(T.id)[k];
    for (const V of [...M.of('backing'), ...M.of('counter')]) { const row = parts.get(V.id); if (row[k] && V.track.kind === 'notes') row[k] = followed(row[k], context(S, V, M), was, now, T.track.tr || 0); }
  });
  if (roof !== null) secs.forEach(({ S, M }, k) => { const W = asWritten(S); for (const T of M.of('melody')) { const l = parts.get(T.id)[k]; if (l) parts.get(T.id)[k] = beneath(l, otherwise(context(W, T, M)), roof - (S.lift || 0)); } });
  secs.forEach(({ S, M, end }, k) => {
    if (S.same) return; const W = asWritten(S), road = roadOf(S), long = W.bars * bar, got = T => parts.get(T.id)[k], live = M.own.filter(T => T.track.kind !== 'audio' && got(T)?.length), tunes = live.filter(T => T.part === 'melody'), others = live.filter(T => ['backing', 'counter'].includes(T.part));
    for (const T of live) if (!T.kit && T.part !== 'melody' && T.part !== 'fx' && !maybeTune(T)) { const x = context(W, T, M), row = parts.get(T.id); if (road) row[k] = movedTo(row[k], x, road.b, road.c, road.half); if (S.turn === 'held' && ['chords', 'pad', 'bass'].includes(T.part)) row[k] = heldEnd(row[k], x); }
    // two instruments on the same notes are one instrument: the one that sings along keeps them
    const line = l => l.filter((m, i) => !l.some((q, k) => k !== i && Math.abs(q.t - m.t) < 0.04)), voice = others[0]; if (voice && !S.with?.[voice.id]?.includes('under')) { const sung = got(voice).map(m => [m.t, mod(Math.round(m.n + (voice.track.tr || 0)), 12)]); for (const T of live) if (T !== voice && !T.kit && !['melody', 'bass', 'pad', 'fx'].includes(T.part) && !maybeTune(T)) { const l = got(T), single = new Set(line(l)); parts.get(T.id)[k] = l.filter(m => !single.has(m) || !sung.some(([t, n]) => Math.abs(t - m.t) < 0.06 && n === mod(Math.round(m.n + (T.track.tr || 0)), 12))); } }
    const hands = Object.entries(S.with || {}).filter(([, w]) => w.includes('listens')).map(([id]) => M.tracks.get(id)).filter(T => live.includes(T)), closing = [...end].some(e => /fill|stop|riser|stabs|ring/.test(e));
    if (hands.length && tunes.length) gapsIn(tunes.flatMap(got), W.bars, bar).forEach((g, i) => {
      if (closing && g.to > long - bar || others.some(T => got(T).some(m => m.t < g.to - 0.2 && m.t + m.l > g.from + 0.4))) return; const T = hands[(k + i) % hands.length], l = got(T); if (!l.some(m => m.t >= g.from - bar && m.t < g.to)) return; parts.get(T.id)[k] = says(l, context(W, T, M), g, tunes.flatMap(t => got(t).map(m => ({ ...m, n: m.n + (t.track.tr || 0) }))).filter(m => m.t >= -EPS).sort((a, b) => a.t - b.t));
    });
    if (S.early) for (const T of live) parts.get(T.id)[k] = got(T).filter(m => m.t < S.bars * bar - EPS).map(m => m.t + m.l > S.bars * bar && !T.kit ? { ...m, l: round(S.bars * bar - m.t) } : m);
    if (S.breath) for (const T of live) if (['chords', 'pad', 'bass'].includes(T.part) && !T.kit) { const l = got(T), at = l.filter(m => m.t >= -EPS).at(-1)?.t; if (at === undefined) continue; const last = l.filter(m => Math.abs(m.t - at) < 0.05); parts.get(T.id)[k] = [...l, ...last.map(({ w: _, s: __, ...m }) => ({ ...m, t: round(long), l: round(bar / 2) }))]; }
  });
  secs.forEach(({ S, M, end, t, len }, k) => {
    if (S.same && !end.size) return; const next = secs[k + 1], beat = M.compound || bar <= 3 ? 1 : bar >= 4 ? 1 : 0.5;
    const last_ = end.has('word') ? M.of('melody').flatMap(T => parts.get(T.id)?.[k] || []).filter(m => m.t < len - 0.5).sort((a, b) => a.t - b.t).at(-1) : null;
    for (const track of p.tracks) {
      const row = parts.get(track.id); let l = row[k]; if (!l || track.kind === 'audio') continue; const rises = next?.S.lift && !S.lift && bar >= 3 && !S.same; const T = M.tracks.get(track.id), x = context(S, T, M), drums = T.part === 'drums';
      if (drums && S.hook && !S.same && S.bars >= 2 * M.bars && M.bars >= 4 && !S.with?.[track.id]?.includes('gap')) for (let r = M.bars; r < S.bars; r += M.bars) l = [...fill(l.filter(m => m.t < r * bar - EPS), { ...x, bars: r, len: r * bar }, false, k + r), ...l.filter(m => m.t >= r * bar - EPS)];
      if (drums && (end.has('fill') || end.has('bigfill'))) l = fill(l, x, end.has('bigfill'), k); else if (end.has('stabs') && bar >= 3) l = stabs(l, x); else if (end.has('hold')) l = drums ? hush(l, x, bar) : ['chords', 'pad', 'bass'].includes(T.part) ? heldEnd(l, x) : l; else if (end.has('echo')) l = echoed(l, x); else if (end.has('fade') && T.part !== 'fx') l = dying(l, x); else if (end.has('word') && last_) l = onWord(l, x, last_); else if (end.has('stop') && !(rises && !drums) && T.part !== 'fx') l = hush(l, x, S.bars >= 4 && bar >= 4 && plan.pause === 2 ? 2 : beat);
      if (k && !S.hook && drums && [...secs[k - 1].end].some(w => w.includes('fill'))) l = landing(l, x);
      // the chord that opens the new key has the last word before it
      if (S.lift && k && !secs[k - 1].S.lift && !drums && T.part !== 'melody') l = l.filter(m => !m.led || m.t >= 0);
      if (rises) l = turnUp(l, x, next.S.lift); if (next && !rises && !end.has('stop') && !end.has('ring') && T.part === 'bass') { const to = row[k + 1]?.find(m => m.t >= -EPS)?.n; l = leadIn(l, x, to === undefined ? to : to + (next.S.lift || 0) - (S.lift || 0)); } if (end.has('ring') && S.bars > 1) l = ring(l, x); row[k] = l;
    }
    if (!S.same && S.kind === 'pre' && next?.S.kind === 'hook') under(S, next.S, M, k, parts);
    if (!S.same) { settle(p, S, M, k, parts); agree(p, S, M, k, parts); }
    if (plan.extras === false) return; const crash = M.has('crash') && M.own.some(T => T.kit?.has('crash') && next?.S.play.includes(T.id)), sec = b => b * p.bpm / 60;
    if (end.has('tape') && len >= 2 * bar) tapes.push({ id: newId(), k: 'stop', t: round(t + len - 2), len: 2 });
    if (end.has('riser')) extra.push({ t: Math.max(t + len - Math.min((S.rise || 4) * bar, Math.max(Math.floor(S.bars / 2), 1) * bar), t), to: t + len, row: 0 }); if (end.has('swell') || end.has('riser') && !S.rise) { const long = Math.ceil(sec(1.8)); if (t + len - long >= 0) extra.push({ t: t + len - long, to: t + len, row: 1 }); }
    if (S.fall && len >= 2 * bar) extra.push({ t, to: t + bar * (bar < 3 ? 2 : 1), row: 3 });
    if (next?.S.crash && !Object.values(next.S.with || {}).some(w => w.includes('enter')) && !crash && M.of('drums').length) extra.push({ t: t + len, to: t + len + 1, row: 2 });
  });

  runUps(secs, parts);
  for (const t of p.tracks) if (t.kind === 'notes' && t.role !== 'fx') { const row = parts.get(t.id); secs.forEach(({ S }, k) => { if (S.lift && row[k]) row[k] = row[k].map(m => ({ ...m, n: m.n + S.lift })); }); }
  for (const [id, row] of parts) parts.set(id, row.map((l, k) => l && !secs[k].S.same && l.some(m => m.ln) ? wholeLines(l) : l));
  const liftOf = (t, k) => t.kind === 'notes' && t.role !== 'fx' ? secs[k].S.lift || 0 : 0;
  let q = p; const patterns = [], clips = [], used = new Set(), taken = new Set(p.patterns.map(k => k.id)), ids = new Set(), names = new Map(), units = new Map(), id = (base, set) => { let s = base, n = 1; while (set.has(s)) s = `${base}~${n++}`; set.add(s); return s; };
  for (const track of p.tracks) {
    const row = parts.get(track.id), made = new Map(), list = []; let serial = 0;
    secs.forEach(({ S, M, t }, k) => { const first = Math.round(t / bar), l = row[k], ways = S.with?.[track.id] || [], T = M.tracks.get(track.id); for (let b = 0; b < S.bars; b++) { const half = Math.round(whole({ bars: S.bars, bar, len: S.bars * bar }, 0.5) / bar), live = l && (track.kind !== 'audio' || (b < played_(S) && (!ways.includes('late') || b >= half) && (!ways.includes('early') || b < half))); list[first + b] = { k, on: Boolean(live), notes: [], src: live ? takeBar(S, M, b, T) : null, M, T, g: (S.g?.[track.id] ?? S.level ?? 1) * ways.reduce((f, w) => f * (LEVEL[w] || 1), 1), dim: ways.find(w => FILTER[w]) || '' }; } });
    row.forEach((l, k) => { if (!l) return; const { t } = secs[k]; const lead = l.filter(m => m.t < -EPS), ahead = Math.round(t / bar) - 1; if (lead.length && t > 0 && !(track.kind === 'notes' && lead.every(m => m.led) && list[ahead].T.part === 'melody' && list[ahead].notes.some(m => m.t + Math.min(m.l, 0.4) > bar + lead[0].t + EPS))) {
      const a = lead[0].t, prev = Math.round(t / bar) - 1, own = list[prev]; own.notes = own.notes.filter(m => m.t < bar + a - EPS).map(m => m.t + m.l > bar + a && !own.T.kit ? { ...m, l: round(bar + a - m.t) } : m); const here = list[prev + 1]; if (!own.notes.length) list[prev] = { ...here, k, on: true, notes: [], src: secs[k].S.at ? null : -1 }; else own.src = null; for (const m of lead) list[prev].notes.push({ ...m, t: round(m.t + bar) }); }
      for (const m of l) if (m.t >= -EPS) { const b = Math.min(Math.floor(m.t / bar + EPS), secs[k].S.bars - 1); list[Math.round(t / bar) + b].notes.push({ ...m, t: Math.max(round(m.t - b * bar), 0) }); } });
    for (const e of list) if (e.on && e.src !== null && track.kind !== 'audio') { const was = e.T.notes.filter(m => e.src < 0 ? m.t < -EPS : m.t >= e.src * bar - EPS && m.t < (e.src + 1) * bar - EPS).map(m => text({ ...m, n: m.n + liftOf(track, e.k), t: Math.max(round(m.t - e.src * bar), 0) })).sort().join(); if (was !== e.notes.map(text).sort().join()) e.src = null; }
    // a bar that was changed takes the whole line along that is sung over its edge
    if (track.kind === 'notes') { const place = i => mod(i - Math.round(secs[list[i].k].t / bar) + (secs[list[i].k].S.at || 0), list[i].M.bars), tied = i => list[i]?.on && list[i + 1]?.on && list[i].k === list[i + 1].k && !secs[list[i].k].S.order?.length && crossing.get(list[i].T)?.[place(i)]; list.forEach((e, i) => { if (e?.on) e.tied = tied(i); }); for (let go = true; go;) { go = false; for (let i = 0; i + 1 < list.length; i++) if (list[i]?.tied && (list[i].src === null) !== (list[i + 1].src === null)) { list[i].src = list[i + 1].src = null; go = true; } } }
    const like = (a, b) => a && b && b.on && a.k === b.k && a.g === b.g && a.dim === b.dim && a.M === b.M, bus = (c, e) => {
      if (!e.dim) return c.bus ? { bus: c.bus } : {}; const { t, len } = secs[e.k], from = c.bus?.length ? c.bus : [-1]; return { bus: from.map(u => { const key = `${track.id} ${u} ${e.dim} ${len}`; let x = units.get(key); const own = q.tracks.find(k => k.id === track.id); if (!x) { if (own.fx.length >= 60) return u; const [a, z] = FILTER[e.dim]; x = own.fx.length; units.set(key, x); q = { ...q, tracks: q.tracks.map(k => k.id === track.id ? { ...k, fx: [...k.fx, { fx: 'lpf', a: { cutoff: a }, kd: 1, ...(u >= 0 ? { up: u } : {}), ...(a === z ? {} : { auto: [{ dt: 0, a: { cutoff: z, cutoff_slide: round(len) } }], on: [] }) }] } : k) }; } const unit = q.tracks.find(k => k.id === track.id).fx[x]; if (unit.on && !unit.on.some(o => o[0] === t)) q = { ...q, tracks: q.tracks.map(k => k.id === track.id ? { ...k, fx: k.fx.map((o, j) => j === x ? { ...o, on: [...o.on, [t, round(t + len - 0.01)]] } : o) } : k) }; return x; }) };
    };
    if (track.kind !== 'audio') oneLoop(list, { like, secs, played: e => asPlayed(p, track, e) });
    const put = (c, e) => { const g = round((c.g ?? 1) * e.g), n = faded({ id: '', p: c.p, t: round(Math.max(c.t, 0)), len: round(c.len), ...(c.off > EPS ? { off: round(c.off) } : {}), ...(c.tr ? { tr: c.tr } : {}), ...(g !== 1 ? { g } : {}), ...bus(c, e), ...(c.w > EPS && !(e.dim === 'muffled') ? { w: round(c.w) } : {}), ...(c.h && !e.dim ? { h: c.h } : {}), ...(c.fi || c.fo ? { fi: c.fi, fa: c.fa, fo: c.fo, fz: c.fz } : {}), ...(c.tk ? { tk: c.tk } : {}), ...(c.e?.length ? { e: c.e } : {}) }); n.id = c.id && !ids.has(c.id) && (secs[e.k].S.same || !c.id.includes('~')) ? (ids.add(c.id), c.id) : id(c.id ? c.id.replace(/~.*$/, '').slice(0, 45) : `arr-${track.id.slice(0, 30)}-${e.k}`, ids); clips.push(n); used.add(c.p); };
    for (let b = 0; b < list.length;) {
      const e = list[b]; if (!e?.on) { b++; continue; } let z = b + 1;
      if (e.src !== null) {
        while (z < list.length && like(e, list[z]) && list[z].src === list[z - 1].src + 1) z++; const a = e.src * bar, full = (e.src + z - b) * bar, d = b * bar - a, next = list[z], end = full > e.M.bars * bar - EPS ? full + (next?.on && next.notes.length ? Math.min(...next.notes.map(m => m.t)) : bar) : full;
        
        for (const c of e.T.pieces) { const { end: E, t: T0, len: L, S: K } = secs[e.k], x = Math.max(c.t, a), y = Math.min(c.t + c.len, end, track.kind === 'audio' ? T0 + (['vocal', 'backing', 'lead'].includes(track.role) && !K.same && K.bars > e.M.bars ? Math.floor(K.bars / e.M.bars) * e.M.bars * bar : L) - d - (E.has('ring') && K.bars > 1 ? bar : E.has('stop') ? 1 : 0) : Infinity), by = x - c.t; if (y - x < EPS || (track.kind !== 'audio' && !e.T.notes.some(m => m.t >= x - EPS && m.t < y - EPS))) continue; put({ ...c, e: cropped(c.e, by, y - x), tr: (c.tr || 0) + liftOf(track, e.k), t: x + d, len: y - x, off: by || c.off ? mod((c.off || 0) + by, index(p).pats.get(c.p).len) : 0, ...(c.w === undefined ? {} : { w: c.w + by }), ...(c.fi ? { fa: (c.fa || 0) + by } : {}), ...(c.fo ? { fz: (c.fz || 0) + c.t + c.len - y } : {}) }, e); }
        b = z; continue;
      }
      while (z < list.length && like(e, list[z]) && list[z].src === null) z++; let a = b, y = z; while (a < y && !list[a].notes.length) a++; while (y > a && !list[y - 1].notes.length) y--; b = z; if (a === y) continue;
      const print = k => list[k].notes.map(text).sort().join(), n = y - a, prints = Array.from({ length: n }, (_, i) => print(a + i)), cutAt = i => i >= n || !list[a + i - 1].tied, d = [1, 2, 4, 8].find(k => k < n && prints.every((s, i) => (i < k || s === prints[i - k]) && ((i + 1) % k || cutAt(i + 1))));
      for (let i = 0, step; i < (d ? 1 : n); i += step) {
        step = d || stretch(n - i, a + i - Math.round(secs[e.k].t / bar), k => cutAt(i + k)); const size = step, l = inOrder(prints.slice(i, i + size).flatMap((_, j) => list[a + i + j].notes.map(m => ({ ...m, t: round(m.t + j * bar) })))); if (!l.length) continue; const slots = [...new Set(l.map(m => m.u))], notes = l.map(m => ({ ...m, v: round(m.v * e.g) })).map((m, j) => ({ t: m.t, n: m.n, l: m.l, ...(m.v !== 1 ? { v: m.v } : {}), ...(m.x ? { x: m.x } : {}), ...(m.p ? { p: m.p } : {}), ...(m.h ? { h: m.h } : {}), ...(slots.indexOf(m.u) ? { b: slots.indexOf(m.u) } : {}), ...(m.w ? { w: m.w } : {}), ...(m.br ? { br: m.br } : {}), ...(m.sp ? { sp: m.sp } : {}), ...(slideOf(m, liftOf(track, e.k)) ? { s: slideOf(m, liftOf(track, e.k)) } : {}), i: j })), key = JSON.stringify([size, notes]);
        if (!made.has(key)) { const S = secs[e.k].S, base = `${track.name}, ${spoken(plan.sections, S)}${size === 1 && !d ? ', ending' : ''}`, k = `${track.id} ${base}`, c = (names.get(k) || 0) + 1; names.set(k, c); const pid = id(`arr-${track.id.slice(0, 40)}-${serial++}`, taken); made.set(key, pid); patterns.push({ id: pid, track: track.id, name: c > 1 ? `${base} (${c})` : base, len: size * bar, notes }); }
        const first = l.find(m => m.run !== undefined); put({ p: made.get(key), t: (a + i) * bar, len: (d ? n : size) * bar, bus: track.fx.length ? slots : slots.some(u => u >= 0) ? slots : undefined, ...(first ? { w: Math.max(first.run - first.t, 0) } : {}) }, { ...e, g: 1 });
      }
    }
  }
  guided(p, clips, used, ids, id);
  if (units.size) q = { ...q, scale: { ...q.scale, fx_lpf: q.scale.fx_lpf || ['amp_slide', 'cutoff_slide'] } };
  // the timed effects of the old song have lost their places: every block knows by itself where in them it is
  q = { ...q, tracks: q.tracks.map((t, i) => p.tracks[i].fx.some(u => u.on?.length) ? { ...t, fx: t.fx.map((u, j) => u.on?.length && j < p.tracks[i].fx.length ? { ...u, on: [] } : u) } : t) };
  const sections = secs.map(({ S, t, len }) => ({ name: S.name, t, len, ...(S.hook ? { hook: true } : {}), ...(S.of ? { ...(S.of.k ? { k: S.of.k } : {}), i: S.of.i } : {}) })), numbers = new Set(p.sections.map(s => s.i)); let i = 0; for (const s of sections) if (s.i === undefined) { while (numbers.has(i)) i++; numbers.add(i); s.i = i; }
  q = { ...q, length: at, sections, patterns: [...p.patterns.filter(k => used.has(k.id) || k.part).map(k => !k.part || used.has(k.id) || /\bused\b/.test(k.part) ? k : { ...k, part: `${k.part} used` }), ...patterns], clips: clips.sort((a, b) => a.t - b.t) }; q = curves(p, q, secs, plan); q = effects(p, q, secs, plan); if (tapes.length) q = { ...q, times: [...(q.times || []).filter(e => !tapes.some(o => e.t < o.t + o.len && e.t + e.len > o.t)), ...tapes].sort((a, b) => a.t - b.t) }; q = slept(p, q);
  q = { ...q, tracks: q.tracks.filter(t => !t.aside || q.patterns.some(k => k.track === t.id)) };   // the humming beside a tune: record/mine.js can bring it back, and an empty row would look like it
  return extra.length ? transitions(q, extra) : q;
}
const KEEPS = 4;
// A loop of a section has its level in the notes, a block of the person's loop on the block. An instrument that was recorded soft and strong hears a difference there, so a note that moves from one to the other says how hard it was played (`h`).
const touch = (p, track, m, v) => JSON.stringify(track.voices[m.x || 0].layers.map(la => { const name = String(la.y).slice(1); return isSampler(la) && p.samples[name]?.zones ? zoned(name, p.samples[name], la, m.n + (track.tr || 0) + (la.dn || 0), v) : 0; }));
const asPlayed = (p, track, { notes, g }) => notes.map(({ whole: full, ...m }) => { const h = m.h ?? 1; return { ...m, l: full ?? m.l, ...(g !== 1 && touch(p, track, m, m.v * h) !== touch(p, track, m, round(m.v * g) * h) ? { h: Math.round(h * m.v / round(m.v * g) * 1e7) / 1e7 } : {}) }; });
/** what a section is called in the name of a loop: the last of several hooks is the last one, whatever its number */
function spoken(sections, S) { const same = sections.filter(k => k.kind === S.kind), name = S.name.replace(/\s*\(.*\)\s*$/, '').toLowerCase(), bare = name.replace(/\s*\d+$/, ''); return S.hook && same.length > 1 && S.n === same.length - 1 ? /^last\b/.test(bare) ? bare : `last ${bare}` : name; }
/** how many bars the next loop gets: up to the next eighth bar of the section, and never through a line that is sung over the border */
function stretch(left, at, cut) { const next = 8 - mod(at, 8); return [...(left <= 8 ? [left] : []), next, next + 4, 4, 8, 6, 5, 7, 3, 9, 10, 11, 12, 2, 1].find(k => k > 0 && k <= left && cut(k)) || Math.min(next, left); }
/**
 * Where a part of a section is not what its loop is in several places, the whole stretch gets one loop: somebody who works on the tune of the last chorus opens one block, not eight.
 * Bars stay with the old loop where at least four in a row are the same, and before the one bar in which drums or bass lead on, which people know from every other program.
 */
function oneLoop(list, { like, secs, played }) {
  for (let b = 0; b < list.length;) {
    if (!list[b]?.on || secs[list[b].k].S.same) { b++; continue; } let z = b + 1; while (z < list.length && like(list[b], list[z])) z++;
    const runs = []; for (let i = b; i < z; i++) { const e = list[i], r = runs.at(-1), own = e.src === null; if (r && r.own === own && (own || e.src === mod(list[i - 1].src + 1, e.M.bars))) r.to = i + 1; else runs.push({ own, from: i, to: i + 1 }); }
    const T = list[b].T, plain = i => { const { src, M } = list[i]; return src < 0 || T.pieces.every(c => c.t >= (src + 1) * M.bar - EPS || c.t + c.len <= src * M.bar + EPS || !(c.e?.length || c.h || c.fi || c.fo || c.tk || c.mute || (c.g ?? 1) !== 1)); }, last = runs.at(-1), leads = runs.length === 2 && last.own && last.to - last.from === 1 && (T.kit || T.part === 'bass');
    if (runs.length > 1 && !leads) for (const r of runs) if (!r.own && r.to - r.from < KEEPS) for (let i = r.from; i < r.to; i++) if (list[i].src >= 0 && plain(i)) list[i] = { ...list[i], src: null, notes: played(list[i]) }; b = z;
  }
}
// a slide leads to the pitch that was meant: a note moved by other than octaves, or cut to half, would slide to a wrong one
const slideOf = (m, up) => m.s && Math.abs((m.n - up - m.sn) % 12) < EPS && m.l >= m.sl / 2 ? tidy(m.s, m.l) : null;
// A time effect belongs to the music it was put on, not to the bar number. Bars in another order or with other notes have no place for it
function effects(p, q, secs, plan) {
  if (!p.times?.length) return q; const times = [], ids = new Set(), bar = p.bar;
  for (const { S, M, t, len } of secs) {
    if (!(S.same || S.hook || S.sung) || S.order) continue; const [from] = takeOf(plan, S), whole = Math.min(M.bars * bar, len), at = (S.at || 0) * bar;
    for (let d = 0; d < (S.same ? whole : len) - EPS; d += whole) { const start = from + (d ? 0 : at), room = Math.min(whole - (d ? 0 : at), len - d); for (const e of within(p.times, start, room)) { if (e.track && !S.play.includes(e.track)) continue; const id = e.id && !ids.has(e.id) ? e.id : newId(); ids.add(id); times.push({ ...e, id, t: round(e.t - start + t + d) }); } if (at && !d) break; }
  }
  const { times: _, ...rest } = q; return times.length ? { ...rest, times: times.sort((a, b) => a.t - b.t) } : rest;
}
// volume curves are drawn over the whole song, so a song built from a loop cannot use them
function curves(p, q, secs, plan) {
  const all = secs.every(e => e.S.same), move = lines => { if (!all) return undefined; const out = {}; for (const k in lines) { const l = lines[k], at = t => { const j = l.findIndex(e => e[0] > t); if (j < 0) return l.at(-1)[1]; if (!j) return l[0][1]; const [a, x] = l[j - 1], [b, y] = l[j]; return x + (y - x) * (t - a) / (b - a || 1); }; out[k] = secs.flatMap(({ S, t, len }) => { const [a] = takeOf(plan, S), o = a + (S.at || 0) * p.bar; return [[t, round(at(o))], ...l.filter(e => e[0] > o + EPS && e[0] < o + len - EPS).map(e => [round(e[0] - o + t), e[1]]), [round(t + len - 0.01), round(at(o + len - 0.01))]]; }); } return out; };
  const bend = o => { if (!o?.lines) return o; const { lines, ...rest } = o, l = move(lines); return l ? { ...rest, lines: l } : rest; }; let r = q.tracks.some(t => t.lines) ? { ...q, tracks: q.tracks.map(bend) } : q; if (r.mix?.lines) r = { ...r, mix: bend(r.mix) };
  if (r.groups?.some(g => g.lines)) r = { ...r, groups: r.groups.map(bend) };
  if (r.brain?.chords) { const chords = new Map(); for (const { S, M, t } of secs) if (!S.lift && !S.loops && !S.ending) for (let b = 0; b < S.bars; b++) { const c = said(p, Math.round(M.from / p.bar) + takeBar(S, M, b) + 1); if (c) chords.set(Math.round(t / p.bar) + b + 1, c); } r = named(r, chords); }
  return cameHome(p, r, secs);
}
/**
 * The last hook over a loop that goes round ends on a chord that wants to go on; there the band comes home. Only where the page wrote the chords, and where no style has an ending of its own.
 * A tune that somebody wrote stays as it is. Where one of its long notes does not belong to the chord at home, readers liked the open end better (drafts/whole/README.md): then the band stays, too
 */
function cameHome(p, r, secs) {
  const k = secs.findLastIndex(({ S }) => S.kind === 'hook'), last = secs[k]; if (!last || last.S.same || last.S.loops || last.S.ending) return r; const { S, M, t, len } = last, x = index(p), playing = M.own.filter(T => S.play.includes(T.id) && T.track.kind === 'notes'), band = playing.filter(T => HARMONIC.has(T.track.role));
  if (!band.length || M.own.some(T => T.track.kind === 'audio' && !['drums', 'perc', 'fx'].includes(T.part)) || !band.every(T => (x.lanes.get(T.id) || []).every(c => (m => m?.who === 'studio' && !m.changed)(makerOf(x.pats.get(c.p)))))) return r;
  const q = prepare(homeAt(r, { t, len }, S.lift || 0)); if (q.patterns === r.patterns || q === r) return r; const end = t + len, from = end - p.bar, held = (r, id) => sounding(r, id, from, end).map(h => ({ a: Math.max(h.t, from), z: Math.min(h.t + h.m.l, end), n: Math.round(h.n) })), was = new Set(band.flatMap(T => held(r, T.id).map(o => `${T.id} ${o.a} ${o.n}`))), at = Math.min(...band.flatMap(T => held(q, T.id).filter(o => !was.has(`${T.id} ${o.a} ${o.n}`)).map(o => o.a)), end);
  const tonic = mod(M.key.tonic + (S.lift || 0), 12), minor = M.key.pcs.has(mod(M.key.tonic + 3, 12)) && !M.key.pcs.has(mod(M.key.tonic + 4, 12)), fits = n => [0, 7, ...(minor ? [3, 10] : [4])].includes(mod(n - tonic, 12));
  return playing.filter(T => T.part === 'melody').some(T => held(q, T.id).some(m => m.z - Math.max(m.a, at) >= 0.45 && !fits(m.n))) ? r : q;
}
const KINDS = ['Riser', 'Reverse cymbal', 'Crash', 'Falling noise'];
export function transitions(p, extra) {
  const noise = ['amp_slide', 'pan_slide', 'attack', 'decay', 'sustain', 'release', 'cutoff_slide', 'res_slide'], voices = [], find = (row, len) => { let i = voices.findIndex(v => v.row === row && v.len === len); if (i < 0) { i = voices.length; voices.push({ len, row, layers: [row === 0 ? { y: 'bnoise', m: 'x', amp: 0.32, a: { attack: round(len - 0.25), release: 0.2, cutoff: 65, cutoff_slide: len }, c: [{ dt: 0, a: { cutoff: 120 } }] } : row === 3 ? { y: 'bnoise', m: 'x', amp: 0.28, a: { attack: 0.02, release: round(len), cutoff: 115, cutoff_slide: len }, c: [{ dt: 0, a: { cutoff: 60 } }] } : row === 1 ? { y: '*drum_cymbal_open', m: 'x', amp: 0.9, a: { rate: -1 }, p: 'basic_mono_player' } : { y: '*drum_cymbal_hard', m: 'x', amp: 1.2, a: {}, p: 'basic_mono_player' }] }); } return i; };
  const spots = extra.map(e => ({ ...e, len: round(e.to - e.t), x: find(e.row, round(e.to - e.t)) })), had = index(p).tracks.get(OWN)?.voices || []; KINDS.forEach((_, row) => { if (![...had, ...voices].some(v => (v.row ?? 0) === row)) find(row, row ? p.bar : 2 * p.bar); });   // every row can be played, also one that this song has not used yet
  const scale = { bnoise: noise, basic_mono_player: p.scale.basic_mono_player || ['amp_slide', 'pan_slide'] }, sample = (n, dur) => ({ dur, ...p.samples[n], players: [...new Set([...(p.samples[n]?.players || []), 'basic_mono_player'])] }), samples = { drum_cymbal_open: sample('drum_cymbal_open', 1.8), drum_cymbal_hard: sample('drum_cymbal_hard', 1.64) };
  let q = p; if (index(p).tracks.has(OWN)) q = { ...p, scale: { ...p.scale, ...scale }, samples: { ...p.samples, ...samples }, tracks: p.tracks.map(t => t.id === OWN ? { ...t, rows: KINDS, voices: [...t.voices, ...voices] } : t) }; else [q] = addTrack(p, { id: OWN, name: 'Transitions', role: 'fx', kind: 'drums', rows: KINDS, voices, scale, samples });
  const base = index(p).tracks.get(OWN)?.voices.length || 0, patterns = [...q.patterns], clips = [...q.clips], byKind = new Map(), taken = new Set(q.patterns.map(k => k.id)), places = new Set(q.clips.map(c => c.id)), free = (s, set) => { let n = s, k = 1; while (set.has(n)) n = `${s}~${k++}`; set.add(n); return n; };
  spots.forEach((e, i) => { const key = `${e.row} ${e.len}`; if (!byKind.has(key)) { const id = free(`arr-transition-${byKind.size}`, taken); byKind.set(key, id); patterns.push({ id, track: OWN, name: KINDS[e.row], len: e.len, notes: [{ t: 0, n: 60, l: e.len, ...(e.x + base ? { x: e.x + base } : {}), i: 0 }] }); } clips.push({ id: free(`arr-transition-${i}`, places), p: byKind.get(key), t: e.t, len: e.len }); });
  return { ...q, patterns, clips: clips.sort((a, b) => a.t - b.t) };
}

export function voiceIn(q) {
  const x = index(q), names = []; for (const t of q.tracks) if (t.kind === 'audio' && ['vocal', 'backing', 'lead'].includes(t.role)) { const where = q.sections.filter(s => x.lanes.get(t.id).some(c => !c.mute && c.t < s.t + s.len - 0.5 && c.t + c.len > s.t + 0.5)).map(s => s.name); if (where.length) names.push(`${t.name}: ${where.join(', ')}`); } return names;
}
/** ids: the pieces of one recording go together or not at all */
export function everywhere(p, ...ids) {
  const pieces = p.clips.filter(k => ids.includes(k.id)), t0 = Math.min(...pieces.map(k => k.t)), c = pieces.length && { p: pieces[0].p, t: t0, len: Math.max(...pieces.map(k => k.t + k.len)) - t0 }, s = c && p.sections.find(k => c.t + c.len / 2 >= k.t && c.t + c.len / 2 < k.t + k.len); if (!s) return null; const kind = kindOf(s.name), x = index(p), lane = x.lanes.get(x.pats.get(c.p).track), taken = new Set(p.clips.map(k => k.id)), more = [], shifts = [];
  for (const o of p.sections) { const t = round(c.t - s.t + o.t); if (o === s || kindOf(o.name) !== kind || t < 0 || c.t - s.t + c.len > o.len + p.bar || lane.some(k => !k.mute && k.t < t + c.len - 0.01 && k.t + k.len > t + 0.01)) continue; shifts.push(t - c.t); for (const k of pieces) { let n = 1, name; do name = `${k.id.replace(/~.*/, '').slice(0, 45)}~all${n++}`; while (taken.has(name)); taken.add(name); more.push({ ...k, id: name, t: round(k.t - c.t + t) }); } }
  if (!more.length) return null; let q = { ...p, clips: [...p.clips, ...more].sort((a, b) => a.t - b.t) };
  // the instrument that is silent under this take is silent under its copies, or it would play along with the voice
  for (const t of p.tracks) {
    if (t.kind !== 'notes' || !(['vocal', 'lead'].includes(t.role) || p.patterns.some(l => l.track === t.id && l.notes.some(m => m.w)))) continue; const under = x.lanes.get(t.id).filter(k => k.t < c.t + c.len - 0.01 && k.t + k.len > c.t + 0.01); if (!under.length || under.some(k => !k.mute)) continue; const a = Math.min(...under.map(k => k.t)), z = Math.max(...under.map(k => k.t + k.len)); for (const by of shifts) q = hushed(q, t.id, a + by, z + by);
  }
  return q;
}
function hushed(p, track, a, b) { const on = q => q.clips.filter(c => index(q).pats.get(c.p).track === track).map(c => c.id); let q = p; for (const at of [a, b]) q = splitClips(q, on(q), at)[0]; const s = new Set(on(q)); return { ...q, clips: q.clips.map(c => s.has(c.id) && c.t > a - 1e-3 && c.t < b - 1e-3 ? { ...c, mute: true } : c) }; }
export function left(p, q) {
  const x = index(p), y = index(q), played = new Set(q.clips.filter(c => !c.mute).map(c => c.p)), names = [];
  for (const t of p.tracks) { const cs = x.lanes.get(t.id).filter(c => !c.mute && x.pats.get(c.p).notes.length); if (!cs.length || t.mute || isOwn(t)) continue; if (!y.lanes.get(t.id)?.some(c => !c.mute)) names.push(t.name); else if (t.kind === 'audio') for (const id of new Set(cs.map(c => c.p))) if (!played.has(id)) names.push(`${t.name} (${x.pats.get(id).name})`); }
  const effects = s => (s.times?.length || 0) + s.clips.reduce((n, c) => n + (c.mute ? 0 : c.e?.length || 0), 0); if (effects(p) && !effects(q)) names.push('your time effects');
  const drawn = { vol: 'volume', pan: 'left and right', tone: 'tone' }, lost = (was, now, of) => { const l = Object.keys(was?.lines || {}).filter(k => !now?.lines?.[k]); if (l.length) names.push(`${l.length > 1 ? 'the curves' : `the ${drawn[l[0]] || 'knob'} curve`} of ${of}`); };
  for (const t of p.tracks) if (!isOwn(t) && !names.includes(t.name)) lost(t, y.tracks.get(t.id), t.name); for (const g of p.groups || []) lost(g, q.groups?.find(o => o.id === g.id), g.name); lost(p.mix, q.mix, 'the whole mix'); return names;
}
export const energy = p => { const own = new Set(p.tracks.filter(isOwn).map(t => t.id)); return facts(p).sections.map(s => ({ energy: s.energy, plays: s.plays.filter(id => !own.has(id)) })); };
