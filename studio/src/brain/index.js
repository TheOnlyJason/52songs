// The Project Brain: what every tool reads and writes. Base version: facts and notes; habits, corrections and the panel are still to come (studio/PLAN.md, "Project Brain").
import { facts } from './facts.js';

export class Brain {
  constructor(app) { this.app = app; this.subs = new Set(); this.heard = new Map(); }
  /** key, tempo, sections, instruments, chords, drums of the version on screen (facts.js) */
  get facts() { return this.app.project ? facts(this.app.project) : null; }
  /** what the person or Claude wants to be remembered about this song: [{i, text, by: 'you' | 'claude' | 'studio', kind: 'aim' | 'wish' | 'fact', at}] */
  get notes() { return this.app.project?.brain?.notes || []; }
  note(text, { by = 'you', kind = 'wish' } = {}) { const i = this.notes.reduce((m, n) => Math.max(m, n.i), -1) + 1; this.keep([...this.notes, { i, text: String(text).slice(0, 300), by, kind, at: Date.now() }], 'note for the song'); return i; }
  unnote(i) { this.keep(this.notes.filter(n => n.i !== i), 'forget a note'); }
  keep(notes, label) { this.app.edit(label, p => ({ ...p, brain: { ...p.brain, notes } }), { quiet: true }); this.tell(); }
  /** something the person did that says what they like: learn('ghost', {kept: 4, of: 8, role: 'lead'}) */
  learn(event, data = {}) {}
  /** plain sentences about how the person works, the surest first */
  habits() { return []; }
  /** a number or word a tool can use directly: taste('ghost.density') */
  taste(what) { return undefined; }
  on(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  tell() { for (const fn of [...this.subs]) fn(); }
}
export function install(app) { app.brain = new Brain(app); }
