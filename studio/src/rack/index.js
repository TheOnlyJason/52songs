// The Channel Rack: every instrument of a section as a row. Drums are steps to click, the others a small picture of their notes.
// What it does to the song is in steps.js; the sounds to choose from in picker.js; songs of one's own in songs.js.
import * as M from '../model.js';
import * as R from './steps.js';
import { Board } from '../shell.js';
import { barOf } from '../theory.js';
import { CMD, dialog, icon, say, under } from '../ui.js';
import { pick } from './picker.js';

const NEXT = { x: 'X', X: 'o', o: 'x' }, SAYS = { x: 'usual', X: 'loud', o: 'soft' }, COLOURS = Object.values(M.COLORS);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const button = (cls, name, inner) => { const b = el('button', cls); b.innerHTML = inner; b.setAttribute('aria-label', name); b.title = name; return b; }, per = v => `${Math.round(v * 100)} %`, side = v => v ? `${Math.round(Math.abs(v) * 100)} % ${v < 0 ? 'left' : 'right'}` : 'middle', count = (k, one) => `${k} ${one}${k === 1 ? '' : 's'}`;
const kept = (k, v) => { try { if (v === undefined) return localStorage.getItem(`52songs-studio/rack-${k}`); localStorage.setItem(`52songs-studio/rack-${k}`, v); } catch { /* fine */ } return null; };

export class Rack extends Board {
  constructor(host, app) {
    super(host, app); host.classList.add('rack'); Object.assign(this, { section: 0, page: 0, bars: +kept('bars') || 1, size: kept('size') || '16', brush: 'x', chase: kept('chase') === '1', cur: null, col: 0, fold: new Map(), rows: [], cols: [], touched: 0, copied: null, week: null });
    this.bar = el('div', 'tools'); this.list = el('div', 'rows'); this.list.tabIndex = -1; host.append(this.bar, this.list); this.scroll = this.list; this.toolbar(); this.hands();
    app.on(what => { if (what.has('week')) this.fresh(); if (!host.hidden && ['project', 'clip', 'side', 'week', 'desk', 'mode'].some(k => what.has(k))) this.draw(); });
    app.on(what => { const now = app.state.clip, fresh = now !== this.known; this.known = now; if (what.has('clip') && fresh && !what.has('week') && !this.mine) {   // (every edit tells of 'clip', too)
      const c = app.index.clips.get(app.state.clip), t = c && M.trackOf(this.p, c.id); if (t && this.cur?.track !== t.id) { this.cur = this.first(t); this.seek = true; } this.look(c); } }); this.fresh();
  }
  get p() { return this.app.project; }
  /** another song: at the section where the playhead or the open block is */
  fresh() { const { app } = this; this.known = app.state.clip; this.cur = null; this.copied = null; this.fold = new Map(); this.section = this.page = 0; if (!this.p) return; const kit = this.p.tracks.find(t => t.kind === 'drums' && t.role !== 'fx') || this.p.tracks[0]; if (kit) this.cur = this.first(kit); this.seek = true; if (app.spot !== null) this.go(app.spot); else this.look(app.index.clips.get(app.state.clip)); }
  first(t) { return { track: t.id, row: t.kind === 'drums' ? 0 : null }; }
  /** go to where this block plays, unless it plays in the view already */
  look(c) { if (!c || !this.p) return; const v = this.view; if (c.t < v.from + v.step * v.count - 1e-3 && c.t + c.len > v.from + 1e-3) return; this.go(c.t); }
  /** show the bar in which this beat lies */
  go(beat) { this.section = R.sectionAt(this.p, beat); const s = this.p.sections[this.section]; this.page = Math.max(Math.floor((beat - s.t) / this.span + 1e-6), 0); if (!this.host.hidden) this.draw(); }

  // ---- what is in view
  get narrow() { const w = this.host.clientWidth; return w < 640 || (matchMedia('(pointer: coarse)').matches && w < 900); }
  get grid() { return R.sizeOf(this.p, this.size); }
  /** bars side by side: one where two would be too fine to aim at */
  get wide() { const n = this.p.bar / this.grid.beats; return this.narrow || n * 2 > 48 || (matchMedia('(pointer: coarse)').matches && n * 72 > this.host.clientWidth - 260) ? 1 : this.bars; }
  get span() { return this.p.bar * this.wide; }
  get view() { const s = this.p.sections[Math.min(this.section, this.p.sections.length - 1)], step = this.grid.beats, from = M.round(s.t + this.page * this.span); return { from, step, count: Math.max(Math.round(Math.min(this.span, Math.max(s.t + s.len - from, step)) / step), 1) }; }
  get pages() { return Math.max(Math.ceil(this.p.sections[this.section].len / this.span - 1e-6), 1); }
  /** the row the tools are for */
  get row() { const t = this.cur && this.app.index.tracks.get(this.cur.track); if (t && (t.kind !== 'drums' || this.cur.row === null || t.rows[this.cur.row] !== undefined)) return { t, row: t.kind === 'drums' ? this.cur.row : null }; return null; }

  // ---- the page asks
  fit() { if (this.host.clientWidth) this.draw(); }
  ask() { cancelAnimationFrame(this.tick); if (this.host.hidden || !this.p) return; this.shine(); if (this.app.player.playing) this.tick = requestAnimationFrame(() => this.ask()); }
  home() { this.fresh(); if (!this.host.hidden) this.draw(); }
  /** the beat in view that is the same place of the loop as this one: a loop of one bar shows its light in every round */
  here(at, v) { if (at >= v.from && at < v.from + v.step * v.count) return at; const t = this.cur?.track, a = t && R.blockAt(this.p, t, v.from), b = a && R.blockAt(this.p, t, at); return b?.q === a?.q && b ? v.from + (((b.local - a.local) % a.q.len) + a.q.len) % a.q.len : at; }
  /** the steps that sound now */
  shine() {
    const at = this.app.spot, on = this.app.player.playing && at !== null; if (on && performance.now() - this.touched > 8000) { const i = R.sectionAt(this.p, at), w = this.view; if (i !== this.section || (this.chase && (at < w.from - 1e-3 || at >= w.from + w.step * w.count))) { if (i !== this.section || this.chase) { this.section = i; this.page = this.chase ? Math.max(Math.floor((at - this.p.sections[i].t) / this.span + 1e-6), 0) : 0; this.draw(); } } }
    const v = this.view, k = on ? Math.floor((this.here(at, v) - v.from) / v.step + 1e-3) : -1, now = k >= 0 && k < v.count ? k : -1; if (now === this.now) return; for (const e of this.cols[this.now] || []) e.classList.remove('now'); for (const e of this.cols[now] || []) e.classList.add('now'); this.now = now;
  }

  // ---- the tools above the rows
  toolbar() {
    const { bar, app } = this, seg = (name, list, get, set) => { const g = el('div', 'seg'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', name); g.append(...list.map(([v, label, title]) => { const b = el('button', '', label); b.setAttribute('role', 'radio'); b.dataset.v = v; b.title = title || name; b.onclick = () => set(v); return b; })); g.show = () => { for (const b of g.children) { const on = b.dataset.v === String(get()); b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; } }; g.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const l = [...g.children], b = l[(l.findIndex(x => x.tabIndex === 0) + d + l.length) % l.length]; b.click(); b.focus(); e.preventDefault(); e.stopPropagation(); }; return g; };
    this.part = el('button', 'field part'); this.part.title = 'The section you see'; this.part.onclick = e => under(e.currentTarget, this.partMenu()); this.back = button('ic', 'The bars before', icon('down')); this.on = button('ic', 'The next bars', icon('down')); this.back.classList.add('left'); this.on.classList.add('right'); this.where = el('output', 'where'); this.back.onclick = () => this.turn(-1); this.on.onclick = () => this.turn(1);
    this.follow = button('ic', 'Turn the pages while it plays', icon('follow')); this.follow.onclick = () => { this.chase = !this.chase; kept('chase', this.chase ? '1' : '0'); this.touched = 0; this.draw(); };
    this.many = seg('Steps in view', [[1, '16'], [2, '32']], () => this.wide, v => { const at = this.view.from; this.bars = +v; kept('bars', v); this.go(at); }); this.fine = el('button', 'field'); this.fine.title = 'Size of a step'; this.fine.onclick = e => under(e.currentTarget, R.sizes(this.p).map(s => ({ label: s.label, on: s.id === this.grid.id, run: () => { const at = this.view.from; this.size = s.id; kept('size', s.id); this.go(at); } })));
    this.level = seg('How loud a click is', [['o', 'Soft'], ['x', 'Usual'], ['X', 'Loud']], () => this.brush, v => { this.brush = v; this.draw(); });  this.level.classList.add('level');
    this.swing = el('label', 'slide swing'); this.swing.title = 'Swing: every second 16th comes later, in the whole song'; this.swing.innerHTML = '<span>Swing</span><input type="range" min="0" max="1" step="0.01" aria-label="Swing"><output></output>'; const s = this.swing.children[1]; s.oninput = () => app.edit('swing', p => R.setSwing(p, +s.value), { merge: this.held('swing') }); s.ondblclick = () => app.edit('swing off', p => R.setSwing(p, 0));
    this.fill = el('button', '', 'Fill'); this.fill.title = 'Fill the chosen row'; this.fill.onclick = e => this.need() && under(e.currentTarget, this.fillMenu()); this.left = button('ic', 'The chosen row one step earlier', icon('down')); this.right = button('ic', 'The chosen row one step later', icon('down')); this.left.classList.add('left'); this.right.classList.add('right'); this.left.onclick = () => this.shift(-1); this.right.onclick = () => this.shift(1);
    this.add = el('button', 'add'); this.add.innerHTML = `${icon('plus')}<span>Add</span>`; this.add.setAttribute('aria-label', 'Add a sound'); this.add.onclick = e => under(e.currentTarget, this.addMenu());
    const place = el('div', 'group place'), look = el('div', 'group look'), row = el('div', 'group tool-row'), more = el('div', 'hits'); place.append(this.part, this.back, this.where, this.on, this.follow); look.append(this.many, this.fine); row.append(this.fill, this.left, this.right); more.append(look, this.level, row, this.swing); bar.append(place, more, el('span', 'gap'), this.add);
  }
  partMenu() {
    const { app, p } = this, i = this.section, s = p.sections[i], off = app.readOnly;
    return [...p.sections.map((k, n) => ({ label: k.name, hint: `bar ${barOf(k.t, p)}`, on: n === i, run: () => { this.section = n; this.page = 0; this.touch(); this.draw(); } })), '-', { label: 'Hear it over and over', run: () => app.do.sections.loop(i) }, this.narrow && { label: 'Swing', hint: per(p.swing || 0), off, run: () => this.swingPanel() }, { label: 'New, empty section after it', off, run: () => { const bars = Math.max(Math.round(s.len / p.bar), 1); let n = 2; while (p.sections.some(k => k.name === `Part ${n}`)) n++; if (app.edit('new section', q => R.newSection(q, i, bars * p.bar, `Part ${n}`))) { this.section = i + 1; this.page = 0; this.touch(); this.draw(); const { player } = app; if (!player.playing) { player.rest = player.home = this.p.sections[i + 1].t; player.tell('seek'); } say(`Part ${n} is empty: click its first steps`); } } }, { label: 'A copy of it right after it', off, run: () => { app.do.sections.repeat(i); this.section = i + 1; this.page = 0; this.draw(); } }];
  }
  swingPanel() { const box = el('div', 'panel'), l = el('label', 'wide'), i = el('input'), o = el('output'), show = () => { o.textContent = per(this.p.swing || 0); }; Object.assign(i, { type: 'range', min: 0, max: 1, step: 0.01, value: this.p.swing || 0 }); i.oninput = () => { this.app.edit('swing', p => R.setSwing(p, +i.value), { merge: this.held('swing') }); show(); }; show(); l.append(el('span', '', 'Swing'), i, o); box.append(l, el('p', '', 'Every second 16th comes later, in the whole song.')); dialog('Swing', box, [], { light: true }); }
  turn(d) { const n = this.page + d; this.touch(); if (n >= 0 && n < this.pages) this.page = n; else { const i = this.section + d; if (!this.p.sections[i]) return; this.section = i; this.page = d > 0 ? 0 : this.pages - 1; } this.draw(); }
  addMenu() { const kits = this.p.tracks.filter(t => t.kind === 'drums'), off = this.app.readOnly; return [...kits.map(t => ({ label: kits.length > 1 ? `A drum in ${t.name}` : 'A drum', off, run: () => this.addDrum(t.id) })), !kits.length && { label: 'A drum', off, run: () => this.addDrum(null) }, { label: 'An instrument', off, run: () => this.addInstrument() }]; }
  need() { const r = this.row; if (r && (r.t.kind !== 'drums' || r.row !== null)) return r; const t = this.p.tracks.find(k => k.kind === 'drums'); if (!t) { say('Add a drum first'); return null; } this.choose({ track: t.id, row: 0 }); return this.row; }
  fillMenu() {
    const r = this.row, off = !r || r.t.kind !== 'drums' || this.app.readOnly, name = off ? '' : r.t.rows[r.row], put = (label, n, first = 0) => ({ label, off, run: () => this.change(`fill ${name}`, (p, v) => R.fillRow(p, r.t.id, r.row, v, n, first)) }), g = this.grid.group;
    return [{ title: off ? 'Choose a drum first' : name }, put('Every step', 1), g % 2 === 0 && put('Every 2nd step', 2), g % 3 === 0 && put('Every 3rd step', 3), g % 4 === 0 && put('Every 4th step', 4), g === 6 && put('Every 6th step', 6), g % 3 !== 0 && put('Every 8th step', 8), g % 2 === 0 && put('Between the beats', g, g / 2), '-', { label: 'Clear the row', off, run: () => this.clear() }];
  }

  // ---- changing the chosen row
  touch() { this.touched = performance.now(); }
  /** one step for the steps in view; fn(project, view) */
  change(label, fn, opts) { const v = this.view; this.touch(); const ok = this.app.edit(label, p => fn(p, v), opts); if (ok) this.open(); return ok; }
  /** the loop of the chosen row is the one that the piano roll shows, too */
  open(beat = this.view.from) { const c = this.cur && R.blockAt(this.p, this.cur.track, beat)?.c; if (!c) return; this.mine = true; try { if (this.app.state.clip !== c.id || this.app.state.sel.size) this.app.select([], c.id); } finally { this.mine = false; } }
  choose(cur) { if (this.cur?.track === cur.track && this.cur?.row === cur.row) return; this.cur = cur; this.open(); this.draw(); }
  shift(d) { const r = this.need(); if (r && !this.change(`${r.row === null ? r.t.name : r.t.rows[r.row]} ${d < 0 ? 'earlier' : 'later'}`, (p, v) => R.shiftRow(p, r.t.id, r.row, v, d)) && !this.app.readOnly) say('Nothing plays there yet'); }
  clear() { const r = this.need(); if (r?.t.kind === 'drums') this.change(`delete hits of ${r.t.rows[r.row]}`, (p, v) => R.clearHits(p, R.cells(p, r.t.id, r.row, v.from, v.step, v.count).flat())); }
  copy() { const r = this.need(); if (r?.t.kind !== 'drums') return say('Choose a drum first'); this.copied = R.copyRow(this.p, r.t.id, r.row, this.view); say(`${r.t.rows[r.row]} copied`); }
  paste() { const r = this.need(); if (!this.copied) return say('Copy a row first'); if (r?.t.kind === 'drums') this.change(`paste into ${r.t.rows[r.row]}`, (p, v) => R.pasteRow(p, r.t.id, r.row, v, this.copied)); }
  /** let the last hit be heard, unless the song plays anyway */
  taste(track, row, beat) { const { app } = this; if (app.player.playing) return; const h = R.cells(this.p, track, row, beat, this.view.step, 1)[0].at(-1); if (h) app.player.audition(h.c, h.m, track); }

  // ---- clicking and pulling over the steps
  hands() {
    addEventListener('pointerdown', () => { this.down = true; this.grip = (this.grip || 0) + 1; }, true); for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => { this.down = false; }, true);
    const { list } = this, cell = e => { const s = e?.closest?.('.st'); return s && list.contains(s) ? { s, r: this.rows[+s.parentNode.dataset.r], k: +s.dataset.k } : null; }; let pull = null, serial = 0, held = 0;
    const set = (r, k, to, key) => { const v = this.view, beat = M.round(v.from + k * v.step), hits = R.cells(this.p, r.track, r.row, beat, v.step, 1)[0], name = r.name, last = this.app.model.last; if (last?.merge === key) last.at = Date.now();   // pulled slowly it is still one step to undo
      const ok = to === '-' ? hits.length && this.app.edit(`delete ${name}`, p => R.clearHits(p, hits), { merge: key }) : hits.length ? this.app.edit(`${name} ${SAYS[to]}`, p => R.levelHits(p, r.track, r.row, hits, R.LOUD[to]), { merge: key }) : this.app.edit(`add ${name}`, p => R.setHit(p, r.track, r.row, beat, { v: R.LOUD[to], len: Math.max(this.span, this.p.bar) }), { merge: key });
      if (ok) { this.open(beat); if (to !== '-') this.taste(r.track, r.row, beat); } this.col = k; return ok; };
    this.set = set; const state = (r, k) => r.now?.[k] || '-', start = (c, e, loud) => { const was = state(c.r, c.k), brush = loud ? 'X' : this.brush, to = was === '-' || (was !== brush && (brush !== 'x' || loud)) ? brush : '-'; pull = { r: c.r, to, key: `rack${++serial}`, last: c.k, id: e.pointerId }; set(c.r, c.k, to, pull.key); };
    list.addEventListener('pointerdown', e => {
      const row = e.target.closest('.rr'); if (row) { const r = this.rows[+row.dataset.r]; if (r && r.kind !== 'kit' && (this.cur?.track !== r.track || this.cur?.row !== r.row)) { if (this.narrow) { pull = e.target.closest('button') ? null : { pick: r, x: e.clientX, y: e.clientY, id: e.pointerId }; return; } this.choose({ track: r.track, row: r.row }); } } const c = cell(e.target); if (!c || c.r.kind !== 'drum') return; this.touch(); this.finger = e.pointerType === 'mouse' ? 0 : performance.now();
      if (e.button === 2 || (e.button === 0 && e.ctrlKey && CMD === 'Cmd')) return; if (e.button) return; if (e.pointerType === 'mouse') { e.preventDefault(); start(c, e, e.shiftKey); return; }
      pull = { wait: c, x: e.clientX, y: e.clientY, id: e.pointerId }; clearTimeout(held); held = setTimeout(() => { if (pull?.wait) { pull = null; const w = state(c.r, c.k); set(c.r, c.k, w === '-' ? 'X' : NEXT[w], `rack${++serial}`); navigator.vibrate?.(8); } }, 420);   // a finger that rests: loud, soft, usual
    });
    const over = e => { const c = cell(document.elementFromPoint(e.clientX, e.clientY)); if (!c || c.r !== pull.r) return; const from = pull.last, d = Math.sign(c.k - from); if (!d) return; for (let k = from + d; ; k += d) { if (state(pull.r, k) !== pull.to) set(pull.r, k, pull.to, pull.key); if (k === c.k) break; } pull.last = c.k; };
    addEventListener('pointermove', e => { if (!pull || e.pointerId !== pull.id) return; if (pull.pick) { if (Math.hypot(e.clientX - pull.x, e.clientY - pull.y) > 9) pull = null; return; } if (pull.wait) { if (Math.hypot(e.clientX - pull.x, e.clientY - pull.y) < 9) return; clearTimeout(held); const c = pull.wait; if (Math.abs(e.clientX - pull.x) < Math.abs(e.clientY - pull.y)) { pull = null; return; } start(c, e); } pull.r = this.rows.find(r => r.key === pull.r.key) || pull.r; over(e); });
    addEventListener('pointerup', e => { clearTimeout(held); if (!pull || e.pointerId !== pull.id) return; if (pull.pick) { this.choose({ track: pull.pick.track, row: pull.pick.row }); pull = null; return; } if (pull.wait) { const c = pull.wait; start(c, e); } pull = null; }); addEventListener('pointercancel', () => { clearTimeout(held); pull = null; });
    list.addEventListener('click', e => { const c = cell(e.target); if (c && !e.detail && c.r.kind === 'drum') { this.choose({ track: c.r.track, row: c.r.row }); const w = state(c.r, c.k); set(c.r, c.k, w === '-' ? this.brush : '-', `rack${++serial}`); } });
    list.addEventListener('contextmenu', e => { const c = cell(e.target); e.preventDefault(); if (e.pointerType === 'touch' || performance.now() - (this.finger || -1e4) < 2500) return; if (c && c.r.kind === 'drum') { this.choose({ track: c.r.track, row: c.r.row }); const w = state(c.r, c.k); return void set(c.r, c.k, w === '-' ? 'X' : NEXT[w], `rack${++serial}`); } const row = e.target.closest('.rr'); if (row && !matchMedia('(pointer: coarse)').matches) this.app.menu(this.rowMenu(this.rows[+row.dataset.r]), e.clientX, e.clientY); });
  }
  key(e) {
    const mod = e.ctrlKey || e.metaKey, low = e.key.length === 1 ? e.key.toLowerCase() : e.key, d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key], r = this.row;
    if (mod) { const m = { c: () => this.copy(), x: () => { this.copy(); this.clear(); }, v: () => this.paste(), d: () => {}, a: () => {} }[low]; if (m) m(); return Boolean(m); }
    if (d) {
      if (e.altKey) { if (d[1]) this.shift(d[1]); else if (r?.t.kind === 'drums' && r.row !== null) { const i = this.rows.find(x => x.track === r.t.id && x.row === r.row), w = i?.now?.[this.col]; if (w && w !== '-') this.set(i, this.col, d[0] < 0 ? w === 'o' ? 'x' : 'X' : w === 'X' ? 'x' : 'o', `rackkey${this.col}`); } return true; }
      const live = this.rows.filter(x => x.kind !== 'kit'); let i = live.findIndex(x => x.track === this.cur?.track && x.row === this.cur?.row); const in_ = document.activeElement?.closest?.('.st'); if (i < 0) i = 0; else if (in_) { i = Math.min(Math.max(i + d[0], 0), live.length - 1); const n = this.view.count; let k = this.col + d[1]; if (k < 0 || k >= n) { if (!((k < 0 && !this.page && !this.section) || (k >= n && this.page === this.pages - 1 && this.section === this.p.sections.length - 1))) { this.turn(d[1]); k = k < 0 ? this.view.count - 1 : 0; } else k = this.col; } this.col = k; }
      const to = live[i]; if (!to) return true; this.touch(); this.choose({ track: to.track, row: to.row }); this.col = Math.min(this.col, this.view.count - 1); const now = this.rows.find(x => x.key === to.key); (now.kind === 'drum' ? now.steps[this.col] : now.pic)?.focus(); document.body.classList.add('bykey'); now.el.scrollIntoView({ block: 'nearest' }); return true;
    }
    if (/^(Delete|Backspace)$/.test(e.key)) { const i = r && this.rows.find(x => x.track === r.t.id && x.row === r.row); if (i?.now?.[this.col] && i.now[this.col] !== '-') this.set(i, this.col, '-', 'rackdel'); return true; }
    if (low === 'm') { if (r) this.mute(r.t.id, r.row); return true; } if (low === 'Enter' && r?.t.kind === 'notes') { this.notes(r.t.id); return true; } return /^[snpqd]$/.test(low) || low === 'Enter';
  }

  // ---- settings of a row
  settings(track, row) { const t = this.app.index.tracks.get(track); return row === null ? { vol: t.vol ?? 1, pan: t.pan || 0, mute: Boolean(t.mute) } : R.rowSettings(t, row); }
  nameOf(track, row) { const t = this.app.index.tracks.get(track); return row === null ? t.name : t.rows[row]; }
  /** a merge key that holds as long as the hand is down, however slowly it pulls */
  held(key) { const k = `${key} ${this.grip || 0}`, l = this.app.model.last; if (this.down && l?.merge === k) l.at = Date.now(); return k; }
  setting(track, row, what, value) { const name = this.nameOf(track, row), v = M.round(value); this.app.edit(`${name} ${what === 'pan' ? 'balance' : 'volume'}`, p => row === null ? M.setTrack(p, track, { [what]: v }) : R.setRow(p, track, row, { [what]: v }), { merge: this.held(`rack ${what} ${track} ${row}`) }); }
  mute(track, row) { const s = this.settings(track, row), name = this.nameOf(track, row); this.app.edit(`${s.mute ? 'unmute' : 'mute'} ${name}`, p => row === null ? M.setTrack(p, track, { mute: !s.mute }) : R.setRow(p, track, row, { mute: !s.mute })); }
  /** the loop of a melodic instrument in the piano roll; where nothing plays, a new empty one */
  notes(track) {
    const { app } = this, v = this.view, end = v.from + v.step * v.count; let c = null; for (let b = v.from; b < end && !c; b += Math.min(1, v.step * 4)) c = R.blockAt(this.p, track, b)?.c; if (!c && app.readOnly) return app.edit();
    if (!c) { let id; if (!app.edit('new loop', p => { const [q, made] = R.newLoop(p, track, v.from, this.p.bar * 2); id = made; return q; })) return; c = app.index.clips.get(id); app.views.notes.auto = c.p; app.set({ draw: true }); say('An empty loop: draw its notes with the pencil'); }
    this.cur = { track, row: null }; this.mine = true; app.select([], c.id); this.mine = false; app.set({ desk: 'notes', panel: 'notes' });
  }
  rowMenu(r) {
    const { app } = this, off = app.readOnly, t = app.index.tracks.get(r.track), drum = r.kind === 'drum', solo = Boolean(t.solo), at = this.p.tracks.indexOf(t), kit = r.kind === 'kit', lines = drum ? t.rows.length : this.p.tracks.length, i = drum ? r.row : at;
    const go = d => app.edit(`move ${r.name}`, p => drum ? R.moveRow(p, t.id, r.row, r.row + d) : R.moveTrack(p, t.id, d)) && drum && this.choose({ track: t.id, row: r.row + d });
    return [{ title: r.name }, r.kind === 'notes' && { label: 'Open its notes', run: () => this.notes(t.id) }, !kit && { label: 'Another sound', off, run: () => this.swap(r) }, { label: 'Volume and balance', off, run: () => this.panel(r) }, kit && { label: 'Add a drum', off, run: () => this.addDrum(t.id) }, { label: 'Rename', off, run: () => this.rename(r) }, !drum && { label: 'Colour', off, sub: () => COLOURS.map((c, n) => ({ label: ['Yellow', 'Orange', 'Pink', 'Violet', 'Blue', 'Green', 'Red', 'Lilac', 'Grey', 'Indigo'][n], on: t.color === c, run: () => app.edit(`colour of ${t.name}`, p => M.setTrack(p, t.id, { color: c })) })) },
      '-', drum && { label: 'Fill', off, sub: () => { this.choose({ track: t.id, row: r.row }); return this.fillMenu(); } }, drum && { label: 'Copy its steps', key: 'Ctrl C', run: () => { this.choose({ track: t.id, row: r.row }); this.copy(); } }, drum && { label: 'Paste steps here', key: 'Ctrl V', off: off || !this.copied, run: () => { this.choose({ track: t.id, row: r.row }); this.paste(); } }, !kit && { label: 'One step earlier', key: 'Alt Left', off, run: () => { this.choose({ track: t.id, row: r.row }); this.shift(-1); } }, !kit && { label: 'One step later', key: 'Alt Right', off, run: () => { this.choose({ track: t.id, row: r.row }); this.shift(1); } }, !kit && '-',
      { label: r.set.mute ? 'Unmute' : 'Mute', off, run: () => this.mute(t.id, r.row) }, !drum && { label: solo ? 'Hear all again' : 'Hear only this', off, run: () => app.do.tracks.solo(t.id) }, { label: 'Move up', off: off || i === 0, run: () => go(-1) }, { label: 'Move down', off: off || i === lines - 1, run: () => go(1) }, { label: kit ? 'Remove the whole kit' : 'Remove', off, run: () => this.remove(r) }];
  }
  loopMenu(track) {
    const { app } = this, off = app.readOnly, at = R.blockAt(this.p, track, this.view.from), b = this.p.bar, l = R.loopsOf(this.p, track, this.view.from); this.cur = this.cur?.track === track ? this.cur : { track, row: app.index.tracks.get(track).kind === 'drums' ? 0 : null };
    return [{ title: 'What plays here' }, ...(l.length > 12 ? l.filter(q => q.here) : l).map(q => ({ label: q.name, hint: q.notes ? '' : 'empty', on: q.here, off: off && !q.here, run: () => !q.here && this.change(`play ${q.name}`, (p, v) => R.useLoop(p, track, v.from, q.id)) })), '-', { label: 'Try a variation: a copy to change', off: off || !at, run: () => this.another(track, false) }, { label: 'Start again with an empty one', off: off || !at, run: () => this.another(track, true) }, at && '-', at && { title: 'Length of the loop' }, ...(at ? [1, 2, 4, 8].map(k => ({ label: count(k, 'bar'), on: Math.abs(at.q.len - k * b) < 1e-3, off, run: () => this.change('loop length', p => R.loopLength(p, at.q.id, k * b)) })) : [])];
  }
  another(track, empty) { if (this.change(empty ? 'an empty loop' : 'a variation', (p, v) => R.anotherLoop(p, track, v.from, { empty })[0])) say(empty ? 'An empty loop plays here now. The one before is still in the list.' : 'You change a copy now. The loop before is still in the list.', { label: 'Undo', now: true, run: () => this.app.undo() }); }
  remove(r) { const { app } = this; if (app.edit(`delete ${r.name}`, p => r.kind === 'drum' ? R.removeRow(p, r.track, r.row) : M.removeTrack(p, r.track))) { this.cur = null; this.draw(); say(`${r.name} removed`, { label: 'Undo', now: true, run: () => app.undo() }); } }
  rename(r) {
    const f = el('input', 'wide-field'); f.type = 'text'; f.maxLength = 40; f.value = r.name; f.setAttribute('aria-label', 'Name'); const go = () => this.app.edit(`rename ${r.name}`, p => r.kind === 'drum' ? R.renameRow(p, r.track, r.row, f.value) : R.renameTrack(p, r.track, f.value)), d = dialog('Rename', f, [{ label: 'Rename', main: true, run: go }], { light: true }); f.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); d.close(); } }; f.focus(); f.select();
  }
  panel(r) {
    const box = el('div', 'panel'), line = (name, lo, hi, get, set, words, usual) => { const l = el('label', 'wide'), s = el('span', '', name), i = el('input'), o = el('output'); Object.assign(i, { type: 'range', min: lo, max: hi, step: 0.01, value: get() }); const show = () => { o.textContent = words(get()); i.setAttribute('aria-valuetext', o.textContent); }; i.oninput = () => { set(+i.value); show(); }; i.ondblclick = () => { set(usual); i.value = usual; show(); }; show(); l.append(s, i, o); return l; }, s = () => this.settings(r.track, r.row);
    box.append(line('Volume', 0, 1.6, () => s().vol, v => this.setting(r.track, r.row, 'vol', v), per, 1), line('Balance', -1, 1, () => s().pan, v => this.setting(r.track, r.row, 'pan', Math.abs(v) < 0.04 ? 0 : v), side, 0)); dialog(r.name, box, [], { light: true });
  }
  swap(r) {
    const t = this.app.index.tracks.get(r.track), { sounds } = this.app, now = () => { const k = this.app.index.tracks.get(r.track); return r.kind === 'drum' ? k?.sounds?.[r.row] : k?.sound; }, key = `swap${Date.now()}`, last = this.app.model;
    pick(this.app, { title: `Another sound for ${r.name}`, drums: t.kind === 'drums', now, like: r.name, use: s => { if (last.last?.merge === key) last.last.at = Date.now(); const ok = this.app.edit(`${r.name}: ${s.name}`, p => { const set = r.kind === 'drum' && R.rowSettings(p.tracks.find(k => k.id === r.track), r.row), [q] = sounds.put(p, r.track, s.id, set ? { row: r.row } : {}); return set ? R.setRow(q, r.track, r.row, set) : q; }, { merge: key }); if (ok) this.hearRow(r.track, r.row); } });
  }
  hearRow(track, row) { const { app } = this; if (app.player.playing) return; const t = app.index.tracks.get(track), x = Math.max(t.voices.findIndex(v => (v.row ?? 0) === (row ?? v.row ?? 0)), 0), n = this.p.patterns.find(q => q.track === track)?.notes.find(m => (m.x || 0) === x); app.player.audition(null, { t: 0, n: t.kind === 'drums' ? 60 : n?.n ?? (t.role === 'bass' ? 36 : 60), l: 1, x }, track); }
  addDrum(track) {
    pick(this.app, { title: 'Add a drum', drums: true, close: true, use: s => { let id = track, row = 0; if (this.app.edit(`add ${s.name}`, p => { if (!track) { const [q, made] = this.app.sounds.put(p, null, s.id, { name: 'Drums' }); id = made; return q; } const [q, r] = R.addRow(p, track, { name: s.name, voice: s.voice, id: s.id, ...this.app.sounds.needs(s) }); row = r; return q; })) { this.fold.set(id, false); this.choose({ track: id, row }); this.rows.find(r => r.track === id && r.row === row)?.el.scrollIntoView({ block: 'nearest' }); this.hearRow(id, row); say(`${s.name} added: click its steps`); } } });
  }
  addInstrument() { pick(this.app, { title: 'Add an instrument', drums: false, close: true, use: s => { let id; if (this.app.edit(`add ${s.name}`, p => { const [q, made] = this.app.sounds.put(p, null, s.id); id = made; return q; })) { this.choose({ track: id, row: null }); this.rows.find(r => r.track === id)?.el.scrollIntoView({ block: 'nearest' }); this.hearRow(id, null); say(`${s.name} added`, { label: 'Draw its notes', run: () => this.notes(id) }, 7000); } } }); }

  // ---- drawing
  /** a small knob: pull up and down, arrow keys, double-click for the usual value */
  knob(r, what) {
    const pan = what === 'pan', lo = pan ? -1 : 0, hi = pan ? 1 : 1.6, usual = pan ? 0 : 1, b = el('span', `knob ${what}`), get = () => this.settings(r.track, r.row)[what], set = v => this.setting(r.track, r.row, what, Math.min(Math.max(Math.abs(v - usual) < 0.025 ? usual : v, lo), hi)); b.tabIndex = 0; b.setAttribute('role', 'slider'); b.setAttribute('aria-label', `${r.name}: ${pan ? 'balance' : 'volume'}`); b.setAttribute('aria-valuemin', lo); b.setAttribute('aria-valuemax', hi);
    b.onpointerdown = e => { if (e.button) return; e.preventDefault(); b.setPointerCapture(e.pointerId); const y = e.clientY, x = e.clientX, from = get(); b.onpointermove = m => set(from + ((y - m.clientY) + (pan ? m.clientX - x : 0)) / 110 * (hi - lo) / 1.6); b.onpointerup = b.onpointercancel = () => { b.onpointermove = null; }; }; b.ondblclick = () => set(usual); b.onkeydown = e => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const now = get(); this.setting(r.track, r.row, what, Math.min(Math.max(now + d * 0.05, lo), hi)); };
    b.show = v => { b.style.setProperty('--turn', `${(v - lo) / (hi - lo) * 270 - 135}deg`); b.title = pan ? `Balance: ${side(v)}` : `Volume ${per(v)}`; b.setAttribute('aria-valuenow', v); b.setAttribute('aria-valuetext', pan ? side(v) : per(v)); }; return b;
  }
  make(r, i) {
    const e = el('div', `rr ${r.kind}`); e.dataset.r = i; e.style.setProperty('--c', r.color); r.el = e; r.led = button('led', `Mute ${r.name}`, '<i></i>'); r.led.onclick = () => this.mute(r.track, r.row); r.name_ = el('button', 'name'); r.name_.append(el('span', '', r.name)); r.name_.onclick = ev => r.kind === 'kit' ? this.folded(r) : r.kind === 'notes' && !this.narrow ? this.choose({ track: r.track, row: null }) : this.choose({ track: r.track, row: r.row }); r.vol = this.knob(r, 'vol'); r.pan = this.knob(r, 'pan'); r.more = button('ic more', `More for ${r.name}`, icon('more')); r.more.onclick = ev => under(ev.currentTarget, this.rowMenu(r)); const head = el('div', 'hd'); head.append(r.led, r.name_, r.vol, r.pan);
    if (r.kind === 'kit') { r.name_.prepend(el('i', 'arrow')); r.name_.title = 'Show or hide its drums'; }
    r.line = el('div', r.kind === 'drum' ? 'steps' : r.kind === 'kit' ? 'kitline' : 'picture'); r.line.dataset.r = i; if (r.kind === 'drum') { r.line.setAttribute('role', 'group'); r.line.setAttribute('aria-label', `${r.name}, steps`); }
    if (r.kind === 'notes') { r.pic = button('pic', `Notes of ${r.name}`, '<canvas></canvas><span></span>'); r.pic.onclick = () => this.notes(r.track); r.line.append(r.pic); } if (r.kind !== 'drum') { r.loop = el('button', 'loop'); r.loop.title = 'What plays here: other loops, variations, the length'; r.loop.onclick = ev => under(ev.currentTarget, this.loopMenu(r.track)); r.line.append(r.loop); }
    e.append(head, r.line, r.more); return e;
  }
  folded(r) { this.fold.set(r.track, !this.closed(r.track)); this.draw(); }
  closed(id) { const t = this.app.index.tracks.get(id); return this.fold.get(id) ?? t.role === 'fx'; }
  draw() {
    const { p, app, list } = this; if (!p || !this.host.clientWidth) return; this.section = Math.min(this.section, p.sections.length - 1); this.page = Math.min(this.page, this.pages - 1); const v = this.view, narrow = this.narrow, group = this.grid.group, s = p.sections[this.section]; this.host.classList.toggle('narrow', narrow);
    const want = p.tracks.flatMap(t => t.kind === 'drums' ? [{ kind: 'kit', track: t.id, row: null, name: t.name, color: t.color, key: t.id }, ...(this.closed(t.id) ? [] : t.rows.map((n, row) => ({ kind: 'drum', track: t.id, row, name: n, color: t.color, key: `${t.id}/${row}` })))] : [{ kind: 'notes', track: t.id, row: null, name: t.name, color: t.color, key: t.id }]);
    const print = JSON.stringify([p.week, want]); if (print !== this.print) { this.print = print; const top = list.scrollTop; this.rows = want; list.replaceChildren(...want.map((r, i) => this.make(r, i))); if (!want.length) { const hint = el('p', 'empty', 'No instruments yet. '), b = el('button', 'main', 'Add a drum'), c = el('button', '', 'Add an instrument'); b.onclick = () => this.addDrum(null); c.onclick = () => this.addInstrument(); hint.append(b, ' ', c); list.append(hint); } list.scrollTop = top; }
    if (!this.row && want.length) { const c = app.index.clips.get(app.state.clip), t = c && M.trackOf(p, c.id), r = want.find(k => k.track === t?.id && k.kind !== 'kit') || want.find(k => k.kind === 'drum') || want.find(k => k.kind !== 'kit'); if (r) this.cur = { track: r.track, row: r.row }; }
    const solo = p.tracks.some(t => t.solo), room = this.list.clientWidth - 20; let line = v.count; if (narrow) for (const d of [1, 2, 3, 4, 6, 8]) if (v.count % d === 0) { line = v.count / d; if (room / line >= 40) break; } list.style.setProperty('--n', v.count); list.style.setProperty('--line', line); this.cols = Array.from({ length: v.count }, () => []); this.now = -1;
    this.rows.forEach(r => {
      const t = app.index.tracks.get(r.track), set = r.set = this.settings(r.track, r.row), cur = this.cur?.track === r.track && this.cur?.row === r.row && r.kind !== 'kit', quiet = set.mute || t.mute || (solo && !t.solo); r.el.classList.toggle('cur', cur); r.el.classList.toggle('off', Boolean(quiet)); r.led.setAttribute('aria-pressed', String(Boolean(set.mute))); r.led.title = `${set.mute ? 'Unmute' : 'Mute'} ${r.name}`; r.vol.show(set.vol); r.pan.show(set.pan);
      if (r.kind === 'drum') {
        const cells = R.cells(p, r.track, r.row, v.from, v.step, v.count), normal = R.normalOf(p, r.track, r.row); r.now = cells.map(c => c.length ? R.loudness(Math.max(...c.map(h => h.m.v ?? 1)), normal) : '-'); r.steps ||= []; while (r.steps.length < v.count) { const b = el('button', 'st'); b.dataset.k = r.steps.length; r.steps.push(b); } if (r.line.childElementCount !== v.count) r.line.replaceChildren(...r.steps.slice(0, v.count));
        for (let k = 0; k < v.count; k++) { const b = r.steps[k], w = r.now[k], far = w !== '-' && cells[k].every(h => Math.abs(h.off) > v.step * 0.12), cls = `st${Math.floor(k / group) % 2 ? ' alt' : ''}${k % group === 0 ? ' first' : ''}${w === '-' ? '' : ` hit ${{ x: 'usual', X: 'loud', o: 'soft' }[w]}`}${far ? ' beside' : ''}`; if (b.className !== cls) b.className = cls; const a = `${r.name}, step ${k + 1}${w === '-' ? '' : `, ${SAYS[w]}`}`; if (b.getAttribute('aria-label') !== a) { b.setAttribute('aria-label', a); b.setAttribute('aria-pressed', String(w !== '-')); } const tab = cur && k === Math.min(this.col, v.count - 1) ? 0 : -1; if (b.tabIndex !== tab) b.tabIndex = tab; this.cols[k].push(b); }
      } else {
        const at = R.blockAt(p, r.track, v.from), len = at && at.q.len / p.bar; r.loop.textContent = at ? `${at.q.name}${r.kind === 'kit' ? `, ${Number.isInteger(M.round(len)) ? count(M.round(len), 'bar') : `${+len.toFixed(1)} bars`}` : ''}${r.kind === 'kit' && app.index.uses.get(at.q.id).length > 1 ? `, plays in ${app.index.uses.get(at.q.id).length} places` : ''}` : 'Nothing plays here'; if (at) r.loop.title = app.index.uses.get(at.q.id).length > 1 ? 'What you click here changes in all its places. For this place alone: try a variation' : 'What plays here: other loops, variations, the length'; r.loop.classList.toggle('none', !at); if (r.kind === 'kit') { r.name_.setAttribute('aria-expanded', String(!this.closed(r.track))); r.el.classList.toggle('shut', this.closed(r.track)); } else this.picture(r, t, v);
      }
    });
    const bar = barOf(v.from, p), wide = this.wide, end = Math.min(bar + wide - 1, barOf(s.t + s.len - 0.01, p)), all = Math.ceil(s.len / p.bar - 1e-6); this.part.innerHTML = `<span></span>${icon('down')}`; this.part.firstChild.textContent = s.name; this.where.textContent = `${end > bar ? `Bars ${bar}-${end}` : `Bar ${bar}`}`; this.where.title = `${s.name} has ${count(all, 'bar')}`; this.back.disabled = !this.page && !this.section; this.on.disabled = this.page >= this.pages - 1 && this.section >= p.sections.length - 1; this.follow.setAttribute('aria-pressed', String(this.chase));
    const one = Math.round(p.bar / this.grid.beats); this.many.children[0].textContent = one; this.many.children[1].textContent = one * 2; this.many.hidden = narrow || one * 2 > 48 || (matchMedia('(pointer: coarse)').matches && one * 72 > this.host.clientWidth - 260); this.many.show(); this.fine.innerHTML = `<span>${this.grid.label}</span>${icon('down')}`; this.level.show(); const sw = this.swing.children[1], sv = p.swing || 0; if (document.activeElement !== sw || +sw.value !== sv) sw.value = sv; this.swing.children[2].textContent = per(sv); sw.setAttribute('aria-valuetext', per(sv)); const off = app.readOnly; for (const b of [this.fill, this.left, this.right, this.add, sw]) b.disabled = off; this.shine();
    if (this.seek) { this.seek = false; const i = this.rows.findIndex(r => r.track === this.cur?.track && r.row === this.cur.row), r = this.rows[i]; if (r) list.scrollTop = (this.rows[i - 1]?.kind === 'kit' ? this.rows[i - 1] : r).el.offsetTop - list.offsetTop - 4; }
  }
  picture(r, t, v) {
    const c = r.pic.firstChild, W = r.pic.clientWidth, H = r.pic.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!W) return; if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); const end = v.from + v.step * v.count, X = b => (b - v.from) / (end - v.from) * W, notes = R.playing(this.p, r.track, v.from, end);
    for (let b = 0; b <= Math.round((end - v.from)); b++) { g.fillStyle = Math.abs(b % this.p.bar) < 1e-3 ? '#0004' : '#0002'; g.fillRect(Math.round(X(v.from + b)), 0, 1, H); } const lo = Math.min(...notes.map(n => n.n)), hi = Math.max(...notes.map(n => n.n)), span = Math.max(hi - lo, 11), h = Math.max((H - 6) / (span + 1), 2.5); g.fillStyle = t.color;
    for (const n of notes) { const x = X(Math.max(n.t, v.from)), y = 3 + (H - 6 - h) * (1 - (n.n - lo + (span - hi + lo) / 2) / span); g.globalAlpha = 0.5 + 0.5 * Math.min(n.m.v ?? 1, 1); g.fillRect(x, y, Math.max(Math.min(X(n.t + n.m.l), W) - x - 1, 2), Math.max(h - 0.5, 2)); } g.globalAlpha = 1; r.pic.lastChild.textContent = notes.length || t.kind === 'audio' ? '' : 'Draw notes'; r.pic.title = notes.length ? 'Open its notes' : 'Draw its notes';
  }
}

export function install(app) {
  app.shell.desk({ id: 'rack', name: 'Channel Rack', short: 'Rack', order: 20, help: 'Every instrument as a row. Click steps to build a beat; the bar numbers go on to the next bar. New song, beside the name of the song or in its menu, starts one of your own from a style.', open: host => app.rack = new Rack(host, app) });
}
