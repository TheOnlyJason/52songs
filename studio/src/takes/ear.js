import { bring } from '../arrive.js';
import * as M from '../model.js';
import { stretch } from './compare.js';
import { hunks, redone, tracksOf } from './pieces.js';

// what one does oneself, or what has just been measured, is not checked behind one's back
const OWN = new Set(['two', 'doctor', 'mixer', 'tune', 'record', 'sing']), REST = 300, PATIENCE = 15000, SOON = 6000, SMALL = 3.05;   // ms, ms, ms, dB
// listening takes nearly 1 GB for a moment, twice what playing does; a phone closes a page over that, with the work in it
export const small = () => matchMedia('(pointer: coarse) and (hover: none)').matches;

/** the song that repair j was made on */
export const under = (t, k, j) => j ? t.ears[k].steps[j - 1] : t.came[k + 1];
/** a song made of version k, with the repairs that are on */
export function repaired(t, k, p) { const c = t.ears?.[k]; if (c) c.steps.forEach((s, j) => { if (!c.off.has(j)) p = p === under(t, k, j) ? s : redone(p, under(t, k, j), s).project; }); return p; }

const print = x => JSON.stringify(x ?? null), TONE = ['low', 'a', 'b', 'high'];
/** src/audition promises this already; a second lock costs little, and one wrong turn here breaks the comparison */
function modest(a, b, touched) {
  const l = hunks(a, b), x = M.index(a).tracks, own = t => touched.has(t.id) && x.has(t.id) && print(t.duck) === print(x.get(t.id).duck) && TONE.every(k => print(t.strip?.[k]) === print(x.get(t.id).strip?.[k])) && Math.abs(20 * Math.log10((t.vol ?? 1) / (x.get(t.id).vol ?? 1))) <= SMALL;
  return l.length > 0 && l.every(h => tracksOf(h).length && tracksOf(h).every(id => touched.has(id))) && b.tracks.every(t => t === x.get(t.id) || print(t) === print(x.get(t.id)) || own(t));
}
/** Whoever compares two versions must find them again as they were. So by itself the page puts right only small things, in the instruments the change has touched; the rest is one question. */
export function parted(before, made, r) {
  if (!r) return { small: [], offer: null, late: null }; const touched = new Set(hunks(before, made).flatMap(tracksOf)), small = [], asked = o => o && { text: o.text, title: o.label || o.text, why: o.done?.map(d => d.for).join('; ') || '', from: M.prepare(o.from), project: M.prepare(o.project) }; let p = made, prev = made;
  r.steps.forEach((q, j) => { if (modest(prev, q, touched)) { p = redone(p, prev, q).project; small.push({ project: p, title: r.done[j].title, why: r.done[j].for || '', nth: j }); } prev = q; });
  return { small, offer: asked(r.offer), late: asked(r.late) };
}
/** The page's ear (src/audition) behind every change. The change plays at once, as the tool made it */
export class Ear {
  constructor(app, takes) { this.app = app; this.takes = takes; this.job = this.offer = null; }
  get busy() { return Boolean(this.job); }
  /** an edit, Keep, Undo: nothing comes any more, and what was offered goes */
  end() { this.stop(); this.dismiss(); }
  stop() { const j = this.job; if (!j) return; this.job = null; clearTimeout(j.wait); clearTimeout(j.late); j.quit.abort(); this.takes.tell(); }
  /** version k of the open change, unless it was heard already */
  listen(k) {
    const { app, takes } = this, t = takes.open; if (k < 0) return; if (this.job?.t === t && this.job.k === k) return; this.stop(); if (!t || small() || t.deaf || (t.tool === 'chat' && !t.wish) || t.of || OWN.has(t.tool) || t.versions[k].mix || t.ears?.[k] || !app.brain?.audition || t.lines[k + 1].project !== t.came[k + 1] && !M.same(t.lines[k + 1].project, t.came[k + 1])) return;
    const j = this.job = { t, k, quit: new AbortController() }, end = () => { clearTimeout(j.late); if (this.job === j) { this.job = null; takes.tell(); } };
    takes.tell(); j.wait = setTimeout(() => { j.late = setTimeout(() => j.quit.abort(), PATIENCE); app.brain.audition(t.came[0], t.came[k + 1], { ...(t.wish ? { wish: t.wish } : {}), ...(t.tool === 'chat' ? { answered: true } : {}), ...(this.ops?.[k] ? { ops: this.ops[k] } : {}), signal: j.quit.signal }).then(r => { if (this.job === j) this.found(j, r); }, () => { /* too slow, cancelled, or a browser that cannot: then the change stays as the tool made it */ }).finally(end); }, REST);
  }
  found({ t, k }, r) {
    const { app, takes } = this, made = t.came[k + 1], here = t.shown === k, now = here ? app.model.project : t.lines[k + 1].project; if (takes.open !== t || app.readOnly || !M.same(now, made)) return;
    const all = parted(t.came[0], made, r), free = !t.pressed && !app.engaged && performance.now() - t.born < SOON, l = free ? all.small : []; (t.ears ||= t.versions.map(() => null))[k] = { steps: l.map(x => x.project), done: l.map(x => x.title), why: l.map(x => x.why), off: new Set() };
    const base = l.at(-1)?.project || made, late = !free && Boolean(all.late), o = late ? all.late : all.offer; if (r) t.ears[k].heard = { done: r.done.filter((_, j) => late || l.some(x => x.nth === j)).map(({ title, for: why }) => ({ title, for: why })), offer: o && !late ? { text: o.text } : null, left: r.left.map(({ text }) => ({ text })), where: r.where, silent: r.silent, late, own: l.length };
    if (o && !M.same(o.project, o.from)) { this.offer = { t, k, ...o }; t.ears[k].offer = { text: o.text, label: o.title, taken: false }; } if (l.length) { this.put(t, k, now, base); app.announce(`Put right: ${l.map(x => x.title).join('. ')}`); } else { takes.save(); takes.tell(); } if (this.offer) app.announce(this.offer.text);
  }
  /** the question that stands in the bar: only while its change is open and that idea is on the screen */
  get asks() { const o = this.offer, t = this.takes.open; return o && t === o.t && (t.shown === o.k || t.shown < 0 && t.last === o.k) && !this.app.readOnly ? o : null; }
  /** as it is and with the offer in turn, while the song on the screen stays */
  both() { const o = this.asks, { compare } = this.takes; if (!o) return; if (compare.on && compare.on.t === o.pair) return compare.toggle(o.pair); if (compare.on) compare.stop(); const now = this.app.model.project; if (this.takes.open.shown < 0) this.takes.show(o.k); const songs = [this.app.model.project, redone(this.app.model.project, o.from, o.project).project], h = hunks(...songs).find(x => x.from !== undefined); o.pair = { songs, spans: stretch(o.t.came[0], songs[0]).slice(1).flatMap(x => [x, x]), names: ['as it is', 'with it'], versions: [{}], title: h?.text || '' }; compare.start(o.pair); }
  accept() {
    const o = this.asks, { app, takes } = this; if (!o) return; if (takes.open.shown < 0) takes.show(o.k); takes.compare.stop(); this.offer = null; const { t, k } = o, was = app.model.project, next = redone(was, o.from, o.project).project, c = t.ears[k]; if (next === was) return takes.tell();
    takes.note(was, t, k); c.steps.push(o.project); c.done.push(o.title); c.why.push(o.why); if (c.offer) c.offer.taken = true; this.put(t, k, was, next); const j = c.steps.length - 1; this.said = { t, k, j, now: next }; app.say('Done', { label: 'Undo', now: true, run: takes.directions.stay(() => { if (takes.open === t && !c.off.has(j)) this.turn(j); }) }, 6000);
  }
  /** Undo and Redo right behind Yes mean the Yes, not the whole change it belongs to: what it was called, or null */
  taken(back) { const s = this.said, { app, takes } = this; if (!s || takes.open !== s.t || s.t.shown !== s.k || app.model.project !== s.now || s.t.ears[s.k].off.has(s.j) === back) return null; this.turn(s.j); s.now = app.model.project; return s.t.ears[s.k].done[s.j]; }
  dismiss() { if (!this.offer) return; if (this.takes.compare.on && this.takes.compare.on.t === this.offer.pair) this.takes.compare.stop(); this.offer = null; this.takes.tell(); }
  put(t, k, was, next) {
    const { app, takes } = this, m = app.model; takes.note(next, t, k); if (t.shown !== k) { t.lines[k + 1] = { ...t.lines[k + 1], project: next }; takes.save(); return takes.tell(); }
    takes.hold = true; try { m.swap({ ...m.line, project: next, future: [] }); } finally { takes.hold = false; } takes.mind(); takes.save(); takes.tell(); takes.along(was, next, 0);
  }
  /** for Claude: what the page put right after a change, what it only asked, and what became of both */
  async report(t, k = t.last) { const c = t.ears?.[k], h = c?.heard; if (!h?.where) return ''; const { report } = await bring('audition/index.js'); return report(h, { off: new Set([...c.off].filter(j => j < h.own)), taken: Boolean(c.offer?.taken) && !c.off.has(h.own), late: h.late }); }
  hear(j) { const { app, takes } = this, t = takes.open, k = t?.last, c = t?.ears?.[k]; if (!c) return; if (t.shown < 0) takes.show(k); if (app.state.mode !== 'song') app.set({ mode: 'song' }); const h = hunks(under(t, k, j), c.steps[j])[0], p = app.project, at = h ? h.from ?? takes.spotOf(h, p) : 0; app.views.song?.reveal(at, Math.min(at + p.bar * 4, p.length)); app.player.play(at).catch(() => {}); }
  /** one repair on or off */
  turn(j) {
    const { app, takes } = this, t = takes.open; if (!t) return; if (app.readOnly) app.set({ side: 'mine' }); if (t.shown < 0) takes.show(t.last); const k = t.shown, c = t.ears?.[k]; if (!c) return; const on = c.off.has(j), was = app.model.project, [a, b] = [under(t, k, j), c.steps[j]], next = redone(was, on ? a : b, on ? b : a).project;
    if (next === was) return app.say('You have changed this yourself since. It stays as you made it.'); takes.note(was, t, k); c.off = new Set(c.off); if (on) c.off.delete(j); else c.off.add(j); this.put(t, k, was, next); app.announce(`${c.done[j]}: ${on ? 'on' : 'off'}`);
  }
}
