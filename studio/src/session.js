//
// Node tree (every track is a group):   root > track > [direct notes] [effect ... > notes, inner effects, effect synth] strip
// Bus path:                             note -> effect bus(es) -> track bus -> master effects -> song mixer -> main mixer -> 0
// The main mixer is one for all sessions of an engine (outlet()); a session alone brings its own.

import { defOf, engineArgs } from './compile.js';
import { parseKey } from './theory.js';
import { bentIn, seen } from './mixer/lines.js';
import { ROOM } from './mixer/effects.js';
export { ROOM };
import { DRY, WHOLE, keeps } from './times.js';
import { banded, groupOf, groupsOf } from './mixer/groups.js';

const flat = (a, more = {}) => Object.entries({ ...a, ...more }).filter(([, v]) => typeof v === 'number' && Number.isFinite(v)).flat();
export const LEVEL = 0.3;           // Sonic Pi's own level for a running song
const HEAD = 0, TAIL = 1;
/** a sound does not hear a change in the first two blocks of its life (2 x 128 samples, 5.8 ms): no change is sent sooner than this many seconds after its start */
export const SOON = 0.007;

const M4 = x => Math.round(x * 1e4) / 1e4;
/** has this instrument (or the whole mix) settings in the mixer? Then its channel is the synth studio_strip, or the light studio_channel where equalizer, compressor, warmth and filter are not used (both in data/defs); without any it is Sonic Pi's plain mixer, so that a finished song sounds exactly as it was made */
export const shaped = t => Boolean(t && (t.pan || t.duck || t.send || (t.strip && Object.keys(t.strip).length)));
/** the arguments of studio_strip for a track or for project.mix; always all of them, so that they can be sent at any time */
export function stripArgs(t = {}) {
  const s = t.strip || {}, [low_hz, low_db] = s.low || [100, 0], [a_hz, a_db, a_q] = s.a || [400, 0, 1], [b_hz, b_db, b_q] = s.b || [3000, 0, 1], [high_hz, high_db] = s.high || [8000, 0], [th, ratio, attack, release, makeup] = s.comp || [0, 1, 10, 100, 0];
  return { pan: t.pan || 0, hp: s.hp || 0, lp: s.lp || 0, low_hz, low_db, a_hz, a_db, a_q, b_hz, b_db, b_q, high_hz, high_db, drive: s.drive || 0, comp: s.comp ? 1 : 0, thresh: M4(10 ** (th / 20)), ratio, attack: attack / 1000, release: release / 1000, makeup, duck: t.duck ? M4(10 ** (-t.duck.db / 20)) : 1, duck_time: (t.duck?.ms ?? 200) / 1000 };
}

const PARTS = { vol: ['line_slide', 'line', 1], pan: ['pan_slide', 'pan_line', 0], tone: ['tone_slide', 'tone', 0] };
export const SHARED = '~room', roomed = p => p.tracks.some(t => t.send > 0 || t.lines?.send?.length || t.moves?.send);

export class Alloc {
  constructor() { this.nextNode = 1000; this.nextBus = 16; this.free = []; }
  node() { return this.nextNode++; }
  bus() { if (this.nextBus < 1000) return (this.nextBus += 2) - 2; if (!this.free.length) throw new Error('out of audio buses'); return this.free.shift(); }
  release(b) { this.free.push(b); }
}

/** the main mixer, behind everything else. It replaces what is on the output: with one in every session, an old set that fades out would silence the first beat of the new one */
export function outlet(alloc) { const g = alloc.node(); alloc.out = alloc.bus(); alloc.last = alloc.node(); return [['/g_new', g, TAIL, 0], ['/s_new', 'sonic-pi-mixer', alloc.node(), TAIL, g, 'in_bus', alloc.out], ['/g_new', alloc.last, TAIL, 0]]; }
// A finished song does not go through that main mixer: its filters would raise the peaks again that the finish has held back. studio_end has the same filters, and its limiter behind them.
const END = 'studio_end', endOf = mix => mix?.rack?.find(u => u.fx === END && !u.off)?.a || null, endArgs = a => ({ push: a.push ?? 0, top: a.top ?? -1.5 });

/** arguments that a running effect does not take any more: it has to be made anew for them */
const FIXED = new Set(['phase_offset', 'max_phase', 'max_delay', 'max_room', 'seed', 'pan_start']), RINGS = 8, OLD = 3;   // seconds that an effect taken away goes on ringing; how many of one channel do so at most
// the engine takes memory in powers of two: the least that holds an echo of this many seconds twice over, as studio_delay.py needs it
const roomFor = secs => { for (let n = 16384; n < 524288; n *= 2) if (2 * secs * 44100 < n - 64) return (n - 64) / 88200; return 3; };
const fixed = (fx, a) => Object.entries(a).filter(([k]) => FIXED.has(k) || (fx === 'gverb' && /^(room|spread)$/.test(k)));
const alike = (list, now) => list.length === now.length && list.every((u, k) => u.i === now[k].i && u.fx === now[k].fx && Object.keys(u.a).every(x => x in now[k].a) && `${fixed(u.fx, u.a)}` === `${fixed(u.fx, now[k].a)}`);
/** effects that move in time with the song: they are told at every bar where in it they are (sync) */
export const SYNCED = /^studio_(pulse|sweep)$/;
/** what differs between the arguments an effect has and those it is to have; it glides there, so that a slider does not crackle */
const moved = (id, a, b) => { const d = {}; for (const k in b) if (a[k] !== b[k] && !/_slide$/.test(k)) { d[`${k}_slide`] = 0.04; d[k] = b[k]; } return Object.keys(d).length ? [['/n_set', id, ...flat(d)]] : []; };

/**
 * Every instrument has a **lane**: the group its notes play into, with the loops' own effects, and a **chain** behind it: the effects of its mixer channel and the channel.
 * turn(project) makes the running set play another version of the song: settings are sent to what is there; where the effects are others, a new chain (or lane, or chain for
 * the whole mix) is made beside the old one, the sound is handed over within 30 ms (studio_handover), and the old one rings out and is taken away by sweep().
 */
export class Session {
  constructor(project, { bufs = {}, alloc = new Alloc() } = {}) {
    this.project = project; this.bufs = bufs; this.alloc = alloc; this.own = new Set();
    this.units = new Map(); this.lanes = new Map(); this.old = []; this.later = []; this.curve = new Map(); this.bent = bentIn(project); this.tapes = new Map(); this.turns = new Map();   // turns: channel -> places of its knobs that are told by a curve or a movement; curve: channel -> where its volume curve is now (mixer/lines.js)
  }
  node() { return this.alloc.node(); }
  /** a channel with a volume curve needs studio_strip, too: there the curve and the fader are apart, so that neither undoes what the other was told */
  shaped(t, id) { return this.bent.has(id) || shaped(t); }
  /** does this channel need the filters, drive and compressor of studio_strip? */
  heavy(t) { return Boolean(t.strip && Object.keys(t.strip).length) || [...Object.keys(t.lines || {}).filter(k => t.lines[k].length), ...Object.keys(t.moves || {})].some(k => /^(tone|eq|comp|drive)(\.|$)/.test(k)); }
  synth(t) { return this.heavy(t) ? 'studio_strip' : 'studio_channel'; }
  hold(key, v) {
    if (v === null || v === undefined) this.curve.delete(key); else this.curve.set(key, v); const at = key.indexOf('|'), id = key.slice(0, at), k = key.slice(at + 1); if (at < 0 || PARTS[k]) return;
    const m = new Map(this.turns.get(id)); if (this.curve.has(key)) m.set(k, v); else m.delete(k); if (m.size) this.turns.set(id, m); else this.turns.delete(id);
  }
  /** a channel with its knobs as they stand at this moment */
  asNow(o, id = o.id) { return seen(o, this.turns.get(id)); }
  get mixNow() { return this.asNow(this.project.mix || {}, 'mix'); }
  turnKnob(id, key) {
    const lane = this.lanes.get(id), mix = id === 'mix', own = mix ? this.mixChain : lane?.chain, m = []; if (!own) return m; const o = mix ? this.mixNow : this.asNow(lane.t), [part, k] = key.split('.'), chains = [own, ...(this.copies || []).filter(c => c.id === id)];
    if (part === 'room') return this.openRoom(); if (part === 'own') { for (const u of lane.units) if (u.fx === k) { const a = this.args(o.fx[u.i]); m.push(...moved(u.id, u.a, a)); u.a = a; } return m; }
    const fx = /^fx(\d+)$/.exec(part); if (mix && fx && this.end && o.rack?.find(x => x.i === +fx[1])?.fx === END) return this.turnTo(endOf(o)); for (const c of chains) if (fx) { const u = c.units.find(x => x.i === +fx[1]), to = u && o.rack?.find(x => x.i === u.i); if (to) { const a = this.args(to); m.push(...moved(u.id, u.a, a)); u.a = a; } }
      else if (c.strip && !c.plain) { const now = mix ? stripArgs(o) : this.dress(lane.t), was = c.dressed || {}, news = Object.fromEntries(Object.entries(now).filter(([n, v]) => was[n] !== v)); c.dressed = now; if (Object.keys(news).length) m.push(['/n_set', c.strip, ...flat(news)]); }
    return m;
  }
  line(id) { return Object.fromEntries(Object.entries(PARTS).map(([k, [, name, usual]]) => [name, this.curve.get(k === 'vol' ? id : `${id}|${k}`) ?? usual])); }
  /** groups with a way of their own are lanes without notes: their instruments play into the bus of the lane instead of the whole mix */
  wayOf(g) { return banded(g) || this.lanes.has(g.id); }   // once it has a way of its own it keeps it until Stop: taking that away would be heard
  bands(p = this.project) { return groupsOf(p).filter(g => this.wayOf(g)).map(g => ({ ...g, fx: [], band: g })); }
  goal(t) { return (t.group && this.lanes.get(t.group)?.bus) || this.masterBus; }
  share(t) { const g = t.group && this.lanes.has(t.group) && groupOf(this.project, t.group); return (t.send || 0) * (g ? g.vol ?? 1 : 1); }   // the room hears an instrument before its group: its part goes down with the group's fader
  dress(o) { const t = this.asNow(o); return { ...stripArgs(t), send: this.share(t), send_bus: this.room?.bus ?? 0 }; }
  roomArgs() { return { mix: 1, dry: 0, ...ROOM, ...this.mixNow.room }; }
  /** once made it stays: an empty room costs little, and one taken away would cut its echo off */
  openRoom() {
    const a = this.roomArgs(); if (this.room) { const m = moved(this.room.id, this.room.a, a); this.room.a = a; return m; } if (!roomed(this.project)) return [];
    this.room = { id: this.node(), bus: this.bus(), a }; this.last ??= this.room.id; const m = [['/s_new', 'studio_reverb', this.room.id, 3, this.tracks, ...flat(a, { in_bus: this.room.bus, out_bus: this.masterBus })]]; if (this.spare?.has(SHARED)) { this.room.rests = true; m.push(['/n_run', this.room.id, 0]); } return m;
  }
  bus(to) { const b = this.alloc.bus(); this.own.add(b); to?.push(b); return b; }
  give(buses) { for (const b of buses.splice(0)) if (this.own.delete(b)) this.alloc.release(b); }
  args(u) { const a = engineArgs(u.a, `fx_${u.fx}`, this.project, 60 / this.project.bpm); if (u.fx === 'studio_tune' && !a.keys) a.keys = [...parseKey(this.project.key).pcs].reduce((m, pc) => m + 2 ** pc, 0); if (u.fx === 'studio_delay') a.max_delay = roomFor(a.time ?? 0.375); return a; }   // auto-tune without notes of its own goes by the key of the song
  /** one effect of a channel, or a plain wire in its place while it rests (mixer/relief.js) */
  unit(id, u, node, how, where) { const buses = { in_bus: u.from, out_bus: u.to }; return this.spare?.has(`${id}/${u.i}`) ? ['/s_new', 'sonic-pi-basic_mixer', node, how, where, ...flat({ ...buses, amp: 1 })] : ['/s_new', defOf(`fx_${u.fx}`), node, how, where, ...flat(u.a, buses)]; }
  /** these effects rest from now on, all others are there. spare: a set of 'channel/number', and SHARED for the room, which is made anew afterwards: what was in it when it stopped would come out then */
  relieve(spare) {
    const was = this.spare, m = []; this.spare = spare; const { room } = this, still = spare.has(SHARED); if (room && Boolean(room.rests) !== still) { room.rests = still; if (still) m.push(['/n_run', room.id, 0]); else { const old = room.id; room.id = this.node(); if (this.last === old) this.last = room.id; m.push(['/s_new', 'studio_reverb', room.id, 4, old, ...flat(room.a, { in_bus: room.bus, out_bus: this.masterBus })]); } }
    for (const [id, c] of [['mix', this.mixChain], ...[...this.lanes].map(([id, lane]) => [id, lane.chain])]) for (const u of c.units) { const k = `${id}/${u.i}`; if (Boolean(was?.has(k)) === spare.has(k)) continue; const old = u.id; u.id = this.node(); m.push(this.unit(id, u, u.id, 4, old)); c.nodes = c.nodes.map(n => n === old ? u.id : n); } return m;
  }
  slots(o, id) { return (this.asNow(o, id).rack || []).filter(u => !u.off && u.fx !== END).map(u => ({ i: u.i, fx: u.fx, a: this.args(u) })); }
  /** effects of the whole mix, in the order of the sound: those the song was composed with (innermost first), then those of the mixer */
  get mixSlots() { return [...this.project.master.map((u, k) => ({ i: `m${k}`, fx: u.fx, a: this.args(u) })).reverse(), ...this.slots(this.project.mix || {}, 'mix')]; }

  /** what leaves the limiter at the end, from what arrives there: for the meters */
  capped(v) { const a = this.end?.a; return a ? Math.min(v * 10 ** (a.push / 20), 10 ** (a.top / 20)) * (this.loud ?? 1) : v; }
  /** the song's own level; a finished song gets the listening volume behind its limiter */
  get songAmp() { return LEVEL * (this.end ? 1 : this.loud ?? 1) * (this.project.mix?.vol ?? 1); }
  ending(a) { const { last } = this.alloc, bus = this.bus(); this.end = { id: this.node(), bus, a: endArgs(a) }; return ['/s_new', END, this.end.id, TAIL, last ?? this.mix, ...flat({ in_bus: bus, out_bus: last === undefined && this.shared ? this.outBus : 0, ...endArgs(a), amp: this.loud ?? 1 })]; }
  /** the finish comes, goes or changes while the song plays. Both ways are equally late, so one can fade into the other */
  turnTo(a) { const to = endArgs(a), m = moved(this.end.id, this.end.a, to); this.end.a = to; return m; }
  turnEnd(now) {
    const a = endOf(this.mixNow); if (a && this.end) return this.turnTo(a); if (!a && !this.end) return [];
    const m = [], old = this.end, from = this.mixer; if (a) m.push(this.ending(a)); else this.end = null; m.push(['/s_new', 'sonic-pi-basic_mixer', this.mixer = this.node(), 3, from, 'in_bus', this.songBus, 'out_bus', this.end?.bus ?? this.outBus, 'amp', 0, 'amp_slide', 0.03], ['/n_set', this.mixer, 'amp', this.songAmp], ['/n_set', from, 'amp_slide', 0.03, 'amp', 0]);
    this.retire({ nodes: [from, ...(old ? [old.id] : [])], buses: old ? [old.bus] : [], of: END }, now); if (this.meters) m.push(['/n_set', this.mixTap, 'in_bus', this.end?.bus ?? this.outBus]); return m;
  }

  open(levels = {}) {
    const m = [], root = this.root = this.node(), mix = this.node(), songBus = this.songBus = this.bus(), shared = this.alloc.out !== undefined, outBus = this.outBus = shared ? this.alloc.out : this.bus();
    m.push(['/g_new', root, HEAD, 0], ['/g_new', mix, 3, root]);
    this.shared = shared; this.end = null; const last = endOf(this.mixNow); if (last) m.push(this.ending(last)); m.push(['/s_new', 'sonic-pi-basic_mixer', this.mixer = this.node(), HEAD, mix, 'in_bus', songBus, 'out_bus', this.end?.bus ?? outBus, 'amp', this.songAmp]);
    if (!shared) m.push(['/s_new', 'sonic-pi-mixer', this.node(), TAIL, mix, 'in_bus', outBus]);
    this.mix = mix; this.now = 0; let into = songBus; const own = this.project.mix || {}, slots = this.mixSlots, n = this.project.master.length, c = this.mixChain = { units: [], strip: null, nodes: [], buses: [] };   // settings for the whole mix: effects, then a channel, before the song's level
    if (this.shaped(own, 'mix')) { const b = this.bus(c.buses); m.push(['/s_new', 'studio_strip', c.strip = this.node(), HEAD, mix, 'in_bus', b, 'out_bus', into, 'amp', 1, ...flat({ ...(c.dressed = stripArgs(this.mixNow)), ...this.line('mix') })]); into = b; } else if (slots.length > n) { const b = this.bus(c.buses); m.push(['/s_new', 'sonic-pi-basic_mixer', c.end = this.node(), HEAD, mix, 'in_bus', b, 'out_bus', into, 'amp', 1, 'amp_slide', 0.03]); into = b; }
    const add = (u, how, where) => { const b = this.bus(c.buses), own = { ...u, from: b, to: into }, x = this.unit('mix', own, this.node(), how, where); c.units.unshift({ ...own, id: x[2] }); into = b; return x; };
    for (const u of slots.slice(n).reverse()) m.push(add(u, HEAD, mix));
    const masters = []; for (const u of slots.slice(0, n).reverse()) masters.unshift(add(u, TAIL, null));   // outermost first: each inner effect plays into the outer one
    this.master = this.node(); m.push(['/g_new', this.master, TAIL, root]);
    for (const x of masters) { x[4] = this.master; m.push(x); }
    c.nodes = [...c.units.map(u => u.id), ...(c.strip || c.end ? [c.strip || c.end] : [])]; c.end ||= c.strip;
    this.masterBus = into; c.buses.splice(c.buses.indexOf(into), 1); this.tracks = this.node(); m.push(['/g_new', this.tracks, HEAD, root]);   // where the instruments play into stays the same for good
    m.push(...this.openRoom()); for (const g of this.bands()) m.push(...this.openTrack(g, levels[g.id] ?? 1)); for (const t of this.project.tracks) m.push(...this.openTrack(t, levels[t.id] ?? 1));
    m.push(...this.reel()); return m;
  }
  openTrack(t, level) {
    const g = this.node(), notes = this.node(), inner = this.node(), lane = { track: t.id, t, g, notes, inner, level, born: this.now, buses: [], units: [], fx: this.kit(t), get plain() { return this.chain.plain; } }, bus = lane.bus = this.bus(lane.buses), strip = this.node(), m = [];
    if ((t.band || t.way) && !this.bandsAt) { this.bandsAt = this.node(); this.last ??= this.bandsAt; m.push(['/g_new', this.bandsAt, 3, this.tracks]); }
    m.push(['/g_new', g, TAIL, t.band || t.way ? this.bandsAt : this.tracks], ['/g_new', notes, HEAD, g], ['/g_new', inner, 3, notes]);
    const tap = this.meters ? this.tap(lane) : []; m.push(...this.chain(lane, t, level, bus, strip), ...tap); this.units.set(`${t.id}/-1`, { notes, inner, bus }); this.lanes.set(t.id, lane);
    const timed = [], now = this.asNow(t); t.fx.forEach((u, i) => {
      timed[i] = Boolean(u.on) || (u.up >= 0 && timed[u.up]);
      if (!timed[i]) { const a = this.args(now.fx[i]); m.push(...this.openUnit(`${t.id}/${i}`, `${t.id}/${u.up ?? -1}`, u.fx, a)); lane.units.push({ i, fx: u.fx, a, id: this.units.get(`${t.id}/${i}`).id }); }
    });
    return m;
  }
  chain(lane, t, level, from, strip = this.node()) {
    const m = [], c = lane.chain = { units: [], strip, plain: !this.shaped(t, t.id), full: this.heavy(t), nodes: [], buses: [], born: this.now };
    for (const u of this.slots(t)) { const b = this.bus(c.buses), id = this.node(), own = { ...u, from, to: b }; m.push(this.unit(t.id, own, id, TAIL, lane.g)); c.units.push({ ...own, id }); from = b; }
    c.from = from; c.nodes = c.units.map(u => u.id); m.push(this.strip(t, strip, TAIL, lane.g, { in_bus: from, out_bus: lane.out ?? this.goal(t), amp: level })); this.lead(lane, t); lane.sent = this.share(t); return m;
  }
  /** settings for something that runs. What was made a moment ago cannot hear them yet: it gets them SOON */
  tell(it, msgs, m) { (this.now - it.born < 2 * SOON && it.born > 0 ? this.later : m).push(...msgs); }
  strip(t, id, how, where, a) { return this.shaped(t, t.id) ? ['/s_new', this.synth(t), id, how, where, ...flat({ ...a, ...this.dress(t), ...this.line(t.id) })] : ['/s_new', 'sonic-pi-basic_mixer', id, how, where, ...flat({ ...a, amp_slide: 0.03 })]; }

  // ---- another version of the song, while it plays
  /** what the loops' own effects of an instrument are, apart from what can be sent to them as they run (and from when they start) */
  kit(t) { const timed = []; return JSON.stringify(t.fx.map((u, i) => { timed[i] = Boolean(u.on) || (u.up >= 0 && timed[u.up]); return [u.fx, u.up ?? -1, Boolean(u.on), timed[i] ? [u.a, u.auto || 0, (this.project.scale[`fx_${u.fx}`] || []).some(k => k in u.a) ? this.project.bpm : 0] : [fixed(u.fx, this.args(u)), Object.keys(u.a).join()]]; })); }
  /**
   * Play this version from now on; its synths and samples have to be loaded. `now`: seconds. Returns [[seconds from now, messages], ...].
   * Notes that are on their way go on in the lanes they were made for; those made from now on play in the new ones.
   */
  turn(project, levels, now, round = false) {
    const was = this.project, tempo = was.bpm !== project.bpm || was.key !== project.key, m = [], before = this.bent; this.project = project; this.bent = bentIn(project); this.later = []; this.now = now; m.push(...this.openRoom());
    m.push(...this.turnEnd(now)); if (tempo || was.master !== project.master || was.mix !== project.mix || before.has('mix') !== this.bent.has('mix')) m.push(...this.turnMix(now)); if ((was.mix?.vol ?? 1) !== (project.mix?.vol ?? 1)) m.push(...this.volume(this.loud ?? 1));
    const bands = this.bands(), here = new Set([...project.tracks, ...bands].map(t => t.id)); for (const [id, lane] of this.lanes) if (!here.has(id)) m.push(...this.leave(lane, now, !(lane.t.band || lane.t.way)));
    // round: a round of the song begins anew here, nothing has to go over smoothly. Otherwise a new way begins without effects and at full level; its settings follow, and its level while its instruments go up to theirs (Player.take)
    const fresh = new Set(); for (const g of bands) if (!this.lanes.has(g.id) && !round) fresh.add(g.id) && m.push(...this.openTrack({ ...g, band: null, fx: [], strip: undefined, rack: undefined, way: true }, 1));
    for (const t of [...bands, ...project.tracks]) {
      // by: what still sounds in the old lane was as loud with another fader
      const lane = this.lanes.get(t.id), level = fresh.has(t.id) ? 1 : levels[t.id] ?? 1; if (!lane) { m.push(...this.openTrack(t, level)); continue; } if ((round || lane.t.group !== t.group) && lane.goal !== this.goal(t)) { const by = lane.level > 0 && level > 0 ? lane.level / level : 1; m.push(...this.leave(lane, now)); for (const s of this.old.at(-1).strips) s.by = (s.by ?? 1) * by; m.push(...this.openTrack(t, level)); continue; } if ((lane.t === t || (t.band && lane.t.band === t.band)) && !tempo && before.has(t.id) === this.bent.has(t.id)) continue; lane.t = t;
      if (this.kit(t) !== lane.fx) { m.push(...this.leave(lane, now), ...this.openTrack(t, level)); continue; }
      for (const u of lane.units) { const a = this.args(this.asNow(t).fx[u.i]); this.tell(lane, moved(u.id, u.a, a), m); u.a = a; }
      const slots = this.slots(t), c = lane.chain; if (alike(c.units, slots)) { c.units.forEach((u, k) => { this.tell(c, moved(u.id, u.a, slots[k].a), m); u.a = slots[k].a; }); m.push(...this.reshape(t, level)); continue; }
      const b = this.bus(), split = this.node(); this.retire({ nodes: [...c.nodes, c.strip, ...(lane.split ? [lane.split] : [])], buses: c.buses, strips: [c], track: t.id, of: lane }, now);
      m.push(['/s_new', 'studio_handover', lane.split = split, 3, this.tapes.get(t.id)?.id ?? lane.inner, 'in_bus', lane.bus, 'out_bus', b], ...this.chain(lane, t, level, b)); lane.chain.buses.push(b);
    }
    for (const lane of this.lanes.values()) {
      const to = this.goal(lane.t), part = this.share(lane.t); if (lane.goal !== to) { this.lead(lane); if (lane.tap) m.push(['/n_set', lane.tap, 'out_bus', to]); else for (const c of this.stripsOf(lane)) m.push(['/n_set', c.strip, 'out_bus', to]); }
      if (lane.sent !== part) { lane.sent = part; if (!lane.chain.plain) this.tell(lane.chain, [['/n_set', lane.chain.strip, 'send', part]], m); }
    }
    m.push(...this.reel()); return [[0, m], ...(this.later.length ? [[SOON, this.later]] : [])];
  }
  turnMix(now) {
    const c = this.mixChain, own = this.project.mix || {}, slots = this.mixSlots; if (alike(c.units, slots) && (c.strip || !this.shaped(own, 'mix'))) { const m = []; if (c.strip) this.tell(c, [['/n_set', c.strip, ...flat(c.dressed = stripArgs(this.mixNow))]], m); c.units.forEach((u, k) => { this.tell(c, moved(u.id, u.a, slots[k].a), m); u.a = slots[k].a; }); return m; }
    const m = [], x = this.mixChain = { units: [], strip: null, nodes: [], buses: [], split: this.node(), born: now }; let from = this.bus(x.buses), last = c.units.at(-1); this.retire({ nodes: [...c.nodes, ...(c.split ? [c.split] : [])], buses: c.buses, of: this, strips: c.end ? [{ strip: c.end }] : last ? [{ strip: last.id, slides: true }] : [] }, now);
    m.push(['/s_new', 'studio_handover', x.split, 3, this.last ?? this.tracks, 'in_bus', this.masterBus, 'out_bus', from]);
    for (const u of slots) { const b = this.bus(x.buses), id = this.node(); const own = { ...u, from, to: b }; m.push(this.unit('mix', own, id, 2, this.tapes.get(WHOLE)?.id ?? this.mixer)); x.units.push({ ...own, id }); from = b; }
    const end = this.node(), full = this.shaped(own, 'mix'); m.push(['/s_new', full ? 'studio_strip' : 'sonic-pi-basic_mixer', end, 2, this.tapes.get(WHOLE)?.id ?? this.mixer, ...flat({ in_bus: from, out_bus: this.songBus, amp: 1, ...(full ? { ...(x.dressed = stripArgs(this.mixNow)), ...this.line('mix') } : { amp_slide: 0.03 }) })]); x.end = end; if (full) x.strip = end;
    x.nodes = [...x.units.map(u => u.id), end]; return m;
  }
  /** an instrument that is gone, or whose loops have other effects now: its lane plays what is in it to the end. gone: it falls silent at once */
  leave(lane, now, gone) {
    const within = this.old.filter(o => o.of === lane), buses = [...lane.buses, ...lane.chain.buses, ...within.flatMap(o => o.buses)], strips = [lane.chain, ...within.flatMap(o => o.strips)]; this.lanes.delete(lane.track); this.tapes.delete(lane.track); this.old = this.old.filter(o => !within.includes(o));
    for (const [k, u] of [...this.units]) if (k.startsWith(`${lane.track}/`)) { this.units.delete(k); if (u.bus !== lane.bus) buses.push(u.bus); }
    const o = this.retire({ nodes: [lane.g, ...(lane.tap ? [lane.tap] : [])], buses, strips, track: lane.track, of: lane.track, lane }, now); return gone ? this.hush(o, now) : [];
  }
  retire(o, now) { o.strips ||= []; const mine = this.old.filter(x => x.of === o.of && !x.fading); if (mine.length >= OLD) mine[0].until = -1; o.until = now + RINGS; this.old.push(o); return o; }
  hush(o, now) { o.fading = true; o.track = null; o.until = now + 0.2; return o.strips.map(c => ['/n_set', c.strip, ...(c.slides ? ['amp_slide', 0.03] : []), 'amp', 0]); }
  /** what has rung out is faded and taken away: to be asked now and then */
  sweep(now) {
    const m = []; if (!this.old.length) return m; const end = o => o.fading || !o.lane || o.until < 0 ? o.until : Math.min(Math.max(o.until, (o.lane.until || 0) + 3), o.until + 60);   // a lane stays for the notes that are still in it
    this.old = this.old.filter(o => { if (now < end(o)) return true; if (!o.fading) return m.push(...this.hush(o, now)), true; for (const id of o.nodes) m.push(['/n_free', id]); this.give(o.buses); return false; }); return m;
  }
  busy(lane, until) { if (!lane || lane.until > until) return; lane.until = until; this.busy(lane.into, until); }   // into: the group's lane it plays through, which has to last as long
  lead(lane, t = lane.t) { lane.goal = this.goal(t); lane.into = t.group && this.lanes.get(t.group); if (lane.until) this.busy(lane.into, lane.until); }
  channels(track) { const lane = this.lanes.get(track); return [...(lane ? [lane.chain] : []), ...this.old.flatMap(o => o.track === track ? o.strips : [])]; }
  /** the mixer settings of a track changed: its channel takes them at once. The first setting puts a channel with settings in the place of the plain mixer, still without effect; the settings follow (this.later), so that nothing jumps */
  reshape(t, level) {
    const c = this.lanes.get(t.id)?.chain; if (!c) return []; if (!c.plain) { if (this.heavy(t) && !c.full) return this.change(t, c, level); const m = []; this.tell(c, [['/n_set', c.strip, ...flat(this.dress(t))]], m); return m; } if (!this.shaped(t, t.id)) return [];
    const id = c.strip; c.full = this.heavy(t); c.strip = this.node(); c.plain = false; c.born = this.now; this.later.push(['/n_set', c.strip, ...flat(this.dress(t))]); return [['/s_new', this.synth(t), c.strip, 4, id, ...flat({ in_bus: c.from, out_bus: this.lanes.get(t.id).out ?? this.goal(t), amp: level, ...stripArgs(), ...this.line(t.id) })]];
  }
  /** from the light channel to the full one while it sounds. Both hear the same for a moment, and one goes up exactly as the other goes down: a swap would jump whenever the light one is ducking just then */
  change(t, c, level) {
    const id = c.strip, lane = this.lanes.get(t.id); c.strip = this.node(); c.full = true; c.born = this.now; this.old.push({ nodes: [id], buses: [], strips: [], track: null, of: null, fading: true, until: this.now + 0.2 }); this.later.push(['/n_set', c.strip, 'amp', level * (c.by ?? 1)], ['/n_set', id, 'amp', 0]);
    return [['/s_new', 'studio_strip', c.strip, 3, id, ...flat({ in_bus: c.from, out_bus: lane.out ?? this.goal(t), amp: 0, ...this.dress(t), ...this.line(t.id) })]];
  }
  get chains() { return [this.mixChain, ...[...this.lanes.values()].map(l => l.chain)]; }
  sync(beat) {
    const spb = 60 / this.project.bpm, m = []; for (const c of this.chains) for (const u of c.units) if (SYNCED.test(u.fx)) { const x = beat * spb / Math.max(u.a.time ?? 0.5, 0.02); m.push(['/n_set', u.id, 'at', x - Math.floor(x), 't_sync', 1]); } return m;
  }

  // ---- what the mixer panel sees: levels behind every channel, and one channel in detail
  tap(lane) { lane.out = this.bus(lane.buses); lane.tap = this.node(); lane.who = ++this.count; this.meters.set(lane.who, lane.track); return [['/s_new', 'studio_tap', lane.tap, 3, lane.g, 'in_bus', lane.out, 'out_bus', this.goal(lane.t), 'who', lane.who]]; }
  /** meters on. The channels change over to them within one bundle: nothing of it is heard */
  watch() {
    if (this.meters) return []; this.meters = new Map([[0, 'mix']]); this.count = 0; const m = [['/s_new', 'studio_tap', this.mixTap = this.node(), TAIL, this.mix, 'in_bus', this.end?.bus ?? this.outBus, 'thru', 0, 'who', 0]];
    for (const lane of this.lanes.values()) { m.push(...this.tap(lane)); for (const c of this.stripsOf(lane)) m.push(['/n_set', c.strip, 'out_bus', lane.out]); } return m;
  }
  unwatch() {
    if (!this.meters) return []; const m = [...this.look(null), ['/n_free', this.mixTap]]; this.meters = null;
    for (const lane of this.lanes.values()) { for (const c of this.stripsOf(lane)) m.push(['/n_set', c.strip, 'out_bus', this.goal(lane.t)]); m.push(['/n_free', lane.tap]); lane.buses.splice(lane.buses.indexOf(lane.out), 1); this.give([lane.out]); lane.out = lane.tap = undefined; } return m;
  }
  stripsOf(lane) { return [lane.chain, ...this.old.filter(o => o.of === lane).flatMap(o => o.strips)]; }
  /** show the sound of this channel ('mix', a track or null) in the engine's scope 0, and let it tell what its compressor does. To be asked again after every turn(); the messages belong SOON after that */
  look(id) {
    const limits = this.meters ? [...this.mixChain.units.filter(u => u.fx === 'studio_limit'), ...(this.end ? [this.end] : [])].map(u => ['/n_set', u.id, 'tell', 1]) : []; return [...limits, ...this.watched(id)];
  }
  watched(id) {
    const s = this.seen, lane = this.lanes.get(id), bus = !this.meters ? undefined : id === 'mix' ? this.end?.bus ?? this.outBus : lane?.out, c = id === 'mix' ? this.mixChain : lane?.chain, strip = bus === undefined || !c || c.plain ? null : c.strip, m = [];
    if (bus === undefined) { if (s) { m.push(['/n_free', s.node]); if (s.strip) m.push(['/n_set', s.strip, 'tell', 0]); } this.seen = null; return m; }
    if (!s) this.seen = { node: this.node(), bus, strip: null }, m.push(['/s_new', 'studio_scope', this.seen.node, TAIL, this.mix, 'in_bus', bus]); else if (s.bus !== bus) m.push(['/n_set', s.node, 'in_bus', s.bus = bus]);
    if (this.seen.strip !== strip) { if (this.seen.strip) m.push(['/n_set', this.seen.strip, 'tell', 0]); if (strip) m.push(['/n_set', strip, 'tell', 1]); this.seen.strip = strip; } return m;
  }
  dip(track) { return this.channels(track).filter(c => !c.plain).map(c => ['/n_set', c.strip, 't_duck', 1]); }
  openUnit(key, upKey, fx, a) {
    const up = this.units.get(upKey), g = this.node(), notes = this.node(), inner = this.node(), id = this.node(), bus = this.bus(); if (!up) return [];
    this.units.set(key, { g, notes, inner, id, bus, up: upKey });
    return [['/g_new', g, TAIL, up.inner], ['/g_new', notes, HEAD, g], ['/g_new', inner, 3, notes], ['/s_new', defOf(`fx_${fx}`), id, TAIL, g, ...flat(a, { in_bus: bus, out_bus: up.bus })]];
  }
  openInst(i) { const u = this.project.tracks.find(t => t.id === i.track)?.fx[i.unit]; return u ? this.openUnit(i.key, typeof i.up === 'string' ? i.up : `${i.track}/${i.up}`, u.fx, i.a) : []; }
  closeInst(key) {
    const u = this.units.get(key); if (!u) return [];
    this.units.delete(key); this.give([u.bus]);
    return [['/n_free', u.g]];
  }
  *around(key) { for (let k = key; k?.includes?.('@'); k = this.units.get(k)?.up) yield k; }
  get timed() { return [...this.units.keys()].filter(k => k.includes('@')); }
  /** one compiled note: [[seconds after the note, messages], ...]. The note keeps which synths it became (`ids`, one for each layer, 0: none) and in which lane */
  note(ev) {
    const key = typeof ev.unit === 'string' ? ev.unit : `${ev.track}/${ev.unit}`, u = this.units.get(key) || this.units.get(`${ev.track}/-1`), out = []; ev.ids = []; ev.lane = this.lanes.get(ev.track); if (!u) return out;
    for (const la of ev.layers) {
      const id = this.node(), more = { out_bus: u.bus };
      if (la.buf !== undefined) { const b = this.bufs[la.buf]; if (b === undefined) { ev.ids.push(0); continue; } more.buf = b; }
      ev.ids.push(id); out.push([la.dt, [['/s_new', la.def, id, TAIL, u.notes, ...flat(la.a, more)]]]);
      for (const c of la.ctl) out.push([la.dt + Math.max(c.dt, 0) + SOON, [['/n_set', id, ...flat(c.a)]]]);
    }
    return out;
  }
  level(track, amp) { const lane = this.lanes.get(track); if (lane) lane.level = amp; return this.channels(track).map(c => ['/n_set', c.strip, 'amp', amp * (c.by ?? 1)]); }
  /** the volume curve of a channel: to v within d seconds; v null: it has none any more */
  bend(key, v, d) {
    this.hold(key, v); const [track, kind = 'vol'] = key.split('|'); if (!PARTS[kind]) return this.turnKnob(track, kind); const [slide, name, usual] = PARTS[kind];
    return (track === 'mix' ? [this.mixChain] : this.channels(track)).filter(c => track === 'mix' ? c.strip : !c.plain).map(c => ['/n_set', c.strip, slide, d, name, v ?? usual]);
  }
  volume(amp) { this.loud = amp; return [['/n_set', this.mixer, 'amp', this.songAmp], ...(this.end ? [['/n_set', this.end.id, 'amp', amp]] : [])]; }
  fade(seconds) { return [['/n_set', this.mixer, 'amp_slide', seconds, 'amp', 0], ...(this.end ? [['/n_set', this.end.id, 'amp_slide', seconds / 3, 'amp', 0]] : [])]; }
  // ---- time effects (times.js): one studio_time for each lane that has any, on the instrument's bus behind its loops' own effects and before the mixer channel, or on that of the whole song before its level
  /** what is missing or remembers too little */
  reel() {
    const m = [], need = keeps(this.project); for (const [lane, memory] of Object.entries(need)) {
      const old = this.tapes.get(lane), l = this.lanes.get(lane); if ((old && old.memory >= memory) || (lane !== WHOLE && !l)) continue; const id = this.node(), a = ['bus', lane === WHOLE ? this.songBus : l.bus, 'memory', memory];
      m.push(['/s_new', 'studio_time', id, ...(old ? [4, old.id] : lane === WHOLE ? [2, this.mixer] : [3, l.inner]), ...a]); this.tapes.set(lane, { id, memory, slot: 'b', origin: -1e9, until: -1e9, text: null, at: -1, when: -1e9 });
    } return m;
  }
  /** a piece of a time effect, `now` seconds on the clock all its pieces are told by. What was told already is not told again: an effect goes on when the song was edited somewhere else, also after its end was told, which is long before it is heard */
  tape(x, spb, now) {
    const s = this.tapes.get(x.lane); if (s && now > s.until) s.text = null; if (!s || (s.text === x.text && x.at <= s.at + 1e-6)) return []; if (x.last && s.text !== x.text) return []; const m = [];
    if (now > s.until || (x.first && now - s.origin > 60)) { s.origin = now; m.push('t_start', 1); }   // the synth's own clock, exact for minutes, starts anew when nothing is going on. The next piece is told while this one plays: when it is not to come any more, its place is the free one
    const due = now + (x.at - x.t) * spb - s.origin, when = Math.max(due, x.first && s.text !== null && !m.length ? now - s.origin : -1e9), r = s.slot = !m.length && s.when > when - 1e-6 ? s.slot : s.slot === 'a' ? 'b' : 'a'; s.when = when; if (m.length) m.push(`${r === 'a' ? 'b' : 'a'}_when`, -1e6);
    for (const [k, v] of Object.entries({ when, ...rest(x.set, when - due) })) m.push(`${r}_${k}`, v); s.text = x.text; s.at = x.at; s.until = x.last ? s.origin + when + 0.02 : Infinity; return [['/n_set', s.id, ...m]];
  }
  /** the song goes on somewhere else at `now` seconds: effects that are under way end there, those that begin there (`next`: lanes) take over by themselves, those that just go on (`same`) are left alone */
  rewind(now, next, same) { const m = []; for (const [lane, s] of this.tapes) { if (now > s.until) s.text = null; if (s.text === null || same?.has(lane)) continue; if (!next.has(lane)) { m.push(...this.tape({ lane, text: s.text, t: 0, at: 1e9, last: true, set: DRY }, 0, now)); s.text = null; } else s.text = ''; } return m; }
  close() { const ends = [this.end, ...this.old.filter(o => o.of === END)].flatMap(o => o ? o.id ? [o.id] : o.nodes.slice(1) : []); this.end = null; this.units.clear(); this.tapes.clear(); this.lanes.clear(); this.old = []; this.own.forEach(b => this.alloc.release(b)); this.own.clear(); return [['/n_free', this.root], ['/n_free', this.mix], ...ends.map(id => ['/n_free', id])]; }
}

/** a piece of a time effect without its first `gone` seconds: of the two readers the one that began later is heard, so a changed effect takes over with what is left of its piece */
function rest(set, gone) {
  const s = Math.min(gone / set.dur, 1); if (!(s > 1e-9)) return set; const at = (a, b, q) => a + (b - a) * s + q * s * (1 - s), k = (1 - s) ** 2;
  return { dur: Math.max(set.dur - gone, 1e-3), d0: at(set.d0, set.d1, set.dq), d1: set.d1, dq: set.dq * k, g0: at(set.g0, set.g1, set.gq), g1: set.g1, gq: set.gq * k };
}

const levelsOf = (project, part) => { const solo = project.tracks.some(t => t.solo), by = new Map(groupsOf(project).map(g => [g.id, part(g)])); return Object.fromEntries(project.tracks.map(t => [t.id, t.mute || (solo && !t.solo) ? 0 : (t.vol ?? 1) * (by.get(t.group) ?? 1)])); };
/** how loud each instrument is in the end, with the fader of its group */
export const trackLevels = project => levelsOf(project, g => g.vol ?? 1);
/** what each channel of the engine is set to: a group with a way of its own has its fader there */
export const laneLevels = (project, own = banded) => ({ ...levelsOf(project, g => own(g) ? 1 : g.vol ?? 1), ...Object.fromEntries(groupsOf(project).filter(g => own(g)).map(g => [g.id, g.vol ?? 1])) });
/** which group's way each instrument goes, as a text to compare */
export const waysOf = (project, own) => { const by = new Set(groupsOf(project).filter(g => own(g)).map(g => g.id)); return project.tracks.map(t => by.has(t.group) ? `${t.id}>${t.group}` : '').join(); };

/** Everything a session has to do, in order: k 0 open an effect, 1 play a note, 2 change an effect, 3 close it (inner ones first). */
export function acts(compiled) {
  const out = compiled.notes.map(n => ({ t: n.t, k: 1, n }));
  for (const s of compiled.sync || []) out.push({ t: s.t, k: 1, sync: s });
  for (const l of compiled.lines || []) out.push({ t: l.t, k: 1, line: l });
  for (const d of compiled.dips || []) out.push({ t: d.t, k: 1, dip: d.track, of: d.of });
  for (const i of compiled.insts) { out.push({ t: i.t0, k: 0, i }, { t: i.t1, k: 3 - i.depth / 100, i }); for (const c of i.ctl) out.push({ t: c.t, k: 2, i, a: c.a }); }
  for (const x of compiled.times || []) out.push({ t: x.t, k: 0.5, tape: x, spb: compiled.spb });
  return out.sort((a, b) => a.t - b.t || a.k - b.k);
}
/** messages of one act, which happens at second `now`: [[seconds after the act, messages], ...] */
export function perform(act, session, now) {
  if (act.tape) { const m = session.tape(act.tape, act.spb, now); return m.length ? [[0, m]] : []; }
  if (act.k === 0) return session.units.has(act.i.key) ? [] : [[0, session.openInst(act.i)]];
  if (act.sync) { const m = session.sync(act.sync.beat + SOON * session.project.bpm / 60); return m.length ? [[SOON, m]] : []; }
  if (act.line) { const m = session.bend(act.line.track, act.line.v, act.line.d); return m.length ? [[0, m]] : []; }
  if (act.dip) { const m = session.dip(act.dip); return m.length ? [[0, m]] : []; }
  if (act.k === 1) return session.note(act.n);
  if (act.k === 2) { const u = session.units.get(act.i.key); return u ? [[SOON, [['/n_set', u.id, ...flat(act.a)]]]] : []; }
  return [[0, session.closeInst(act.i.key)]];
}

/** The whole song as [[seconds, messages], ...] sorted by time: for file export and tests. */
export function timeline(project, compiled, session) {
  for (const l of compiled.lines || []) if (l.first) session.hold(l.track, l.v); const out = [[0, session.open(laneLevels(project))]];
  for (const a of acts(compiled)) { if (a.line?.first) continue; const now = (a.t - compiled.from) * compiled.spb; for (const [dt, m] of perform(a, session, now)) if (m.length) out.push([now + dt, m]); }
  return out.sort((a, b) => a[0] - b[0]);
}
