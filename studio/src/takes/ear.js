import * as M from '../model.js';
import { hunks, redone } from './pieces.js';

// what one does oneself, or what has just been measured, is not checked behind one's back
const OWN = new Set(['two', 'doctor', 'mixer', 'tune', 'record', 'sing']), REST = 700, PATIENCE = 15000;
// listening takes nearly 1 GB for a moment, twice what playing does; a phone closes a page over that, with the work in it
const small = () => matchMedia('(pointer: coarse) and (hover: none)').matches;

/** the song that repair j was made on */
export const under = (t, k, j) => j ? t.ears[k].steps[j - 1] : t.came[k + 1];
/** a song made of version k, with the repairs that are on */
export function repaired(t, k, p) { const c = t.ears?.[k]; if (c) c.steps.forEach((s, j) => { if (!c.off.has(j)) p = p === under(t, k, j) ? s : redone(p, under(t, k, j), s).project; }); return p; }

/** The page's ear (src/audition) behind every change: it plays at once, and what the ear puts right comes after, as switches of their own */
export class Ear {
  constructor(app, takes) { this.app = app; this.takes = takes; this.job = null; }
  get busy() { return Boolean(this.job); }
  stop() { const j = this.job; if (!j) return; this.job = null; clearTimeout(j.wait); clearTimeout(j.late); j.quit.abort(); this.takes.tell(); }
  /** version k of the open change, unless it was heard already */
  listen(k) {
    const { app, takes } = this, t = takes.open; if (k < 0) return; this.stop(); if (!t || small() || t.deaf || (t.tool === 'chat' && !t.wish) || t.of || OWN.has(t.tool) || t.versions[k].mix || t.ears?.[k] || !app.brain?.audition || t.lines[k + 1].project !== t.came[k + 1] && !M.same(t.lines[k + 1].project, t.came[k + 1])) return;
    const j = this.job = { t, k, quit: new AbortController() }, end = () => { clearTimeout(j.late); if (this.job === j) { this.job = null; takes.tell(); } };
    takes.tell(); j.wait = setTimeout(() => { j.late = setTimeout(() => j.quit.abort(), PATIENCE); app.brain.audition(t.came[0], t.came[k + 1], { ...(t.wish ? { wish: t.wish } : {}), ...(this.ops?.[k] ? { ops: this.ops[k] } : {}), signal: j.quit.signal }).then(r => { if (this.job === j) this.found(j, r); }, () => { /* too slow, cancelled, or a browser that cannot: then the change stays as the tool made it */ }).finally(end); }, REST);
  }
  found({ t, k }, r) {
    const { app, takes } = this, m = app.model, here = t.shown === k, now = here ? m.project : t.lines[k + 1].project; if (takes.open !== t || app.readOnly || !M.same(now, t.came[k + 1])) return;
    (t.ears ||= t.versions.map(() => null))[k] = { steps: (r?.steps || []).map(p => M.prepare(p)), done: (r?.done || []).map(d => d.title), why: (r?.done || []).map(d => d.for || ''), off: new Set(), left: (r?.left || []).map(x => x.text) }; const c = t.ears[k]; if (!c.steps.length) return takes.save();
    this.put(t, k, now, c.steps.at(-1)); app.announce(`Checked. ${c.done.join('. ')}`);
  }
  put(t, k, was, next) {
    const { app, takes } = this, m = app.model; takes.note(next, t, k); if (t.shown !== k) { t.lines[k + 1] = { ...t.lines[k + 1], project: next }; takes.save(); return takes.tell(); }
    takes.hold = true; try { m.swap({ ...m.line, project: next, future: [] }); } finally { takes.hold = false; } takes.mind(); takes.save(); takes.tell(); takes.along(was, next, 0);
  }
  hear(j) { const { app, takes } = this, t = takes.open, k = t?.last, c = t?.ears?.[k]; if (!c) return; if (t.shown < 0) takes.show(k); if (app.state.mode !== 'song') app.set({ mode: 'song' }); const h = hunks(under(t, k, j), c.steps[j])[0], p = app.project, at = h ? h.from ?? takes.spotOf(h, p) : 0; app.views.song?.reveal(at, Math.min(at + p.bar * 4, p.length)); app.player.play(at).catch(() => {}); }
  /** one repair on or off */
  turn(j) {
    const { app, takes } = this, t = takes.open; if (!t) return; if (app.readOnly) app.set({ side: 'mine' }); if (t.shown < 0) takes.show(t.last); const k = t.shown, c = t.ears?.[k]; if (!c) return; const on = c.off.has(j), was = app.model.project, [a, b] = [under(t, k, j), c.steps[j]], next = redone(was, on ? a : b, on ? b : a).project;
    if (next === was) return app.say('You have changed this yourself since. It stays as you made it.'); takes.note(was, t, k); c.off = new Set(c.off); if (on) c.off.delete(j); else c.off.add(j); this.put(t, k, was, next); app.announce(`${c.done[j]}: ${on ? 'on' : 'off'}`);
  }
}
