// Ghostwriter: while a loop is being written, the next bars stand there as ghost notes. Tab keeps them, Shift+Tab one bar, Esc shows another idea or none.
// What comes next is worked out in suggest.js; this file shows it, plays it and puts it into the loop.
import { barOf, noteName } from '../theory.js';
import { FONT, box, coarse, mix } from '../view.js';
import { announce, icon, under } from '../ui.js';
import { AskError, ask, claude } from '../ask.js';
import { Misfit, answered, question } from './claude.js';
import { finished, tidied } from './finish.js';
import { density, first, remember, store } from './habit.js';
import { keep, place, suggest } from './suggest.js';

const ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 7h6v4H3zM9 13h5v4H9z" fill="currentColor"/><path d="M15 6h6v4h-6zM17 14h4v4h-4z" stroke-dasharray="2.4 2"/></svg>';
const MOST = 16, LOOKS = 3, KEEP = '52songs-studio/ghost', many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`, plain = q => JSON.stringify([q.len, q.notes.map(n => [n.t, n.n, n.l, n.v ?? 1, n.x || 0])]);

export class Ghost {
  constructor(app) {
    this.app = app; this.view = app.views.notes; this.idea = null; this.looks = new WeakMap(); this.asked = null; this.heard = null; this.on = true; this.learned = store.get(); this.able = false; this.wait = null; claude().then(c => { this.able = Boolean(c); }); try { this.on = localStorage.getItem(KEEP) !== 'off'; } catch { /* fine */ }
    this.layer = { paint: g => this.paint(g), front: g => this.front(g), beats: v => this.idea ? Math.max(this.idea.at + this.idea.len - v.open.q.len, 0) + app.project.bar * 0.25 : 0, room: v => this.behind(v.open) }; this.view.layers.push(this.layer);
    this.button(); this.bar(); app.keys.push(e => this.key(e)); app.adds.notes.push(() => app.readOnly ? [] : this.entries().filter(e => e !== '-'));
    app.on(what => { if (['project', 'pattern', 'clip', 'desk', 'side', 'week', 'mode', 'loop', 'looping'].some(k => what.has(k))) this.changed(what); }); app.player.on(what => { if (what === 'stop' && this.heard) this.unhear(); if (what === 'status') this.dress(); }); this.view.scroll.addEventListener('scroll', () => this.dress(), { passive: true }); new ResizeObserver(() => this.dress()).observe(this.view.host); this.changed(new Set(['pattern']));
  }
  /** the open loop as suggest() wants it, or null where nothing can be written */
  get spot() { const { app } = this, s = app.state; if (!app.project || app.readOnly || !s.pattern || s.desk !== 'notes') return null; const q = app.index.pats.get(s.pattern), t = q && app.index.tracks.get(q.track); return q && t.kind !== 'audio' && t.role !== 'fx' ? { q, pattern: q.id, clip: s.clip } : null; }
  /** a loop that is part of the finished song stays as it is until the person changes it: ideas there only when they ask */
  mine(q) { const { app } = this; if (/^o/.test(app.project.week)) return true; const was = app.first.pats.get(q.id) || app.first.pats.get(app.first.clips.get(app.state.clip)?.p); return !was || (was.notes !== q.notes && plain(was) !== plain(q)); }
  /** where ideas would stand now, or null */
  want() { const s = this.spot; if (!s) return null; const asked = this.asked === s.pattern; if (!asked && (!this.on || !this.mine(s.q))) return null; const w = place(this.app.project, s, asked); return w && (asked || (w.notes > 1 && w.used < MOST)) ? { ...s, ...w } : null; }
  /** beats behind the end of a loop that has just been opened, so that what will stand there is in sight */
  behind(o) { const s = this.spot; if (!o || !s || !this.on || !this.mine(s.q)) return 0; const w = this.want(); return w ? Math.max(w.at + w.len - o.q.len, 0) : o.q.notes.length < 2 && o.q.len <= this.app.project.bar * 2 ? o.q.len : 0; }

  // ---- finding ideas
  /** something is different: what was shown goes when it does not fit any more, new ideas come a moment later, never while something is being dragged */
  changed(what) {
    const { app } = this, s = this.spot; if (this.heard && (app.project !== this.heard.base || !s || s.pattern !== this.idea?.pattern || s.clip !== this.idea.clip || ['mode', 'loop', 'looping', 'side'].some(k => what.has(k)))) this.unhear(true); if (this.asked && this.asked !== app.state.pattern) this.asked = null;
    if (this.idea && (!s || this.idea.pattern !== s.pattern || this.idea.clip !== s.clip || this.idea.week !== app.state.week || s.q !== this.idea.q)) this.show(null); clearTimeout(this.soon); this.soon = setTimeout(() => this.now(), what.has('pattern') || what.has('week') ? 30 : 110);
  }
  /** what was looked at for these very notes: {n: number of the idea, left: how many may still be shown, rest: what is left of an idea of which a part was kept} */
  look(q) { if (!this.looks.has(q)) this.looks.set(q, { n: first(this.learned, this.kinds?.get(q.track)), seen: 1, away: false, rest: null }); return this.looks.get(q); }
  now() {
    clearTimeout(this.soon); if (this.view.drag) { this.soon = setTimeout(() => this.now(), 150); return; } const { app } = this, w = this.want(); if (!w) return this.show(null); const l = this.look(w.q); if (l.away) return this.show(null);
    if (l.rest && (Math.abs(l.rest.at - w.at) > 1e-3 || l.rest.bars > w.bars)) l.rest = null;   // the place for it has changed
    const x = l.rest || suggest(app.project, { pattern: w.pattern, clip: w.clip, bars: w.bars, idea: l.n }, { taste: this.taste() }); if (x) (this.kinds ||= new Map()).set(w.q.track, x.kind); this.show(x && { ...x, q: w.q, pattern: w.pattern, clip: w.clip, week: app.state.week, was: w.notes });
  }
  taste() { const t = k => { const v = this.app.brain?.taste?.(k); return typeof v === 'number' && Number.isFinite(v) ? v : undefined; }; return { density: t('ghost.density') ?? density(this.learned) }; }
  show(idea) { const was = this.idea; this.idea = idea; if (!was && !idea) return; this.view.measure(); this.dress(); if (this.heard && idea) this.replay(); if (idea) this.hint(); }
  /** once, what the light notes are; never in place of another message */
  hint() { try { if (this.told || !this.seen || document.querySelector('#say.on') || localStorage.getItem(`${KEEP}/seen`)) return; localStorage.setItem(`${KEEP}/seen`, '1'); } catch { /* fine */ } this.told = true; this.app.say(coarse() ? 'The light notes are an idea for the next bars. Keep puts them into your loop.' : 'The light notes are an idea for the next bars. Tab keeps them, Esc shows another.', null, 7000); }
  /** at least a part of the ghost notes is on the screen */
  get seen() { const { idea, view: v } = this; if (!idea || !v.W || !v.host.offsetParent || !v.open || v.x(idea.at) > v.W - 24 || v.x(idea.at + idea.len) < v.gutter + 12) return false; const o = v.open; return idea.notes.some(n => { const y = v.y(o.drums ? n.row : v.rowOf(o, n)); return y > v.top - v.rowH / 2 && y < v.H - v.bottom - v.rowH / 2; }); }

  // ---- what the person does
  /** put the ghost notes into the loop: all, or the first bars of them. One step to undo; the loop grows with them */
  keep(bars) {
    if (!this.idea || this.view.drag) return; if (this.soon) clearTimeout(this.soon); const { app, idea } = this, { project } = app, one = bars && bars < idea.bars, until = one ? idea.at + bars * project.bar : idea.at + idea.len, over = this.asked === idea.pattern, under_ = over ? new Set(project.clips.filter(c => c.p === idea.pattern).map(c => c.id)) : null; if (this.heard) this.unhear(true);
    const grows = until > idea.q.len + 1e-3; if (!app.edit(one ? `keep ${many(bars, 'bar')} of the idea` : 'keep the idea', p => keep(p, idea.pattern, idea, until, app.do.notes.before))) return; this.tell('kept', { bars: one ? bars : idea.bars }, idea); const q = app.index.pats.get(idea.pattern);
    if (one) { const l = this.look(q); l.n = idea.idea; l.rest = { ...idea, at: until, len: idea.at + idea.len - until, bars: idea.bars - bars, notes: idea.notes.filter(m => m.t >= until - 1e-3) }; if (!l.rest.notes.length) l.rest = null; }
    if (under_ && grows) app.do.blocks.landed([...under_]); this.asked = over && one ? idea.pattern : null; this.now(); this.reveal(until); announce(`${many(one ? bars : idea.bars, 'bar')} kept. The loop is ${many(+(q.len / project.bar).toFixed(2), 'bar')} long.${this.idea ? ' There is an idea for what comes next.' : ''}`);
  }
  /** another idea in the same place; after a few with Esc: none, until the loop changes */
  other(esc) { const { idea } = this; if (!idea) return; const l = this.look(idea.q); this.tell(esc ? 'skipped' : 'other'); if (esc && l.seen >= LOOKS) return this.skip(true); l.n = idea.idea + 1; l.seen++; l.rest = null; this.now(); if (this.idea && !this.seen) { this.upright(); this.dress(); } if (this.idea) announce(`Another idea: ${this.idea.title}`); }
  skip(told) { const { idea } = this; if (!idea) return; if (!told) this.tell('skipped'); const l = this.look(idea.q); l.away = true; this.asked = null; if (this.heard) this.unhear(true); this.show(null); announce('No idea here now'); }
  /** an idea now, also in a loop that is finished or empty, or where another block follows */
  ask() { const s = this.spot, { app } = this; if (!s) return app.say(app.state.pattern ? 'There is nothing to write in this loop' : 'Open a loop first'); this.asked = s.pattern; const l = this.look(s.q); if (l.away) Object.assign(l, { away: false, seen: 1, n: l.n + 1 }); this.now(); if (this.idea) this.reveal(this.idea.at); else app.say('No idea for this loop yet. Draw a few notes first.'); }
  /** one question to Claude, from a click only; what comes back stands there like every other idea, if the loop is still the same and the notes fit */
  async deeper() {
    const s = this.spot, { app } = this, w = s && place(app.project, s, true); if (!w || !w.notes) return app.say('Draw a few notes first, so that Claude has something to go on from'); const stop = this.wait = new AbortController(), where = { pattern: s.pattern, clip: s.clip, at: w.at, bars: w.bars }, p = app.project; app.say(`Claude thinks about the next ${many(w.bars, 'bar')}`, { label: 'Stop', run: () => stop.abort() }, 90000);
    try {
      const a = await ask(question(p, where), { json: true, signal: stop.signal }), now = this.spot; if (stop.signal.aborted) return; if (!now || now.pattern !== s.pattern || now.q !== s.q) return app.say('The loop changed while Claude was thinking. Ask again for the new one.'); const idea = answered(p, where, a); this.asked = s.pattern; Object.assign(this.look(s.q), { rest: { ...idea, idea: this.look(s.q).n }, away: false, seen: 1 }); this.now(); if (this.idea) { this.reveal(this.idea.at); app.say(`Claude's idea: ${idea.title}`); }
    } catch (e) { if (e.gone) this.able = false; if (e.stopped || stop.signal.aborted) app.say('Stopped'); else app.say(e instanceof AskError ? e.message : e instanceof Misfit ? 'What Claude wrote did not fit your loop. Ask again if you like.' : 'Claude did not answer properly. Try it again.'); if (!(e instanceof AskError || e instanceof Misfit)) console.warn(e); } finally { if (this.wait === stop) this.wait = null; }
  }
  /** a change to the whole loop goes through Take Diff, which shows it before and after; what may be covered by a longer loop is said as always */
  offer(s, title, versions, end) {
    const { app } = this, ids = app.project.clips.filter(c => c.p === s.pattern).map(c => c.id), was = s.q.len; if (this.heard) this.unhear(true); const take = app.takes?.propose({ tool: 'ghost', title, versions }); if (!take) return; const q = app.index.pats.get(s.pattern); if (q && q.len > was + 1e-3) app.do.blocks.landed(ids); this.now(); if (q && end && this.view.open?.q === q) this.reveal(Math.min(end, q.len));
  }
  /** a rough loop goes on to a proper ending, in the key and in time: three ways */
  finish() {
    const s = this.spot, { app } = this; if (!s) return; const all = [0, 1, 2].map(way => finished(app.project, s, way, { taste: this.taste() })), l = all.filter((r, i) => r && all.findIndex(o => o && plain(o.project.patterns.find(q => q.id === s.pattern)) === plain(r.project.patterns.find(q => q.id === s.pattern))) === i); if (!l.length) return app.say('Draw or play a few notes first, then Ghostwriter can finish them');
    const [r] = l, fixed = r.tidy ? [r.tidy.moved && `${many(r.tidy.moved, 'note')} put in time`, r.tidy.tuned && `${many(r.tidy.tuned, 'note')} put in key`].filter(Boolean).join(', ') : ''; this.offer(s, `Finished: ${many(r.bars, 'bar')} with an ending${fixed ? `, ${fixed}` : ''}`, l.map(o => ({ title: o.title, note: fixed, project: o.project })), r.from + app.project.bar);
  }
  tidy() { const s = this.spot, { app } = this; if (!s) return; const r = tidied(app.project, s); if (!r) return app.say(s.q.notes.length < 2 ? 'There is nothing to tidy yet' : 'Nothing to tidy: every note is in time and in key'); this.offer(s, r.title, [{ title: 'Tidied', project: r.project }]); }
  toggle(on = !this.on) { this.on = on; try { localStorage.setItem(KEEP, on ? 'on' : 'off'); } catch { /* fine */ } if (!on) this.asked = null; if (this.heard) this.unhear(true); this.now(); this.press(); this.app.say(on ? 'Ghostwriter writes along: ideas for the next bars appear while you write' : 'Ghostwriter is quiet'); }
  tell(what, more = {}, idea = this.idea) { const { app } = this, t = app.index.tracks.get(idea.q.track), per = (n, beats) => +(n / Math.max(beats, 1)).toFixed(3); const was = per(idea.q.notes.filter(n => n.t < idea.at).length, idea.at); if (what !== 'other' && was) { this.learned = remember(this.learned, { what, kind: idea.kind, way: idea.by ? -1 : idea.idea % 3, ratio: +(per(idea.notes.length, idea.len) / was).toFixed(2) }); store.put(this.learned); }
    app.brain?.learn?.('ghost', { what, kind: idea.kind, role: t?.role, way: idea.by === 'claude' ? 'claude' : idea.idea % 3, bars: idea.bars, density: per(idea.notes.length, idea.len), was: per(idea.q.notes.length, Math.max(idea.at, app.project.bar)), ...more }); }
  key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || !/^(Tab|Escape|h|H)$/.test(e.key) || this.app.state.panel !== 'notes') return false; const el = document.activeElement; if (el && el !== document.body && !this.view.scroll.contains(el)) return false;   // Tab moves on from every button, as always
    if (Object.values(this.app.views).some(v => v.drag)) return false; if (e.key === 'Escape' && e.shiftKey) return false; if (!this.idea && this.on) this.now(); if (!this.seen) return false; if (e.repeat) return true;
    if (/^h$/i.test(e.key)) { this.hear(); return true; } if (e.key === 'Tab') this.keep(e.shiftKey ? 1 : undefined); else this.other(true); document.body.classList.remove('bykey'); return true;
  }
  /** the new end of the loop and what may come after it, with the bars before */
  reveal(end) {
    const v = this.view, bar = this.app.project.bar, total = Math.max(v.open.q.len, this.idea ? this.idea.at + this.idea.len : 0), touch = coarse(), most = v.open.drums && touch ? (v.W - v.gutter - 16) / 18 * (v.grid || 0.25) : bar * (touch ? 2.5 : 8.5); if (!v.W) return; if (total <= most) v.zoomTo(0, total); else { const a = Math.max(Math.min(end - bar * (touch ? 0.5 : 4), total - most), 0); v.zoomTo(a, a + most); }
    this.upright(); this.dress();
  }
  /** up or down as far as needed to see the notes of the idea */
  upright() {
    const v = this.view; if (this.idea) { const o = v.open, r = [...this.idea.notes.map(n => o.drums ? n.row : v.rowOf(o, n)), ...o.q.notes.filter(n => n.t >= this.idea.at - this.idea.len).map(n => v.rowOf(o, n))], a = Math.min(...r), z = Math.max(...r), h = v.H - v.top - v.bottom; if ((z - a + 1) * v.rowH <= h) { v.revealRow(z); v.revealRow(a); } else if (!this.seen) v.scroll.scrollTop = (this.idea.notes.reduce((m, n) => m + (o.drums ? n.row : v.rowOf(o, n)), 0) / this.idea.notes.length + 0.5) * v.rowH - h / 2; }
  }

  // ---- hearing it
  /** play the last bars and the ghost notes over and over, with the other instruments if the whole song plays; again: stop */
  hear() {
    if (this.heard) return this.unhear(true); const { idea, app } = this; if (!idea) return; const { player } = app; this.heard = { base: app.project, rest: player.playing ? player.position : player.rest, home: player.home }; if (player.playing) player.pause(); this.heard ||= { base: app.project, rest: player.rest, home: player.home }; this.load(); this.dress(); player.play(this.heard.from).catch(() => this.unhear());
  }
  /** the player gets the song as it would be with the idea in it */
  load() {
    const { idea, app, heard } = this, { player } = app, bar = app.project.bar, alone = app.state.mode === 'loop', own = app.index.clips.get(idea.clip), len = idea.at + idea.len; let p = keep(app.project, idea.pattern, idea); const c = own ? p.clips.find(k => k.id === own.id) : { id: '~idea', p: idea.pattern, t: 0, len };
    const whole = { ...c, mute: false, len: Math.max(c.len, len - (c.off || 0)) }; p = { ...p, clips: alone || !own ? [whole] : p.clips.map(k => k.id === c.id ? whole : k) }; const zero = whole.t - (whole.off || 0), before = Math.min(idea.at - (whole.off || 0), bar * (idea.at >= bar * 4 ? 2 : 1)); Object.assign(heard, { from: zero + idea.at - Math.max(before, 0), to: zero + len, zero, beats: len }); player.pattern = null; player.loop = [heard.from, heard.to]; player.update(p);
  }
  replay() { if (this.heard) { this.load(); this.app.player.changed(); } }
  /** back to the song as it is */
  unhear(stop) { const { app, heard } = this, { player } = app; if (!heard) return; this.heard = null; if (stop) { if (player.playing) player.pause(); else player.turn++; }   // also a start that still waits for its sounds
    player.pattern = app.state.mode === 'loop' ? app.state.pattern : null; player.loop = app.state.looping ? app.state.loop : null; player.update(app.project); if (!player.playing) { player.rest = heard.rest; player.home = heard.home; player.tell('seek'); } this.dress(); this.view.redraw(); }

  // ---- what is seen
  paint(g) {
    const { idea, view: v, app } = this, o = v.open; if (!idea || !o || idea.pattern !== o.q.id) return; const { W, H, gutter: G, top: T, rowH } = v, foot = H - v.bottom, bar = app.project.bar, end = idea.at + idea.len, X = b => Math.round(v.x(b)), a = Math.max(X(idea.at), G), z = Math.min(X(end), W), from = Math.max(X(Math.max(o.q.len, idea.at)), G); if (z <= G || a >= W) return;
    g.save(); g.beginPath(); g.rect(G, T, W - G, foot - T); g.clip(); g.textBaseline = 'middle'; g.fillStyle = '#ffffff0a'; g.fillRect(a, T, z - a, foot - T);
    if (z > from) { const r0 = Math.max(Math.floor(v.rowAt(T)), 0), r1 = Math.min(Math.ceil(v.rowAt(foot)), v.rows); for (let i = r0; i < r1; i++) { const y = Math.round(v.y(i)), h = Math.round(v.y(i + 1)) - y; g.fillStyle = '#1f272d66'; g.fillRect(from, y + h - 1, z - from, 1); } if (v.zx >= 5) for (let b = Math.ceil(o.base + Math.max(o.q.len, idea.at) - 1e-6); b <= o.base + end + 1e-3; b++) { const on = Math.abs(b / bar - Math.round(b / bar)) < 1e-3; g.fillStyle = on ? '#161c20aa' : '#1f272d88'; g.fillRect(X(b - o.base), T, on ? 2 : 1, foot - T); } }
    const line = mix(o.t.color, '#ffffff', 0.35); g.setLineDash([4, 3]); g.lineWidth = 1.5; g.font = `600 13px ${FONT}`; for (const n of idea.notes) { const row = o.drums ? n.row : v.rowOf(o, n), x = v.x(n.t), y = Math.round(v.y(row)), w = o.drums ? v.hitW : Math.max(n.l * v.zx - 1.5, 3), h = rowH - 2; if (x > W || x + w < G || y > H || y + h < T) continue; box(g, x + 0.75, y + 1.75, w - 1.5, h - 2.5, 3); g.fillStyle = `${o.t.color}${Math.round(34 + 40 * Math.min(n.v, 1.2)).toString(16).padStart(2, '0')}`; g.fill(); g.strokeStyle = line; g.stroke(); if (!o.drums && h >= 10) { const s = v.clipText(g, noteName(n.n + o.shift, app.key), w - 7); if (s) { g.fillStyle = '#eaf0f3cc'; g.fillText(s, x + 4, y + h / 2 + 1); } } }
    g.restore();
  }
  /** the playhead while an idea is heard */
  front(g) {
    const { heard, idea, view: v, app } = this; if (!heard || !idea || !app.player.playing) return; const pos = app.player.position - heard.zero, x = Math.round(v.x(pos)); if (pos < heard.from - heard.zero || x < v.gutter || x > v.W) return; g.fillStyle = '#f59d4c'; g.fillRect(x - 1, v.top - 4, 2, v.H);
  }
  /** its button among the tools above the notes, and the menu behind it */
  button() { const b = this.knob = document.createElement('button'); b.type = 'button'; b.id = 'ghostwriter'; b.className = 'ic'; b.innerHTML = ICON; b.title = 'Ghostwriter: ideas for the next bars'; b.setAttribute('aria-label', 'Ghostwriter'); b.setAttribute('aria-haspopup', 'menu'); b.onclick = () => under(b, this.entries()); document.querySelector('#ghosts').after(b); this.press(); }
  press() { this.knob.classList.toggle('lit', this.on); }
  entries() { const s = this.spot; return [{ label: 'Ghostwriter writes along', on: this.on, run: () => this.toggle() }, { label: 'An idea for the next bars', off: !s, run: () => this.ask() }, this.able && { label: this.wait ? 'Stop asking Claude' : 'Ask Claude for an idea', off: !s, run: () => this.wait ? this.wait.abort() : this.deeper() }, '-', { label: 'Finish this loop', off: !s, run: () => this.finish() }, { label: 'Tidy it up: timing and wrong notes', off: !s, run: () => this.tidy() }].filter(Boolean); }
  bar() {
    const el = this.box = document.createElement('div'), add = (cls, html, title, run) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = html; b.title = title; b.onclick = run; el.append(b); return b; }; el.className = 'ghost'; el.hidden = true; el.setAttribute('role', 'toolbar'); el.setAttribute('aria-label', 'Ghostwriter'); this.name = document.createElement('span'); el.append(this.name);
    this.play = add('ic hear', icon('play'), 'Hear it with the bars before (H)', () => this.hear()); add('main keep', 'Keep', 'Keep these bars (Tab). Shift Tab keeps one', () => this.keep()); add('other', 'Other', 'Another idea (Esc)', () => this.other()); add('skip', 'Skip', 'No idea here for now', () => this.skip()); this.go = add('go', 'Show the idea', 'Ghostwriter has an idea for the next bars', () => this.reveal(this.idea.at)); for (const ev of ['pointerdown', 'dblclick', 'wheel']) el.addEventListener(ev, e => e.stopPropagation(), { passive: true }); this.view.host.append(el);
  }
  dress() {
    const { box: el, idea, view: v, app } = this; if (!el) return; const show = Boolean(idea && v.W && v.open?.q === idea.q); if (el.hidden !== !show) el.hidden = !show; if (!show) return; const seen = this.seen; el.classList.toggle('far', !seen); const base = v.open.base, a = barOf(base + idea.at + 1e-3, app.project), z = a + idea.bars - 1, name = `${idea.title}, ${a === z ? `bar ${a}` : `bars ${a}-${z}`}`; if (this.name.textContent !== name) this.name.textContent = name;
    const on = Boolean(this.heard); if (this.play.dataset.on !== String(on)) { this.play.dataset.on = String(on); this.play.innerHTML = icon(on ? 'stop' : 'play'); this.play.setAttribute('aria-label', on ? 'Stop' : 'Hear the idea'); this.play.setAttribute('aria-pressed', String(on)); }
    const high = el.offsetHeight, bars = v.host.clientHeight - v.H; el.style.bottom = `${bars + (!v.folded && v.bottom >= high + 4 ? Math.round((v.bottom - high) / 2) : v.bottom + 5)}px`; el.style.right = `${v.host.clientWidth - v.W + 8}px`;
  }
}
export function install(app) { app.ghost = new Ghost(app); app.shell?.helps.set('Ghostwriter', touch => `Draw a few notes in a loop and the next bars stand there as ghost notes. ${touch ? 'Play, keep or skip them, or ask for another idea, with the buttons beside them.' : 'Tab keeps them, Shift Tab one bar, Esc shows another idea, H plays them first.'} The button above the notes switches it off, finishes a loop or tidies it.`); }
