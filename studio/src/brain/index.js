// The Project Brain: what every tool reads and writes. README.md in this folder says what can be asked and told, with examples.
import { KINDS, PARTS, facts } from './facts.js';
import { checks } from './checks.js';
import * as fix from './corrections.js';

export class Brain {
  constructor(app) { this.app = app; this.subs = new Set(); this.heard = new Map(); app.on?.(what => { if (what.has('project')) this.tell(); }); }
  /** key, tempo, sections, instruments, chords, drums of the version on screen (facts.js) */
  get facts() { return this.app.project ? facts(this.app.project) : null; }
  /** what a listener would hear as a mistake (checks.js) */
  checks(p = this.app.project, spans = null) { return checks(p, spans); }

  /** what the person or Claude wants to be remembered about this song: [{i, text, by: 'you' | 'claude' | 'studio', kind: 'aim' | 'wish' | 'fact', at}] */
  get notes() { const l = this.app.project?.brain?.notes; return Array.isArray(l) ? l.filter(n => typeof n?.text === 'string') : []; }
  note(text, { by = 'you', kind = 'wish' } = {}) { text = String(text).trim().slice(0, 300); if (!text) return null; const i = this.notes.reduce((m, n) => Math.max(m, n.i || 0), -1) + 1; this.write('note for the song', p => fix.keep(p, { notes: [...this.notes, { i, text, by, kind, at: Date.now() }] })); return i; }
  unnote(i) { this.write('forget a note', p => fix.keep(p, { notes: this.notes.filter(n => n.i !== i) })); }

  // ---- corrections: they win over what the notes say, for every tool, and are a step that can be undone
  setKey(name) { return this.write(`key ${name}`, p => fix.setKey(p, name)); }
  /** bar: a number or several; name: 'Cbmaj7', or null for what the notes say */
  setChord(bar, name) { return this.write(name === null ? 'chord as the notes say' : `chord ${name}`, p => fix.setChord(p, bar, name)); }
  setKind(section, kind) { return this.write('kind of a section', p => fix.setKind(p, section, kind)); }
  setPart(track, part) { return this.write('part of an instrument', p => fix.setPart(p, track, part)); }
  get corrections() { return this.app.project ? fix.corrections(this.app.project, this.app.model?.original) : []; }
  write(label, fn) { return this.app.edit(label, fn, { quiet: true }); }

  /** something the person did that says what they like: learn('ghost', {kept: 4, of: 8, role: 'lead'}) */
  learn(event, data = {}) {}
  /** plain sentences about how the person works, the surest first */
  habits() { return []; }
  /** a number or word a tool can use directly: taste('ghost.density') */
  taste(what) { return undefined; }
  on(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  tell() { for (const fn of [...this.subs]) fn(); }
}
export { KINDS, PARTS };
export function install(app) { app.brain = new Brain(app); }
