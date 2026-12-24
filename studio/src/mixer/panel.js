import { Board } from '../shell.js';
import { hush, icon, under } from '../ui.js';
import * as F from './effects.js';
import { STOPS } from '../engine.js';
import { fitted, named, offered } from './names.js';
import { Tone } from './tone.js';
import { Work } from './work.js';
import { ROOM, roomed } from '../session.js';
import { colours, listed, several } from './several.js';
import { groupOf, groupsOf, joinGroup, makeGroup, membersOf } from './groups.js';
import { rowOut } from './apart.js';

export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const { MIX, TOP } = F, LEVEL = 0.3, FLOOR = -60, FALL = 30, clamp = (x, a, b) => Math.min(Math.max(x, a), b), round = x => Math.round(x * 1000) / 1000;
const place = v => Math.sqrt(clamp(v, 0, TOP) / TOP), value = x => round(TOP * clamp(x, 0, 1) ** 2), dbOf = v => 20 * Math.log10(Math.max(v, 1e-6)), side = v => v ? `${Math.round(Math.abs(v) * 100)} % ${v < 0 ? 'left' : 'right'}` : 'Middle';
const TABS = [['fx', 'Effects'], ['tone', 'Equalizer'], ['comp', 'Compressor'], ['duck', 'Make room']];

let typing = null;
/** a small field in the place of a value: Enter or a click elsewhere takes what was typed, Escape leaves it */
export function typeOver(out, put, start = out.textContent) {
  typing?.(); const box = out.parentElement, was = start; const i = el('input', 'typ'), back = document.activeElement; i.type = 'text'; i.autocomplete = 'off'; i.setAttribute('aria-label', 'Type a value'); i.value = start; i.style.cssText = `left:${out.offsetLeft - 4}px;top:${out.offsetTop + out.offsetHeight / 2 - 15}px;width:${out.offsetWidth + 8}px`; let done = false;
  const end = (take, by) => { if (done) return; done = true; typing = null; removeEventListener('pointerdown', away, true); const now = i.value; i.remove(); if (by) back?.focus?.({ preventScroll: true }); if (take && now !== was) put(now); }, away = e => { if (e.target !== i) end(true); };
  // before the click chooses another channel: what was typed belongs to this one
  addEventListener('pointerdown', away, true); typing = () => end(true); i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); end(e.key === 'Enter', true); } }); i.addEventListener('blur', () => end(true)); for (const ev of ['pointerdown', 'dblclick', 'click']) i.addEventListener(ev, e => e.stopPropagation()); box.append(i); i.focus({ preventScroll: true }); i.select();
}
export function slider(name, set, { usual, type } = {}) {
  const row = el('label', 'sl'), s = el('span', '', name), i = el('input'), o = el('output'); i.type = 'range'; i.min = 0; i.max = 1000; i.setAttribute('aria-label', name); i.oninput = () => set(i.value / 1000); if (usual) i.ondblclick = () => usual();
  if (type) { o.classList.add('can'); o.title = 'Click to type a value'; o.onclick = e => { e.preventDefault(); typeOver(o, type); }; }
  i.addEventListener('keydown', e => {
    if (type && e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); return typeOver(o, type); }
    if (!/^(Arrow|Home|End|Page)/.test(e.key)) return; e.stopPropagation(); const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (!by) return; e.preventDefault();
    const x = i.value / 1000, was = o.textContent; for (let k = 1; k < 60 && o.textContent === was; k++) { const to = x + by * k * 0.01; set(clamp(to, 0, 1)); if (to <= 0 || to >= 1) break; }
  }); row.append(s, i, o); row.show = (x, words) => { const v = String(Math.round(x * 1000)); if (i.value !== v) i.value = v; o.textContent = words; i.setAttribute('aria-valuetext', words); i.style.setProperty('--x', x); }; return row;
}
export function chooser(name, list, set) {
  const row = el('div', 'sl pick'), b = el('button', 'field'), w = el('span'); b.append(w); b.insertAdjacentHTML('beforeend', icon('down')); row.append(el('span', '', name), b); let now;
  b.onclick = e => under(b, list().map(([label, v]) => ({ label, on: v === now, run: () => set(v) })), !e.detail); row.show = (v, words) => { now = v; w.textContent = words; b.setAttribute('aria-label', `${name}: ${words}`); }; return row;
}

export class Mixer extends Board {
  constructor(host, app) {
    super(host, app); host.classList.add('mixer'); this.id = MIX; this.tab = 'fx'; this.open = null; this.many = new Set(); this.picking = false; this.strips = new Map(); this.levels = new Map();
    this.row = el('div', 'chs'); this.det = el('div', 'det'); host.append(this.row, this.det); this.scroll = this.row; this.linked = this.near(); this.held = null; this.detail();
    this.det.addEventListener('pointerdown', e => { this.held ??= e.pointerId; }, true); for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, e => { if (e.pointerId === this.held) this.held = null; }, true);   // a finger on a slider: the channel it belongs to stays
    this.det.addEventListener('keydown', e => { if (e.key === 'Escape') { this.strips.get(this.id)?.name.focus(); e.stopPropagation(); e.preventDefault(); } });
    app.on(what => { if (what.has('week')) { this.many.clear(); this.picking = false; this.id = MIX; this.open = null; this.levels.clear(); if (this.was) app.player.look(MIX); } if (what.has('project') || what.has('side')) { for (const l of this.levels.values()) l.top = 0; this.taken = 0; this.settled = performance.now() + 500; this.bare = null; } if (what.has('clip')) { const t = this.near(); if (t && t !== this.linked) { this.linked = t; if (!what.has('week')) this.choose(t, true); } } if (this.shown && ['project', 'side', 'week'].some(k => what.has(k))) this.draw(); if (what.has('desk') || what.has('panel')) requestAnimationFrame(() => this.fit()); });
    app.player.on(what => { if (what === 'play') { this.taken = 0; this.settled = Math.max(this.settled || 0, performance.now() + 250); for (const l of this.levels.values()) l.top = 0; this.run(); } });
    new ResizeObserver(() => { if (this.shown) this.size(); }).observe(host); addEventListener('visibilitychange', () => this.fit()); this.fit();
  }
  get p() { return this.app.project; }
  near() { const { app } = this; return app.project && app.index.pats.get(app.index.clips.get(app.state.clip)?.p)?.track; }
  get shown() { return !this.host.hidden && this.host.offsetWidth > 0 && !document.hidden; }
  fit() { const on = this.shown; if (on !== this.was) { this.was = on; if (!on) this.whole(); this.app.player.meters(on); if (on) this.app.player.look(this.id); } if (on && this.p) { this.size(); this.draw(); this.run(); } }
  ask() { if (this.shown) this.run(); }
  size() { const w = this.host.clientWidth, h = this.host.clientHeight; this.host.classList.toggle('narrow', w < 640); this.host.classList.toggle('flat', h < 270); this.host.classList.toggle('short', w >= 640 && h < 330); this.paint(true); this.tone.size(); this.work.size(); this.paintDetail(); }
  edit(label, fn, merge) {
    const { app } = this; if (app.readOnly) { if (!(Date.now() - this.told < 3000)) { this.told = Date.now(); app.edit(); } return this.draw(); }   // the original: say it once while someone pulls, and put the controls back
    app.edit(label, fn, merge ? { merge: `mixer ${merge}` } : undefined);
  }
  name(id) { return id === MIX ? 'Whole mix' : (this.app.index.tracks.get(id) || groupOf(this.p, id))?.name ?? ''; }
  lot(id) { return id !== MIX && !this.app.index.tracks.has(id); }   // a group
  choose(id, seek) { if (this.held !== null) return; if (this.id !== id) { typing?.(); this.whole(); this.id = id; this.open = null; this.body.scrollTop = 0; if (this.was) this.app.player.look(id); if (this.shown) this.draw(); } if (seek && this.shown) this.strips.get(id)?.el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }

  /** the channels that are meant by what is done to this one: itself, or all chosen ones if it is among them */
  chosen(id = this.id) { return this.many.size > 1 && this.many.has(id) ? this.p.tracks.map(t => t.id).filter(k => this.many.has(k)) : [id]; }
  called(ids) { return listed(ids.map(id => this.name(id))); }
  only() { this.picking = false; this.many.clear(); if (this.shown) this.draw(); }
  pick(id, range) {
    if (id === MIX || this.lot(id) || this.held !== null) return; if (this.lot(this.id)) this.choose(id); typing?.(); const l = this.p.tracks.map(t => t.id), from = this.id; if (!this.many.size && from !== MIX) this.many.add(from);
    if (range && from !== MIX) { const [a, b] = [l.indexOf(from), l.indexOf(id)].sort((x, y) => x - y); for (const k of l.slice(a, b + 1)) this.many.add(k); } else if (this.many.has(id) && this.many.size > 1) this.many.delete(id); else this.many.add(id);
    const to = this.many.has(id) ? id : [...this.many].at(-1); if (range ? from === MIX : to !== from) this.choose(to); this.draw(); this.app.announce?.(this.many.size > 1 ? `${this.many.size} channels chosen: ${this.called(this.chosen())}` : this.name(this.id));
  }
  /** a press on a channel. True: it only chose */
  press(id, e) {
    const name = e.target.closest('.nm'), bare = !e.target.closest('.ms, .pan, .fd, .db, .typ'); if (bare && (e.shiftKey || e.ctrlKey || e.metaKey || (this.picking && name))) { this.pick(id, e.shiftKey); return true; }
    if (this.many.size && (name || !this.many.has(id))) this.only(); this.choose(id); return false;
  }

  draw() {
    const p = this.p, ids = [MIX, ...groupsOf(p).map(g => g.id), ...p.tracks.map(t => t.id)]; for (const id of this.many) if (!ids.includes(id)) this.many.delete(id); if (!ids.includes(this.id)) { this.id = MIX; this.app.player.look(MIX); }
    for (const [id, s] of this.strips) if (!ids.includes(id)) { s.el.remove(); this.strips.delete(id); }
    ids.forEach((id, k) => { let s = this.strips.get(id); if (!s) this.strips.set(id, s = this.strip(id)); if (this.row.children[k] !== s.el) this.row.insertBefore(s.el, this.row.children[k] || null); this.dress(id, s); }); this.detailed();
  }
  strip(id) {
    const mix = id === MIX, lot = this.lot(id), c = el('div', `ch${mix ? ' whole' : lot ? ' lot' : ''}`), name = el('button', 'nm'), fader = el('div', 'fd'), groove = el('i', 'gr'), knob = el('i', 'th'), canvas = el('canvas'), out = el('output', 'db'), s = { el: c, name, fader, canvas, out }; c.setAttribute('role', 'group');
    name.append(el('span')); let chose = false; name.onclick = e => { if (e.detail ? chose : e.shiftKey || e.ctrlKey || e.metaKey || this.picking) { if (!e.detail) this.pick(id, e.shiftKey); return; } if (!e.detail && this.many.size) this.only(); this.choose(id); if (!e.detail) this.tabs.find(b => b.dataset.v === this.tab)?.focus(); }; c.addEventListener('pointerdown', e => { chose = e.button ? false : this.press(id, e); }, true);
    if (lot) { s.top2 = el('small', 'pk'); c.append(name, s.top2); } else if (!mix) { const b = s.pan = el('input', 'pan'); b.type = 'range'; b.min = -100; b.max = 100; b.step = 1; let hand = false; b.addEventListener('pointerdown', () => { hand = true; }); b.oninput = () => { const v = hand && Math.abs(b.value) < 5 ? 0 : b.value / 100; this.choose(id); this.edit('balance', p => F.setChannel(p, id, { pan: v || undefined }), `pan ${id}`); }; b.ondblclick = () => this.edit('balance', p => F.setChannel(p, id, { pan: undefined })); b.addEventListener('keydown', e => { hand = false; if (/^(Arrow|Home|End|Page)/.test(e.key)) e.stopPropagation(); }); c.append(name, b); } else { s.top = el('small', 'pk'); c.append(name, s.top); }
    fader.tabIndex = 0; fader.setAttribute('role', 'slider'); fader.setAttribute('aria-orientation', 'vertical'); fader.setAttribute('aria-valuemin', 0); fader.setAttribute('aria-valuemax', 160); fader.append(canvas, groove, knob); if (mix) for (const d of [0, 12, 24, 48]) { const m = el('small', 'sc', String(d)); m.setAttribute('aria-hidden', 'true'); m.style.bottom = `${(-d - FLOOR) / (6 - FLOOR) * 100}%`; fader.append(m); } this.pull(id, fader); out.classList.add('can'); out.onclick = () => typeOver(out, t => this.typedVolume(id, t)); c.append(fader, out);
    if (!mix) { const two = el('div', 'ms'); for (const [k, letter, word] of [['mute', 'M', 'Mute'], ['solo', 'S', 'Solo']]) { const b = s[k] = el('button', k, letter); b.title = word; b.onclick = () => this.flip(id, k); two.append(b); } c.append(two); } return s;
  }
  dress(id, s) {
    const c = F.channelOf(this.p, id), v = c.vol ?? 1, name = this.name(id), marks = [slots(c).some(u => !u.off) && 'effects', c.send && 'shared reverb', c.lines && 'curves', c.strip && 'tone', c.duck && 'makes room'].filter(Boolean); s.el.style.setProperty('--c', c.color || '#dfe7eb'); s.el.classList.toggle('cur', id === this.id); s.el.classList.toggle('with', this.many.size > 1 && this.many.has(id)); s.el.setAttribute('aria-label', name);
    if (s.top2) { const n = membersOf(this.p, id).length; s.top2.textContent = `${n} channel${n > 1 ? 's' : ''}`; s.top2.title = membersOf(this.p, id).map(t => t.name).join(', '); } s.el.classList.toggle('in', Boolean(c.group) && (c.group === this.id || !this.lot(this.id))); if (s.name.firstChild.textContent !== name) s.name.firstChild.textContent = name; if (c.group) marks.push(`in the group ${this.name(c.group)}`); s.name.title = marks.length ? `${name}: ${marks.join(', ')}` : name; s.name.setAttribute('aria-pressed', String(id === this.id || (this.many.size > 1 && this.many.has(id)))); s.name.setAttribute('aria-label', `${name}: show its effects and tone`); s.el.classList.toggle('set', marks.length > (c.group ? 1 : 0));
    s.fader.style.setProperty('--v', place(v)); s.fader.setAttribute('aria-label', `${name}: volume`); s.fader.setAttribute('aria-valuenow', Math.round(v * 100)); s.fader.setAttribute('aria-valuetext', F.decibels(v)); s.out.textContent = F.decibels(v); s.out.title = 'Click to type a value. Double-click the fader for 0 dB';
    if (s.top2) { const l = membersOf(this.p, id); for (const k of ['mute', 'solo']) { s[k].setAttribute('aria-pressed', String(l.every(t => t[k]))); s[k].setAttribute('aria-label', `${name}: ${k} all`); } s.el.classList.toggle('quiet', l.every(t => t.mute)); return; }
    if (s.pan) { const x = String(Math.round((c.pan || 0) * 100)); if (s.pan.value !== x) s.pan.value = x; s.pan.setAttribute('aria-label', `${name}: balance`); s.pan.setAttribute('aria-valuetext', side(c.pan)); s.pan.title = `Balance: ${side(c.pan)}`; for (const k of ['mute', 'solo']) { s[k].setAttribute('aria-pressed', String(Boolean(c[k]))); s[k].setAttribute('aria-label', `${name}: ${k}`); } }
    const quiet = id !== MIX && (c.mute || (!c.solo && this.p.tracks.some(t => t.solo))); s.el.classList.toggle('quiet', Boolean(quiet));
  }
  flip(id, k) { this.choose(id); const t = F.channelOf(this.p, id), lot = this.lot(id) && membersOf(this.p, id), on = lot ? !lot.every(m => m[k]) : !t[k], ids = lot ? lot.map(m => m.id) : this.chosen(id); this.edit(`${on ? '' : 'end '}${k} ${this.called(ids)}`, p => ids.reduce((q, i) => F.setChannel(q, i, { [k]: on || undefined }), p)); }
  /** same: every chosen channel gets this level. Otherwise they keep their distance; `from`: their levels when the pull began, so that they come back up from silence as they were */
  volume(id, v, merge = `vol ${id}`, { same = false, from = null } = {}) {
    this.choose(id); v = round(clamp(v, 0, TOP)); const ids = this.chosen(id), was = k => from?.get(k) ?? F.channelOf(this.p, k).vol ?? 1, by = Math.min(was(id) > 0 ? v / was(id) : 1, TOP / Math.max(...ids.map(was), 1e-6)), to = new Map(ids.map(k => [k, same || ids.length < 2 || !was(id) && k === id ? v : round(clamp(was(k) * by, 0, TOP))]));
    if (ids.length > 1) this.together = { key: ids.join(), from: new Map(ids.map(k => [k, was(k)])), at: same || !v ? -60 : 0, to }; if (ids.length > 1 && (same ? v : v && was(id))) this.together = null;
    this.edit('volume', p => ids.reduce((q, k) => F.setChannel(q, k, { vol: to.get(k) === 1 ? undefined : to.get(k) }), p), merge);
  }
  /** keys while the mixer has the keyboard and no control of it does: the chosen channel, never the blocks on the timeline */
  key(e) {
    const k = e.key, id = this.id, by = { ArrowUp: 0.5, ArrowDown: -0.5 }[k], to = { ArrowRight: 1, ArrowLeft: -1 }[k]; if (e.ctrlKey || e.metaKey) return /^[cxvda]$/i.test(k); if (e.altKey) return Boolean(by || to);
    if (by) this.nudge(id, by); else if (to) { const ids = [...this.row.children].map(c => [...this.strips].find(([, s]) => s.el === c)[0]); if (e.shiftKey) { const next = ids[clamp(ids.indexOf(id) + to, 1, ids.length - 1)]; if (next !== id) this.pick(next, !this.many.has(next)); return true; } if (this.many.size) this.only(); this.choose(ids[clamp(ids.indexOf(id) + to, 0, ids.length - 1)], true); this.app.announce?.(this.name(this.id)); }
    else if (/^[ms]$/i.test(k)) { if (id !== MIX && !e.repeat) this.flip(id, k.toLowerCase() === 'm' ? 'mute' : 'solo'); } else return /^(Delete|Backspace|Enter|[nqp])$/i.test(k); return true;
  }
  typedVolume(id, t) { const v = /∞|inf/i.test(t) ? 0 : F.typed({ lo: -60, hi: 20 * Math.log10(TOP) }, t); if (v !== null) this.volume(id, v === 0 && /∞|inf/i.test(t) ? 0 : 10 ** (v / 20), null, { same: true }); }
  /** up or down by some dB. Several channels keep their distances, also at the top and up again from silence: `together` remembers the levels they are counted from */
  nudge(id, by) {
    const ids = this.chosen(id), vol = k => F.channelOf(this.p, k).vol ?? 1; if (ids.length < 2) return this.nudgeOne(id, by); this.choose(id); let t = this.together; if (!t || t.key !== ids.join() || ids.some(k => vol(k) !== t.to.get(k))) t = { key: ids.join(), from: new Map(ids.map(k => [k, vol(k) || (by > 0 ? 0.01 : 0)])), at: 0 };
    const at = clamp(t.at + by, -60, 20 * Math.log10(TOP / Math.max(...t.from.values(), 1e-6))), to = new Map(ids.map(k => [k, at <= -60 ? 0 : round(t.from.get(k) * 10 ** (at / 20))])); this.together = { ...t, at, to }; this.edit('volume', p => ids.reduce((q, k) => F.setChannel(q, k, { vol: to.get(k) === 1 ? undefined : to.get(k) }), p), `vol ${id}`);
  }
  nudgeOne(id, by) { const v = F.channelOf(this.p, id).vol ?? 1, w = v * 10 ** (by / 20); this.volume(id, v < 0.0011 ? (by > 0 ? 0.01 : 0) : w < 0.0011 ? 0 : w); }
  pull(id, f) {
    let d = null, pulls = 0, roll = 0, rolled = 0; const now = () => F.channelOf(this.p, id).vol ?? 1;
    f.addEventListener('wheel', e => { if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault(); const y = e.deltaMode ? e.deltaY * 33 : e.deltaY, now = performance.now(); if (now - rolled > 300 || y * roll < 0) roll = 0; rolled = now; roll += y; const n = Math.abs(y) >= 50 ? 1 : Math.floor(Math.abs(roll) / 60); if (!n) return; roll = 0; this.nudge(id, y < 0 ? n * 0.5 : n * -0.5); }, { passive: false });   // a trackpad sends many small steps, a wheel one large one
    f.addEventListener('pointerdown', e => { if (e.button) return; pulls++; d = { from: new Map(this.chosen(id).map(k => [k, F.channelOf(this.p, k).vol ?? 1])), y: e.clientY, x: place(now()), h: Math.max(f.clientHeight - 26, 100), far: false }; f.setPointerCapture(e.pointerId); f.focus({ preventScroll: true }); });
    f.addEventListener('pointermove', e => { if (!d) return; const by = (d.y - e.clientY) / (d.h * (e.shiftKey ? 5 : 1)); if (!d.far && Math.abs(d.y - e.clientY) < 3) return; d.far = true; let v = value(d.x + by); if (Math.abs(dbOf(v)) < 0.25 && !e.shiftKey) v = 1; if (v !== now()) this.volume(id, v, `vol ${id} ${pulls}`, { from: d.from }); });
    const end = () => { d = null; }; f.addEventListener('pointerup', end); f.addEventListener('pointercancel', end); f.addEventListener('dblclick', () => this.volume(id, 1, null, { same: true }));
    f.addEventListener('keydown', e => { const by = { ArrowUp: 0.5, ArrowRight: 0.5, ArrowDown: -0.5, ArrowLeft: -0.5, PageUp: 3, PageDown: -3 }[e.key]; if (by) this.nudge(id, by); else if (e.key === 'Enter') typeOver(this.strips.get(id).out, t => this.typedVolume(id, t)); else if (e.key === 'Home') this.volume(id, 1, undefined, { same: true }); else if (e.key === 'End') this.volume(id, 0); else if (/^[ms]$/i.test(e.key) && id !== MIX && !e.ctrlKey && !e.metaKey) this.flip(id, e.key.toLowerCase() === 'm' ? 'mute' : 'solo'); else return; e.preventDefault(); e.stopPropagation(); });
  }

  run() { if (this.going || !this.shown) return; this.going = true; this.last = performance.now(); requestAnimationFrame(t => this.frame(t)); }
  frame(t) {
    if (!this.shown) { this.going = false; return; } const dt = Math.min((t - this.last) / 1000, 0.2); if (dt < 0.03) return void requestAnimationFrame(x => this.frame(x)); this.last = t;
    const pl = this.app.player, loud = pl.loud, now = performance.now(), whole = LEVEL * (this.p.mix?.vol ?? 1), hearing = Math.max(pl.output ?? 1, 0.02); if (this.heardAt !== hearing) { this.heardAt = hearing; this.settled = Math.max(this.settled || 0, now + 900); }   // how loud somebody listens says nothing about the song
     let alive = pl.playing;
    for (const id of this.strips.keys()) { const l = this.levels.get(id) || this.levels.set(id, { l: FLOOR, r: FLOOR, hold: FLOOR, at: 0, top: 0 }).get(id), m = loud?.get(id) || (this.lot(id) && together(membersOf(this.p, id).map(t => loud?.get(t.id)), now)), fresh = m && now - m.t < 160, g = id === MIX ? 1 / hearing : whole;
      for (const k of ['l', 'r']) l[k] = Math.max(fresh ? dbOf(m[k] * g) : FLOOR, l[k] - FALL * dt, FLOOR); const top = Math.max(l.l, l.r); if (top >= l.hold || now - l.at > 1500) { l.hold = top; l.at = now; } if (fresh && pl.playing && now > (this.settled || 0)) l.top = Math.max(l.top, m.l * g, m.r * g); if (l.hold > FLOOR) alive = true; }
    { const m = loud?.get(MIX), own = pl.limit && now - pl.limit.t < 160 ? pl.limit.by : 0; this.takes = pl.playing ? Math.max(m && now - m.t < 160 ? dbOf(Math.max(m.l, m.r) / hearing) : 0, 0) + own : 0; if (now > (this.settled || 0)) this.taken = Math.max(this.taken || 0, this.takes); }   // what was changed just now still sounds as before for a moment
    this.paint(); this.paintDetail(dt); if (!(now - this.said < 150)) { this.said = now; this.tell(); } if (alive) requestAnimationFrame(x => this.frame(x)); else this.going = false;
  }
  paint(sized) {
    const dpr = Math.min(devicePixelRatio || 1, 2); for (const [id, s] of this.strips) {
      const c = s.canvas; if (sized || !s.h) { s.h = c.clientHeight; c.width = 15 * dpr; c.height = s.h * dpr; } const x = c.getContext('2d'), l = this.levels.get(id), y = d => s.h * (1 - (clamp(d, FLOOR, 6) - FLOOR) / (6 - FLOOR)); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.fillStyle = '#1a2025'; x.fillRect(0, 0, 15, s.h);
      if (l) for (const [k, at] of [['l', 1], ['r', 8]]) { for (const [from, to, colour] of [[FLOOR, -9, '#7fce93'], [-9, 0, '#e8cf5a'], [0, 6, '#ec6a52']]) if (l[k] > from) { const a = y(Math.min(l[k], to)); x.fillStyle = colour; x.fillRect(at, a, 6, y(from) - a); } } if (l?.hold > FLOOR) { x.fillStyle = '#eaf0f3'; x.fillRect(1, y(l.hold), 13, 1.5); } x.fillStyle = '#8496a1'; x.fillRect(0, y(0), 15, 1); x.fillStyle = '#ffffff2e'; for (const d of [-12, -24, -48]) x.fillRect(0, y(d), 15, 1);
      if (s.top) { const d = l?.top ? dbOf(l.top) : null, hot = d !== null && d > 0, text = d === null ? 'Peak' : hot ? `Too loud ${F.signedDb(d)}` : `Peak ${F.signedDb(d)}`; if (s.top.textContent !== text) { s.top.textContent = text; s.top.classList.toggle('hot', hot); s.top.title = hot ? 'Over 0 dB the limiter at the end presses the song down. Turn the whole mix down a little.' : 'The highest level since Play. Over 0 dB the limiter at the end presses the song down.'; } }
    }
  }

  /** the levels in words, on the first page */
  tell() {
    const line = this.nowLine; if (!line?.isConnected) return; const l = this.levels.get(this.id), pl = this.app.player, on = pl.playing, show = d => d <= FLOOR + 0.05 ? 'silent' : F.signedDb(d, false), top = l?.top ? F.signedDb(dbOf(l.top), false) : null;
    const words = [top || on ? `${on ? `Now ${show(Math.max(l?.l ?? FLOOR, l?.r ?? FLOOR))}, highest so far ${top || 'nothing yet'}` : `Highest ${top}`}.` : 'Press Play to see how loud it is.']; if (this.id === MIX && (top || on)) words.push(limiter(this.takes || 0, this.taken || 0, on)); const text = words.join(' '); if (line.textContent !== text) line.textContent = text;
  }
  detail() {
    const head = el('div', 'dh'), tabs = el('div', 'seg'); this.title = el('h3'); tabs.setAttribute('role', 'tablist'); this.tabs = TABS.map(([id, name]) => { const b = el('button', '', name); b.setAttribute('role', 'tab'); b.dataset.v = id; b.onclick = () => this.turn(id); tabs.append(b); return b; });
    tabs.addEventListener('keydown', e => { const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!by) return; const l = this.tabs.filter(b => !b.hidden), b = l[(l.findIndex(k => k.dataset.v === this.tab) + by + l.length) % l.length]; b.focus(); this.turn(b.dataset.v); e.preventDefault(); e.stopPropagation(); });
    head.append(this.title, tabs); this.body = el('div', 'db-body'); this.pages = { fx: el('div', 'page fxs'), tone: el('div', 'page tone'), comp: el('div', 'page comp'), duck: el('div', 'page duck') }; this.body.append(...Object.values(this.pages)); this.det.append(head, this.body); this.tone = new Tone(this, this.pages.tone); this.work = new Work(this, this.pages.comp, this.pages.duck);
  }
  turn(tab) { if (this.tab !== tab) this.body.scrollTop = 0; this.tab = tab; this.detailed(); this.tone.size(); this.work.size(); this.paintDetail(); }
  detailed() {
    const mix = this.id === MIX; if ((mix || this.lot(this.id)) && this.tab === 'duck') this.tab = 'fx'; const lot = this.chosen().length > 1; if (lot) this.tab = 'fx'; this.title.textContent = lot ? `${this.many.size} channels` : this.name(this.id); for (const b of this.tabs) { const id = b.dataset.v; b.hidden = lot ? id !== 'fx' : (mix || this.lot(this.id)) && id === 'duck'; b.setAttribute('aria-selected', String(id === this.tab)); b.tabIndex = id === this.tab ? 0 : -1; b.classList.toggle('used', this.used(id)); this.pages[id].hidden = id !== this.tab; }
    if (this.tab === 'fx') this.effects(); else if (this.tab === 'tone') this.tone.draw(); else this.work.draw(this.tab);
  }
  used(tab) { const c = F.channelOf(this.p, this.id), s = c.strip || {}; if (!c) return false; return tab === 'fx' ? slots(c).some(u => !u.off) || Boolean(c.send) : tab === 'tone' ? ['hp', 'lp', 'low', 'a', 'b', 'high'].some(k => s[k]) : tab === 'comp' ? Boolean(s.comp || s.drive) : Boolean(c.duck); }
  paintDetail(dt = 0) { if (this.tab === 'tone') this.tone.paint(dt); else if (this.tab !== 'fx') this.work.paint(dt); }
  effects() {
    const page0 = this.pages.fx; if (this.chosen().length > 1) { const key = `many ${this.chosen()} ${this.p.tracks.map(t => t.name)}`; if (page0.dataset.shape !== key) { page0.dataset.shape = key; this.cards = []; this.showMany = several(this, page0); } return this.showMany(); }
    const c = F.channelOf(this.p, this.id), l = slots(c), page = this.pages.fx, own = (this.id === MIX ? this.p.master : c.fx || []).filter(u => u.fx !== 'level'), track = this.id === MIX || this.lot(this.id) ? null : c, shape = JSON.stringify([this.id, this.open, own.map(u => u.fx), l.map(u => [u.i, F.effectOf(u)?.id || u.fx]), track?.kind === 'drums' && track.rows, mixRoom(this.p, this.id), this.lot(this.id) && [c.name, membersOf(this.p, this.id).map(t => t.name)], c.group]);
    if (page.dataset.shape !== shape) { page.dataset.shape = shape; const focus = page.contains(document.activeElement) && document.activeElement.dataset.f; this.cards = l.map(u => this.card(u)); const add = el('button', 'add'); add.dataset.f = 'add'; add.innerHTML = icon('plus'); add.append(el('span', '', 'Add effect')); add.disabled = l.length >= F.FULL; add.onclick = e => under(add, this.choices(), !e.detail); const none = el('p', 'none', l.length >= F.FULL ? `${F.FULL} effects are the most a channel can have.` : l.length ? '' : this.id === MIX ? 'Effects here work on the whole song.' : this.lot(this.id) ? 'Effects here work on all its instruments together.' : 'No effects of its own yet.'); const names = el('button', 'add'); names.dataset.f = 'names'; names.innerHTML = icon('sounds'); names.append(el('span', '', 'Settings by name')); names.onclick = e => under(names, this.named(), !e.detail); const top = el('div', 'tops'), more = el('button', 'ic'); more.dataset.f = 'more'; more.innerHTML = icon('more'); more.setAttribute('aria-label', 'Copy, paste and remove settings'); more.onclick = e => under(more, this.moves(), !e.detail); this.without = el('button', 'hw', 'Hear without'); this.without.dataset.f = 'without'; this.without.title = 'The same without equalizer, compressor and effects, until you press again'; this.without.onclick = () => this.compare(); top.append(names, this.without, more); this.nowLine = el('p', 'none now'); page.replaceChildren(top, this.nowLine, ...this.cards.map(k => k.el), none, add); this.share = null; this.room = []; if (this.lot(this.id)) page.append(...this.groupPage()); else if (this.id !== MIX) { const own = this.id, put = (v, merge) => this.edit('shared reverb', p => F.setSend(p, own, v), merge && `send ${own}`), r = this.share = slider('Shared reverb', x => put(x, true), { type: t => { const v = F.typed({ lo: 0, hi: 1, unit: '%' }, t); if (v !== null) put(v); }, usual: () => put(0) }), box = el('div', 'slot'); r.title = 'One room for all instruments. Its size is at Whole mix'; box.append(r); page.append(box); } else if (mixRoom(this.p, MIX)) { const box = el('div', 'slot'); this.room = F.effectNamed('reverb').knobs.slice(1).map(n => { const put = v => this.edit('shared reverb', p => F.setRoom(p, { [n.k]: v }), `room ${n.k}`); return [n, slider(n.name, x => put(F.valueAt(n, x)), { type: t => { const v = F.typed(n, t); if (v !== null) put(v); }, usual: () => put(ROOM[n.k]) })]; }); box.append(el('p', 'none', 'Shared reverb'), ...this.room.map(k => k[1])); page.append(box); } if (track) { const draw = el('button', 'add', ''); draw.dataset.f = 'draw'; draw.innerHTML = icon('pencil'); draw.append(el('span', '', 'Draw curves over the song')); draw.onclick = () => this.app.curves.open(this.id); page.append(draw); if (track.kind === 'drums' && track.rows.length > 1) { const one = el('button', 'add'); one.dataset.f = 'one'; one.innerHTML = icon('split'); one.append(el('span', '', 'Own channel for one sound')); one.onclick = e => under(one, this.sounds(), !e.detail); page.append(one); } }
      const id = this.id; this.built = F.builtIn(this.p, id).map(({ fx, timed, parts }) => { const word = WORDS[fx] || fx.replace(/_/g, ' '), put = (v, merge) => this.edit(`built-in ${word}`, p => F.setBuilt(p, id, fx, v), merge && `built ${id} ${fx}`), late = x => { clearTimeout(this.waiting); r.show(x, x < 0.005 ? 'off' : `${Math.round(x * 100)} %`); this.waiting = setTimeout(() => put(x), 250); },   // these are made anew at every change: a whole pull at once would cut the notes off
        r = slider(`${word[0].toUpperCase()}${word.slice(1)}${timed ? ', at some places' : ''}`, parts ? late : x => put(x, true), { type: t => { const v = F.typed({ lo: 0, hi: 1, unit: '%' }, t); if (v !== null) put(v); } }); return { fx, r }; }); if (this.built.length) { const box = el('div', 'slot'); box.append(el('p', 'none', 'Part of the sound'), ...this.built.map(b => b.r)); page.append(box); } if (focus) (page.querySelector(`[data-f="${focus}"]:enabled`) || page.querySelector('.fn, .add:enabled'))?.focus({ preventScroll: true }); }
    this.tell(); this.cards.forEach((k, n) => k.show(l[n])); if (this.share) this.share.show(c.send || 0, c.send ? `${Math.round(c.send * 100)} %` : 'off'); for (const [n, r] of this.room) { const v = this.p.mix?.room?.[n.k] ?? ROOM[n.k]; r.show(F.share(n, v), F.reading(n, v, this.p)); } const now = F.builtIn(this.p, this.id); for (const { fx, r } of this.built) { const v = now.find(o => o.fx === fx)?.v ?? 0; r.show(v, v < 0.005 ? 'off' : `${Math.round(v * 100)} %`); } this.without.setAttribute('aria-pressed', String(this.bare === this.id)); this.without.disabled = !this.touched();
  }
  touched(id = this.id) { return (id === MIX ? [MIX, ...this.p.tracks.map(t => t.id), ...groupsOf(this.p).map(g => g.id)] : [id]).some(k => { const c = F.channelOf(this.p, k); return c.strip || c.rack || c.duck || c.send; }); }
  whole() { if (this.bare !== null && this.bare !== undefined) { this.bare = null; this.app.player.update(this.p); } }
  compare() { const { player } = this.app; this.bare = this.bare === this.id ? null : this.id; player.update(this.bare === null ? this.p : F.plain(this.p, this.bare)); this.effects(); }
  groupPage() {
    const id = this.id, name = this.name(id), button = (sign, text, key, run) => { const b = el('button', 'add'); b.dataset.f = key; b.innerHTML = icon(sign); b.append(el('span', '', text)); b.onclick = run; return b; }, row = el('div', 'sl pick'), field = el('button', 'field', name); field.dataset.f = 'rename'; field.setAttribute('aria-label', `Name of the group: ${name}`); field.onclick = () => typeOver(field, t => { const now = t.trim().slice(0, 60); if (now) this.edit(`group ${now}`, p => F.setChannel(p, id, { name: now })); }); row.append(el('span', '', 'Name'), field);
    const who = button('mixer', 'Its instruments', 'who', e => under(who, this.p.tracks.map(t => ({ label: t.name, on: t.group === id, hint: t.group && t.group !== id ? `in ${this.name(t.group)}` : undefined, run: () => this.edit(t.group === id ? `${t.name}: out of ${name}` : `${t.name}: into ${name}`, p => joinGroup(p, [t.id], t.group === id ? null : id)) })), !e.detail)), end = button('trash', 'Take the group apart', 'apart', () => this.edit(`take the group ${name} apart`, p => joinGroup(p, membersOf(p, id).map(t => t.id), null))); return [row, who, end];
  }
  group(ids) { let own; this.edit(`group: ${this.called(ids)}`, p => { let q; [q, own] = makeGroup(p, ids); return q; }); if (own && groupOf(this.p, own)) { this.many.clear(); this.picking = false; this.choose(own, true); this.app.say(`The group ${this.name(own)} has its own channel now`, { label: 'Undo', now: true, run: () => this.app.undo() }); } }
  moves() {
    const { app, id } = this, ids = this.chosen(), name = this.called(ids), held = this.copied, set = k => Boolean(F.settingsOf(this.p, k).strip || F.settingsOf(this.p, k).rack); return [
      { label: 'Copy these settings', hint: 'Equalizer, compressor, effects', off: ids.length > 1 || !set(id), run: () => { this.copied = { name, ...F.settingsOf(this.p, id), scale: this.p.scale }; app.say(`Copied from ${name}. Choose another channel to paste`); } },
      { label: held ? `Paste from ${held.name}` : 'Paste settings', off: !held, run: () => { this.open = null; this.edit(`${name}: settings of ${held.name}`, p => { const q = ids.reduce((r, k) => F.setChannel(r, k, { strip: held.strip, rack: held.rack }), p), need = Object.fromEntries((held.rack || []).map(u => [`fx_${u.fx}`, held.scale[`fx_${u.fx}`] || []])); return { ...q, scale: { ...need, ...q.scale } }; }); } }, '-',
      { label: 'Take all settings away', off: !ids.some(set), run: () => { this.open = null; this.edit(`no settings: ${name}`, p => ids.reduce((q, k) => F.setChannel(q, k, { strip: undefined, rack: undefined }), p)); } },
      ...id === MIX || this.lot(id) ? [] : ['-', { label: 'Group', off: app.readOnly, sub: () => [{ label: ids.length > 1 ? 'A new group of these' : 'A new group', run: () => this.group(ids) }, ...groupsOf(this.p).map(g => ({ label: g.name, on: ids.every(k => F.channelOf(this.p, k).group === g.id), run: () => this.edit(`${name}: into ${g.name}`, p => joinGroup(p, ids, g.id)) })), { label: 'In no group', off: !ids.some(k => F.channelOf(this.p, k).group), run: () => this.edit(`${name}: in no group`, p => joinGroup(p, ids, null)) }] }, { label: 'Colour', off: app.readOnly, sub: () => colours(this, ids) }], ...ids.length > 1 ? [] : [{ label: this.picking ? 'Stop choosing several' : 'Choose several channels', hint: matchMedia('(pointer: coarse)').matches ? 'Then tap their names' : 'Or Shift or Ctrl and click', run: () => { this.picking = !this.picking; if (this.picking && this.id !== MIX) this.many = new Set([this.id]); app.say(this.picking ? 'Now press the names of the channels that belong together' : 'One channel at a time again'); } }]];
  }
  sounds() {
    const { id, app } = this, t = F.channelOf(this.p, id), used = new Set(this.p.patterns.filter(q => q.track === id).flatMap(q => q.notes.map(n => t.voices[n.x || 0]?.row ?? 0)));
    return t.rows.map((r, k) => ({ label: r, off: !used.has(k) || used.size < 2, run: () => { let own; this.edit(`own channel: ${r}`, p => { let q; [q, own] = rowOut(p, id, k); return q; }); if (own && app.index.tracks.has(own)) { this.choose(own, true); app.say(`${this.name(own)} has its own channel now`, { label: 'Undo', now: true, run: () => app.undo() }); } } }));
  }
  named() { const entry = n => ({ label: n.name, hint: n.about, run: () => this.settle(n) }), [own, any] = offered(this.p, this.id); return [...own.map(entry), '-', ...any.map(entry)]; }
  async settle(n) {
    const { app } = this, p = this.p, ids = this.chosen(), week = app.state.week, name = ids[0] === MIX ? 'the song' : this.called(ids), title = ids[0] === MIX ? 'Whole mix' : name; if (app.readOnly) return this.edit(); this.hearing?.abort(); const stop = this.hearing = new AbortController(), puts = [];
    const put = () => { this.open = null; if (app.edit(`${n.name.toLowerCase()}: ${title}`, q => puts.reduce((r, fn) => fn(r), q))) app.say(`${title}: ${n.name.toLowerCase()}`, { label: 'Undo', now: true, run: () => app.undo() }); }, there = id => id === MIX || Boolean(F.channelOf(app.project, id));
    for (const [k, id] of ids.entries()) {
      const usual = q => named(q, id, n); if (!STOPS) { puts.push(usual); continue; } app.say(`Listening to ${id === MIX ? 'the song' : this.name(id)}${ids.length > 1 ? `, ${k + 1} of ${ids.length}` : ''}`, null, 0);
      try { const fit = await fitted(p, id, n, (await import('../render.js')).renderParts, stop.signal); if (stop.signal.aborted) return; if (app.state.week !== week || app.readOnly) return hush(); if (there(id)) puts.push(fit ? fit.put : usual); } catch (e) { if (e.name === 'AbortError') return; console.error(e); puts.push(usual); }
    }
    if (puts.length) put(); else hush();
  }
  choices() { return F.EFFECTS.map(e => ({ label: e.name, hint: e.about, run: () => { const ids = this.chosen(); let i; this.edit(`add ${e.name.toLowerCase()}`, p => ids.reduce((q, id) => { const [r, k] = F.addEffect(q, id, e); i = k ?? i; return r; }, p)); if (i !== undefined && ids.length < 2) { this.open = i; this.detailed(); this.pages.fx.querySelector(`[data-f="n${i}"]`)?.scrollIntoView({ block: 'nearest' }); } } })); }
  card(u) {
    const e = F.effectOf(u), i = u.i, id = this.id, box = el('div', 'slot'), head = el('div', 'sh'), led = el('button', 'led'), name = el('button', 'fn', e?.name || u.fx.replace(/_/g, ' ')), more = el('button', 'ic'), knobs = e ? (this.open === i ? e.knobs : e.knobs.slice(0, 1)) : [], word = e?.name.toLowerCase() || 'effect'; led.append(el('i')); more.innerHTML = icon('more'); more.setAttribute('aria-label', `${name.textContent}: more`); name.dataset.f = `n${i}`; led.dataset.f = `l${i}`; more.dataset.f = `m${i}`; name.setAttribute('aria-expanded', String(this.open === i)); if (e) name.title = e.about;
    name.onclick = () => { this.open = this.open === i ? null : i; this.effects(); }; led.onclick = () => { const on = Boolean(F.slotsOf(this.p, id).find(k => k.i === i)?.off); this.edit(`${word} ${on ? 'on' : 'off'}`, p => F.switchEffect(p, id, i, on)); };
    more.onclick = ev => { const l = F.slotsOf(this.p, id), at = l.findIndex(k => k.i === i); under(more, [{ label: 'Earlier in the chain', off: at < 1, run: () => this.edit(`move ${word}`, p => F.moveEffect(p, id, i, -1)) }, { label: 'Later in the chain', off: at >= l.length - 1, run: () => this.edit(`move ${word}`, p => F.moveEffect(p, id, i, 1)) }, { label: 'Usual settings', off: !e, run: () => this.edit(`usual ${word}`, p => F.setEffect(p, id, i, e.a)) }, '-', { label: 'Remove', run: () => this.edit(`remove ${word}`, p => F.removeEffect(p, id, i)) }], !ev.detail); };
    head.append(led, name, more); box.append(head); const rows = knobs.map(n => { const put = v => this.edit(word, p => F.setEffect(p, id, i, { [n.k]: v }), `fx ${id} ${i} ${n.k}`), r = n.beats || n.choices ? chooser(n.name, () => F.steps(n, this.p), put) : slider(n.name, x => put(F.valueAt(n, x)), { usual: () => put(e.a[n.k]), type: t => { const v = F.typed(n, t); if (v !== null) put(v); } }); box.append(r); return [n, r]; });
    return { el: box, show: now => { box.classList.toggle('off', Boolean(now.off)); led.setAttribute('aria-pressed', String(!now.off)); led.setAttribute('aria-label', `${name.textContent} on`); for (const [n, r] of rows) { const v = now.a[n.k] ?? e.a[n.k]; r.show(n.beats || n.choices ? v : F.share(n, v), F.reading(n, v, this.p)); } } };
  }
}
/** what the limiters of the whole mix take away, for somebody who does not know the word */
export const limiter = (now, most, on = true) => most < 0.1 ? 'Everything fits: the limiter at the end has nothing to do.' : `The limiter holds back the loudest moments, ${on ? `now by ${now.toFixed(1)} dB, ` : ''}at most by ${most.toFixed(1)} dB. ${most < 3 ? 'That little is usual.' : most < 6 ? 'That is a lot, the hits lose their punch.' : 'That is too much: turn the whole mix or its limiter down.'}`;
const together = (l, now) => { const on = l.filter(m => m && now - m.t < 160); return on.length ? { l: Math.hypot(...on.map(m => m.l)), r: Math.hypot(...on.map(m => m.r)), t: Math.max(...on.map(m => m.t)) } : null; };   // about as loud: such a group has no sound of its own to measure
const mixRoom = (p, id) => id === MIX && roomed(p), slots = c => c?.rack || [], WORDS = { lpf: 'low-pass filter', hpf: 'high-pass filter', rlpf: 'low-pass filter', rhpf: 'high-pass filter', gverb: 'reverb', bpf: 'band filter', eq: 'equalizer', band_eq: 'equalizer', level: 'level', normaliser: 'levelling', krush: 'crusher', ping_pong: 'side-to-side delay', ixi_techno: 'filter sweep', tanh: 'saturation', panslicer: 'side-to-side gate', slicer: 'gate', pan: 'balance' };
