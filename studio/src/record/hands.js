import { far } from '../far.js';
import * as M from '../model.js';
import { straight, swung } from '../rack/steps.js';
import { barBeat } from '../theory.js';
import { Metro } from './metro.js';
import { settings } from './mic.js';

const wait = ms => new Promise(r => setTimeout(r, ms)), KEEP = 120000, PAUSE = 4000;   // ms
/** `strength` 0..1 of the way to the grid (beats) */
export function pulled(p, t, grid, strength) { if (!grid || !strength) return M.round(t); const to = swung(p, Math.round(straight(p, t) / grid) * grid); return M.round(t + (to - t) * strength); }

export class Hands {
  constructor(app) {
    Object.assign(this, { app, metro: new Metro(app), phase: 'idle', subs: new Set(), down: new Map(), past: [], opts: { octave: 0, loud: 0.9, grid: 0.25, pull: 0.75, count: 1, click: true, bars: 2, ...settings.get().keys } });
    app.player.on(w => { if (!/count|on/.test(this.phase)) return; if (w === 'gap') { this.why = ' The sound stopped for a moment, so it ends there.'; app.player.pause(); } else if (w === 'jump') app.player.pause(); else if (w === 'stop') this.finish(); }); app.on(w => { if (w.has('week') || w.has('side')) { this.release(); this.last = null; if (w.has('week')) { this.past = []; this.waits = []; this.track = null; } this.stop(); } else if (/count|on/.test(this.phase) && this.where !== this.place) app.player.pause(); else if (w.has('project')) this.refit(); });
    app.player.on(w => { if (w === 'fresh') for (const e of this.down.values()) if (e.row === undefined && e.h) { app.player.let(e.h); e.h = e.sound(); } });   // every start of the song takes the instruments of before away, and a held note with them
    app.model.on(({ kind, label }) => { if (kind === 'undo' && /^(play in|hum|keep what was played|new loop)$/.test(label)) this.last = null; });
  }
  on(fn) { this.subs.add(fn); } tell() { for (const fn of this.subs) fn(); }
  set(patch) { Object.assign(this.opts, patch); settings.set({ keys: this.opts }); this.tell(); }
  get inst() { const { app } = this, x = app.index; if (!app.project) return null; const open = x.tracks.get(x.pats.get(app.state.pattern)?.track); return x.tracks.get(this.track) || (open?.kind !== 'audio' && open) || app.project.tracks.find(t => t.kind !== 'audio'); }
  choose(id) { this.release(); this.track = id; this.tell(); }
  get loop() { const { app } = this, q = app.index?.pats.get(app.state.pattern), t = this.inst; if (!q || q.track !== t?.id) return null; const c = app.index.clips.get(app.state.clip); return { q, c: c?.p === q.id ? c : app.index.uses.get(q.id)?.[0] || null }; }

  get place() { const { mode, loop, looping, pattern, clip } = this.app.state, x = this.app.index; return JSON.stringify([mode, loop, looping, pattern, clip, x?.pats.has(pattern), x?.clips.has(clip)]); }

  press(key, what, v = this.opts.loud, at = performance.now()) {
    if (this.down.has(key)) this.lift(key); const { app } = this, t = this.inst; if (!t || app.project.tracks.length === 0) return; const l = this.loop; if (app.player.status === 'ready' && app.player.hint === 'interactive') far(app.player.latency, app.say); const clip = l?.c || app.project.clips.find(c => app.index.pats.get(c.p).track === t.id) || null, shift = (clip?.tr || 0) + (t.tr || 0);
    const k = `${t.id} ${l?.q.id} ${what.row ?? ''} ${what.n ?? ''} ${shift}`; if (this.sure !== app.project) { this.sure = app.project; this.likes = new Map(); } let like = this.likes.get(k);
    if (!like) { const near = app.project.patterns.filter(q => q.track === t.id && q.notes.length), id = l?.q.id ?? (clip ? clip.p : near[0]?.id); if (id) { const [r, i] = M.addNote(app.project, id, { t: 0, ...(what.row !== undefined ? { row: what.row } : { n: what.n - shift }) }); like = M.index(r).pats.get(id).notes.find(n => n.i === i); } else like = { n: what.n === undefined ? 60 : what.n - shift, l: 1, x: Math.max(t.voices.findIndex(o => (o.row ?? 0) === (what.row ?? 0)), 0) }; this.likes.set(k, like); }
    const { i: _, ...note } = like, sound = () => app.player.press(clip ? { ...clip, t: 0, off: 0 } : null, { ...note, t: 0, v }, t.id), h = sound(), e = { key, track: t.id, ...what, v, at, h, sound, ...this.when(at) }; this.down.set(key, e); this.past.push(e); this.past = this.past.filter(o => at - o.at < KEEP); this.tell();
  }
  lift(key, at = performance.now()) { const e = this.down.get(key); if (!e) return; this.down.delete(key); this.app.player.let(e.h); e.h = e.sound = null; e.off = Math.max(at, e.at + 30); if (e.take) this.write(e); this.tell(); }
  get home() { const { app } = this, pl = app.player, c = pl.pattern && (app.index.clips.get(app.state.clip) || app.index.uses.get(pl.pattern)?.[0]); return c ? c.t - (c.off || 0) : 0; }
  release() { for (const k of [...this.down.keys()]) this.lift(k); }
  when(at) {
    const pl = this.app.player; if (!pl.playing || !pl.runs.length || !pl.engine) return {}; const t = pl.engine.now() - pl.latency - (performance.now() - at) / 1000; let r = pl.runs[0]; for (const x of pl.runs) if (x.t0 <= t) r = x; const beat = r.from + (t - r.t0) / r.spb; return { beat, alone: Boolean(pl.pattern), home: this.home, spb: r.spb, ...(this.phase === 'on' || (this.phase === 'count' && beat > r.from - 0.4) ? { take: this.turn } : {}) };
  }

  /** the loop that the next notes go into, made if there is none, and its stretch of the song on repeat */
  ground(label) {
    const { app } = this; this.turn = (this.turn || 0) + 1; const { loop, looping } = app.state, whole = loop?.[0] === 0 && Math.abs(loop[1] - app.length) < 0.01; let l = this.loop, made = false; if (!l?.c) { if (!this.fresh(Math.max(app.spot ?? 0, 0), 0, null, label)) return null; made = true; l = this.loop; } const alone = app.state.mode === 'loop', part = this.part(l, alone);
    this.before = alone ? null : { week: app.state.week, loop, looping, whole }; this.last = null; this.waits = []; if (!alone) app.set({ loop: [l.c.t, l.c.t + part[1] - part[0]], looping: true }); this.where = this.place; return this.goal = { q: l.q.id, c: l.c.id, alone, part, made, t: l.c.t, week: app.state.week, n: 0 };
  }
  /** an empty loop that was made for notes that never came goes again */
  clear() {
    const { app: { model, state }, goal } = this; if (!goal?.made || goal.week !== state.week || M.index(model.project).pats.get(goal.q)?.notes.length !== 0) return; goal.made = false;
    if (model.last?.merge === `hands${this.turn}`) model.undo(); else model.edit('remove an empty loop', p => ({ ...p, clips: p.clips.filter(c => c.p !== goal.q), patterns: p.patterns.filter(q => q.id !== goal.q) }));
  }
  /** the song's own repeat again, and no empty loop left. Another song never gets the repeat of this one; a song that goes round as a whole does so with what was added at its end */
  restore() { const { app, before } = this; this.before = null; this.clear(); if (!before || before.week !== app.state.week) return; const grown = before.whole && app.length > before.loop[1]; if (grown) this.grown = { week: before.week, ends: [before.loop[1], app.length] }; app.set({ loop: grown ? [0, app.length, before.loop[2]] : before.loop, looping: before.looping }); }
  /** Undo and Redo of what made the song longer: a repeat of the whole song stays one */
  refit() { const { app, grown } = this, { loop, week } = app.state; if (grown?.week === week && loop?.[0] === 0 && loop[1] !== app.length && grown.ends.includes(loop[1]) && grown.ends.includes(app.length)) app.set({ loop: [0, app.length, loop[2]] }); }
  async start() {
    const { app } = this, pl = app.player, t = this.inst; if (this.phase !== 'idle' || !t) return; if (app.record.hum.on || app.record.rec.phase !== 'idle') return app.say('The microphone is in use: stop that first'); if (app.readOnly) return app.edit(); this.phase = 'wait'; this.no = false; this.why = ''; this.tell();
    try {
      if (pl.playing) { pl.pause(); await wait(120); } await this.metro.ready(); if (this.no || !this.ground('play in')) return this.idle(); const p = app.project, spb = 60 / p.bpm, count = this.opts.count * p.bar;
      const first = await pl.play(pl.region[0], { wait: count * spb }); if (!first) throw new Error('another start'); if (this.no) { pl.pause(); this.restore(); return this.idle(); } this.metro.sent = -Infinity; this.metro.count(count, first.t0, spb); this.t0 = first.t0; this.beats = count; this.spb = spb;
      this.phase = count ? 'count' : 'on'; this.timer = setInterval(() => { if (this.phase === 'count' && pl.engine.now() - pl.latency >= this.t0) { this.phase = 'on'; this.tell(); } this.metro.beat(this.opts.click); this.put(); }, 40); this.tell();
    } catch (e) { console.error(e); this.restore(); this.idle(); app.say('It could not start. Try it once more.'); }
  }
  get left() { const pl = this.app.player; return this.phase === 'count' ? Math.min(Math.max(Math.ceil((this.t0 - pl.engine.now() + pl.latency) / this.spb), 1), this.beats) : 0; }
  idle() { this.phase = 'idle'; this.tell(); }
  stop() { if (this.phase === 'wait') this.no = true; else if (/count|on/.test(this.phase)) this.app.player.pause(); }
  /** the stretch of the loop that is heard again and again, in beats of the loop */
  part({ q, c }, alone) { if (alone) return [0, q.len]; const a = (c.off || 0) % q.len; return [a, a + Math.min(c.len, q.len - a)]; }
  finish() {
    clearInterval(this.timer); const { app, goal } = this; this.release(); this.phase = 'idle'; try { this.put(true); } finally { this.restore(); this.tell(); }
    const rest = this.idea.length && goal.lost; if (goal.n || !rest) app.say(`${goal.n ? `${goal.n} note${goal.n > 1 ? 's' : ''} recorded` : 'Nothing was played'}${this.why && `.${this.why}`}`, goal.n ? { label: 'Undo', now: true, run: () => app.undo() } : undefined, this.why ? 9000 : undefined); else setTimeout(() => app.say('The loop is not there any more, but what you played is not lost', { label: 'Keep it', run: () => this.keepIdea() }, 12000), 60);   // after the words of the undo that took it away
  }
  /** the note waits until its place has gone by, or it would sound twice in this round */
  write(e) {
    const { app, goal } = this, c = app.index.clips.get(goal.c), p = app.project; if (!c || !app.index.pats.has(goal.q)) return this.spare(e); const { grid, pull } = this.opts, shift = (c.tr || 0) + (M.trackOf(p, c.id).tr || 0), len = (e.off - e.at) / 1000 / e.spb, raw = goal.alone ? e.beat : e.beat - c.t + goal.part[0];
    this.waits.push({ e, raw, len, part: goal.part, what: e.row !== undefined ? { row: e.row } : { n: e.n - shift }, v: M.round(e.v), clear: e.at + (Math.max(len, pulled(p, raw, grid, pull) - raw + 0.1) + 0.2) * e.spb * 1000 });
  }
  /** not written: "Keep what I just played" can still have it */
  spare(e) { delete e.take; this.goal.lost = true; }
  put(all) {
    const now = performance.now(), ready = (this.waits || []).filter(w => all || w.clear < now); if (!ready.length) return; this.waits = this.waits.filter(w => !ready.includes(w)); if (this.enter(ready)) this.mark(ready.map(w => w.e), this.last); else ready.forEach(w => this.spare(w.e));
  }
  enter(ready, label = 'play in') {
    const { app, goal } = this; if (!app.index?.pats.has(goal.q) || app.readOnly) return false; const last = this.last ||= { q: goal.q, notes: [], turn: this.turn }, was = last.notes; let made = was;
    if (!app.edit(label, p => ready.reduce((r, w) => { let o; [r, o] = this.lay(r, goal.q, w, made); made = [...made, o]; return r; }, p), { merge: `hands${this.turn}`, long: true })) return false; goal.n += ready.length; last.notes = made; return true;
  }
  /** kept as long as the loop still has something of it: undo makes it free again */
  mark(played, last) { for (const e of played) { delete e.take; e.kept = last; } }
  isKept(e) { const q = e.kept && this.app.index.pats.get(e.kept.q); return Boolean(q && q.notes.some(n => e.kept.notes.some(o => o.i === n.i))); }
  /** The same pitch at the same moment takes the place of what was there. `mine`: played in the same go; those are compared as they were played, not as they lie on the grid */
  lay(p, id, { raw, len, what, v, part, once }, mine = []) {
    const q = M.index(p).pats.get(id), track = M.index(p).tracks.get(q.track), by = new Map(mine.map(o => [o.i, o])), t = this.fit(p, q, { raw, part, once }), l = M.round(Math.min(Math.max(len, 0.1), q.len - t));
    const twin = q.notes.filter(n => (what.row !== undefined ? M.rowOf(track, n) === what.row : Math.abs(n.n - what.n) < 0.01) && Math.abs(by.has(n.i) ? by.get(n.i).raw - raw : n.t - t) < 0.06), [r, i] = M.addNote(p, id, { t, v, ...what, ...(what.row === undefined ? { l } : {}) }), o = { i, raw, len, part, once, pitch: what.row ?? what.n };
    return [this.settle(twin.length ? M.removeNotes(r, id, twin.map(n => n.i)) : r, id, [...mine, o]), o];
  }
  /** Notes played one after the other never become one because the grid is coarse: the nearest gets the place, the others stay where they were played, and another grid can still tell them apart */
  settle(p, id, mine) {
    const q = M.index(p).pats.get(id), by = new Map(mine.map(o => [o.i, o])), taken = [], to = new Map(), list = q.notes.filter(n => by.has(n.i)).map(n => { const o = by.get(n.i), t = this.fit(p, q, o); return { i: n.i, o, t, far: Math.abs(t - o.raw) }; }).sort((a, b) => a.far - b.far);
    for (const { i, o, t } of list) { const at = taken.some(([x, pitch]) => pitch === o.pitch && Math.abs(x - t) < 0.03) ? this.fit(p, q, o, 0) : t; taken.push([at, o.pitch]); to.set(i, at); }
    const notes = q.notes.map(n => { const t = to.get(n.i); return t === undefined || Math.abs(t - n.t) < 1e-4 ? n : { ...n, t, l: M.round(Math.min(n.l, q.len - t)) }; }); return notes.some((n, i) => n !== q.notes[i]) ? M.setNotes(p, id, notes) : p;
  }
  /** once: a tune heard one time. Its last note must not become its first, as it does for one who plays round after round */
  fit(p, q, { raw, part, once }, pull = this.opts.pull) { const [a, b] = part || [0, q.len]; let t = pulled(p, raw, this.opts.grid, pull); if (once && t >= b - 0.02) t = Math.min(raw, b - 0.05); return M.round(Math.min(Math.max(t >= b - 0.02 ? part ? a + Math.max(t - b, 0) : b - 0.05 : t, a), b - 0.05)); }
  regrid(patch) { this.set(patch); const { app, last } = this; if (last && app.index?.pats.has(last.q) && !app.readOnly) app.edit('straighten timing', p => this.settle(p, last.q, last.notes), { merge: `regrid${last.turn}` }); }
  fresh(t, beats, fill, label = 'new loop') { const { app } = this, b = app.project.bar, at = Math.floor(t / b + 1e-6) * b, len = beats || this.opts.bars * b; let id; const ok = app.edit(label, p => { const [r, q] = M.addPattern(p, this.inst.id, len), [s, c] = M.addClip(r, q, at); id = c; return fill ? fill(s, q) : s; }, { merge: fill ? undefined : `hands${this.turn}` }); if (!ok) return null; app.select([id], id); return id; }

  get idea() { const l = this.past.filter(e => e.off), z = l.at(-1), free = e => !e.take && !this.isKept(e); if (!z || !free(z)) return []; const out = [z]; for (let i = l.length - 2; i >= 0; i--) { const e = l[i]; if (!free(e) || e.kept !== z.kept || e.track !== z.track || out[0].at - e.off > PAUSE || (e.beat === undefined) !== (z.beat === undefined) || e.alone !== z.alone) break; out.unshift(e); } return out; }
  keepIdea() {
    const { app } = this; let l = this.idea; if (!l.length) return app.say('Play something first'); if (app.readOnly) return app.edit(); const p = app.project, { bar } = p, z = l.at(-1), live = z.beat !== undefined; this.track = z.track;
    if (live) { const rounds = [[]]; l.forEach((e, i) => { if (i && e.beat < l[i - 1].beat - 0.1) rounds.push([]); rounds.at(-1).push(e); }); const [last, before = []] = rounds.slice(-2).reverse(); l = [...last, ...before.filter(e => e.beat > last.at(-1).beat + 0.1)].sort((a, b) => a.beat - b.beat); }   // all rounds on top of each other would be a mess
    const { grid, pull } = this.opts, spb = live ? z.spb : 60 / p.bpm, first = l[0], open = z.alone ? this.loop : null, pos = e => e.beat + (e.alone && !open ? e.home : 0), t0 = open || !live ? 0 : Math.max(Math.floor((pos(first) + 0.3) / bar) * bar, 0), at = e => live ? pos(e) - t0 : (e.at - first.at) / 1000 / spb, far = Math.max(...l.map(e => pulled(p, at(e), grid, pull))), len = Math.max(Math.ceil((far + 0.1) / bar), 1) * bar, shift = (open?.c?.tr || 0) + (this.inst.tr || 0), last = { q: null, notes: [], turn: this.turn = (this.turn || 0) + 1 };
    const fill = (r, id) => { last.q = id; last.notes = []; for (const e of l) { let o; [r, o] = this.lay(r, id, { raw: at(e), len: (e.off - e.at) / 1000 / spb, what: e.row !== undefined ? { row: e.row } : { n: e.n - shift }, v: M.round(e.v), part: open && [0, open.q.len] }, last.notes); last.notes.push(o); } return r; };
    if (!(open ? app.edit('keep what was played', r => fill(r, open.q.id)) : this.fresh(live ? t0 : Math.max(app.spot ?? 0, 0), len, fill))) return; this.mark(l, last); this.last = last; const c = app.index.clips.get(app.state.clip), n = l.length;
    app.say(open ? `${n} note${n > 1 ? 's are' : ' is'} in the open loop now` : `${n} note${n > 1 ? 's are' : ' is'} in the song now, at bar ${barBeat(c?.t ?? 0, app.project)}`, { label: 'Undo', now: true, run: () => app.undo() }); this.tell();
  }
}
