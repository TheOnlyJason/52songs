import * as M from '../model.js';
import { credited, writerOf } from '../maker.js';
import { graft, grafted, redone, heard, hunks, mixed, sameNotes, spotFor } from './diff.js';
import { freeze, opened, shelf, thaw } from './keep.js';
import { linesOf } from '../score.js';
import { alongside } from '../sing/one.js';
import { bar } from './bar.js';
import { blend } from './blend.js';
import { recall } from './recall.js';
import { Ear, repaired, small, under } from './ear.js';
import { Ahead } from './ahead.js';
import { Itself } from './itself.js';
import { speaks } from './speaks.js';
import { Folds } from './fold.js';
import { marks } from './marks.js';
import { notes, toDifference } from './notes.js';
import { Compare, stretch } from './compare.js';
import { gathered } from './together.js';
import { panel } from './list.js';
import { when } from './when.js';
import { Directions } from './directions.js';

const LONGEST = 60;
const meets = (a, b) => a.kind === 'notes' ? b.kind === 'notes' && a.track === b.track && (a.row === undefined || b.row === undefined || a.row === b.row) && a.places.some(([x, y]) => b.places.some(([u, v]) => x < v && u < y)) : a.id === b.id;
const lineOf = (project, past = []) => ({ project, past, future: [], depth: past.length });

/** taking a change back takes the lines it has brought, too */
const brought = (now, was) => { const old = new Set(linesOf(was).map(l => l.text)); return [...new Set(linesOf(now).map(l => l.text))].filter(x => x && !old.has(x)); };
export class Takes {
  constructor(app) {
    this.ear = new Ear(app, this); this.folds = new Folds(this);
    Object.assign(this, { app, open: null, list: [], subs: new Set(), serial: 0 }); const m = app.model; this.compare = new Compare(app, this); this.directions = new Directions(app, this);
    m.on(ch => this.changed(ch)); addEventListener('pagehide', () => this.save()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); }); if (app.project) this.load();
  }
  on(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  tell() { this.what = null; for (const fn of [...this.subs]) fn(); for (const v of Object.values(this.app.views)) v.redraw?.(); }

  /** wish: the person's words, versions[k].ops: what was done, both for the ear. ear false: it was checked already. back: to a version that was there before, words and all; gone: lines that go on purpose */
  propose({ tool, title, about = '', versions, of, wish = '', ear = true, back = false, gone = [] }) {
    const { app } = this, m = app.model; if (app.readOnly) { app.say('This is the original. Switch to My version to change it.'); return null; }
    const name = this.maker({ tool }); if (title.startsWith(`${name}: `)) title = title.slice(name.length + 2); const along = v => v?.project && !back ? { ...v, project: alongside(m.project, M.prepare(v.project)) } : v, kept = v => { if (!v?.project || back || tool === 'words' || v.ops?.some(o => o.op === 'words')) return v; const r = app.words?.outlive(m.project, M.prepare(v.project), { stripped: true, meant: gone }); return r?.said ? { ...v, project: r.project, words: r.said } : v; }, good = versions.map(along).map(kept).filter(v => v?.project && !M.same(m.project, v.project)).map(v => ({ ...v, project: credited(m.project, v.project, writerOf(tool)) })); if (!good.length) return null; for (const v of good) M.checked(v.project);
    const old = this.open; if (old) { this.settle(old.shown < 0 ? 'back' : 'kept', { quiet: true }); if (old.state === 'back') app.say(`Taken back for the new change: ${this.called(old)}`); }   // what was on the screen is what the new change was made from
    const at = Math.max(Date.now(), this.serial + 1), id = this.serial = at, upon = old?.state === 'kept' && old.tool === tool ? old.id : undefined, before = m.line, projects = [m.project, ...good.map(v => M.prepare(v.project))], step = { project: m.project, label: title, take: id };
    const take = { id, ...(of ? { of } : {}), ...(upon ? { upon } : {}), week: app.state.week, tool, title, about, ...(wish ? { wish } : {}), ...(ear ? {} : { deaf: true }), ...(good.every(v => v.ops?.length && v.ops.every(o => o.op === 'words') && sameNotes(m.project, v.project)) ? { silent: true } : {}), at, versions: good.map(v => ({ title: v.title || '', note: v.note || '', ...(v.words ? { words: v.words } : {}) })), state: 'open', shown: 0, last: 0, off: good.map(() => new Set()), pairs: good.map(() => ({})), came: projects, lines: [before, ...projects.slice(1).map((p, i) => ({ ...lineOf(p, [...before.past, { ...step, label: this.called({ tool, title, versions: good }, i) }]), depth: before.depth + 1 }))] };
    this.open = take; this.list.push(take); this.hold = true; try { app.edit(this.called({ tool, title, versions: good }, 0), () => projects[1], { quiet: true, take: id }); } finally { this.hold = false; }
    this.mind(); this.look(true); this.save(); this.tell(); this.ear.ops = good.map(v => v.ops); Object.defineProperty(take, 'born', { value: performance.now() }); this.ear.listen(0); this.itself?.soon(take); app.announce(`${this.maker(take)}: ${title}. ${take.silent ? 'The words stand on the page Words; no instrument sounds different.' : 'You hear it after the change.'}${take.silent || matchMedia('(pointer: coarse)').matches ? '' : ' B switches between before and after.'}`); return take;
  }
  maker(t) { const known = { chat: 'Claude', ghost: 'Ghostwriter', sounds: 'Sound Finder', arrange: 'Arranger', doctor: 'Mix Doctor', brain: 'Project Brain', jam: 'Live Jam', words: 'Words', split: 'Stem separation', tune: 'Pitch and time', rack: 'Channel Rack', mixer: 'Mixer', two: 'Another direction', feed: 'Styles', then: 'Earlier' }; return known[t.tool] || this.app.shell?.tools.get(t.tool)?.name || 'Change'; }

  get other() { const t = this.open; return t && (t.shown < 0 ? t.lines[t.last + 1].project : t.lines[0].project); }
  get marks() { const t = this.open, p = this.app.model.project; if (!t || this.app.readOnly) return null; if (this.what?.p !== p || this.what.o !== this.other) this.what = { p, o: this.other, h: heard(p, this.other) }; return this.what.h; }
  show(k, { play = false } = {}) {
    const t = this.open, { app } = this, m = app.model, v = app.player; if (!t || k >= t.versions.length) return; if (app.readOnly) app.set({ side: 'mine' });
    t.pressed = true; t.meant = null; this.itself?.taken(); this.compare.stop(); const on = v.playing, was = m.project, pos = app.state.mode === 'song' ? v.position : null, again = k === t.shown;
    if (!again) {
      t.lines[t.shown + 1] = { ...m.line, view: this.view() }; if (t.shown < 0) t.lines[k + 1] = this.onto(t, k); const to = t.lines[k + 1]; t.shown = k; if (k >= 0) t.last = k; this.hold = true; try { m.swap(to); } finally { this.hold = false; } this.mind(); this.back(to.view); this.save(); this.tell(); this.ear.listen(k); app.announce(this.label(k));
    }
    this.listen(pos === null ? null : M.follow(was, m.project, [pos, pos + 0.01])?.[0] ?? -1, { on, play, again });
  }
  onto(t, k) { const l = t.lines[k + 1], b = t.lines[0], rest = l.past.slice(l.past.findIndex(s => s.take === t.id) + 1); return { ...l, past: [...b.past, { project: b.project, label: this.called(t, k), take: t.id }, ...rest], depth: b.depth + 1 + rest.length }; }
  // when another song is opened, the line on the screen is gone before anyone is told
  mind() { const t = this.open, m = this.app.model; this.was = t && m.line; if (t?.shown >= 0 && !this.known().has(m.project)) this.note(m.project, t, t.shown); }
  // "Taken back: Without: a line" helps nobody: then the line is back
  gone(t) { const name = this.called(t); return name.startsWith('Without: ') ? `Back in the song: ${name.slice(9)}` : `Taken back: ${name.replace(/^Again: /, '')}`; }
  /** what the change is called: by the idea that is in the song, not by the first one. Only Claude's ideas have names that say all; "This part" or "Shorter" needs the change in front of it */
  called(t, k = t.last) { const v = t.versions[k]; return v?.mix ? `Your mix: ${t.title}` : t.versions.length < 2 || !v?.title ? t.title : t.tool === 'chat' ? v.title : `${t.title}: ${v.title}`; }
  label(k, t = this.open) { return t.names ? t.names[k < 0 ? 0 : 1] : k < 0 ? 'Before' : t.versions[k]?.mix ? 'Your mix' : t.versions.length > 1 ? `Idea ${k + 1}` : 'After'; }
  listen(near, { on, play, again }) {
    const { app } = this, S = app.state, v = app.player, p = app.project; if ((!on && !play) || app.recording) return;
    if (S.mode === 'loop') { const a = app.index.pats.get(S.pattern), b = M.index(this.other).pats.get(S.pattern); if (a && b && a !== b) { if (!on || again) v.play(0).catch(() => {}); return; } app.set({ mode: 'song' }); near = -1; }
    const to = spotFor(p, this.marks, again ? -1 : near) ?? (near >= 0 ? near : null), r = S.looping && S.loop; if (to === null) { if (!on) v.play().catch(() => {}); return; } if (r && (to < r[0] - 1e-3 || to >= r[1] - 1e-3)) return app.do.song.to(to, true);
    if (!on || Math.abs(v.position - to) > 0.02 || !v.playing) v.play(to).catch(() => {});
  }
  press(k) { this.show(k, { play: true }); }
  toggle() { const t = this.open; if (t) this.press(t.shown < 0 ? t.last : -1); }
  view() { const { sel, clip, pattern } = this.app.state; return { sel: [...sel], clip, pattern }; }
  back(view) { const { app } = this, S = app.state, x = app.index; if (!view || S.clip === view.clip) return; if (x.clips.has(view.clip)) { const sel = new Set(view.sel.filter(id => x.clips.has(id))); app.set({ sel, clip: view.clip, pattern: x.clips.get(view.clip).p, notes: new Set() }); } }
  look(rest) {
    const { app } = this, h = this.marks, S = app.state, x = app.index, v = app.player, p = app.project; if (!h) return; const at = spotFor(p, h) ?? null, count = new Map(); for (const k of h.notes) { const id = k.slice(0, k.lastIndexOf(' ')); count.set(id, (count.get(id) || 0) + 1); }
    const near = p.clips.filter(c => h.clips.has(c.id) && c.t + c.len > (at ?? 0) && c.t < (at ?? 0) + p.bar * 8), first = near.sort((a, b) => (count.get(b.id) || 0) - (count.get(a.id) || 0))[0];
    if (first && !h.clips.has(S.clip)) app.set({ clip: first.id, pattern: x.clips.get(first.id).p, notes: new Set() }); if (at === null) return; const to = h.spans.find(([a, b]) => at >= a - 1e-3 && at < b)?.[1] ?? at + p.bar;
    app.views.song?.reveal(at, Math.min(to, at + p.bar * 8)); if (rest && !v.playing && S.mode === 'song' && !(S.looping && S.loop && (at < S.loop[0] || at >= S.loop[1]))) v.seek(at);
  }

  pieces(t = this.open, k = t?.last) { return t ? hunks(t.came[0], t.came[k + 1]) : []; }
  /** the same as somebody tells them (together.js): what the whole band does alike is one line */
  told(t = this.open, k = t?.last) { return t ? gathered(t.came[0], t.came[k + 1]) : []; }
  partOf(id) { return this.told().find(x => x.id === id) || this.pieces().find(x => x.id === id); }
  /** a line of several parts is off when all of them are */
  isOff(id, t = this.open, k = t.last) { const g = t.off[k].size && !t.off[k].has(id) && this.told(t, k).find(x => x.id === id && x.of); return g ? g.of.every(h => t.off[k].has(h.id)) : t.off[k].has(id); }
  isPart(id, t = this.open, k = t.last) { const g = t.off[k].size && this.told(t, k).find(x => x.id === id && x.of); return Boolean(g) && !this.isOff(id, t, k) && g.of.some(h => t.off[k].has(h.id)); }
  piece(id, on = this.isOff(id)) {
    const t = this.open, { app } = this, m = app.model; if (!t || app.readOnly || on !== this.isOff(id) && !this.isPart(id)) { if (t && app.readOnly) { app.set({ side: 'mine' }); if (on === this.isOff(id)) this.piece(id, on); } return; }
    if (t.shown < 0) this.show(t.last); const k = t.shown, h = this.partOf(id), some = (h?.of || [h]).filter(x => x && t.off[k].has(x.id) === on); if (!some.length) return; this.ear.stop(); t.pressed = true; t.meant = null; const from = { before: t.came[0], after: t.came[k + 1] }, was = m.project, mark = s => `${[...s].sort().join(' ')}|${[...t.ears?.[k]?.off || []].sort()}`, off = new Set(t.off[k]); for (const x of some) if (on) off.delete(x.id); else off.add(x.id);
    const memo = this.memo?.k === k && this.memo.id === t.id && this.memo.now === was ? this.memo : { k, id: t.id, all: new Map(), plain: was === from.after || M.same(was, this.clean(t, k)) }; memo.all.set(mark(t.off[k]), was);
    const pair = some.some(x => t.pairs[k][x.id]), plain = memo.plain && !pair; if (!plain && some.length > 1) { for (const x of some) this.piece(x.id, on); return; } const next = memo.all.get(mark(off)) || (plain ? this.clean(t, k, off) : this.flipped(was, t, k, some[0], on, off)); if (next === was) { app.say('This part cannot be told from your own changes any more. Undo leads back.'); return this.tell(); }
    this.note(was, t, k); if (!plain) { t.pairs[k] = { ...t.pairs[k], [some[0].id]: on ? [next, was] : [was, next] }; if (!on && this.lost(from, t.off[k], off, was, next)) app.say('What you changed in this part goes with it. It comes back when you switch the part on.', null, 6000); }
    t.off[k] = off; memo.now = next; this.memo = memo; this.note(next, t, k);
    this.hold = true; try { m.swap({ ...m.line, project: next, future: [] }); } finally { this.hold = false; } this.mind(); this.save(); this.tell(); app.announce(`${h.text}: ${on ? 'on' : 'off'}`);
    this.along(was, next, this.placeOf(h) ?? 0);
  }
  // the pair holds what the person had changed in the piece: the way between those two songs brings that back, the way of the tool would not
  flipped(was, t, k, h, on, off) {
    const pair = t.pairs[k][h.id], again = pair && (on ? redone(was, pair[1], pair[0]) : redone(was, pair[0], pair[1])).project; return again && again !== was ? again : graft(was, { before: t.came[0], after: t.came[k + 1] }, h, { back: !on, off });
  }
  // Undo and Redo go through the person's own edits only, switches are no steps: a song from before a switch gets the switches as they are now
  steady() {
    const m = this.app.model, was = m.project, had = this.noted(was); if (!had || had.t.state === 'back') return; const { t, k } = had, off = t.off[k], ids = this.pieces(t, k).filter(h => off.has(h.id) !== had.off.has(h.id)); t.pairs[k] = had.pairs; const c = t.ears?.[k], turned = c ? c.steps.map((_, j) => j).filter(j => had.ear ? had.ear.has(j) !== c.off.has(j) : !c.off.has(j)) : []; if (!ids.length && !turned.length) return;
    let p = was; const now = new Set(had.off); for (const h of ids) { const on = !off.has(h.id), from = p; if (on) now.delete(h.id); else now.add(h.id); p = this.flipped(from, t, k, h, on, now); if (p !== from) t.pairs[k] = { ...t.pairs[k], [h.id]: on ? [p, from] : [from, p] }; }
    for (const j of turned) { const on = !c.off.has(j), [a, b] = [under(t, k, j), c.steps[j]]; p = redone(p, on ? a : b, on ? b : a).project; }
    this.note(p, t, k); if (p === was) return; this.hold = true; try { m.swap({ ...m.line, project: p }); } finally { this.hold = false; } this.mind();
  }
  lost(from, had, off, was, next) { const l = (o, p) => hunks(mixed(from.before, from.after, o), p).length; return l(had, was) > l(off, next); }
  /** the project a tool proposed, when this one is the same with nothing but repairs of the page's ear: then the person has not touched it */
  origin(project = this.app.model.project) { const h = this.noted(project); return h && h.k >= 0 && !h.off.size && h.t.ears?.[h.k]?.steps.length ? h.t.came[h.k + 1] : project; }
  known() { return this.offs ||= new WeakMap(); }
  // by its number: a song that held its change, and that the song before, would hold the whole evening
  noted(project) { const h = this.known().get(project), t = h && (this.open?.id === h.id ? this.open : this.list.find(x => x.id === h.id)); return t ? { ...h, t } : null; }
  note(project, t, k) { this.known().set(project, { id: t.id, k, off: t.off[k], pairs: t.pairs[k], ear: t.ears?.[k]?.off }); }
  placeOf(h) { if (h.from === undefined) return null; const t = this.open, p = this.app.project, a = M.follow(t.came[t.last + 1], p, [h.from, h.from + 0.01])?.[0] ?? h.from; return Math.min(Math.max(a, 0), Math.max(p.length - p.bar, 0)); }
  spotOf(h, p) {
    const own = h.track && (this.app.index.lanes.get(h.track) || []).filter(c => !c.mute && this.app.index.pats.get(c.p).notes.length), in_ = s => own.reduce((n, c) => n + Math.max(Math.min(c.t + c.len, s.t + s.len) - Math.max(c.t, s.t), 0), 0) > s.len / 4; if (!own || !own.length) return p.sections.find(s => s.hook)?.t ?? 0;
    return (p.sections.find(s => s.hook && in_(s)) || p.sections.find(in_))?.t ?? Math.floor(Math.min(...own.map(c => c.t)) / p.bar + 1e-3) * p.bar;
  }
  // the player takes a changed song over by itself; only where the bars moved it has to jump. Asked after the change: until then the song has gone on
  along(was, next, other) { const v = this.app.player; if (!v.playing || this.app.state.mode !== 'song') return; const pos = v.position, to = M.follow(was, next, [pos, pos + 0.01])?.[0]; if (to === undefined || Math.abs(to - pos) > 0.02) v.play(to ?? other).catch(() => {}); }
  songs(t = this.open) { const n = t.versions.filter(v => !v.mix).length + 1, had = (this.plain ||= new WeakMap()).get(t); if (had?.length === n && had.every((p, i) => p === t.came[i])) return had; const l = t.came.slice(0, n); if (!t.folded) this.plain.set(t, l); return l; }
  /** the result is a version of its own, the ideas stay as they are */
  field(id, k) {
    const t = this.open, { app } = this, m = app.model; if (!t) return; if (app.readOnly) app.set({ side: 'mine' }); if (t.shown < 0) this.show(t.last); this.compare.stop(); this.ear.end(); t.pressed = true; t.meant = null; const songs = this.songs(t), was = m.project, at = t.shown, next = blend(was, songs[k], songs, { only: [id] }), tool = blend(this.clean(t, at), songs[k], songs, { only: [id] });
    if (!next || !tool) return app.say('These ideas are put together too differently to be mixed. Whole sections can be taken over with "Try another direction".', null, 6000); if (next === was) return this.tell(); let i = t.versions.findIndex(v => v.mix);
    if (i < 0) { i = t.versions.length; t.versions.push({ title: 'Your mix', note: '', mix: true }); t.off.push(new Set()); t.pairs.push({}); t.ears?.push(null); t.came.push(tool); t.lines.push(null); } else { t.came[i + 1] = tool; t.off[i] = new Set(); t.pairs[i] = {}; }
    if (at !== i) t.lines[at + 1] = { ...m.line, view: this.view() }; const b = t.lines[0], step = { project: b.project, label: this.called(t, i), take: t.id }, past = [...b.past, step, ...(M.same(next, tool) ? [] : [{ project: tool, label: 'Your changes' }])]; t.lines[i + 1] = { project: next, past, future: [], depth: b.depth + past.length - b.past.length }; t.shown = t.last = i;
    this.note(next, t, i); this.hold = true; try { m.swap(t.lines[i + 1]); } finally { this.hold = false; } this.mind(); this.save(); this.tell(); app.announce(`${app.index.tracks.get(id)?.name || 'The instrument'}: ${k ? `idea ${k}` : 'as before'}`);
    this.along(was, next, 0);
  }
  hear(id) {
    const at = this.go(id), { app } = this, S = app.state; if (at === null) return;
    const go = () => app.player.play(at).catch(() => {}); if (S.looping && S.loop && (at < S.loop[0] - 1e-3 || at >= S.loop[1] - 1e-3)) { app.do.song.to(at, true); if (!app.player.playing) go(); } else go();
  }
  go(id) {
    this.compare.stop(); const t = this.open, { app } = this, h = t && this.partOf(id); if (!h) return null; if (app.readOnly) app.set({ side: 'mine' }); if (app.state.mode !== 'song') app.set({ mode: 'song' }); const p = app.project, at = this.placeOf(h) ?? this.spotOf(h, p), S = app.state; this.at = id; app.views.song?.reveal(at, Math.min(at + p.bar * 4, p.length)); const c = h.track && (app.index.lanes.get(h.track) || []).find(c => c.t + c.len > at + 1e-3); if (c && S.clip !== c.id) app.set({ clip: c.id, pattern: c.p, notes: new Set() });
    if (!app.player.playing) app.player.seek(at); app.announce(h.text); this.tell(); requestAnimationFrame(() => toDifference(app, this)); return at;
  }
  step(d) { const l = this.told(); if (!l.length) return; const k = l.findIndex(h => h.id === this.at); this.go(l[k < 0 ? d > 0 ? 0 : l.length - 1 : (k + d + l.length) % l.length].id); }

  words(a, b) { return gathered(a, b).map(h => h.text); }
  recall(text) { return recall(this.app, this, text); }
  /** the whole song as it was when a change was decided on, or null when it is like that now */
  // not called "then": whoever awaited this object would call it
  asThen(t) { return this.isNow(t) ? null : t.lines[t.last + 1].project; }
  isNow(t) { return t === this.open || this.folds.endOf(t, t.last + 1) === this.folds.mark(this.app.model.project); }
  /** that song and today's in turn, at the place where they differ most or where the song plays */
  thenAndNow(t) {
    const { app, compare } = this; if (compare.on?.t.of === t) return compare.toggle(compare.on.t); if (compare.on) { compare.stop(); app.player.stop(); } const was = this.asThen(t); if (!was) return; const now = app.model.project, v = app.player, [a, b] = stretch(was, now, v.playing && app.state.mode === 'song' ? v.position : -1);
    compare.start({ of: t, even: true, songs: [was, now], spans: [a, b], names: [`then, ${when(t.done || t.at)}`, 'now'], versions: [{}], title: this.called(t) });
  }
  /** that song as a change of its own: heard before it is kept, and whatever has come since can stay part by part */
  backTo(t) { const { app, compare } = this, project = this.asThen(t); if (!project) return null; if (compare.on) compare.stop(); return this.propose({ tool: 'then', title: `The song as it was ${when(t.done || t.at)}`, about: 'What has changed since then stands under What changed: switch off what should stay as it is now', versions: [{ project }], back: true, ear: false }); }
  /** every version of the song that is still there, newest first: [{id, title, state, project}]. `project` is read when it is asked for. An id is good as long as the change is in the list */
  reach() {
    const { model } = this.app, seen = new Set([this.folds.mark(model.project)]), out = []; for (const t of [...this.list].reverse()) { if (t.tool === 'two') continue; const many = t.versions.length > 1, mine = t === this.open; for (const k of [...t.versions.keys(), -1]) { const is = mine ? k === t.shown ? model.project : t.lines[k + 1].project : null, mark = is ? this.folds.mark(is) : this.folds.markOf(t, k + 1); if (seen.has(mark)) continue; seen.add(mark); out.push({ id: `${t.id}:${k}`, title: k < 0 ? `Before: ${this.called(t)}` : many ? `${this.label(k, t)}: ${t.versions[k].mix ? t.title : this.called(t, k)}` : t.title, state: k < 0 ? 'before' : mine ? 'open' : t.state, get project() { return is || t.came[k + 1]; } }); } } return out.slice(0, 40);
  }
  /** {from: an id of reach(), tracks: ids or null for all that the change touched, bars: [[from, to] in beats] or null} put into a song that need not be the one on the screen: {project, text} or {error} */
  blend({ from, tracks = null, bars = null }, project = this.app.model.project) {
    const [, id, k] = /^(\d+):(-?\d+)$/.exec(from) || [], t = this.list.find(x => x.id === +id), to = t?.came[+k + 1]; if (!to) return { error: 'This version is not there any more' }; const names = l => l.map(x => [project, to].map(p => p.tracks.find(y => y.id === x)).find(Boolean)?.name), lost = tracks?.find(x => !names([x])[0]); if (lost !== undefined) return { error: `There is no instrument ${lost}` };
    let p = project; for (const span of bars?.length ? bars : [null]) { p = blend(p, to, this.songs(t), { only: tracks, span }); if (!p) return { error: 'The two versions are put together too differently to take single instruments over' }; } const l = p === project ? [] : hunks(project, p); return l.length ? { project: p, text: l.map(h => h.text).join('. ') } : { error: `${tracks ? names(tracks).join(' and ') : 'The song'}: the same in both versions` };
  }
  /** the idea that Keep means: the one heard last while they play in turn, until another is chosen */
  meant(t = this.open) { return t.meant ?? t.last; }
  keep(k = this.open && this.meant()) { const o = this.open; if (o && k !== o.last) { this.itself?.decided(o); this.show(k); } this.keepIt(); }
  keepIt() { const t = this.open; this.settle(t && t.off[t.last].size && M.same(t.shown === t.last ? this.app.model.project : t.lines[t.last + 1].project, t.lines[0].project) ? 'back' : 'kept'); }   // every piece off: nothing is kept
  takeBack() { this.settle('back'); }
  clean(t, k, off = t.off[k]) {
    const c = t.ears?.[k], key = c && `${[...off].sort()}|${[...c.off].sort()}`; if (c && c.had?.key === key) return c.had.p; const p = repaired(t, k, off.size ? mixed(t.came[0], t.came[k + 1], off) : t.came[k + 1]); if (c) Object.defineProperty(c, 'had', { value: { key, p }, configurable: true, writable: true }); return p;
  }
  /** what the person changed after the change came, put onto the song from before: null when there is nothing, {lost: true} when it cannot be told apart */
  since(t) {
    const now = t.lines[t.last + 1].project, tool = this.clean(t, t.last), into = t.lines[0].project; if (now === tool || M.same(now, tool)) return null; const own = hunks(tool, now), its = hunks(t.came[0], tool); if (!own.length) return null;
    const touched = own.filter(h => its.some(x => meets(x, h))), like = touched.length ? mixed(tool, now, new Set(touched.map(h => h.id))) : now; if (touched.length === own.length || [...own, ...its, ...hunks(into, like)].some(h => h.kind === 'all')) return { lost: true };
    const { project, of, missed } = redone(into, tool, like); if (!M.same(project, into)) return { project, some: touched.length > 0 || (missed > 0 && missed < of) }; const known = new Set(its.map(h => h.id)); return !touched.length && hunks(into, now).every(h => known.has(h.id)) ? null : { lost: true };
  }
  settle(state, { quiet = false } = {}) {
    const t = this.open, { app } = this, m = app.model; if (!t) return; this.itself?.decided(t); if (app.readOnly) app.set({ side: 'mine' }); const k = state === 'kept' ? t.last : -1; if (t.shown !== k) this.show(k);
    const own = !M.same(t.lines[0].project, t.came[0]); t.undone = state === 'back' && !m.canRedo; if (t.undone) m.future = [{ project: t.lines[t.last + 1].project, label: this.called(t), take: t.id }];
    const mine = state === 'back' && !quiet && this.since(t); this.close(state); if (mine?.project) app.edit('Your changes since then', () => mine.project, { quiet: true }); if (own && state === 'kept') this.shelve(`Before “${t.title}”, with what you changed there`, m.project, t.lines[0].project); if (quiet) return;   // Undo leads there only until the page is loaded again
    if (state === 'kept') app.say(`${own ? 'Kept. Undo leads to Before with what you changed there, and it is in the list of changes.' : 'Kept'}${t.versions[t.last]?.words ? `${own ? ' ' : '. '}${t.versions[t.last].words}` : ''}`, { label: 'Undo', now: true, run: this.directions.stay(() => app.undo()) }); else { const first = t.upon && m.past.at(-1)?.take === t.upon && this.list.find(o => o.id === t.upon); if (first) app.say(`${this.gone(t)}. Still in the song: ${this.called(first)}`, { label: 'Take that back, too', now: true, run: this.directions.stay(() => { if (m.past.at(-1)?.take === first.id) app.undo(); }) }, 8000); else app.say(`${this.gone(t)}${!mine ? '' : mine.lost ? '. What you changed since then went with it' : mine.some ? '. Your own changes stay, except those made to what is gone' : '. Your own changes stay'}`, { label: 'Bring it back', now: true, run: this.directions.stay(() => this.reopen(t)) }, mine ? 12000 : undefined); }
  }
  close(state, line = this.app.model.line) { const t = this.open; if (!t) return; this.ear.end(); clearTimeout(this.timer); t.lines[t.shown + 1] = { ...line, view: this.view() }; this.compare.stop(); t.state = state; t.done = Date.now(); this.open = null; this.was = null; this.folds.soon(); const row = { ...this.row(t), saved: Date.now() }; opened.set(t.week, t.id, row); this.store(t, row).then(ok => { if (ok && this.open !== t) opened.drop(t.week, t.id); }); this.beside(t, state === 'kept' ? 1 : 0); this.link(t); this.learn(t); this.app.tell(new Set(['project'])); this.tell(); }
  reopen(t) { if (this.open || t.state !== 'back') return; this.folds.unfold(t); const m = this.app.model; if (m.future.some(s => s.take === t.id)) m.future = []; const then = t.lines[0].project; if (then !== m.project) t.lines = t.lines.map((l, i) => i ? { ...l, project: redone(l.project, then, m.project).project } : l); t.lines[0] = m.line; this.open = t; t.state = 'open'; t.undone = false; t.shown = -1; this.show(t.last); this.save(); this.tell(); }
  learn(t) { this.app.brain?.learn?.('take', { tool: t.tool, title: this.called(t), kept: t.state === 'kept', version: t.last, of: t.versions.length, ...(t.state === 'kept' && t.off[t.last].size ? { without: this.pieces(t).filter(h => t.off[t.last].has(h.id)).map(h => h.text) } : {}) }); }

  changed(ch) {
    if (this.hold) return; this.ear.end(); const t = this.open, was = this.was, of = ch.take && this.list.find(o => o.id === ch.take); if (ch.kind === 'load') { if (t && was) { t.lines[t.shown + 1] = was; this.open = null; this.write(t); } return this.load(); } this.mind();
    if (ch.kind === 'undo' && of) { if (of === t) { t.lines[t.shown + 1] = { project: ch.prev, past: [...this.app.model.past, { project: this.app.project, label: ch.label, take: t.id }], future: this.app.model.future.slice(0, -1), depth: this.app.model.depth + 1 }; t.shown = -1; t.undone = true; this.close('back'); this.beside(t, 0); } else { this.apart(of, 'back'); this.turn(of, 'back'); this.beside(of, 0); queueMicrotask(() => this.app.say(this.gone(of))); } return; }
    if (ch.kind === 'redo' && of) { if (of.undone && !t) { this.folds.unfold(of); of.undone = false; of.state = 'open'; of.shown = of.last; of.lines[0] = { ...lineOf(ch.prev, this.app.model.past.slice(0, -1)) }; this.open = of; this.mind(); this.save(); this.tell(); } else { this.apart(of, 'kept'); this.turn(of, 'kept'); this.beside(of, 1); } return; }
    if (ch.kind === 'undo' || ch.kind === 'redo') { const p = this.app.model.project; queueMicrotask(() => { if (this.app.model.project === p) { this.steady(); this.tell(); } }); }
    if (ch.kind === 'edit' && !ch.take && !ch.whole && !t) { clearTimeout(this.looks); this.looks = setTimeout(() => this.after(), 4000); }
    if (!t) return; if (ch.kind === 'edit' && t.shown < 0 && !ch.whole && !ch.take && !t.warned) { t.warned = true; queueMicrotask(() => this.app.say('You changed the song in Before. Keep would leave that out.', null, 6000)); }
    if (ch.kind === 'replace') { const p = this.app.model.project, k = t.lines.findIndex(l => M.same(l.project, p)) - 1; if (k > -2) { t.lines[k + 1] = { ...t.lines[k + 1], project: p }; t.shown = k; if (k >= 0) t.last = k; this.hold = true; try { this.app.model.swap(t.lines[k + 1]); } finally { this.hold = false; } this.mind(); this.save(); return this.tell(); } }
    if (ch.kind === 'replace' || ch.whole) return this.close(t.shown < 0 ? 'back' : 'kept', was || undefined); this.later();  clearTimeout(this.fresh); this.fresh = setTimeout(() => this.tell(), 150);
  }
  // what is undone in Before stays in the versions, they were made with it
  apart(o, state) { const t = this.open; if (t && t !== o && t.shown < 0) (t.others ||= {})[o.id] = [state, t.others?.[o.id]?.[1] ?? o.state]; }
  beside(t, side) { for (const [id, states] of Object.entries(t.others || {})) { const o = this.list.find(x => x.id === +id); if (o && o.state !== states[side]) this.turn(o, states[side]); } }
  turn(t, state) { t.state = state; this.store(t); this.link(t); this.tell(); }
  link(t) { const o = t.of && this.list.find(x => x.id === t.of.id); if (!o || o === this.open) return; const s = t.state === 'kept' ? t.of.to : t.of.to === 'back' ? 'kept' : 'back'; if (o.state !== s) this.turn(o, s); }

  again(id) {
    const t = this.list.find(x => x.id === id), { app } = this; if (!t || t === this.open) return null; if (app.readOnly) app.set({ side: 'mine' }); const back = t.state === 'kept', k = t.last + 1, from = back ? { before: t.came[0], after: repaired(t, k - 1, t.came[k]) } : { before: t.lines[0].project, after: t.lines[k].project }, off = back ? [...t.off[t.last]] : [];
    if (this.open) this.settle(this.open.shown < 0 ? 'back' : 'kept', { quiet: true }); const all = hunks(from.before, from.after), ids = all.map(h => h.id).filter(i => !off.includes(i)), { project, missed, of } = t.tool === 'two' && !back ? { project: t.lines[k].project, missed: 0, of: 0 } : grafted(app.model.project, from, ids, { back, off: back ? off : undefined });
    const name = this.called(t).replace(/^(Without|Again): /, ''), without = back !== t.title.startsWith('Without: '), take = project === app.model.project ? null : this.propose({ tool: t.tool, title: `${without ? 'Without' : 'Again'}: ${name}`, about: missed ? `${missed} of ${of} parts are different now and stay as they are` : without ? 'The song without this change' : 'The song with this change again', versions: [{ project }], of: { id, to: back ? 'back' : 'kept' }, gone: back ? brought(from.after, from.before) : brought(from.before, from.after) });
    if (!take) app.say(back ? 'Nothing of this change is left in the song' : 'The song has this change already'); return take;
  }
  after() {
    const t = this.open ? null : this.list.findLast(x => x.state === 'kept' && !x.of); if (!t || !this.app.brain?.learn) return; const k = t.last + 1, made = t.lines[k].project, now = this.app.model.project, done = this.told_ ||= new Map(); if (!done.has(t.id)) done.set(t.id, new Set());
    const own = this.pieces(t, t.last).filter(h => !t.off[t.last].has(h.id));
    for (const d of hunks(made, now)) for (const h of own) if (meets(h, d) && !done.get(t.id).has(h.id)) { done.get(t.id).add(h.id); this.app.brain.learn('take changed', { tool: t.tool, title: t.title, piece: h.text, kind: h.kind, track: h.track, now: d.text }); }
  }

  shelve(title, here, other, week = this.app.state.week) {
    if (M.same(here, other)) return null; const id = this.serial = Math.max(Date.now(), this.serial + 1), t = { id, week, tool: 'two', title, about: '', at: id, versions: [{ title: '', note: '' }], state: 'back', shown: -1, last: 0, off: [new Set()], pairs: [{}], came: [here, other], lines: [lineOf(here), lineOf(other)], done: id }; if (week === this.app.state.week) this.list.push(t); const row = { ...this.row(t), saved: id }; opened.set(week, id, row); this.store(t, row).then(ok => { if (ok) opened.drop(week, id); }); return t;
  }
  unlist(t) { const k = this.list.indexOf(t); if (k >= 0) this.list.splice(k, 1); opened.drop(t.week, t.id); shelf.drop(t.week, t.id); }
  row(t) { const { lines, view, meant, ...about } = t, now = this.open === t ? lines.map((l, i) => i === t.shown + 1 ? this.app.model.project : l.project) : lines.map(l => l.project); return freeze({ ...about, off: t.off.map(s => [...s]), ...(t.ears ? { ears: t.ears.map(c => c && { ...c, off: [...c.off] }) } : {}), projects: now }); }
  later() { clearTimeout(this.timer); this.timer = setTimeout(() => this.save(), 500); }
  save() { clearTimeout(this.timer); if (this.open) this.write(this.open); }
  write(t) {
    const row = { ...this.row(t), saved: Date.now(), song: this.app.store?.loaded?.at ?? 0 }, quick = opened.set(t.week, t.id, row); shelf.put(t.week, t.id, row).then(ok => { if (ok || quick || this.warned) return; this.warned = true; this.app.say('This browser has no room left to keep the open change. Keep it or take it back before you close the page.', null, 9000); });
  }
  store(t, row = { ...this.row(t), saved: Date.now() }) { const own = this.list.filter(o => o.tool !== 'two'), old = own.length - LONGEST; if (old > 0) for (const o of own.filter(o => o !== this.open).slice(0, old)) { this.list.splice(this.list.indexOf(o), 1); shelf.drop(o.week, o.id); } return shelf.put(t.week, t.id, row); }
  load() {
    const { app } = this, m = app.model, week = app.state.week; clearTimeout(this.timer); this.folds.forget(); this.open = null; this.list = []; const rows = opened.all(week), song = opened.song(week), read = row => { try { return this.revive(row); } catch (e) { console.warn(`a take could not be read: ${e.message}`); return null; } };
    const go = (row, first) => {
      const t = read(row); if (!t) return false; let k = [t.shown, t.last, -1, ...t.versions.keys()].find(i => M.same(t.lines[i + 1].project, m.project)); if (k === undefined && first && row.song === song && !m.canUndo && t.came[0].src === m.original.src) { k = t.shown; setTimeout(() => this.open === t && m.tell({ kind: 'swap', prev: m.project, quiet: true })); } else if (k === undefined) return false; else t.lines[k + 1] = { ...t.lines[k + 1], project: m.project };
      t.lines = this.lumped(t);
      t.shown = k; if (k >= 0) t.last = k; t.state = 'open'; this.open = t; this.list.push(t); this.hold = true; try { m.swap(t.lines[k + 1]); } finally { this.hold = false; } this.mind(); return true;
    };
    for (const [k, row] of rows.filter(o => o.state === 'open').entries()) if (go(row, !k)) break;
    this.tell(); this.ready = shelf.all(week).then(async kept => {
      const all = new Map(kept.map(r => [r.id, r])); for (const r of rows) if (r.id !== this.open?.id) { const o = all.get(r.id); if (!o || (o.saved || 0) < r.saved) all.set(r.id, r); if (all.get(r.id) !== r || await shelf.put(week, r.id, r)) opened.drop(week, r.id); }   // left open in another window or before the song went on: nothing of it is lost
      if (app.state.week !== week) return; if (!this.open && !m.canUndo) for (const r of [...all.values()].filter(r => r.state === 'open').sort((a, b) => b.saved - a.saved)) if (go(r)) { app.tell(new Set(['project'])); break; }
      for (const r of all.values()) if (!this.list.some(t => t.id === r.id)) { const t = read(r); if (t) this.list.push(t); } this.list.sort((a, b) => a.id - b.id); this.tell(); this.folds.soon();
    });
    if (this.open) setTimeout(() => app.tell(new Set(['project'])));
  }
  // the person's own edits must not go in one step with the change. The single steps are kept elsewhere (steps.js), and take the place of this one when they are found
  lumped(t) { return t.lines.map((l, i) => { const tool = i && this.clean(t, i - 1); return !i || M.same(l.project, tool) ? l : { ...l, past: [...l.past, { project: tool, label: 'Your changes', lump: true }], depth: l.depth + 1 }; }); }
  revive(row, whole) { const { projects, base, ...t } = thaw(row, whole), step = i => ({ project: projects[0], label: this.called(t, i), take: t.id }); return { ...t, ...(t.ears ? { ears: t.versions.map((_, i) => t.ears[i] ? { ...t.ears[i], off: new Set(t.ears[i].off) } : null) } : {}), off: t.versions.map((_, i) => new Set(Array.isArray(t.off?.[i]) ? t.off[i] : [])), lines: projects.map((p, i) => lineOf(p, i ? [step(i - 1)] : [])) }; }
}
export function install(app) {
  const t = app.takes = new Takes(app); bar(app, t); marks(app, t); notes(app, t); panel(app, t); t.ahead = new Ahead(app, t, small); t.itself = new Itself(app, t); speaks(app, t); app.shell?.helps.set('Take Diff', touch => `What a tool changes is shown in a green bar. Before and After switch while it plays${touch ? '' : ', or press B'}. "Play before, then after" plays both in turn. The change is in the song already and stays if you just go on. What changed shows its parts and lets you keep only some of them: a press on a line leads there${touch ? '' : ', C leads to the next one'}. In the notes, what is gone has a dashed outline: ${touch ? 'tap' : 'click'} it and it is back. What has changed can go back to how it was in the menu of the note. Changes, at the right, lists everything from before. There you can also try another direction: a second version of the whole song, and take any section from one into the other.`);
  app.adds.more.push(() => t.directions.two ? [] : [{ label: 'Try another direction', run: () => { t.directions.start(); } }]);
  app.keys.push(e => { if (e.altKey) return false; const mod = e.ctrlKey || e.metaKey; if (!t.open) { if (!t.directions.two || mod || e.shiftKey || e.key.toLowerCase() !== 'b') return false; if (!e.repeat) t.directions.toggle(); return true; } if (!mod && e.key.toLowerCase() === 'b') { if (!e.repeat) { if (e.shiftKey) t.compare.toggle(); else t.toggle(); } return true; } if (!mod && e.key.toLowerCase() === 'c') { if (t.open.shown >= 0) t.step(e.shiftKey ? -1 : 1); return true; } if (mod && e.key === 'Enter') { t.keep(); return true; } if (mod && e.key === 'Backspace') { t.takeBack(); return true; } return false; });
}
