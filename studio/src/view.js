// A scrolling, zooming canvas with mouse, touch and pen handling: the base of the timeline (playlist.js) and the note editor (roll.js).
//
// Layout: a native scroller; inside it, a box as large as the content; pinned to the visible corner, two canvases:
// `paint(g)` draws the still picture (grid, blocks), `front(g)` what moves every frame (playhead, things being dragged).
// The strip `gutter` px wide on the left and `top` px high at the top do not scroll with the content.

import { MAC, keyed } from './ui.js';

export class View {
  constructor(host, app, { gutter = 0, top = 0, bottom = 0, label = '' } = {}) {
    Object.assign(this, { host, app, gutter, top, bottom, zx: 24, rowH: 40, slow: 1, drag: null, dirty: true, touched: 0, away: false, place: null, layers: [] });
    host.classList.add('view');
    host.innerHTML = '<div class="scroll" tabindex="0" role="application"><div class="size"><div class="stick"><canvas></canvas><canvas></canvas></div></div></div>';
    this.scroll = host.firstChild; this.scroll.setAttribute('aria-label', keyed(label)); this.size = this.scroll.firstChild; this.stick = this.size.firstChild; [this.back, this.over] = this.stick.children;
    this.g = this.back.getContext('2d'); this.f = this.over.getContext('2d');
    this.watch = new ResizeObserver(() => this.fit()); this.watch.observe(this.scroll);
    this.scroll.addEventListener('scroll', () => { this.dirty = true; this.ask(); }, { passive: true });
    this.scroll.addEventListener('wheel', e => { this.touched = Date.now(); this.waiting = null; if (e.ctrlKey || e.metaKey) { e.preventDefault(); this.zoom(this.zx * Math.exp(-e.deltaY * (Math.abs(e.deltaY) < 50 ? 0.01 : 0.0035)), this.local(e).x); } }, { passive: false });   // a pinch sends a hundred times the logarithm of its scale, in small steps; a wheel 100 or more for a click
    let grip = 0;   // two fingers on the trackpad of a Mac: Chrome and Firefox send that as a wheel with Ctrl, Safari as a gesture (an iPhone sends one too, but there touchmove has seen to it)
    this.scroll.addEventListener('gesturestart', e => { e.preventDefault(); grip = this.pinch ? 0 : this.zx; }); this.scroll.addEventListener('gesturechange', e => { e.preventDefault(); if (!grip || this.pinch) return; this.touched = Date.now(); this.waiting = null; this.zoom(grip * e.scale, this.local(e).x); });
    app.on(what => { if (what.has('project')) this.stop(); });   // undo, or a version from elsewhere, in the middle of a drag: what is dragged may be gone
    app.player.on(what => { if (what === 'play') { this.away = false; this.place = null; } });
    this.listen(); document.fonts?.addEventListener?.('loadingdone', () => this.lettering()); addEventListener('resize', () => this.ask());
  }

  /**
   * What tools draw over the panel: view.layers.push({paint(g, view) with the still picture, front(g, view) every frame, beats(view): how much room is needed, in beats, room(view): beats behind the end of the loop to show with it when it is opened,
   *   hit(p, view): an object when something of the layer is at this point; then press, click, dbl, down, menu, cursor (hit, p, view) of the layer are asked, not the panel's}).
   */
  at(p) { for (const l of [...this.layers].reverse()) { const h = l.hit?.(p, this); if (h) return { ...h, layer: l }; } return this.hit(p); }
  pass(what, h, p) { return h?.layer ? h.layer[what]?.(h, p, this) : this[what](h, p); }

  // ---- what a subclass provides
  get beats() { return 16; }           // content length
  get rows() { return 1; }
  get whole() { return this.beats; }   // what has to fit so that no sideways scrollbar is needed
  paint(g) {}
  front(g) {}
  /** what is at this point: any object, passed to the functions below (null: nothing) */
  hit(p) { return null; }
  /** a press that starts dragging: return {move(p), end(p), cancel()} or null. On touch it is only asked where grabs() says so; elsewhere a finger scrolls. */
  press(hit, p) { return null; }
  grabs(hit, p) { return false; }
  /** the moment of pressing; press and release without moving; double click; right click or long touch */
  down(hit, p) {}
  click(hit, p) {}
  dbl(hit, p) {}
  menu(hit, p) {}
  /** the menu key or Shift F10: the menu of what is selected */
  menuKey() {}
  cursor(hit, p) { return 'default'; }
  minZoom() { return Math.max(0.2, (this.W - this.gutter - 8) / Math.max(this.beats, 1)); }
  get maxZoom() { return 240; }

  // ---- coordinates: px from the top left of the visible area
  x(beat) { return this.gutter + beat * this.zx - this.scroll.scrollLeft; }
  beatAt(x) { return (x - this.gutter + this.scroll.scrollLeft) / this.zx; }
  y(row) { return this.top + row * this.rowH - this.scroll.scrollTop; }
  rowAt(y) { return (y - this.top + this.scroll.scrollTop) / this.rowH; }
  get from() { return this.beatAt(this.gutter); }
  get to() { return this.beatAt(this.W); }
  local(e) { const r = this.stick.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return { x, y, beat: this.beatAt(x), row: this.rowAt(y), touch: e.pointerType === 'touch', shift: e.shiftKey, ctrl: MAC ? e.metaKey : e.ctrlKey || e.metaKey, copy: e.shiftKey || e.altKey && !this.app.flKeys?.fl, free: e.ctrlKey || e.metaKey || e.altKey && Boolean(this.app.flKeys?.fl), button: e.button, ev: e }; }   // while dragging: Shift or Alt makes a copy, Ctrl leaves the grid; with FL's keys on Alt leaves it, as there

  // ---- size, zoom, scrolling
  fit() {
    const W = this.scroll.clientWidth, H = this.scroll.clientHeight, d = Math.min(window.devicePixelRatio || 1, 3); if (!W || !H) return; const other = W !== this.W || H !== this.H || d !== this.dpr;
    if (other) { this.W = W; this.H = H; this.dpr = d; for (const c of [this.back, this.over]) { c.width = Math.round(W * d); c.height = Math.round(H * d); c.style.width = `${W}px`; c.style.height = `${H}px`; } }
    if (other || this.waiting) this.resized?.(); this.measure();
  }
  /**
   * home() shows what was opened: may it, now? While the panel is out of sight it has to wait, and resized() calls it when the panel appears.
   * For a moment every new size makes it start again: the frame the page is in may still be sliding open. Whoever scrolls, zooms or moves notes meanwhile is left alone.
   */
  settle(what = true) { this.waiting = what; clearTimeout(this.calm); if (this.scroll.clientWidth < 240) return false; this.calm = setTimeout(() => { this.waiting = null; }, 600); return true; }
  measure() {
    const s = this.scroll, fits = this.gutter + this.whole * this.zx <= this.W + 1; if (s.classList.contains('fits') !== fits) { s.classList.toggle('fits', fits); s.style.overflow = 'hidden'; void s.offsetWidth; s.style.overflow = ''; }   // the sideways bar is needed or not; without the detour Safari never brings it back
    this.size.style.width = `${Math.ceil(this.gutter + this.beats * this.zx)}px`; this.size.style.height = `${Math.ceil(this.top + this.rows * this.rowH + this.bottom)}px`; this.redraw();
  }
  /** `b`, a beat, comes to lie at `anchor`, a place on the screen */
  zoom(zx, anchor = this.gutter + (this.W - this.gutter) / 2, b = this.beatAt(anchor)) {
    this.waiting = null; this.zx = Math.min(Math.max(zx, this.minZoom()), this.maxZoom); this.measure(); this.scroll.scrollLeft = this.gutter + b * this.zx - anchor; this.redraw();
  }
  /** show this stretch of beats, filling the width */
  zoomTo(a, b) { this.zx = Math.min(Math.max((this.W - this.gutter - 16) / (b - a), this.minZoom()), this.maxZoom); this.measure(); this.scroll.scrollLeft = a * this.zx - 8; this.redraw(); }
  /** scroll only as far as needed to see beats a..b */
  reveal(a, b = a) { const m = 24, l = this.x(a), r = this.x(b); if (l < this.gutter + m || r - l > this.W - this.gutter) this.scroll.scrollLeft += l - this.gutter - m; else if (r > this.W - m) this.scroll.scrollLeft += r - this.W + m; }
  revealRow(row) { const y = this.y(row); if (y < this.top) this.scroll.scrollTop += y - this.top; else if (y + this.rowH > this.H - this.bottom) this.scroll.scrollTop += y + this.rowH - this.H + this.bottom; }
  /** turn the page when the playhead leaves the view. Whoever scrolls somewhere else is left there until the playhead comes by again */
  follow(beat) {
    const s = this.scroll, x = this.x(beat), last = Math.max(this.gutter + this.whole * this.zx + 16 - this.W, 0), out = x < this.gutter || (x > this.W - 40 && s.scrollLeft < last - 1);
    if (!out) this.away = false; else if (this.drag || (this.place !== null && Math.abs(this.place - s.scrollLeft) > 1)) this.away = true;
    if (out && !this.away && Date.now() - this.touched > 1500) s.scrollLeft = Math.min(s.scrollLeft + x - this.gutter - 40, last); this.place = s.scrollLeft;
  }
  /** a point of the canvas in window coordinates, for menus opened by key */
  spot(x, y) { const r = this.stick.getBoundingClientRect(); return { clientX: r.left + Math.min(Math.max(x, this.gutter + 8), this.W - 24), clientY: r.top + Math.min(Math.max(y, this.top + 4), this.H - this.bottom - 24) }; }

  // ---- drawing
  redraw() { this.dirty = true; this.ask(); }
  /** a font has arrived. Safari does not say so by itself: main.js calls this, too */
  lettering() { this.texts = null; this.redraw(); }
  ask() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.render(); }); }
  render() {
    if (!this.W) return; if (Math.min(window.devicePixelRatio || 1, 3) !== this.dpr) return this.fit(); const { g, f, dpr } = this;   // the window went to another screen, or the browser's zoom changed
    let wrong; try {
      if (this.dirty) { this.dirty = false; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, this.W, this.H); this.paint(g); for (const l of this.layers) l.paint?.(g, this); }
      f.setTransform(dpr, 0, 0, dpr, 0, 0); f.clearRect(0, 0, this.W, this.H); f.textBaseline = 'middle'; f.textAlign = 'left'; this.front(f); for (const l of this.layers) l.front?.(f, this);
    } catch (e) { wrong = e; this.dirty = true; for (const c of [this.back, this.over]) c.width = c.width; }   // a mistake while drawing must not leave its clipping behind: the panel would stay blank from then on
    if (this.app.player.sounding || this.drag) { this.push(); this.ask(); } const once = wrong && !this.failed; this.failed = Boolean(wrong); if (once) this.ask(); if (wrong) throw wrong;
  }
  /** text cut to a width, with an ellipsis */
  clipText(g, text, w) {
    if (w < 12) return ''; w -= w % 2; const k = `${g.font}|${text}|${w}`, c = this.texts ||= new Map(); if (c.size > 4000) c.clear();
    if (!c.has(k)) { let t = text; if (g.measureText(t).width > w) { while (t.length > 1 && g.measureText(`${t}…`).width > w) t = t.slice(0, -1); t = t.length > 1 ? `${t.trimEnd()}…` : ''; } c.set(k, t); }
    return c.get(k);
  }

  // ---- pointers
  listen() {
    const el = this.over, tap = { t: 0 }; let down = null, long = 0;
    const slop = p => p.touch ? 7 : 3, near = p => Math.hypot(p.x - tap.x, p.y - tap.y) < (p.touch ? 14 : 5);
    addEventListener('keydown', () => { tap.t = 0; }, true); addEventListener('pointerdown', e => { if (e.target !== el) tap.t = 0; }, true);   // two clicks with something else in between are no double click
    el.addEventListener('pointerdown', e => {
      if (this.pinch) return; const p = this.local(e), hit = this.at(p); this.touched = Date.now(); this.waiting = null; this.app.focus?.(this); this.scroll.focus({ preventScroll: true });
      if (e.button === 2 || MAC && e.ctrlKey) return; if (e.button === 1) { e.preventDefault(); down = { p, hit, pan: [this.scroll.scrollLeft, this.scroll.scrollTop] }; el.setPointerCapture(e.pointerId); return; }
      down = { p, hit, box: el.getBoundingClientRect(), at: e.timeStamp, moved: false, make: !p.touch || (hit?.layer ? Boolean(hit.layer.press) && hit.layer.grabs?.(hit, p) !== false : this.grabs(hit, p)), lifted: false }; if (down.make) el.setPointerCapture(e.pointerId); this.pass('down', hit, p);
      if (p.touch) long = setTimeout(() => { if (down && !down.moved) { down.lifted = true; this.pass('menu', hit, p); } }, 480);   // a long touch opens the menu; moving on from there drags
    });
    el.addEventListener('pointermove', e => {
      const p = this.local(e); this.touched = Date.now(); if (!down) { if (!p.touch) { const h = this.at(p); el.style.cursor = this.pass('cursor', h, p) || 'pointer'; this.over_?.(h?.layer ? null : h, p); } return; }
      // a panel that moved under a resting finger or button is no drag: the way begins anew from here
      if (!down.moved && !down.pan && down.box) { const b = el.getBoundingClientRect(); if (Math.abs(b.top - down.box.top) > 0.5 || Math.abs(b.left - down.box.left) > 0.5) { down.p = p; down.box = b; return; } }
      const way = Math.hypot(p.x - down.p.x, p.y - down.p.y), ms = Math.max(e.timeStamp - down.at, 1); if (!down.moved && !down.pan && way > slop(p)) {
        down.moved = true; clearTimeout(long); let h = down.hit;
        if (down.make && p.touch && !down.lifted && ms < 150 && way / ms > 0.3 && (/^(note|level|empty)$/.test(h?.kind) || (h?.kind === 'clip' && Math.abs(p.y - down.p.y) > Math.abs(p.x - down.p.x)))) down.pan = [this.scroll.scrollLeft, this.scroll.scrollTop];   // a quick swipe scrolls, also on something that could be dragged; sideways a selected block always goes with the finger
        else if (down.make || down.lifted) { if (down.lifted) { this.app.unmenu?.(); el.setPointerCapture(e.pointerId); } if (h?.edge && Math.abs(p.y - down.p.y) > Math.abs(p.x - down.p.x)) h = { ...h, edge: null }; this.start = down.p; this.last = null; this.pushed = 0; this.part = {}; this.inside = performance.now(); this.drag = this.pass('press', h, down.p) || null; this.ask(); }   // up and down is never about an edge
      }
      if (down.pan) { this.scroll.scrollLeft = down.pan[0] + down.p.x - p.x; this.scroll.scrollTop = down.pan[1] + down.p.y - p.y; return; }
      if (this.drag) { this.last = p; this.drag.move(p); this.ask(); }
    });
    const up = e => {
      clearTimeout(long); if (!down) return; const p = this.local(e), d = down; down = null; if (d.pan) return;
      if (this.drag) { const g = this.drag; this.drag = null; g.end?.(p); this.redraw(); return; }
      if (d.moved || d.lifted) return; const now = Date.now();
      if (now - tap.t < 380 && near(p)) { tap.t = 0; this.pass('dbl', d.hit, p); } else { Object.assign(tap, { t: now, x: p.x, y: p.y }); this.pass('click', d.hit, p); }
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', () => { clearTimeout(long); down = null; this.stop(); });
    el.addEventListener('pointerleave', () => { if (!down) this.over_?.(null, null); });
    el.addEventListener('contextmenu', e => { e.preventDefault(); if (e.pointerType === 'touch') return; clearTimeout(long); down = null; this.stop(); const p = this.local(e);
      this.pass('menu', this.at(p), p); });
    this.scroll.addEventListener('contextmenu', e => { if (e.target === this.scroll) { e.preventDefault(); this.menuKey(); } });
    // one finger scrolls unless it is on something that can be grabbed, or has lifted it by a long touch; two fingers zoom and scroll
    const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), mid = t => this.local({ clientX: (t[0].clientX + t[1].clientX) / 2, clientY: (t[0].clientY + t[1].clientY) / 2 });
    el.addEventListener('touchstart', e => {
      if (e.touches.length === 2) { e.preventDefault(); clearTimeout(long); down = null; this.stop(); const m = mid(e.touches); this.pinch = { d: dist(e.touches), zx: this.zx, beat: m.beat, y: m.y, top: this.scroll.scrollTop }; }
      else if (e.touches.length === 1) { const p = { ...this.local(e.touches[0]), touch: true }; const h = this.at(p); if (h?.layer ? h.layer.press && h.layer.grabs?.(h, p) !== false : this.grabs(h, p)) e.preventDefault(); }
    }, { passive: false });
    el.addEventListener('touchmove', e => { if (this.pinch && e.touches.length === 2) { e.preventDefault(); const q = this.pinch, m = mid(e.touches); this.zoom(q.zx * dist(e.touches) / q.d, m.x, q.beat); this.scroll.scrollTop = q.top + q.y - m.y; } else if (down?.lifted) e.preventDefault(); }, { passive: false });
    for (const k of ['touchend', 'touchcancel']) el.addEventListener(k, e => { if (e.touches.length < 2) this.pinch = null; });
  }
  /** give up the drag in progress (Escape, a second finger) */
  stop() { if (!this.drag) return false; const g = this.drag; this.drag = null; g.cancel?.(); this.redraw(); return true; }
  /** scroll along while dragging near an edge, if that is where the drag is going. Notes, blocks or the end of a loop in hand have to go a little way and stay there a moment: who takes the highest note one row up, or the last block one bar on, does not want to travel */
  push() {
    const p = this.last, q = this.start, d = this.drag; if (!d || !p || d.still) return; const now = performance.now(), ticks = Math.min(now - (this.pushed || now), 50) / 16.7; this.pushed = now;   // as fast on a quick screen as on a slow one
    const s = this.scroll, l = s.scrollLeft, t = s.scrollTop, held = d.which || d.ids || /^(end|new)$/.test(d.kind), m = held && !p.touch ? 16 : 28, k = held || p.touch ? 0.12 : 0.22, top = p.touch ? 5 : 9;
    const go = (way, by, slow = 1) => { const v = (this.part[way] || 0) + Math.sign(by) * Math.min(Math.abs(by) * k, top) * ticks * slow, n = Math.trunc(v); this.part[way] = v - n; s[way] += n; };   // whole pixels; what is left over counts for the next step
    let L = this.gutter + m, R = this.W - m, T = this.top + 14, B = this.H - this.bottom - 14;
    if (held) { const far = this.slow < 1 ? Math.max(2.2 * this.rowH, 24) : 24; L = Math.max(Math.min(L, q.x - 24), this.gutter - 4); R = Math.min(Math.max(R, q.x + 24), this.W - 8); T = Math.max(Math.min(T, q.y - far), 4); B = Math.min(Math.max(B, q.y + far), this.H - 4); }
    const x = p.x < L && l > 0 && p.x < q.x - 2 ? p.x - L : p.x > R && p.x > q.x + 2 ? p.x - R : 0, y = d.sideways ? 0 : p.y < T && t > 0 && p.y < q.y - 2 ? p.y - T : p.y > B && p.y > q.y + 2 ? p.y - B : 0;
    if (!x && !y) { this.inside = now; return; } if (held && now - this.inside < 350) return; if (x) go('scrollLeft', x); if (y) go('scrollTop', y, this.slow);
    if (s.scrollLeft !== l || s.scrollTop !== t) d.move({ ...p, beat: this.beatAt(p.x), row: this.rowAt(p.y) });
  }
}

export const coarse = () => matchMedia('(pointer: coarse)').matches;
/** a low window with a mouse: thinner strips and rows (style.css uses the same condition) */
export const low = () => matchMedia('(max-height: 780px) and (pointer: fine)').matches;
/** a phone held sideways: one panel at a time (style.css) */
export const short = () => matchMedia('(max-height: 500px)').matches;
export const FONT = '"Barlow Semi Condensed", "Barlow", "Arial Narrow", system-ui, sans-serif';
/** a small label beside the pointer that says what a drag is doing; `left`: where the names or keys at the left end */
export function tag(g, text, x, y, W, H, left = 0) {
  g.font = `600 14px ${FONT}`; const w = g.measureText(text).width + 16, l = Math.max(left + 4, Math.min(x + 14, W - w - 4)), t = Math.max(4, Math.min(y - 34, H - 28));
  box(g, l, t, w, 24, 4); g.fillStyle = '#f3f7f9'; g.fill(); g.fillStyle = '#161d22'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(text, l + 8, t + 12.5);
}
/** rounded rectangle path */
export function box(g, x, y, w, h, r = 4) { g.beginPath(); g.roundRect(x, y, Math.max(w, 0.5), h, Math.min(r, Math.max(w, 0.5) / 2, h / 2)); }
/** mix two #rrggbb colours */
export function mix(a, b, k) { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = p(a), y = p(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; }
