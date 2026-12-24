// Project -> timed sound events. Pure functions, shared by the live player, the audio export and the tests.
//
// Times in a project are beats. compile() returns events in beats with every engine argument already in the unit the
// engine wants (tempo-scaled arguments in seconds). Format of a project: studio/README.md.

import { bends } from './mixer/lines.js';
import { hasTakes, isSampler, zoned } from './zones.js';
import * as B from './bend.js';
import { timed as timing } from './times.js';
import { SOON } from './session.js';   // each of the two needs the other; neither before a function is called
import { aside, joined } from './model.js';
import { coloured, player } from './players/feel.js';

const NOISE = new Set(['noise', 'pnoise', 'bnoise', 'cnoise', 'gnoise', 'chipnoise']);
const EPS = 1e-4, M4 = x => Math.round(x * 1e4) / 1e4;
const phased = new Set(['slicer', 'panslicer', 'wobble', 'tremolo', 'ixi_techno', 'flanger', 'ring_mod']);

/** beats that must be left of a held note for playback to come in on it */
export const LATE = 0.2;
export const SLOW = 0.1;   // beats: a longer attack gives way in notes that are shorter
/** the engine's name of a synth, player or effect ('saw', 'fx_reverb'): Sonic Pi's, or one of this studio's own ('studio_strip', 'fx_studio_tape'; tools/studio_defs.py) */
export const defOf = key => /^(fx_)?studio_/.test(key) ? key.replace(/^fx_/, '') : `sonic-pi-${key}`;
const isSample = y => y[0] === '*';
export const isPitched = la => isSample(la.y) ? isSampler(la) && la.a.key === undefined : !NOISE.has(la.y);
/** can the pitch of this layer slide (note.s)? Samples and plucked strings do it with players of the studio's own (data/defs/studio_glide_*.py, studio_pluck.py); a piano string keeps its pitch, and noise has none */
export const glides = (project, la) => isSample(la.y) || la.y === 'pluck' || (isPitched(la) && la.y !== 'piano' && (project.scale[la.y] || []).includes('note_slide'));
/** the later changes of a layer that follows the line `s` of its note, from beat `from` of the note on: ramps of the note, in seconds from there. The engine hears a change SOON after its time: the first ramps are that much shorter */
function slides(s, len, spb, base, from = 0) {
  const { start, steps } = B.ramps(s, len, spb, from), out = [];
  for (const x of steps) { const end = (x.at + x.take - from) * spb, dt = Math.max((x.at - from) * spb - SOON, 0), take = end - dt - SOON; if (take < 0.003 && x !== steps.at(-1)) continue; out.push({ dt, a: { note: base + x.to, note_slide: Math.max(take, 0.003), note_slide_shape: x.shape, note_slide_curve: x.curve } }); }
  return { note: base + start, ctl: out };
}
const still = ({ dn, ...a }) => Object.fromEntries(Object.entries(a).filter(([k]) => !k.startsWith('note_slide'))), inTime = (a, b) => a.dt - b.dt;

const followed = new WeakMap();
/** the beats at which another instrument plays, for the knobs that follow it (track.moves): over the whole song, because a knob is still on its way back from a hit before the place where playback begins. A muted one moves nothing */
function hitsOf(p, m) {
  let all = followed.get(p); if (!all) { const ids = new Set([...p.tracks, ...p.groups || [], p.mix || {}].flatMap(o => Object.values(o.moves || {}).flatMap(x => x.of ? [x.of, ...x.also || []] : []))), tracks = p.tracks.filter(t => ids.has(t.id) && !t.mute), pats = new Set(p.patterns.filter(q => tracks.some(t => t.id === q.track)).map(q => q.id)); followed.set(p, all = compile({ ...p, tracks, clips: p.clips.filter(c => pats.has(c.p)) }, { level: false, plain: true }).notes); }
  const from = new Map(p.tracks.filter(t => t.id === m.of || m.also?.includes(t.id)).map(t => [t.id, t])); return [...new Set(all.filter(n => from.has(n.track) && (m.row === undefined || from.get(n.track).voices[n.note.x || 0]?.row === m.row)).map(n => n.t))].sort((a, b) => a - b);
}
/** when an instrument makes room for another one (track.duck): the times of the other one's hits. A muted one makes nobody duck */
function dips(project, notes, from) {
  const out = []; for (const t of project.tracks) { if (!t.duck) continue; const names = new Set([t.duck.by, ...t.duck.also || []]), by = new Map(project.tracks.filter(k => names.has(k.id) && !k.mute).map(k => [k.id, k])); if (!by.size) continue; let last = -1; for (const n of notes) if (by.has(n.track) && n.t >= from - EPS && (t.duck.row === undefined || by.get(n.track).voices[n.note.x || 0]?.row === t.duck.row) && n.t > last + EPS) { out.push({ t: n.t, track: t.id, of: n }); last = n.t; } } return out;
}

/** Arguments of one synth, sample or effect in engine units: tempo-scaled ones from beats to seconds. */
export function engineArgs(a, key, project, spb) {
  const scaled = new Set(project.scale[key] || []), out = {};
  for (const k in a) out[k] = scaled.has(k) ? a[k] * spb : a[k];
  return out;
}

/** Envelope of a layer for a note of length `len` beats (the voice was recorded at voice.len). A note shorter than a slow attack gets a shorter attack, or a pad would go on swelling after the note has ended. */
export function layerEnvelope(la, voice, len) {
  if (la.m === 'x' || len === undefined || Math.abs(len - voice.len) < EPS) return la.a;
  if (la.m === 's') {
    const s = (la.a.sustain || 0) + len - voice.len; if (s >= 0) return { ...la.a, sustain: s };
    const r = (la.a.release ?? 1) + s, slow = r < 0.02 && la.a.attack > SLOW ? { attack: M4(Math.max(la.a.attack + r - 0.02, 0.01)) } : {};
    return { ...la.a, ...slow, sustain: 0, release: Math.max(r, 0.02) };
  }
  const lead = voice.layers[0].a, fixed = (lead.attack || 0) + (lead.decay || 0);
  const f = Math.max(len - fixed, 0.02) / Math.max(voice.len - fixed, 0.02);
  return { ...la.a, release: (la.a.release ?? 1) * f };
}

/** the beats by which a layer starts after its note. A reversed cymbal leads to a beat, but lasts as many seconds at every tempo: at a slower one it starts later (only as the first layer: `len` is its length then) */
export function lateness(project, voice, la, pitch) {
  const dt = la.dt || 0, s = la === voice.layers[0] && la.a.rate < 0 && isSample(la.y) && project.samples[la.y.slice(1)]; if (!s) return dt;
  const lasts = s.dur * ((la.a.finish ?? 1) - (la.a.start ?? 0)) / -la.a.rate / 2 ** ((pitch - 60) / 12) * project.bpm / 60, wait = voice.len - dt - lasts;
  return wait > 0.01 ? M4(dt + wait) : dt;
}

/** The engine synths behind one note: [{def, buf?, a, ctl: [{dt, a}], dt}], times in seconds, `end` = seconds until silent. */
/** Sonic Pi's sample players count in seconds, notes in beats: a held sample lasts as long as its note at every tempo */
function heldSample(a, secs) { const attack = a.attack || 0, release = a.release || 0; return { ...a, sustain: M4(Math.max(secs - attack - Math.min(release, 0.05), 0)), ...(secs < attack + 0.05 ? { release: M4(Math.max(Math.min(release, secs - attack), 0.01)) } : {}) }; }
/** How many hits of the same sound the song has before one of a block, whatever is compiled of it: takes go on in turn from block to block, and from any place on */
function turns(project, track) {
  const real = new Set(track.voices.flatMap((v, x) => v.layers.some(la => la.y[0] === '*' && isSampler(la) && hasTakes(project.samples[la.y.slice(1)])) ? [x] : [])); if (!real.size) return null; const pats = new Map(project.patterns.filter(q => q.track === track.id).map(q => [q.id, q])), row = n => track.voices[n.x || 0]?.row ?? 0, lists = new Map(), before = new Map(), sum = new Map();
  for (const q of pats.values()) { const by = new Map(); for (const n of [...q.notes].sort((a, b) => a.t - b.t)) if (n.t <= q.len - EPS) { const r = row(n); (by.get(r) || by.set(r, []).get(r)).push(n.t); } lists.set(q.id, by); }
  const count = (q, r, beat) => { const l = lists.get(q.id).get(r) || [], k = Math.floor(beat / q.len + EPS), left = beat - k * q.len; return k * l.length + l.filter(t => t < left - EPS).length; };
  for (const c of [...project.clips].filter(c => !c.mute && pats.has(c.p)).sort((a, b) => a.t - b.t)) { const q = pats.get(c.p), own = new Map(); before.set(c.id, own); for (const r of lists.get(q.id).keys()) { own.set(r, (sum.get(r) || 0) - count(q, r, c.off || 0)); sum.set(r, (sum.get(r) || 0) + count(q, r, (c.off || 0) + c.len) - count(q, r, c.off || 0)); } }
  return (c, note, k) => { const q = pats.get(c.p), r = row(note); return (before.get(c.id)?.get(r) || 0) + count(q, r, k * q.len + note.t); };
}
export function noteLayers(project, track, note, { gain = 1, shift = 0, turn = 0, written } = {}) {
  const spb = 60 / project.bpm, voice = track.voices[note.x || 0], pitch = note.n + shift, out = [];
  let end = 0;
  for (const la of aside(voice.layers, note.p)) {
    const sample = isSample(la.y), key = sample ? la.p : la.y;
    const a = engineArgs(sample && la.m === 's' && !project.scale[key]?.includes('sustain') ? heldSample(la.a, note.l * spb) : layerEnvelope(la, voice, note.l), key, project, spb), zone = sample && isSampler(la) && zoned(la.y.slice(1), project.samples[la.y.slice(1)], la, pitch + (la.dn || 0), (note.v ?? 1) * (note.h ?? 1), turn, written); if (sample && isSampler(la) && !zone) continue;
    a.amp = la.amp * (note.v ?? 1) * gain;
    if (zone) { delete a.key; delete a.hit; Object.assign(a, zone.a, { note: pitch + (la.dn || 0) }); a.amp *= zone.gain; } else if (sample) {
      const rate = (la.a.rate ?? 1) * 2 ** ((pitch - 60) / 12);
      if (Math.abs(rate - 1) > 1e-9) a.rate = rate; else delete a.rate;
    } else if (isPitched(la)) a.note = pitch + (la.dn || 0);
    const line = note.s && glides(project, la) ? note.s : null; let def = defOf(key), lasts;
    const ctl = (line ? la.c?.map(c => ({ dt: c.dt, a: still(c.a) })).filter(c => Object.keys(c.a).length) || [] : la.c || []).map(c => {
      const { dn, ...rest } = c.a, b = engineArgs(rest, key, project, spb);
      if (dn !== undefined) b.note = pitch + (la.dn || 0) + dn;
      return { dt: c.dt * spb, a: b };
    });
    const dt = lateness(project, voice, la, pitch) * spb, s = sample ? project.samples[la.y.slice(1)] : null;
    const span = zone ? Math.min((a.attack || 0) + (a.decay || 0) + (a.sustain || 0) + (a.release ?? spb), zone.most) : sample ? ((s && s.dur) || 1) * ((a.finish ?? 1) - (a.start ?? 0)) / Math.abs(a.rate ?? 1)
      : (a.attack || 0) + (a.decay || 0) + (a.sustain || 0) + (a.release ?? spb);
    // a recording that has ended goes on costing as long as its envelope: a kick of half a second was computed for two. The rest is for its filter to die away
    if (zone && !line && !a.vib && zone.most < Infinity) { const over = M4(Math.max(zone.most + 0.03 - (a.attack || 0) - (a.decay || 0), 0)); if (a.sustain > over) a.sustain = over; }
    const x = { def, buf: zone ? zone.buf : sample ? la.y.slice(1) : undefined, a, ctl, dt };
    if (line) {
      const base = sample && !zone ? 0 : a.note, go = slides(line, note.l, spb, base); a.note = go.note; x.ctl = [...ctl, ...go.ctl].sort(inTime); x.line = { s: line, len: note.l, base };
      if (sample && !zone) { x.def = `studio_glide_${/stereo/.test(la.p) ? 'stereo' : 'mono'}`; if (a.cutoff !== undefined) a.lpf ??= a.cutoff; const all = B.lasting(line, span, spb), rest = (a.attack || 0) + (a.decay || 0) + (a.release || 0); a.sustain = Math.max(a.sustain >= 0 ? Math.min(a.sustain, all - rest) : all - rest, 0); lasts = Math.min(all, rest + a.sustain); } else if (la.y === 'pluck') x.def = 'studio_pluck';
    }
    out.push(x);
    end = Math.max(end, dt + (lasts ?? span));
  }
  return { layers: out, end };
}

/** Value of every argument `x` after the start, given the later changes [{dt, a}], with what is left of a running slide. */
function stateAt(a, steps, x) {
  const now = { ...a }, left = {};
  for (const step of steps || []) {
    if (step.dt > x + EPS) break;
    for (const k in step.a) {
      if (k.endsWith('_slide')) { now[k] = step.a[k]; continue; }
      const slide = step.a[`${k}_slide`] ?? now[`${k}_slide`] ?? 0, from = now[k] ?? step.a[k];
      const done = slide > 0 ? Math.min((x - step.dt) / slide, 1) : 1;
      now[k] = from + (step.a[k] - from) * done;
      if (done < 1) left[k] = { to: step.a[k], slide: slide - (x - step.dt) }; else delete left[k];
    }
  }
  return { now, left };
}

const mod = (a, n) => ((a % n) + n) % n;
/** clip -> the beat at which its notes have to stop (Infinity: they ring as long as they are) */
export function endings(clips, pats) {
  const key = (p, t, off, len) => `${p}|${t.toFixed(3)}|${(mod(off + 1e-4, len) - 1e-4).toFixed(3)}`, start = new Map(), at = new Map(), inside = c => { const x = ((c.off || 0) + c.len) / pats.get(c.p).len; return Math.abs(x - Math.round(x)) * pats.get(c.p).len > 1e-3; };
  for (const c of clips) if (!c.mute && pats.has(c.p)) start.set(key(c.p, c.t, c.off || 0, pats.get(c.p).len), c);
  const next = c => start.get(key(c.p, c.t + c.len, (c.off || 0) + c.len, pats.get(c.p).len));
  const end = (c, depth = 0) => {
    if (at.has(c)) return at.get(c); let e = Infinity;
    if (inside(c)) { const n = depth < 200 && next(c); e = n && n !== c && (n.tr || 0) === (c.tr || 0) ? end(n, depth + 1) : c.t + c.len; }
    at.set(c, e); return e;
  };
  /** the block that goes on with the same loop at this one's end, at the same level, or undefined */
  end.on = c => { const n = next(c); return n && n !== c && Math.abs((n.off || 0) - (c.off || 0) - c.len) < 2e-3 && joined(c, n) && (n.tr || 0) === (c.tr || 0) && (n.g ?? 1) === (c.g ?? 1) && `${n.bus}` === `${c.bus}` ? n : undefined; }; return end;
}

/**
 * All events between beats `from` and `to`, sorted by time.
 *   opts.pattern  play this pattern alone, once from beat 0 (the piano roll's own play mode)
 *   opts.clip     the block it is opened from: its effects, level and pitch apply
 *   opts.hold     recordings stop here at the latest (the end of a repeated part; default: `to`)
 *   opts.chase    also start notes that began before `from` and still sound there (playback from the middle of a chord)
 *   opts.past     what sounded from this beat on is still known to the time effects (`from`, unless something else was playing before)
 *   opts.plain    without the time effects
 *   opts.on       the song has been playing up to `from`: where the feel (players/feel.js) moves notes, what counts is when they sound. Those just before `from` come too, marked `edge`: only the player knows whether they were heard
 * Returns {spb, from, to, end, notes, insts, dips, times}: `end` is the beat at which the last note has died away
 *   notes: {t, end, track, unit, layers, clip, note, n, on, was?}   on: the beat where it is written; unit = effect target: a unit number (always on) or an instance key; was: {t, layers} of a note that began before `from`, as it began
 *   lines: {t, track, v, d}   volume curves (mixer/lines.js), only when there are any; not for a loop that plays alone, nor with opts.level false
 *   insts: {key, track, unit, up, t0, t1, a, ctl}         effects that must start at a given moment (sweeps, tempo-synced ones)
 * Muted tracks are included (the player mutes them live); muted clips are not.
 * A block that was cut inside its loop ends there: held notes stop with it, unless the next block goes on with the loop at that very
 * point (so that splitting alone changes nothing). Blocks that end with their loop let their last notes ring.
 */
export function compile(project, opts = {}) {
  const pats = new Map(project.patterns.map(p => [p.id, p])), tracks = new Map(project.tracks.map(t => [t.id, t]));
  const spb = 60 / project.bpm; let { from = 0, to = Infinity } = opts, hold = opts.hold ?? to, clips = project.clips, base = 0;
  if (opts.pattern) {   // at the block's own place in the song, so that effects that move are where they are there; the times are counted from the loop's start again below
    const p = pats.get(opts.pattern), like = clips.find(c => c.id === opts.clip && c.p === p.id) || clips.find(c => c.p === p.id) || { t: 0 }, w = runOf(tracks.get(p.track), like), sound = tracks.get(p.track).kind === 'audio' && like.len; base = sound ? like.t : like.t - (like.off || 0);   // a recording: as its block has it, trimmed and faded
    hold += base; clips = [{ ...like, id: 'solo', p: p.id, ...(sound ? { t: like.t } : { t: base, len: p.len, off: 0 }), mute: false, ...(w === undefined ? {} : { w: w - (like.off || 0), solo: true }) }]; from += base; to = Math.min(to, sound ? like.len : p.len) + base;
  }
  const notes = [], insts = new Map(), timed = new Map(), hands = player(project), REACH = hands || opts.on ? 0.05 / spb : 0, going = new Map(), turnOf = t => { if (!going.has(t.id)) going.set(t.id, turns(project, t)); return going.get(t.id); };
  for (const t of tracks.values()) timed.set(t.id, timedUnits(t));
  const ends = endings(clips, pats), led = new Map(), last = c => { for (let n; (n = ends.on(c));) c = n; return c; }, head = c => { for (let n; (n = led.get(c));) c = n; return c; }; for (const c of clips) if (!c.mute && tracks.get(pats.get(c.p)?.track)?.kind === 'audio' && ends.on(c)) led.set(ends.on(c), c);   // pieces of a recording that go on where the one before ends: that one plays through
  for (const c of clips) {
    if (c.mute || c.t >= to || (c.t + c.len <= from && !opts.chase)) continue;
    const p = pats.get(c.p); if (!p) continue;
    const track = tracks.get(p.track), shift = (c.tr || 0) + (track.tr || 0), off = c.off || 0, stop = ends(c), turn = hands && !track.exact ? turnOf(track) : null, run = c.w === undefined ? undefined : Math.round((c.t - c.w) * 1e4) / 1e4;
    for (let k = 0; k * p.len - off < c.len - EPS; k++) {
      for (const source of p.notes) {
        let note = source; const rel = k * p.len - off + note.t, t = c.t + rel;
        if (track.kind === 'audio') { if (led.has(c) && (c.t > from + EPS || !opts.chase)) continue; const at = Math.max(t, c.t, from), z = last(c), a = head(c), stop = Math.min(t + note.l, z.t + z.len), l = Math.min(stop, hold) - at, fades = { fi: (a.fi || 0) * spb, fa: (a.fa || 0) * spb, fo: (z.fo || 0) * spb, fz: (z.fz || 0) * spb, on: (at - a.t) * spb, left: (z.t + z.len - at) * spb }; if (l > EPS && at < Math.min(to, c.t + c.len) - EPS && (at === t || opts.chase || c.t >= from - EPS)) { const set = { gain: c.g ?? 1, shift, ...fades }, x = recording(project, track, { ...note, l, s: undefined }, { ...set, gone: (at - t) * spb }), t0 = Math.max(t, a.t), whole = x && at > t0 + EPS && recording(project, track, { ...note, l: at + l - t0, s: undefined }, { ...set, gone: (t0 - t) * spb, on: (t0 - a.t) * spb, left: (z.t + z.len - t0) * spb }); if (x) notes.push({ t: at, end: at + x.end / spb, track: track.id, unit: c.bus ? c.bus[note.b || 0] ?? -1 : -1, layers: x.layers, clip: c.id, note, n: note.n + shift, run, ...(whole ? { was: { t: t0, layers: whole.layers } } : {}) }); } continue; }
        if (note.t > p.len - EPS || rel < -EPS || rel > c.len - EPS || t > to - EPS) continue;
        const unit = c.bus ? c.bus[note.b || 0] ?? -1 : -1; if (t + note.l > stop + EPS) note = { ...note, l: Math.max(stop - t, 0.05) };
        const hand = hands?.(track, p, source, t), at = hand ? Math.min(Math.max(t + hand.d, 0), Math.max(to - 2e-3, t)) : t, gone = opts.on ? at < from - EPS : t < from - EPS; if (hand) note = { ...note, v: M4((note.v ?? 1) * hand.v) };
        const sound = () => { const x = noteLayers(project, track, hand?.n ? { ...note, n: note.n + hand.n } : note, { gain: c.g ?? 1, shift, turn: turn?.(c, source, k), written: (source.v ?? 1) * (source.h ?? 1) }); if (hand) coloured(x.layers, hand, source.v ?? 1); return x; }, about = { track: track.id, unit, clip: c.id, note, n: note.n + shift, run, on: t };
        if (gone) {
          const whole = opts.chase && at + note.l > from + LATE && sound(), late = whole && chased(whole, Math.max(from - at, 0) * spb, spb);
          if (late) notes.push({ t: from, end: from + late.end / spb, layers: late.layers, ...about, was: { t: at, layers: whole.layers } }); else if (opts.on && at > from - REACH) { const { layers, end } = sound(); notes.push({ t: from, end: from + end / spb, layers, ...about, edge: true }); }
          continue;
        }
        const { layers, end } = sound(), start = Math.max(at, from); notes.push({ t: start, end: start + end / spb, layers, ...about });
      }
    }
  }
  notes.sort((a, b) => a.t - b.t);
  for (const n of notes) if (n.unit >= 0 && timed.get(n.track)[n.unit]) { if (n.t < n.on) n.t = Math.max(n.on, from); n.unit = instance(n, tracks.get(n.track), timed.get(n.track), insts, project); }
  if (hands) notes.sort((a, b) => a.t - b.t);
  const list = [...insts.values()].sort((a, b) => a.t0 - b.t0 || a.depth - b.depth);
  for (const i of list) startAt(i, Math.max(i.t0, from), tracks.get(i.track).fx[i.unit], project, spb);
  const moving = [...project.tracks.flatMap(t => t.rack || []), ...(project.mix?.rack || []), ...(project.groups || []).flatMap(g => g.rack || [])].some(u => !u.off && /^studio_(pulse|sweep)$/.test(u.fx)), until = Math.min(to, notes.reduce((m, n) => Math.max(m, n.end), from)), sync = [];   // effects that move with the song hear of every bar
  if (moving) for (let b = from; b <= until; b = (Math.floor(b / project.bar + EPS) + 1) * project.bar) sync.push({ t: b - base, beat: b });
  const lines = opts.pattern || opts.level === false ? [] : bends(project, from, to, m => hitsOf(project, m));
  if (base) { from -= base; to -= base; for (const n of notes) { n.t -= base; n.end -= base; if (n.on !== undefined) n.on -= base; if (n.was) n.was.t -= base; } for (const i of list) { i.t0 -= base; i.t1 -= base; for (const c of i.ctl) c.t -= base; } }
  return { spb, from, to, end: notes.reduce((m, n) => Math.max(m, n.end), from), notes, insts: list, dips: dips(project, notes, from), times: opts.pattern || opts.plain ? [] : timing(project, from, to, opts.past ?? from), ...(moving ? { sync } : {}), ...(lines.length ? { lines } : {}) };
}

/** what is left of a held note `gone` seconds after its start: only layers with a sustain part can come in late. A glide that has begun goes on from where it is by then */
/** a piece of a recording: `gone` seconds of it are over already. It plays at its own speed whatever the tempo is, and ends with its block.
 *  What stops at some level does so in the 8 ms behind it. Seconds: fi, fo its fades, fa, fz how much of them lies before and behind the block; on: since the block began, left: until it ends. The envelope has room for three points between start and end: enough for every pair of slopes, except one that is entered midway and left midway */
function recording(project, track, note, { gain, shift, gone, fi = 0, fo = 0, fa = 0, fz = 0, on = 0, left = 0 }) {
  const { layers } = noteLayers(project, track, note, { gain, shift }), [la] = layers, s = project.samples[la.buf], rate = Math.abs(la.a.rate ?? 1), start = (la.a.start ?? 0) + gone * rate / s.dur, spb = 60 / project.bpm, secs = Math.min(note.l * spb, ((la.a.finish ?? 1) - start) * s.dur / rate); if (secs < 0.012) return null;
  const soft = gone ? 0.008 : 0.002, rel = 0.008, k = v => Math.min(Math.max(v, 0), 1), level = t => Math.min(fi ? k((on + fa + t) / fi) : 1, fo ? k((left + fz - t) / fo) : 1), up = fi ? fi - fa - on : -1, down = fo ? left + fz - fo : secs + 1;
  const peaks = (up > down ? [((left + fz) * fi - (on + fa) * fo) / (fi + fo)] : [up, down]).filter(t => t > 1.5 * soft && t < secs - 1.5 * rel), rise = fi > 0 && level(0) < 0.02, fall = fo > 0 && level(secs) < 0.02, pts = [...(rise ? [] : [soft]), ...peaks, ...(fall ? [] : [secs])]; if (!pts.length) pts.push(secs / 2); if (pts.length > 3) pts.splice(2, 1);
  const v = pts.map(t => M4(level(t))), n = pts.length, flat = v.every(x => x === 1), env = { attack: pts[0], decay: n > 2 ? pts[1] - pts[0] : 0, sustain: n > 1 ? pts[n - 1] - pts[n - 2] : 0.002, ...(flat ? {} : { attack_level: v[0], decay_level: n > 2 ? v[1] : v[0], sustain_level: v[n - 1] }) };
  if (env.sustain < 0.002) { env[env.decay > env.attack ? 'decay' : 'attack'] -= 0.002 - env.sustain; env.sustain = 0.002; }
  env.release = fall ? Math.max(secs - env.attack - env.decay - env.sustain, 0.002) : rel; return { layers: [{ ...la, k: 0, rec: true, a: { ...la.a, start, ...env } }], end: secs };
}
/** seconds for which a layer is held, before it dies away; 0: it only dies away */
export const held = la => la.a.sustain > 0 ? (la.a.attack || 0) + (la.a.decay || 0) + la.a.sustain + (la.rec ? la.a.release : 0) : 0;   // a recording's fade out is a part of it
function chased({ layers }, gone, spb) {
  const out = [];
  for (const [k, la] of layers.entries()) {
    const left = held(la) - gone, zone = la.def.startsWith('studio_sampler'), late = zone ? { at: gone } : {}; if ((la.buf !== undefined && !zone) || left < 0.08) continue;
    const { now, left: go } = stateAt(la.a, la.ctl, gone), rest = Object.assign({}, ...Object.entries(go).filter(([k]) => !la.line || k !== 'note').map(([k, x]) => ({ [k]: x.to, [`${k}_slide`]: x.slide }))), going = Object.keys(rest).length ? [{ dt: 0, a: rest }] : [];
    if (la.line) { const { s, len, base } = la.line, go = slides(s, len, spb, base, gone / spb), other = la.ctl.filter(c => c.a.note === undefined); out.push({ ...la, k, dt: 0, a: { ...now, ...late, note: go.note, note_slide: 0, attack: 0.03, decay: 0, sustain: left - 0.03 }, ctl: [...going, ...other.filter(c => c.dt > gone + EPS).map(c => ({ ...c, dt: c.dt - gone })), ...go.ctl].sort(inTime) }); continue; }
    out.push({ ...la, k, dt: 0, a: { ...now, ...late, attack: 0.03, decay: 0, sustain: left - 0.03 }, ctl: [...going, ...la.ctl.filter(c => c.dt > gone + EPS).map(c => ({ ...c, dt: c.dt - gone }))] });
  }
  return out.length && { layers: out, end: Math.max(...out.map(la => 0.03 + la.a.sustain + (la.a.release ?? 0))) };
}

/** for each unit: does it, or an effect around it, have to start at a certain time? */
function timedUnits(track) {
  const out = [];
  track.fx.forEach((u, i) => { out[i] = Boolean(u.on) || (u.up >= 0 && out[u.up]); });
  return out;
}

/** the effect that starts at certain times and that a block plays through: its number, or -1 */
function sweepOf(track, c) { for (const b of c.bus || []) for (let u = b; u >= 0; u = track.fx[u].up ?? -1) if (track.fx[u].on) return u; return -1; }
/** how many beats into such an effect (a filter sweep) a block starts: where the song has it at that time, else what the block remembers (`w`); undefined: no such effect */
export function runOf(track, c) { const u = sweepOf(track, c), r = u >= 0 && track.fx[u].on.find(([a, b]) => c.t >= a - EPS && c.t <= b - EPS); return r ? c.t - r[0] : u >= 0 ? c.w : undefined; }

/** find or make the instance of a timed effect that a note at beat n.t plays through; returns its key */
function instance(n, track, timed, insts, project) {
  const at = Math.max(n.on ?? n.t, n.t - 0.2);   // where it is written: a window ends on the very beat of its last note
  const get = (i, end) => {
    const u = track.fx[i], up = u.up ?? -1, parent = up >= 0 && timed[up] ? get(up, end) : null;
    let t0;
    if (u.on) {
      const r = u.on.find(([x, y]) => at >= x - EPS && at <= y + EPS);
      if (r) t0 = r[0];
      else if (n.run !== undefined) t0 = n.run;   // a block moved to where this effect does not run: it goes on as at its old place
      else {   // nothing known: start it with the bar, keep it while it is in use
        const near = [...insts.values()].find(x => x.track === track.id && x.unit === i && x.free && at - x.last < 2 * project.bar);
        t0 = near ? near.t0 : Math.floor(at / project.bar + EPS) * project.bar;
      }
    } else t0 = insts.get(parent).t0;
    const key = `${track.id}/${i}@${t0}`;
    let x = insts.get(key);
    if (!x) insts.set(key, x = { key, track: track.id, unit: i, up: parent ?? up, depth: parent ? insts.get(parent).depth + 1 : 0, t0, t1: t0, last: t0, free: Boolean(u.on) && !u.on.some(r => r[0] === t0) });
    x.last = at; x.t1 = Math.max(x.t1, end);
    return key;
  };
  return get(n.unit, n.end);
}

/** arguments for an effect instance that comes in at beat `at`, possibly in the middle of its run */
function startAt(i, at, unit, project, spb) {
  const x = at - i.t0, key = `fx_${unit.fx}`, { now, left } = stateAt(unit.a, unit.auto, x);
  if (x > EPS && phased.has(unit.fx) && now.phase) now.phase_offset = (((now.phase_offset || 0) + x / now.phase) % 1 + 1) % 1;
  i.t0 = at; i.a = engineArgs(now, key, project, spb); i.ctl = [];
  for (const k in left) {
    i.a[`${k}_slide`] = left[k].slide * spb;
    i.ctl.push({ t: at, a: { [k]: left[k].to, [`${k}_slide`]: left[k].slide * spb } });
  }
  for (const step of unit.auto || []) if (step.dt > x + EPS || (x <= EPS && step.dt <= EPS)) i.ctl.push({ t: at + Math.max(step.dt - x, 0), a: engineArgs(step.a, key, project, spb) });
  if (x <= EPS) i.a = engineArgs(unit.a, key, project, spb);
  i.t1 += (unit.kd ?? 1) / spb;
}
