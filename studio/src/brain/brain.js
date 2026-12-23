// The Project Brain as an object, app.brain, without anything to see: what every tool reads and writes. README.md in this folder says what can be asked and told, with examples.
import { KINDS, PARTS, facts } from './facts.js';
import { checks } from './checks.js';
import { Diary } from './diary.js';
import * as fix from './corrections.js';
import { guideOf } from './guide.js';
import { AIMS, aimOf, soundMark, standsOut } from './insight.js';

export class Brain {
  constructor(app) { this.app = app; this.subs = new Set(); this.heard = new Map(); this.pause = 4000; this.diary = new Diary(() => this.tell()); app.on?.(what => { if (what.has('project')) this.tell(); }); }
  /** key, tempo, sections, instruments, chords, drums of the version on screen (facts.js) */
  get facts() { return this.app.project ? facts(this.app.project) : null; }
  /** what a listener would hear as a mistake (checks.js) */
  checks(p = this.app.project, spans = null) { return checks(p, spans); }

  /** what the person or Claude wants to be remembered about this song: [{i, text, by: 'you' | 'claude' | 'studio', kind: 'aim' | 'wish' | 'fact', at}] */
  get notes() { const l = this.app.project?.brain?.notes; return Array.isArray(l) ? l.filter(n => typeof n?.text === 'string') : []; }
  note(text, { by = 'you', kind = 'wish' } = {}) { text = String(text).trim().slice(0, 300); if (!text) return null; const i = this.notes.reduce((m, n) => Math.max(m, n.i || 0), -1) + 1; this.write('note for the song', p => fix.keep(p, { notes: [...this.notes, { i, text, by, kind, at: Date.now() }] })); return i; }
  unnote(i) { this.write('forget a note', p => fix.keep(p, { notes: this.notes.filter(n => n.i !== i) })); }

  /** what the person wants from this song, for the tools: ids of insight.js AIMS ('hook', 'vocal', 'bass', 'space', 'warm', 'bright', 'raw', 'clip') read from the notes that are aims or wishes */
  get aims() { return [...new Set(this.notes.filter(n => n.kind !== 'fact').flatMap(n => aimOf(n.text)))]; }

  // ---- measurements: kept under a mark of everything that is heard in the section, so they are there as long as it sounds the same
  /** what was measured in a section of this version: hear(project, 3, {db: -14.2, tracks: {bass: -19}, ...}) */
  hear(p, section, data) { const k = soundMark(p, section); this.heard.delete(k); this.heard.set(k, { ...data, at: Date.now() }); if (this.heard.size > 400) this.heard.delete([...this.heard.keys()].find(x => x !== 'mix')); this.tell(); }
  /** Mix Doctor hears only the strongest hook and a verse, and leaves what it heard under 'mix' with the project it was read from: that counts as long as the section still sounds the same. */
  measured(section, p = this.app.project) {
    if (!this.heard.size || !p?.sections[section]) return null; const mark = soundMark(p, section), own = this.heard.get(mark), mix = this.heard.get('mix'), s = mix?.project && Array.isArray(mix.sections) ? mix.sections.find(x => mix.project.sections[x.i] && soundMark(mix.project, x.i) === mark) : null;
    return s && !(own?.at > mix.at) ? { ...own, db: s.loud, tone: s.tone, lead: s.lead, tracks: s.tracks, at: mix.at } : own || null;
  }
  /** what stands out in this song (insight.js) */
  get outstanding() { const p = this.app.project; if (!p) return []; const l = this.heard.size ? p.sections.map((_, i) => this.measured(i, p)?.db ?? null) : null; return standsOut(p, l?.some(x => x !== null) ? l : null); }

  // ---- corrections: they win over what the notes say, for every tool, and are a step that can be undone
  setKey(name) { return this.write(`key ${name}`, p => fix.setKey(p, name)); }
  /** bar: a number or several; name: 'Cbmaj7', or null for what the notes say */
  setChord(bar, name) { return this.write(name === null ? 'chord as the notes say' : `chord ${name}`, p => fix.setChord(p, bar, name)); }
  setKind(section, kind) { return this.write('kind of a section', p => fix.setKind(p, section, kind)); }
  setPart(track, part) { return this.write('part of an instrument', p => fix.setPart(p, track, part)); }
  get corrections() { return this.app.project ? fix.corrections(this.app.project) : []; }
  kindMenu(i) { const s = this.facts.sections[i]; return [{ title: `${s.name} is` }, ...Object.entries(KINDS).map(([k, label]) => ({ label, on: s.kind === k, run: () => this.setKind(i, k) })), ...(s.by ? ['-', { label: 'As its name says', on: false, run: () => this.setKind(i, null) }] : [])]; }
  partMenu(id) { const t = this.facts.tracks.find(x => x.id === id); return [{ title: `${t.name} plays` }, ...Object.entries(PARTS).map(([k, label]) => ({ label, on: t.part === k, run: () => this.setPart(id, k) })), ...(t.by ? ['-', { label: 'What the notes say', on: false, run: () => this.setPart(id, null) }] : [])]; }
  write(label, fn) { return this.app.edit(label, fn, { quiet: true }); }

  get guide() { return guideOf(this.app.project); }
  setGuide(guide) { return this.write(guide ? `guide song ${guide.name}` : 'no guide song', p => fix.keep(p, { guide: guide || null })); }
  /** The song may have been changed for another one while the file was being measured: then the result is not put there. */
  async learnFrom(file, { on, signal } = {}) {
    const { measureFile } = await import('./learn-from.js'), week = this.app.project.week, guide = await measureFile(file, { like: this.app.project.bpm, on, signal }); if (signal?.aborted || this.app.project.week !== week) return null; return this.setGuide(guide) ? this.guide : null;
  }

  // ---- habits, across songs
  /** something the person did that says what they like: learn('ghost', {kept: 4, of: 8, role: 'lead', density: 3, than: 4}). README.md has the events */
  learn(event, data = {}, opts) { this.diary.learn(event, data, opts); }
  /** plain sentences about how the person works, with their evidence, the surest first */
  habits() { return this.diary.sentences(); }
  /** the same as [{id, text, evidence, sure, by?}]; forget(id) starts over, forget(id, true) also never says it again; state(text): the person says it themselves */
  get habitList() { return this.diary.habits; }
  forget(id, never = false) { this.diary.forget(id, never); }
  state(text) { this.diary.state(text); }
  /** a number or word a tool can use directly: taste('ghost.density'); undefined while too little is known */
  taste(what) { return this.diary.taste(what); }
  /** what the page itself shows without any tool: grids, the person's own songs, volumes they set by hand */
  watch(app) {
    const moved = new Map(); let timer = 0; const rest = () => {
      const p = app.model.project; if (!p) return; const f = moved.size || /^o/.test(p.week) ? facts(p) : null; for (const [id, was] of moved) { const t = f.tracks.find(x => x.id === id), db = t && 20 * Math.log10(Math.max(t.vol, 0.001) / Math.max(was, 0.001)); if (t && Math.abs(db) >= 0.5) this.learn('level', { part: t.part, db: Math.max(Math.min(db, 24), -24) }); } moved.clear();
      if (/^o/.test(p.week) && p.patterns.reduce((n, q) => n + q.notes.length, 0) >= 16) { const s = { week: p.week, bpm: p.bpm, key: p.key }, k = JSON.stringify(s); if (k !== this.known) { this.known = k; this.learn('song', s, { only: 'week' }); } }
    };
    app.model.on(ch => { if (ch.kind === 'load' || ch.kind === 'replace' || ch.whole) moved.clear(); else if (ch.kind === 'edit' && ch.prev) for (const t of app.model.project.tracks) { const o = ch.prev.tracks.find(x => x.id === t.id); if (!o || o === t || (o.vol ?? 1) === (t.vol ?? 1)) continue; if (ch.quiet) moved.delete(t.id); else if (!moved.has(t.id)) moved.set(t.id, o.vol ?? 1); } clearTimeout(timer); timer = setTimeout(rest, this.pause); });
    app.on(what => { for (const k of ['snap', 'rsnap']) if (what.has(k) && !what.has('week') && app.state[k] !== 'auto') this.learn('grid', { grid: app.state[k], where: k === 'snap' ? 'song' : 'notes' }); });
  }
  on(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  tell() { for (const fn of [...this.subs]) fn(); }
}
