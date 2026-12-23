// Engine session: turns compiled events into scsynth messages. Knows nothing about time or audio, so the live player,
// the audio export and the offline tests all use it.
//
// Node tree (every track is a group):   root > track > [direct notes] [effect ... > notes, inner effects, effect synth] strip
// Bus path:                             note -> effect bus(es) -> track bus -> master effects -> song mixer -> main mixer -> 0
// The main mixer is one for all sessions of an engine (outlet()); a session alone brings its own.

import { engineArgs } from './compile.js';

const flat = (a, more = {}) => Object.entries({ ...a, ...more }).filter(([, v]) => typeof v === 'number' && Number.isFinite(v)).flat();
const LEVEL = 0.3;           // Sonic Pi's own level for a running song
const HEAD = 0, TAIL = 1;    // add actions
/** a sound does not hear a change in the first two blocks of its life (2 x 128 samples, 5.8 ms): no change is sent sooner than this many seconds after its start */
export const SOON = 0.007;

/** Node ids and audio buses, shared by all sessions of one engine. A bus is reused as late as possible: its old sounds are gone by then. */
export class Alloc {
  constructor() { this.nextNode = 1000; this.nextBus = 16; this.free = []; }
  node() { return this.nextNode++; }
  bus() { if (this.nextBus < 1000) return (this.nextBus += 2) - 2; if (!this.free.length) throw new Error('out of audio buses'); return this.free.shift(); }
  release(b) { this.free.push(b); }
}

/** the main mixer, behind everything else. It replaces what is on the output: with one in every session, an old set that fades out would silence the first beat of the new one */
export function outlet(alloc) { const g = alloc.node(); alloc.out = alloc.bus(); return [['/g_new', g, TAIL, 0], ['/s_new', 'sonic-pi-mixer', alloc.node(), TAIL, g, 'in_bus', alloc.out]]; }

export class Session {
  /** bufs: sample name -> buffer number */
  constructor(project, { bufs = {}, alloc = new Alloc() } = {}) {
    this.project = project; this.bufs = bufs; this.alloc = alloc; this.own = [];
    this.units = new Map(); this.strips = new Map();
  }
  node() { return this.alloc.node(); }
  bus() { const b = this.alloc.bus(); this.own.push(b); return b; }

  /** groups, mixers, master effects, one strip per track and all always-on effects */
  open(levels = {}) {
    const m = [], root = this.root = this.node(), mix = this.node(), songBus = this.bus(), shared = this.alloc.out !== undefined, outBus = shared ? this.alloc.out : this.bus();
    m.push(['/g_new', root, HEAD, 0], ['/g_new', mix, 3, root]);
    m.push(['/s_new', 'sonic-pi-basic_mixer', this.mixer = this.node(), HEAD, mix, 'in_bus', songBus, 'out_bus', outBus, 'amp', LEVEL]);
    if (!shared) m.push(['/s_new', 'sonic-pi-mixer', this.node(), TAIL, mix, 'in_bus', outBus]);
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
  /** start a compiled effect instance */
  openInst(i) { return this.openUnit(i.key, typeof i.up === 'string' ? i.up : `${i.track}/${i.up}`, this.project.tracks.find(t => t.id === i.track).fx[i.unit].fx, i.a); }
  /** forget an effect instance; the returned messages end it (send them once it has rung out) */
  closeInst(key) {
    const u = this.units.get(key); if (!u) return [];
    this.units.delete(key); this.own.splice(this.own.indexOf(u.bus), 1); this.alloc.release(u.bus);
    return [['/n_free', u.g]];
  }
  /** effect instances that are open now (always-on effects not included) */
  get timed() { return [...this.units.keys()].filter(k => k.includes('@')); }
  /** new tempo: arguments of the always-on effects that follow it */
  retempo(project) {
    this.project = project; const m = [], spb = 60 / project.bpm;
    for (const t of project.tracks) t.fx.forEach((u, i) => {
      const x = this.units.get(`${t.id}/${i}`), key = `fx_${u.fx}`, a = {}; if (!x) return;
      for (const k of project.scale[key] || []) if (k in u.a) a[k] = u.a[k];
      if (Object.keys(a).length) m.push(['/n_set', x.id, ...flat(engineArgs(a, key, project, spb))]);
    });
    return m;
  }
  /** one compiled note: [[seconds after the note, messages], ...] */
  note(ev) {
    const key = typeof ev.unit === 'string' ? ev.unit : `${ev.track}/${ev.unit}`, u = this.units.get(key) || this.units.get(`${ev.track}/-1`), out = [];
    for (const la of ev.layers) {
      const id = this.node(), more = { out_bus: u.bus };
      if (la.buf !== undefined) { const b = this.bufs[la.buf]; if (b === undefined) continue; more.buf = b; }
      out.push([la.dt, [['/s_new', la.def, id, TAIL, u.notes, ...flat(la.a, more)]]]);
      for (const c of la.ctl) out.push([la.dt + Math.max(c.dt, 0) + SOON, [['/n_set', id, ...flat(c.a)]]]);
    }
    return out;
  }
  /** track level: volume, 0 when muted */
  level(track, amp) { return [['/n_set', this.strips.get(track), 'amp', amp]]; }
  volume(amp) { return [['/n_set', this.mixer, 'amp', LEVEL * amp]]; }
  fade(seconds) { return [['/n_set', this.mixer, 'amp_slide', seconds, 'amp', 0]]; }
  close() { this.units.clear(); this.strips.clear(); this.own.forEach(b => this.alloc.release(b)); this.own = []; return [['/n_free', this.root], ['/n_free', this.mix]]; }
}

/** What each track's fader is set to, given mute and solo. */
export function trackLevels(project) {
  const solo = project.tracks.some(t => t.solo);
  return Object.fromEntries(project.tracks.map(t => [t.id, t.mute || (solo && !t.solo) ? 0 : t.vol ?? 1]));
}

/** Everything a session has to do, in order: k 0 open an effect, 1 play a note, 2 change an effect, 3 close it (inner ones first). */
export function acts(compiled) {
  const out = compiled.notes.map(n => ({ t: n.t, k: 1, n }));
  for (const i of compiled.insts) { out.push({ t: i.t0, k: 0, i }, { t: i.t1, k: 3 - i.depth / 100, i }); for (const c of i.ctl) out.push({ t: c.t, k: 2, i, a: c.a }); }
  return out.sort((a, b) => a.t - b.t || a.k - b.k);
}
/** messages of one act: [[seconds after the act, messages], ...] */
export function perform(act, session) {
  if (act.k === 0) return session.units.has(act.i.key) ? [] : [[0, session.openInst(act.i)]];
  if (act.k === 1) return session.note(act.n);
  if (act.k === 2) { const u = session.units.get(act.i.key); return u ? [[SOON, [['/n_set', u.id, ...flat(act.a)]]]] : []; }
  return [[0, session.closeInst(act.i.key)]];
}

/** The whole song as [[seconds, messages], ...] sorted by time: for file export and tests. */
export function timeline(project, compiled, session) {
  const out = [[0, session.open(trackLevels(project))]];
  for (const a of acts(compiled)) for (const [dt, m] of perform(a, session)) if (m.length) out.push([(a.t - compiled.from) * compiled.spb + dt, m]);
  return out.sort((a, b) => a[0] - b[0]);
}
