// Engine session: turns compiled events into scsynth messages. Knows nothing about time or audio, so the live player,
// the audio export and the offline tests all use it.
//
// Node tree (every track is a group):   root > track > [direct notes] [effect ... > notes, inner effects, effect synth] strip
// Bus path:                             note -> effect bus(es) -> track bus -> master effects -> song mixer -> main mixer -> 0

import { engineArgs } from './compile.js';

const flat = (a, more = {}) => Object.entries({ ...a, ...more }).filter(([, v]) => typeof v === 'number' && Number.isFinite(v)).flat();
const LEVEL = 0.3;           // Sonic Pi's own level for a running song
const HEAD = 0, TAIL = 1;    // add actions

export class Session {
  /** bufs: sample name -> buffer number; node, bus: first free node id and audio bus (buses below 16 stay free) */
  constructor(project, { bufs = {}, node = 1000, bus = 16 } = {}) {
    this.project = project; this.bufs = bufs; this.nextNode = node; this.freeBus = []; this.nextBus = bus;
    this.units = new Map(); this.strips = new Map(); this.live = new Map();
  }
  node() { return this.nextNode++; }
  bus() { return this.freeBus.pop() ?? (this.nextBus += 2) - 2; }

  /** groups, mixers, master effects, one strip per track and all always-on effects */
  open(levels = {}) {
    const m = [], root = this.root = this.node(), mix = this.node(), songBus = this.bus(), outBus = this.bus();
    m.push(['/g_new', root, HEAD, 0], ['/g_new', mix, 3, root]);
    m.push(['/s_new', 'sonic-pi-basic_mixer', this.mixer = this.node(), HEAD, mix, 'in_bus', songBus, 'out_bus', outBus, 'amp', LEVEL]);
    m.push(['/s_new', 'sonic-pi-mixer', this.node(), TAIL, mix, 'in_bus', outBus]);
    this.mix = mix; let into = songBus;
    const masters = [], spb = 60 / this.project.bpm;
    for (const u of this.project.master) {   // outermost first: each inner effect plays into the outer one
      const b = this.bus(); masters.unshift(['/s_new', `sonic-pi-fx_${u.fx}`, this.node(), TAIL, null, ...flat(engineArgs(u.a, `fx_${u.fx}`, this.project, spb), { in_bus: b, out_bus: into })]); into = b;
    }
    this.master = this.node(); m.push(['/g_new', this.master, TAIL, root]);
    for (const x of masters) { x[4] = this.master; m.push(x); }
    this.masterBus = into; this.tracks = this.node(); m.push(['/g_new', this.tracks, HEAD, root]);
    for (const t of this.project.tracks) m.push(...this.openTrack(t, levels[t.id] ?? 1));
    return m;
  }
  openTrack(t, level) {
    const g = this.node(), notes = this.node(), inner = this.node(), bus = this.bus(), strip = this.node(), m = [];
    m.push(['/g_new', g, TAIL, this.tracks], ['/g_new', notes, HEAD, g], ['/g_new', inner, 3, notes]);
    m.push(['/s_new', 'sonic-pi-basic_mixer', strip, TAIL, g, 'in_bus', bus, 'out_bus', this.masterBus, 'amp', level, 'amp_slide', 0.03]);
    this.strips.set(t.id, strip); this.units.set(`${t.id}/-1`, { notes, inner, bus });
    const timed = [], spb = 60 / this.project.bpm;
    t.fx.forEach((u, i) => {
      timed[i] = Boolean(u.on) || (u.up >= 0 && timed[u.up]);
      if (!timed[i]) m.push(...this.openUnit(`${t.id}/${i}`, `${t.id}/${u.up ?? -1}`, u.fx, engineArgs(u.a, `fx_${u.fx}`, this.project, spb)));
    });
    return m;
  }
  openUnit(key, upKey, fx, a) {
    const up = this.units.get(upKey), g = this.node(), notes = this.node(), inner = this.node(), id = this.node(), bus = this.bus();
    this.units.set(key, { g, notes, inner, id, bus });
    return [['/g_new', g, TAIL, up.inner], ['/g_new', notes, HEAD, g], ['/g_new', inner, 3, notes], ['/s_new', `sonic-pi-fx_${fx}`, id, TAIL, g, ...flat(a, { in_bus: bus, out_bus: up.bus })]];
  }
  /** a compiled effect instance: {at: messages at its start, later: [[beat, messages]], key} */
  openInst(i) {
    const u = this.project.tracks.find(t => t.id === i.track).fx[i.unit];
    const at = this.openUnit(i.key, typeof i.up === 'string' ? i.up : `${i.track}/${i.up}`, u.fx, i.a), { id } = this.units.get(i.key);
    return { at, later: i.ctl.map(c => [c.t, [['/n_set', id, ...flat(c.a)]]]) };
  }
  closeInst(key) {
    const u = this.units.get(key); if (!u) return [];
    this.units.delete(key); this.freeBus.push(u.bus);
    return [['/n_free', u.g]];
  }
  /** one compiled note: [[seconds after the note, messages], ...] */
  note(ev) {
    const key = typeof ev.unit === 'string' ? ev.unit : `${ev.track}/${ev.unit}`, u = this.units.get(key) || this.units.get(`${ev.track}/-1`), out = [];
    for (const la of ev.layers) {
      const id = this.node(), more = { out_bus: u.bus };
      if (la.buf !== undefined) { const b = this.bufs[la.buf]; if (b === undefined) continue; more.buf = b; }
      out.push([la.dt, [['/s_new', la.def, id, TAIL, u.notes, ...flat(la.a, more)]]]);
      for (const c of la.ctl) out.push([la.dt + Math.max(c.dt, 0) + 0.005, [['/n_set', id, ...flat(c.a)]]]);
    }
    return out;
  }
  /** track level: volume, 0 when muted */
  level(track, amp) { return [['/n_set', this.strips.get(track), 'amp', amp]]; }
  volume(amp) { return [['/n_set', this.mixer, 'amp', LEVEL * amp]]; }
  /** stop every sounding note, keep effects and mixers */
  silence() { return [...this.units.values()].map(u => ['/g_freeAll', u.notes]); }
  close() { this.units.clear(); this.strips.clear(); return [['/n_free', this.root], ['/n_free', this.mix]]; }
}

/** What each track's fader is set to, given mute and solo. */
export function trackLevels(project) {
  const solo = project.tracks.some(t => t.solo);
  return Object.fromEntries(project.tracks.map(t => [t.id, t.mute || (solo && !t.solo) ? 0 : t.vol ?? 1]));
}

/** The whole song as [[seconds, messages], ...] sorted by time: for file export and tests. */
export function timeline(project, compiled, session) {
  const { spb, from } = compiled, out = [], sec = b => (b - from) * spb;
  out.push([0, session.open(trackLevels(project))]);
  const acts = [...compiled.insts.map(i => ({ t: i.t0, k: 0, i })), ...compiled.notes.map(n => ({ t: n.t, k: 1, n })), ...compiled.insts.map(i => ({ t: i.t1, k: 2 - i.depth / 100, i }))].sort((a, b) => a.t - b.t || a.k - b.k);   // inner effects close before outer ones
  for (const a of acts) {
    if (a.k === 0) { const { at, later } = session.openInst(a.i); out.push([sec(a.t), at]); for (const [t, m] of later) out.push([sec(t) + 0.005, m]); }
    else if (a.k === 1) for (const [dt, m] of session.note(a.n)) out.push([sec(a.t) + dt, m]);
    else out.push([sec(a.t), session.closeInst(a.i.key)]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}
