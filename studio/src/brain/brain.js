import { KINDS, PARTS, facts } from './facts.js';
import { checks } from './checks.js';
import { Diary } from './diary.js';
import { canMend, mend } from './mend.js';
import * as fix from './corrections.js';
import { apply } from '../ops.js';
import { setSong } from '../model.js';
import { guideOf } from './guide.js';
import { AIMS, aimOf, soundMark, standsOut } from './insight.js';
import { chosen, continued, coursesOf, familyOf, knownOf, recordOf } from './songs.js';
import { bring } from '../arrive.js';

const ORDER = { look: 0, next: 1, is: 2 };
export class Brain {
  constructor(app) { this.app = app; this.subs = new Set(); this.heard = new Map(); this.pause = 4000; this.diary = new Diary(() => this.tell()); app.on?.(what => { if (what.has('project')) this.tell(); }); }
  get facts() { return this.app.project ? facts(this.app.project) : null; }
  checks(p = this.app.project, spans = null) { return checks(p, spans); }

  get notes() { const l = this.app.project?.brain?.notes; return Array.isArray(l) ? l.filter(n => typeof n?.text === 'string') : []; }
  note(text, { by = 'you', kind = 'wish' } = {}) { text = String(text).trim().slice(0, 300); if (!text) return null; const i = this.notes.reduce((m, n) => Math.max(m, n.i || 0), -1) + 1; this.write('note for the song', p => fix.keep(p, { notes: [...this.notes, { i, text, by, kind, at: Date.now() }] })); return i; }
  unnote(i) { this.write('forget a note', p => fix.keep(p, { notes: this.notes.filter(n => n.i !== i) })); }

  get aims() { return [...new Set(this.notes.filter(n => n.kind !== 'fact').flatMap(n => aimOf(n.text)))]; }

  hear(p, section, data) { const k = soundMark(p, section); this.heard.delete(k); this.heard.set(k, { ...data, at: Date.now() }); if (this.heard.size > 400) this.heard.delete([...this.heard.keys()].find(x => x !== 'mix')); this.tell(); }
  /** Mix Doctor hears only the strongest hook and a verse, and leaves what it heard under 'mix' with the project it was read from: that counts as long as the section still sounds the same. */
  measured(section, p = this.app.project) {
    if (!this.heard.size || !p?.sections[section]) return null; const mark = soundMark(p, section), own = this.heard.get(mark), mix = this.heard.get('mix'), s = mix?.project && Array.isArray(mix.sections) ? mix.sections.find(x => mix.project.sections[x.i] && soundMark(mix.project, x.i) === mark) : null;
    return s && !(own?.at > mix.at) ? { ...own, db: s.loud, tone: s.tone, lead: s.lead, tracks: s.tracks, at: mix.at } : own || null;
  }
  get outstanding() { const p = this.app.project; if (!p) return []; const l = this.heard.size ? p.sections.map((_, i) => this.measured(i, p)?.db ?? null) : null; const all = standsOut(p, l?.some(x => x !== null) ? l : null), sung = this.voices?.apart(p) || []; return sung.length ? [...all, ...sung].sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || b.weight - a.weight) : all; }

  /** The way Claude does it too, so that drums stay and what was corrected goes along. The key keeps the name that was asked for: C# and Db are one step. */
  transposed(by, name) { return this.app.edit(`whole song ${by > 0 ? 'up' : 'down'}`, p => { const r = apply(p, [{ op: 'key', by }]); return r.failed.length ? p : name ? setSong(r.project, { key: name }) : r.project; }); }
  get decisions() { return this.diary.d.log.filter(x => ['take', 'ghost', 'next'].includes(x.e)).length; }
  setKey(name) { return this.write(`key ${name}`, p => fix.setKey(p, name)); }
  setChord(bar, name) { return this.write(name === null ? 'chord as the notes say' : `chord ${name}`, p => fix.setChord(p, bar, name)); }
  setKind(section, kind, word) { return this.write('kind of a section', p => fix.calledKind(p, section, kind, word)); }
  setPart(track, part) { return this.write('part of an instrument', p => fix.setPart(p, track, part)); }
  get corrections() { return this.app.project ? fix.corrections(this.app.project) : []; }
  kindMenu(i) { const s = this.facts.sections[i]; return [{ title: `${s.name} is` }, ...Object.entries(KINDS).flatMap(([k, label]) => { const drop = /\bdrop\b/i.test(s.name); return [{ label, on: s.kind === k && !(k === 'hook' && drop), run: () => this.setKind(i, k) }, ...(k === 'hook' ? [{ label: 'Drop', on: s.kind === k && drop, run: () => this.setKind(i, k, 'Drop') }] : [])]; }), ...(s.by ? ['-', { label: 'As its name says', on: false, run: () => this.setKind(i, null) }] : [])]; }
  partMenu(id) { const t = this.facts.tracks.find(x => x.id === id); return [{ title: `${t.name} plays` }, ...Object.entries(PARTS).map(([k, label]) => ({ label, on: t.part === k, run: () => this.setPart(id, k) })), ...(t.by ? ['-', { label: 'What the notes say', on: false, run: () => this.setPart(id, null) }] : [])]; }
  write(label, fn) { return this.app.edit(label, fn, { quiet: true }); }

  /** Hears the song as it is, so that a change to it is judged sooner. A phone and a browser that cannot listen are left alone. */
  prime(about) { const p = this.app.project; if (!p || matchMedia('(pointer: coarse) and (hover: none)').matches) return Promise.resolve(); return bring('audition/index.js').then(m => m.prime(p, { about })).catch(() => {}); }
  /** What Claude should know about its own change before it speaks: README of src/audition, "For Claude". Empty where nobody can listen. */
  async weighed(before, after, { wish, signal } = {}) { try { const { audition, forAnswer } = await bring('audition/index.js'); return forAnswer(await audition(before, after, { notes: this.notes, wish, repair: false, signal })); } catch { return []; } }
  /** The song before and the change, heard and compared before the person hears it: src/audition/README.md. */
  async audition(before, after, more = {}) { const { audition } = await bring('audition/index.js'); return audition(before, after, { notes: this.notes, ...more }); }
  /** Worked out only when it is asked for: a second or less, but too long for every redraw. */
  mend(item, p = this.app.project) { return mend(p, item); }
  canMend(item) { return canMend(item); }
  get guide() { return guideOf(this.app.project); }
  setGuide(guide) { if (guide && !guideOf({ brain: { guide } })) return false; return this.write(guide ? `guide song ${guide.name}` : 'no guide song', p => fix.keep(p, { guide: guide || null })); }
  /** Whoever looks at the original meanwhile gets the result in their own version all the same: the measuring was asked for there. */
  async learnFrom(file, { on, signal } = {}) {
    const { app } = this, { measureFile } = await bring('brain/learn-from.js'), { week, bpm } = app.model.project, guide = await measureFile(file, { like: bpm, on, signal }); if (signal?.aborted || app.model.project.week !== week) return null; if (!guideOf({ brain: { guide } })) throw new Error('not measured');
    app.model.edit(`guide song ${guide.name}`, p => fix.keep(p, { guide }), { quiet: true }); return guideOf(app.model.project);
  }

  learn(event, data = {}, opts) { this.diary.learn(event, data, opts); }
  habits() { return this.diary.sentences(); }
  get habitList() { return this.diary.habits; }
  forget(id, never = false) { this.diary.forget(id, never); }
  state(text) { this.diary.state(text); }
  taste(what) { return this.diary.taste(what); }
  /** What a song is made of, in the words of choose(): for an option that is a whole song. */
  traits(p = this.app.project) { const { w: _, at: __, ...t } = recordOf(p); return t; }
  familyOf(track) { return familyOf(track); }
  /** The one place that knows what was in their songs and what they keep: whoever chooses for them hands over options and gets them back, the best first. README, "Their last songs". */
  choose(options, { open = false } = {}) { return chosen(this.diary.d, options, { but: open ? this.app.model.project?.week : null }); }
  /** For the Arranger; null while none is known, so that it goes by what this browser remembers. */
  courses(week) { const l = coursesOf(this.diary.d, week); return l.length ? l : null; }
  /** for Claude, five lines at most; '' while there is nothing to tell */
  get known() { return knownOf(this.diary.d, this.app.model.project?.week); }
  remember(p, byPage) { const { d } = this.diary, was = d.songs?.[p.week], now = continued(was, recordOf(p, Math.max(Date.now(), (was?.at || 0) + 1)), { byPage }), { at: _, n: __, ...a } = now, { at: ___, n: ____, ...b } = was || {}; if (JSON.stringify(a) !== JSON.stringify(b)) this.diary.change({ ...d, songs: { ...d.songs, [p.week]: now } }); }
  watch(app) {
    let byPage = true, open = null, last = app.model.project; const whose = p => /^o/.test(p.week) && p.year !== 0 && !app.store?.foreign?.(p.week) && p.patterns.reduce((n, q) => n + q.notes.length, 0) >= 16;
    Promise.resolve(app.tools).then(() => app.takes?.on?.(() => {
      const t = app.takes.open; if (t || !open) return void (open = t); const was = open, made = was.came?.[was.last + 1]; open = null; if (was.state === 'kept') byPage = true;
      else if (was.state === 'back' && made) { const had = new Set(was.came[0].tracks.map(x => familyOf(x))), given = this.diary.d.songs?.[made.week]?.given || []; for (const f of new Set(made.tracks.map(x => familyOf(x)))) if (f && !had.has(f) && !given.includes(f)) this.learn('refuse', { what: f, tool: was.tool }); } clearTimeout(timer); timer = setTimeout(rest, this.pause);
    }));
    const moved = new Map(); let timer = 0; const rest = () => {
      const p = app.model.project; if (!p) return; if (!app.takes?.open && whose(p)) { this.remember(p, byPage); byPage = false; } const f = moved.size || /^o/.test(p.week) ? facts(p) : null; for (const [id, was] of moved) { const t = f.tracks.find(x => x.id === id), db = t && 20 * Math.log10(Math.max(t.vol, 0.001) / Math.max(was, 0.001)); if (t && Math.abs(db) >= 0.5) this.learn('level', { part: t.part, db: Math.max(Math.min(db, 24), -24) }); } moved.clear();
      if (/^o/.test(p.week) && p.patterns.reduce((n, q) => n + q.notes.length, 0) >= 16) { const s = { week: p.week, bpm: p.bpm, key: p.key }, k = JSON.stringify(s); if (k !== this.counted) { this.counted = k; this.learn('song', s, { only: 'week' }); } }
    };
    app.model.on(ch => { if (ch.kind === 'load') { if (last && last.week !== app.model.project.week && whose(last)) this.remember(last, byPage); byPage = !this.diary.d.songs?.[app.model.project.week]; } last = app.model.project; if (ch.kind === 'load' || ch.kind === 'replace' || ch.whole) moved.clear(); else if (ch.kind === 'edit' && ch.prev) for (const t of app.model.project.tracks) { const o = ch.prev.tracks.find(x => x.id === t.id); if (!o || o === t || (o.vol ?? 1) === (t.vol ?? 1)) continue; if (ch.quiet) moved.delete(t.id); else if (!moved.has(t.id)) moved.set(t.id, o.vol ?? 1); } clearTimeout(timer); timer = setTimeout(rest, this.pause); });
    app.on(what => { for (const k of ['snap', 'rsnap']) if (what.has(k) && !what.has('week') && app.state[k] !== 'auto') this.learn('grid', { grid: app.state[k], where: k === 'snap' ? 'song' : 'notes' }); });
  }
  on(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  tell() { for (const fn of [...this.subs]) fn(); }
}
