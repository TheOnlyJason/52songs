// Playing in: notes from the keys on the screen, the computer's keys or a MIDI keyboard. They sound at once, are remembered for a while, and go into the open loop while it records.
import * as M from '../model.js';
import { straight, swung } from '../rack/steps.js';
import { barBeat } from '../theory.js';
import { Metro } from './metro.js';
import { settings } from './mic.js';

const wait = ms => new Promise(r => setTimeout(r, ms)), KEEP = 120000, PAUSE = 4000;   // how long played notes are remembered, and the silence that separates one idea from the next, in ms
/** where a note goes: `strength` (0..1) of the way to the nearest place of the grid (beats; 0: none). With the song's swing */
export function pulled(p, t, grid, strength) { if (!grid || !strength) return M.round(t); const to = swung(p, Math.round(straight(p, t) / grid) * grid); return M.round(t + (to - t) * strength); }

export class Hands {
  constructor(app) {
    Object.assign(this, { app, metro: new Metro(app), phase: 'idle', subs: new Set(), down: new Map(), past: [], opts: { octave: 0, loud: 0.9, grid: 0.25, pull: 0.75, count: 1, click: true, bars: 2, ...settings.get().keys } });
    app.player.on(w => { if (w === 'stop' && /count|on/.test(this.phase)) this.finish(); }); app.on(w => { if (w.has('week') || w.has('side')) { this.release(); this.last = null; this.past = []; this.track = null; if (/count|on/.test(this.phase)) app.player.pause(); } else if (/count|on/.test(this.phase) && this.where !== this.place) app.player.pause(); });
  }
  on(fn) { this.subs.add(fn); } tell() { for (const fn of this.subs) fn(); }
  set(patch) { Object.assign(this.opts, patch); settings.set({ keys: this.opts }); this.tell(); }
  /** the instrument: the chosen one, or that of the open loop */
  get inst() { const { app } = this, x = app.index; if (!app.project) return null; const open = x.tracks.get(x.pats.get(app.state.pattern)?.track); return x.tracks.get(this.track) || (open?.kind !== 'audio' && open) || app.project.tracks.find(t => t.kind !== 'audio'); }
  choose(id) { this.release(); this.track = id; this.tell(); }
  /** the open loop, if it belongs to the instrument */
  get loop() { const { app } = this, q = app.index?.pats.get(app.state.pattern), t = this.inst; if (!q || q.track !== t?.id) return null; const c = app.index.clips.get(app.state.clip); return { q, c: c?.p === q.id ? c : app.index.uses.get(q.id)?.[0] || null }; }

  /** what repeats: when it changes in the middle, the recording ends */
  get place() { const { mode, loop, looping } = this.app.state; return JSON.stringify([mode, loop, looping]); }

  // ---- sounding
  /** what a key plays: {n} for a pitch, {row} for a drum. key: whatever tells the fingers apart; v: 0..1.2, at: when it was pressed (ms, performance.now()) */
  press(key, what, v = this.opts.loud, at = performance.now()) {
    if (this.down.has(key)) this.lift(key); const { app } = this, t = this.inst; if (!t || app.project.tracks.length === 0) return; const l = this.loop, clip = l?.c || app.project.clips.find(c => app.index.pats.get(c.p).track === t.id) || null, shift = (clip?.tr || 0) + (t.tr || 0);
    // the sound a drawn note would get there
    const k = `${t.id} ${l?.q.id} ${what.row ?? ''} ${what.n ?? ''}`; if (this.sure !== app.project) { this.sure = app.project; this.likes = new Map(); } let like = this.likes.get(k);
    if (!like) { const near = app.project.patterns.filter(q => q.track === t.id && q.notes.length), id = l?.q.id ?? (clip ? clip.p : near[0]?.id); if (id) { const [r, i] = M.addNote(app.project, id, { t: 0, ...(what.row !== undefined ? { row: what.row } : { n: what.n - shift }) }); like = M.index(r).pats.get(id).notes.find(n => n.i === i); } else like = { n: what.n ?? 60, l: 1, x: Math.max(t.voices.findIndex(o => (o.row ?? 0) === (what.row ?? 0)), 0) }; this.likes.set(k, like); }
    const { i: _, ...note } = like, h = app.player.press(clip ? { ...clip, t: 0, off: 0 } : null, { ...note, t: 0, v }, t.id), e = { key, track: t.id, ...what, v, at, h, ...this.when(at) }; this.down.set(key, e); this.past.push(e); this.past = this.past.filter(o => at - o.at < KEEP); this.tell();
  }
  lift(key, at = performance.now()) { const e = this.down.get(key); if (!e) return; this.down.delete(key); this.app.player.let(e.h); e.h = null; e.off = Math.max(at, e.at + 30); if (e.take) this.write(e); this.tell(); }
  release() { for (const k of [...this.down.keys()]) this.lift(k); }
  /** the place in the song that is heard at that moment, or nothing when it stands still */
  when(at) {
    const pl = this.app.player; if (!pl.playing || !pl.runs.length || !pl.engine) return {}; const t = pl.engine.now() - pl.latency - (performance.now() - at) / 1000; let r = pl.runs[0]; for (const x of pl.runs) if (x.t0 <= t) r = x; const beat = r.from + (t - r.t0) / r.spb; return { beat, alone: Boolean(pl.pattern), spb: r.spb, ...(this.phase === 'on' || (this.phase === 'count' && beat > r.from - 0.4) ? { take: this.turn } : {}) };
  }

  // ---- into the open loop
  /** record: the open loop repeats, alone or in the song, and what is played stays in it */
  async start() {
    const { app } = this, pl = app.player, t = this.inst; if (this.phase !== 'idle' || !t) return; if (app.readOnly) return app.edit(); this.phase = 'wait'; this.tell();
    try {
      if (pl.playing) { pl.pause(); await wait(120); } await this.metro.ready(); let l = this.loop; if (!l?.c) { const id = this.fresh(Math.max(app.spot ?? 0, 0)); if (!id) { this.phase = 'idle'; return this.tell(); } l = this.loop; }
      const p = app.project, spb = 60 / p.bpm, alone = app.state.mode === 'loop', count = this.opts.count * p.bar; this.before = alone ? null : { loop: app.state.loop, looping: app.state.looping }; this.turn = (this.turn || 0) + 1; this.goal = { q: l.q.id, c: l.c.id, alone, n: 0 }; this.last = null;
      if (!alone) app.set({ loop: [l.c.t, l.c.t + Math.min(l.c.len, l.q.len - (l.c.off || 0) % l.q.len || l.q.len)], looping: true }); this.where = this.place; const first = await pl.play(pl.region[0], { wait: count * spb }); if (!first) throw new Error('another start'); this.metro.sent = -Infinity; this.metro.count(count, first.t0, spb); this.t0 = first.t0; this.beats = count; this.spb = spb;
      this.phase = count ? 'count' : 'on'; this.timer = setInterval(() => { if (this.phase === 'count' && pl.engine.now() - pl.latency >= this.t0) { this.phase = 'on'; this.tell(); } this.metro.beat(this.opts.click); this.put(); }, 40); this.tell();
    } catch (e) { console.error(e); this.phase = 'idle'; this.tell(); app.say('It could not start. Try it once more.'); }
  }
  get left() { const pl = this.app.player; return this.phase === 'count' ? Math.min(Math.max(Math.ceil((this.t0 - pl.engine.now() + pl.latency) / this.spb), 1), this.beats) : 0; }
  stop() { if (/count|on/.test(this.phase)) this.app.player.pause(); }
  finish() {
    clearInterval(this.timer); this.release(); this.put(true); this.phase = 'idle'; const { app, goal, before } = this; if (before && app.state.week) app.set(before); this.tell(); if (goal.n) app.say(`${goal.n} note${goal.n > 1 ? 's' : ''} recorded`, { label: 'Undo', now: true, run: () => app.undo() }); else app.say('Nothing was played');
  }
  /** a note that has ended waits until its place has gone by, or it would sound twice in this round */
  write(e) {
    const { app, goal } = this, q = app.index.pats.get(goal.q), c = app.index.clips.get(goal.c); if (!q || !c) return; const { grid, pull } = this.opts, p = app.project, shift = (c.tr || 0) + (M.trackOf(p, c.id).tr || 0), zero = goal.alone ? 0 : c.t - (c.off || 0), len = (e.off - e.at) / 1000 / e.spb, raw = e.beat - zero;
    (this.waits ||= []).push({ raw, len, what: e.row !== undefined ? { row: e.row } : { n: e.n - shift }, v: M.round(e.v), clear: e.at + (Math.max(len, pulled(p, raw, grid, pull) - raw + 0.1) + 0.2) * e.spb * 1000 });
  }
  put(all) {
    const now = performance.now(), ready = (this.waits || []).filter(w => all || w.clear < now); if (!ready.length) return; this.waits = this.waits.filter(w => !ready.includes(w)); const { app, goal } = this, made = [];
    if (app.edit('play in', p => ready.reduce((r, w) => { const [s, i] = this.lay(r, goal.q, w); made.push({ i, raw: w.raw, len: w.len }); return s; }, p), { merge: `hands${this.turn}` })) { goal.n += made.length; (this.last ||= { q: goal.q, notes: [], turn: this.turn }).notes.push(...made); }
  }
  /** one played note into a loop: pulled to the grid, inside the loop, in place of the same pitch at the same moment. [project, number] */
  lay(p, id, { raw, len, what, v }) {
    const q = M.index(p).pats.get(id), { grid, pull } = this.opts, t = this.fit(p, q, raw, grid, pull), l = M.round(Math.min(Math.max(len, 0.1), q.len - t)), [r, i] = M.addNote(p, id, { t, v, ...what, ...(what.row === undefined ? { l } : {}) }), track = M.index(r).tracks.get(q.track), me = M.index(r).pats.get(id).notes.find(n => n.i === i), twin = M.index(r).pats.get(id).notes.filter(n => n.i !== i && Math.abs(n.t - t) < 0.06 && (what.row !== undefined ? M.rowOf(track, n) === what.row : Math.abs(n.n - me.n) < 0.01)); return [twin.length ? M.removeNotes(r, id, twin.map(n => n.i)) : r, i];
  }
  fit(p, q, raw, grid, pull) { let t = pulled(p, raw, grid, pull); if (t >= q.len - 0.02) t -= q.len; if (t < 0) t = raw < -0.02 && raw > -0.6 ? 0 : t < -0.02 ? t + q.len : 0; return M.round(Math.min(Math.max(t, 0), q.len - 0.05)); }
  /** another grid or strength: the notes played in last go there from where they were played */
  regrid(patch) {
    this.set(patch); const { app, last } = this, q = last && app.index?.pats.get(last.q); if (!q || app.readOnly) return; const by = new Map(last.notes.map(n => [n.i, n])), notes = q.notes.map(n => { const o = by.get(n.i); if (!o) return n; const t = this.fit(app.project, q, o.raw, this.opts.grid, this.opts.pull); return Math.abs(t - n.t) < 1e-4 ? n : { ...n, t, l: M.round(Math.min(n.l, q.len - t)) }; });
    if (notes.some((n, i) => n !== q.notes[i])) app.edit('straighten timing', p => M.setNotes(p, q.id, notes), { merge: `regrid${last.turn}` });
  }
  /** a new loop of this instrument at the bar where beat t lies. Its block's id */
  fresh(t, beats, fill) { const { app } = this, b = app.project.bar, at = Math.floor(t / b + 1e-6) * b, len = beats || this.opts.bars * b; let id; const ok = app.edit('new loop', p => { const [r, q] = M.addPattern(p, this.inst.id, len), [s, c] = M.addClip(r, q, at); id = c; return fill ? fill(s, q) : s; }); if (!ok) return null; app.select([id], id); return id; }

  // ---- what was just played, although nothing recorded
  /** the last idea: the notes since the last long silence, of one instrument */
  get idea() { const l = this.past.filter(e => !e.kept && !e.take && e.off), z = l.at(-1); if (!z) return []; const out = [z]; for (let i = l.length - 2; i >= 0; i--) { const e = l[i]; if (e.track !== z.track || out[0].at - e.off > PAUSE || (e.beat === undefined) !== (z.beat === undefined) || e.alone !== z.alone) break; out.unshift(e); } return out; }
  keepIdea() {
    const { app } = this; let l = this.idea; if (!l.length) return app.say('Play something first'); if (app.readOnly) return app.edit(); const p = app.project, bar = p.bar, z = l.at(-1), live = z.beat !== undefined; this.track = z.track; const all = l;
    if (live) { const rounds = [[]]; l.forEach((e, i) => { if (i && e.beat < l[i - 1].beat - 0.1) rounds.push([]); rounds.at(-1).push(e); }); const [last, before] = rounds.slice(-2).reverse(); l = !before || last.length * 2 >= before.length ? last : before; }   // the part repeats: the last whole round, not all of them on top of each other
    const spb = live ? z.spb : 60 / p.bpm, first = l[0], open = z.alone ? this.loop : null, t0 = open ? 0 : live ? Math.max(Math.floor((first.beat + 0.3) / bar) * bar, 0) : 0, at = e => live ? e.beat - t0 : (e.at - first.at) / 1000 / spb, far = Math.max(...l.map(e => at(e))), len = Math.max(Math.ceil((far + 0.1) / bar), 1) * bar, shift = open?.c?.tr || 0, tr = this.inst.tr || 0; let q;
    const notes = l.map(e => ({ raw: at(e), len: (e.off - e.at) / 1000 / spb, what: e.row !== undefined ? { row: e.row } : { n: e.n - shift - tr }, v: M.round(e.v) })), made = [], fill = (r, id) => { q = id; return notes.reduce((s, w) => { const [u, i] = this.lay(s, id, w); made.push({ i, raw: w.raw, len: w.len }); return u; }, r); };
    const ok = open ? app.edit('keep what was played', r => fill(r, open.q.id)) : this.fresh(live ? t0 : Math.max(app.spot ?? 0, 0), len, fill); if (!ok) return; for (const e of all) e.kept = true; this.turn = (this.turn || 0) + 1; this.last = { q, notes: made, turn: this.turn }; const c = app.index.clips.get(app.state.clip);
    app.say(open ? `${made.length} notes are in the open loop now` : `${made.length} note${made.length > 1 ? 's are' : ' is'} in the song now, at bar ${barBeat(c?.t ?? 0, app.project)}`, { label: 'Undo', now: true, run: () => app.undo() }); this.tell();
  }
}
