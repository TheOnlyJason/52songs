// Take Diff: every change a tool proposes goes through here, to be heard before and after and kept or taken back.
// An open take has a line of steps (model.js, `line`) for the song before and for each version. One of them is the song on the screen; what the
// person edits belongs to that one. Keeping a version is one step that Undo takes back. How it all works: README.md beside this file.
import * as M from '../model.js';
import { graft, grafted, redone, heard, hunks, mixed, spotFor } from './diff.js';
import { freeze, opened, shelf, thaw } from './keep.js';
import { bar } from './bar.js';
import { marks } from './marks.js';
import { Compare } from './compare.js';
import { panel } from './list.js';

const LONGEST = 60;   // takes kept for a song
const lineOf = (project, past = []) => ({ project, past, future: [], depth: past.length });

export class Takes {
  /** open: the take on the screen or null; list: all takes of this song, the oldest first */
  constructor(app) {
    Object.assign(this, { app, open: null, list: [], subs: new Set(), serial: 0 }); const m = app.model; this.compare = new Compare(app, this);
    m.on(ch => this.changed(ch)); addEventListener('pagehide', () => this.save()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); }); if (app.project) this.load();
  }
  /** fn(): the open take, its version or the list changed */
  on(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  tell() { this.what = null; for (const fn of [...this.subs]) fn(); for (const v of Object.values(this.app.views)) v.redraw?.(); }

  /**
   * A tool has a change: {tool, title, about?, versions: [{title?, note?, project}]} -> the open take, or null when nothing would change. The first version is on the screen then.
   * of: {id, to}: this is an older take once more, taken back or brought back.
   * A take: {id, tool, title, about, at, versions: [{title, note}], shown: -1 (before) or the number of a version, last: the version that Keep keeps, state: 'open' | 'kept' | 'back'}
   */
  propose({ tool, title, about = '', versions, of }) {
    const { app } = this, m = app.model; if (app.readOnly) { app.say('This is the original. Switch to My version to change it.'); return null; }
    const name = this.maker({ tool }); if (title.startsWith(`${name}: `)) title = title.slice(name.length + 2); const good = versions.filter(v => v?.project && !M.same(m.project, v.project)); if (!good.length) return null; for (const v of good) M.checked(v.project);
    const old = this.open; if (old) { this.settle(old.shown < 0 ? 'back' : 'kept', { quiet: true }); if (old.state === 'back') app.say(`Taken back for the new change: ${old.title}`); }   // what was on the screen is what the new change was made from
    const at = Math.max(Date.now(), this.serial + 1), id = this.serial = at, before = m.line, projects = [m.project, ...good.map(v => M.prepare(v.project))], step = { project: m.project, label: title, take: id };
    const take = { id, ...(of ? { of } : {}), week: app.state.week, tool, title, about, at, versions: good.map(v => ({ title: v.title || '', note: v.note || '' })), state: 'open', shown: 0, last: 0, off: good.map(() => new Set()), pairs: good.map(() => ({})), came: projects, lines: [before, ...projects.slice(1).map(p => ({ ...lineOf(p, [...before.past, step]), depth: before.depth + 1 }))] };
    this.open = take; this.list.push(take); this.hold = true; try { app.edit(title, () => projects[1], { quiet: true, take: id }); } finally { this.hold = false; }
    this.mind(); this.look(true); this.save(); this.tell(); app.announce(`${this.maker(take)}: ${title}. You hear it after the change. B switches between before and after.`); return take;
  }
  maker(t) { const known = { chat: 'Claude', ghost: 'Ghostwriter', sounds: 'Sound Finder', arrange: 'Arranger', doctor: 'Mix Doctor', brain: 'Project Brain', jam: 'Live Jam', split: 'Stem separation', tune: 'Pitch and time', rack: 'Channel Rack', mixer: 'Mixer' }; return known[t.tool] || this.app.shell?.tools.get(t.tool)?.name || 'Change'; }

  // ---- what is on the screen
  /** the version that the one on the screen is compared with */
  get other() { const t = this.open; return t && (t.shown < 0 ? t.lines[t.last + 1].project : t.lines[0].project); }
  /** what is different on the screen from the other version (diff.js, heard()); null without an open take */
  get marks() { const t = this.open, p = this.app.model.project; if (!t || this.app.readOnly) return null; if (this.what?.p !== p || this.what.o !== this.other) this.what = { p, o: this.other, h: heard(p, this.other) }; return this.what.h; }
  /** show the song before (-1) or a version. The sound goes on, from a place where the change can be heard. play: begin to play when nothing plays */
  show(k, { play = false } = {}) {
    const t = this.open, { app } = this, m = app.model, v = app.player; if (!t || k >= t.versions.length) return; if (app.readOnly) app.set({ side: 'mine' });
    this.compare.stop(); const on = v.playing, was = m.project, pos = app.state.mode === 'song' ? v.position : null, again = k === t.shown;
    if (!again) {
      t.lines[t.shown + 1] = { ...m.line, view: this.view() }; if (t.shown < 0) t.lines[k + 1] = this.onto(t, k); const to = t.lines[k + 1]; t.shown = k; if (k >= 0) t.last = k; this.hold = true; try { m.swap(to); } finally { this.hold = false; } this.mind(); this.back(to.view); this.save(); this.tell(); app.announce(this.label(k));
    }
    this.listen(pos === null ? null : M.follow(was, m.project, [pos, pos + 0.01])?.[0] ?? -1, { on, play, again });
  }
  /** a version's line of steps, begun anew from the song before as it is now: Undo leads there, with what was changed in it meanwhile */
  onto(t, k) { const l = t.lines[k + 1], b = t.lines[0], rest = l.past.slice(l.past.findIndex(s => s.take === t.id) + 1); return { ...l, past: [...b.past, { project: b.project, label: t.title, take: t.id }, ...rest], depth: b.depth + 1 + rest.length }; }
  /** remember the line on the screen: when another song is opened it is gone before anyone is told */
  mind() { const t = this.open, m = this.app.model; this.was = t && m.line; if (t?.shown >= 0 && !this.known().has(m.project)) this.note(m.project, t, t.shown); }
  label(k, t = this.open) { return k < 0 ? 'Before' : t.versions.length > 1 ? `Version ${k + 1}` : 'After'; }
  /** go where the change is heard: `near` is where the playhead belongs in this version */
  listen(near, { on, play, again }) {
    const { app } = this, S = app.state, v = app.player, p = app.project; if (!on && !play) return;
    if (S.mode === 'loop') { const a = app.index.pats.get(S.pattern), b = M.index(this.other).pats.get(S.pattern); if (a && b && a !== b) { if (!on || again) v.play(0).catch(() => {}); return; } app.set({ mode: 'song' }); near = -1; }   // only the open loop plays: fine if it is the one that changed
    const to = spotFor(p, this.marks, again ? -1 : near) ?? (near >= 0 ? near : null), r = S.looping && S.loop; if (to === null) { if (!on) v.play().catch(() => {}); return; } if (r && (to < r[0] - 1e-3 || to >= r[1] - 1e-3)) return app.do.song.to(to, true);
    if (!on || Math.abs(v.position - to) > 0.02 || !v.playing) v.play(to).catch(() => {});
  }
  /** Before or After was pressed: hear it */
  press(k) { this.show(k, { play: true }); }
  toggle() { const t = this.open; if (t) this.press(t.shown < 0 ? t.last : -1); }
  view() { const { sel, clip, pattern } = this.app.state; return { sel: [...sel], clip, pattern }; }
  /** blocks that only this version has are selected and open again */
  back(view) { const { app } = this, S = app.state, x = app.index; if (!view || S.clip === view.clip) return; if (x.clips.has(view.clip)) { const sel = new Set(view.sel.filter(id => x.clips.has(id))); app.set({ sel, clip: view.clip, pattern: x.clips.get(view.clip).p, notes: new Set() }); } }
  /** bring the change into view: the timeline goes there, and its notes open unless the open loop is part of it. The playhead waits there when nothing plays */
  look(rest) {
    const { app } = this, h = this.marks, S = app.state, x = app.index, v = app.player, p = app.project; if (!h) return; const at = spotFor(p, h) ?? null, count = new Map(); for (const k of h.notes) { const id = k.slice(0, k.lastIndexOf(' ')); count.set(id, (count.get(id) || 0) + 1); }
    const near = p.clips.filter(c => h.clips.has(c.id) && c.t + c.len > (at ?? 0) && c.t < (at ?? 0) + p.bar * 8), first = near.sort((a, b) => (count.get(b.id) || 0) - (count.get(a.id) || 0))[0];   // the block with most of it
    if (first && !h.clips.has(S.clip)) app.set({ clip: first.id, pattern: x.clips.get(first.id).p, notes: new Set() }); if (at === null) return; const to = h.spans.find(([a, b]) => at >= a - 1e-3 && at < b)?.[1] ?? at + p.bar;
    app.views.song?.reveal(at, Math.min(to, at + p.bar * 8)); if (rest && !v.playing && S.mode === 'song' && !(S.looping && S.loop && (at < S.loop[0] || at >= S.loop[1]))) v.seek(at);
  }

  // ---- piece by piece
  /** the pieces of a version: [{id, text, from?, to?, ...}] (pieces.js) */
  pieces(t = this.open, k = t?.last) { return t ? hunks(t.came[0], t.came[k + 1]) : []; }
  isOff(id, t = this.open, k = t.last) { return t.off[k].has(id); }
  /** switch one piece of the version off or on. No step for Undo: the take stays one. What the person changed in the version stays, too */
  piece(id, on = this.isOff(id)) {
    const t = this.open, { app } = this, m = app.model; if (!t || app.readOnly || on !== this.isOff(id)) { if (t && app.readOnly) { app.set({ side: 'mine' }); if (on === this.isOff(id)) this.piece(id, on); } return; }
    if (t.shown < 0) this.show(t.last); const k = t.shown, h = this.pieces().find(x => x.id === id); if (!h) return; const from = { before: t.came[0], after: t.came[k + 1] }, was = m.project, mark = s => [...s].sort().join(' '), off = new Set(t.off[k]); if (on) off.delete(id); else off.add(id);
    const memo = this.memo?.k === k && this.memo.id === t.id && this.memo.now === was ? this.memo : { k, id: t.id, all: new Map(), plain: was === from.after || M.same(was, mixed(from.before, from.after, t.off[k])) }; memo.all.set(mark(t.off[k]), was);
    const pair = t.pairs[k][id], plain = memo.plain && !pair, next = memo.all.get(mark(off)) || (plain ? mixed(from.before, from.after, off) : this.flipped(was, t, k, h, on, off)); if (next === was) { app.say('This part cannot be told from your own changes any more. Undo leads back.'); return this.tell(); }
    this.note(was, t, k); if (!plain) { t.pairs[k] = { ...t.pairs[k], [id]: on ? [next, was] : [was, next] }; if (!on && this.lost(from, t.off[k], off, was, next)) app.say('What you changed in this part goes with it. It comes back when you switch the part on.', null, 6000); }
    t.off[k] = off; memo.now = next; this.memo = memo; this.note(next, t, k);
    const v = app.player, pos = v.playing && app.state.mode === 'song' ? v.position : null; this.hold = true; try { m.swap({ ...m.line, project: next, future: [] }); } finally { this.hold = false; } this.mind(); this.save(); this.tell(); app.announce(`${h.text}: ${on ? 'on' : 'off'}`);
    if (pos !== null) { const to = M.follow(was, next, [pos, pos + 0.01])?.[0]; if (to === undefined || Math.abs(to - v.position) > 0.02 || !v.playing) v.play(to ?? this.placeOf(h) ?? 0).catch(() => {}); }
  }
  /** a pair is the song with and without the piece when it was last switched, with everything the person had changed: the way between those two brings that back, the way of the tool would not */
  flipped(was, t, k, h, on, off) {
    const pair = t.pairs[k][h.id], again = pair && (on ? redone(was, pair[1], pair[0]) : redone(was, pair[0], pair[1])).project; return again && again !== was ? again : graft(was, { before: t.came[0], after: t.came[k + 1] }, h, { back: !on, off });
  }
  /** Undo and Redo go through the person's own edits only, switches are no steps: a song from before a switch gets the switches as they are now */
  steady() {
    const m = this.app.model, was = m.project, had = this.known().get(was); if (!had || had.t.state === 'back') return; const { t, k } = had, off = t.off[k], ids = this.pieces(t, k).filter(h => off.has(h.id) !== had.off.has(h.id)); t.pairs[k] = had.pairs; if (!ids.length) return;
    let p = was; const now = new Set(had.off); for (const h of ids) { const on = !off.has(h.id), from = p; if (on) now.delete(h.id); else now.add(h.id); p = this.flipped(from, t, k, h, on, now); if (p !== from) t.pairs[k] = { ...t.pairs[k], [h.id]: on ? [p, from] : [from, p] }; }
    this.note(p, t, k); if (p === was) return; this.hold = true; try { m.swap({ ...m.line, project: p }); } finally { this.hold = false; } this.mind();
  }
  /** did something the person changed go with the piece? */
  lost(from, had, off, was, next) { const l = (o, p) => hunks(mixed(from.before, from.after, o), p).length; return l(had, was) > l(off, next); }
  /** which pieces were off in a song that Undo or Redo leads to */
  known() { return this.offs ||= new WeakMap(); }
  note(project, t, k) { this.known().set(project, { t, k, off: t.off[k], pairs: t.pairs[k] }); }
  /** where a piece lies in the song on the screen, in beats; null: all over it */
  placeOf(h) { if (h.from === undefined) return null; const t = this.open, p = this.app.project, a = M.follow(t.came[t.last + 1], p, [h.from, h.from + 0.01])?.[0] ?? h.from; return Math.min(Math.max(a, 0), Math.max(p.length - p.bar, 0)); }
  /** for a piece that is everywhere: a hook in which its instrument plays, or another section, or where it begins */
  spotOf(h, p) {
    const own = h.track && (this.app.index.lanes.get(h.track) || []).filter(c => !c.mute && this.app.index.pats.get(c.p).notes.length), in_ = s => own.reduce((n, c) => n + Math.max(Math.min(c.t + c.len, s.t + s.len) - Math.max(c.t, s.t), 0), 0) > s.len / 4; if (!own || !own.length) return p.sections.find(s => s.hook)?.t ?? 0;
    return (p.sections.find(s => s.hook && in_(s)) || p.sections.find(in_))?.t ?? Math.floor(Math.min(...own.map(c => c.t)) / p.bar + 1e-3) * p.bar;
  }
  /** hear this piece: from where it begins, or in the hook */
  hear(id) {
    this.compare.stop(); const t = this.open, { app } = this, h = t && this.pieces().find(x => x.id === id); if (!h) return; if (app.readOnly) app.set({ side: 'mine' }); if (app.state.mode !== 'song') app.set({ mode: 'song' }); const p = app.project, at = this.placeOf(h) ?? this.spotOf(h, p), S = app.state; app.views.song?.reveal(at, Math.min(at + p.bar * 4, p.length));
    const go = () => app.player.play(at).catch(() => {}); if (S.looping && S.loop && (at < S.loop[0] - 1e-3 || at >= S.loop[1] - 1e-3)) { app.do.song.to(at, true); if (!app.player.playing) go(); } else go();
  }

  // ---- the decision
  keep() { const t = this.open; this.settle(t && t.off[t.last].size && M.same(t.shown === t.last ? this.app.model.project : t.lines[t.last + 1].project, t.lines[0].project) ? 'back' : 'kept'); }   // every piece off: nothing is kept
  takeBack() { this.settle('back'); }
  settle(state, { quiet = false } = {}) {
    const t = this.open, { app } = this, m = app.model; if (!t) return; if (app.readOnly) app.set({ side: 'mine' }); const k = state === 'kept' ? t.last : -1; if (t.shown !== k) this.show(k);
    const own = t.lines[0].project !== t.came[0]; t.undone = state === 'back' && !m.canRedo; if (t.undone) m.future = [{ project: t.lines[t.last + 1].project, label: t.title, take: t.id }];   // Redo brings it back
    this.close(state); if (quiet) return;
    if (state === 'kept') app.say(own ? 'Kept. Undo leads to Before with what you changed there.' : 'Kept', { label: 'Undo', now: true, run: () => app.undo() }); else app.say('Taken back', { label: 'Bring it back', now: true, run: () => this.reopen(t) });
  }
  /** no longer open; the song stays as it is on the screen */
  close(state, line = this.app.model.line) { const t = this.open; if (!t) return; clearTimeout(this.timer); t.lines[t.shown + 1] = { ...line, view: this.view() }; this.compare.stop(); t.state = state; t.done = Date.now(); this.open = null; const row = { ...this.row(t), saved: Date.now() }; opened.set(t.week, t.id, row); this.store(t, row).then(ok => { if (ok && this.open !== t) opened.drop(t.week, t.id); }); this.beside(t, state === 'kept' ? 1 : 0); this.link(t); this.learn(t); this.app.tell(new Set(['project'])); this.tell(); }
  /** a take that was taken back a moment ago, with everything it had */
  reopen(t) { if (this.open || t.state !== 'back') return; const m = this.app.model; if (m.future.some(s => s.take === t.id)) m.future = []; const then = t.lines[0].project; if (then !== m.project) t.lines = t.lines.map((l, i) => i ? { ...l, project: redone(l.project, then, m.project).project } : l); t.lines[0] = m.line; this.open = t; t.state = 'open'; t.undone = false; t.shown = -1; this.show(t.last); this.save(); this.tell(); }
  learn(t) { this.app.brain?.learn?.('take', { tool: t.tool, title: t.title, kept: t.state === 'kept', version: t.last, of: t.versions.length, ...(t.state === 'kept' && t.off[t.last].size ? { without: this.pieces(t).filter(h => t.off[t.last].has(h.id)).map(h => h.text) } : {}) }); }

  /** the song changed: by the person, by Undo, by another song or version */
  changed(ch) {
    if (this.hold) return; const t = this.open, was = this.was, of = ch.take && this.list.find(o => o.id === ch.take); if (ch.kind === 'load') { if (t && was) { t.lines[t.shown + 1] = was; this.open = null; this.write(t); } return this.load(); } this.mind();
    if (ch.kind === 'undo' && of) { if (of === t) { t.lines[t.shown + 1] = { project: ch.prev, past: [...this.app.model.past, { project: this.app.project, label: ch.label, take: t.id }], future: this.app.model.future.slice(0, -1), depth: this.app.model.depth + 1 }; t.shown = -1; t.undone = true; this.close('back'); this.beside(t, 0); } else { this.apart(of, 'back'); this.turn(of, 'back'); this.beside(of, 0); queueMicrotask(() => this.app.say(`Taken back: ${of.title}`)); } return; }
    if (ch.kind === 'redo' && of) { if (of.undone && !t) { of.undone = false; of.state = 'open'; of.shown = of.last; of.lines[0] = { ...lineOf(ch.prev, this.app.model.past.slice(0, -1)) }; this.open = of; this.mind(); this.save(); this.tell(); } else { this.apart(of, 'kept'); this.turn(of, 'kept'); this.beside(of, 1); } return; }
    if (ch.kind === 'undo' || ch.kind === 'redo') { const p = this.app.model.project; queueMicrotask(() => { if (this.app.model.project === p) { this.steady(); this.tell(); } }); }
    if (ch.kind === 'edit' && !ch.take && !ch.whole && !t) { clearTimeout(this.looks); this.looks = setTimeout(() => this.after(), 4000); }
    if (!t) return; if (ch.kind === 'replace' || ch.whole) return this.close(t.shown < 0 ? 'back' : 'kept', was || undefined); this.later();  clearTimeout(this.fresh); this.fresh = setTimeout(() => this.tell(), 150);
  }
  /** another take was undone or done again in Before of the open one: its versions still are what they were. t.others: {id: [state in Before, state in the versions]} */
  apart(o, state) { const t = this.open; if (t && t !== o && t.shown < 0) (t.others ||= {})[o.id] = [state, t.others?.[o.id]?.[1] ?? o.state]; }
  beside(t, side) { for (const [id, states] of Object.entries(t.others || {})) { const o = this.list.find(x => x.id === +id); if (o && o.state !== states[side]) this.turn(o, states[side]); } }
  turn(t, state) { t.state = state; this.store(t); this.link(t); this.tell(); }
  /** an older take that this one took back or brought back stands in the list as what it is now */
  link(t) { const o = t.of && this.list.find(x => x.id === t.of.id); if (!o || o === this.open) return; const s = t.state === 'kept' ? t.of.to : t.of.to === 'back' ? 'kept' : 'back'; if (o.state !== s) this.turn(o, s); }

  // ---- older takes
  /** take an older take out of the song as it is now, or bring one back: as a change to be heard first. What was done since stays */
  again(id) {
    const t = this.list.find(x => x.id === id), { app } = this; if (!t || t === this.open) return null; if (app.readOnly) app.set({ side: 'mine' }); const back = t.state === 'kept', k = t.last + 1, from = back ? { before: t.came[0], after: t.came[k] } : { before: t.lines[0].project, after: t.lines[k].project }, off = back ? [...t.off[t.last]] : [];
    if (this.open) this.settle(this.open.shown < 0 ? 'back' : 'kept', { quiet: true }); const all = hunks(from.before, from.after), ids = all.map(h => h.id).filter(i => !off.includes(i)), { project, missed, of } = grafted(app.model.project, from, ids, { back, off: back ? off : undefined });
    const name = t.title.replace(/^(Without|Again): /, ''), without = back !== t.title.startsWith('Without: '), take = project === app.model.project ? null : this.propose({ tool: t.tool, title: `${without ? 'Without' : 'Again'}: ${name}`, about: missed ? `${missed} of ${of} parts are different now and stay as they are` : without ? 'The song without this change' : 'The song with this change again', versions: [{ project }], of: { id, to: back ? 'back' : 'kept' } });
    if (!take) app.say(back ? 'Nothing of this change is left in the song' : 'The song has this change already'); return take;
  }
  /** what the person changed by hand in a kept change afterwards: worth remembering, once for each piece */
  after() {
    const t = this.open ? null : this.list.findLast(x => x.state === 'kept' && !x.of); if (!t || !this.app.brain?.learn) return; const k = t.last + 1, made = t.lines[k].project, now = this.app.model.project, done = this.told_ ||= new Map(); if (!done.has(t.id)) done.set(t.id, new Set());
    const own = this.pieces(t, t.last).filter(h => !t.off[t.last].has(h.id)), meets = (a, b) => a.kind === 'notes' ? b.kind === 'notes' && a.track === b.track && a.places.some(([x, y]) => b.places.some(([u, v]) => x < v && u < y)) : a.id === b.id;
    for (const d of hunks(made, now)) for (const h of own) if (meets(h, d) && !done.get(t.id).has(h.id)) { done.get(t.id).add(h.id); this.app.brain.learn('take changed', { tool: t.tool, title: t.title, piece: h.text, kind: h.kind, track: h.track, now: d.text }); }
  }

  // ---- keeping
  /** the take as keep.js takes it */
  row(t) { const { lines, view, ...about } = t, now = this.open === t ? lines.map((l, i) => i === t.shown + 1 ? this.app.model.project : l.project) : lines.map(l => l.project); return freeze({ ...about, off: t.off.map(s => [...s]), projects: now }); }
  later() { clearTimeout(this.timer); this.timer = setTimeout(() => this.save(), 500); }
  save() { clearTimeout(this.timer); if (this.open) this.write(this.open); }
  /** the open take: at once in the quick store, and in the database, which has more room */
  write(t) {
    const row = { ...this.row(t), saved: Date.now(), song: opened.song(t.week) }, quick = opened.set(t.week, t.id, row); shelf.put(t.week, t.id, row).then(ok => { if (ok || quick || this.warned) return; this.warned = true; this.app.say('This browser has no room left to keep the open change. Keep it or take it back before you close the page.', null, 9000); });
  }
  store(t, row = { ...this.row(t), saved: Date.now() }) { const old = this.list.length - LONGEST; if (old > 0) for (const o of this.list.filter(o => o !== this.open).slice(0, old)) { this.list.splice(this.list.indexOf(o), 1); shelf.drop(o.week, o.id); } return shelf.put(t.week, t.id, row); }
  /** a song was opened: its takes, and the one that was still open */
  load() {
    const { app } = this, m = app.model, week = app.state.week; clearTimeout(this.timer); this.open = null; this.list = []; const rows = opened.all(week), song = opened.song(week), read = row => { try { return this.revive(row); } catch (e) { console.warn(`a take could not be read: ${e.message}`); return null; } };
    /** go on with it if the song on the screen is one of its versions, or if the page was closed before the song itself was saved */
    const go = (row, first) => {
      const t = read(row); if (!t) return false; let k = [t.shown, t.last, -1, ...t.versions.keys()].find(i => M.same(t.lines[i + 1].project, m.project)); if (k === undefined && first && row.song === song) { k = t.shown; setTimeout(() => this.open === t && m.tell({ kind: 'swap', prev: m.project, quiet: true })); } else if (k === undefined) return false; else t.lines[k + 1] = { ...t.lines[k + 1], project: m.project };
      t.shown = k; if (k >= 0) t.last = k; t.state = 'open'; this.open = t; this.list.push(t); this.hold = true; try { m.swap(t.lines[k + 1]); } finally { this.hold = false; } this.mind(); return true;
    };
    for (const [k, row] of rows.filter(o => o.state === 'open').entries()) if (go(row, !k)) break;
    this.tell(); this.ready = shelf.all(week).then(async kept => {
      const all = new Map(kept.map(r => [r.id, r])); for (const r of rows) if (r.id !== this.open?.id) { const o = all.get(r.id); if (!o || (o.saved || 0) < r.saved) all.set(r.id, r); if (all.get(r.id) !== r || await shelf.put(week, r.id, r)) opened.drop(week, r.id); }   // left open in another window or before the song went on: nothing of it is lost
      if (app.state.week !== week) return; if (!this.open && !m.canUndo) for (const r of [...all.values()].filter(r => r.state === 'open').sort((a, b) => b.saved - a.saved)) if (go(r)) { app.tell(new Set(['project'])); break; }
      for (const r of all.values()) if (!this.list.some(t => t.id === r.id)) { const t = read(r); if (t) this.list.push(t); } this.list.sort((a, b) => a.id - b.id); this.tell();
    });
    if (this.open) setTimeout(() => app.tell(new Set(['project'])));   // Undo can be pressed again
  }
  revive(row) { const { projects, ...t } = thaw(row), step = { project: projects[0], label: t.title, take: t.id }; return { ...t, off: t.versions.map((_, i) => new Set(Array.isArray(t.off?.[i]) ? t.off[i] : [])), lines: projects.map((p, i) => lineOf(p, i ? [step] : [])) }; }
}
export function install(app) {
  const t = app.takes = new Takes(app); bar(app, t); marks(app, t); panel(app, t); app.shell?.helps.set('Take Diff', touch => `What a tool changes is shown in a bar above the song. Before and After switch while it plays${touch ? '' : ', or press B'}. Compare plays both in turn. Parts lets you keep only some of it. Changes, at the right, lists everything from before.`);
  app.keys.push(e => { if (!t.open || e.altKey) return false; const mod = e.ctrlKey || e.metaKey; if (!mod && e.key.toLowerCase() === 'b') { if (!e.repeat) { if (e.shiftKey) t.compare.toggle(); else t.toggle(); } return true; } if (mod && e.key === 'Enter') { t.keep(); return true; } if (mod && e.key === 'Backspace') { t.takeBack(); return true; } return false; });
}
