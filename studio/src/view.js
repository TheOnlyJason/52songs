// A scrolling, zooming canvas with mouse, touch and pen handling: the base of the timeline (playlist.js) and the note editor (roll.js).
//
// Layout: a native scroller; inside it, a box as large as the content; pinned to the visible corner, two canvases:
// `paint(g)` draws the still picture (grid, blocks), `front(g)` what moves every frame (playhead, things being dragged).
// The strip `gutter` px wide on the left and `top` px high at the top do not scroll with the content.

export class View {
  constructor(host, app, { gutter = 0, top = 0, bottom = 0, label = '' } = {}) {
    Object.assign(this, { host, app, gutter, top, bottom, zx: 24, rowH: 40, drag: null, dirty: true, touched: 0 });
    host.classList.add('view');
    host.innerHTML = '<div class="scroll" tabindex="0" role="application"><div class="size"><div class="stick"><canvas></canvas><canvas></canvas></div></div></div>';
    this.scroll = host.firstChild; this.scroll.setAttribute('aria-label', label); this.size = this.scroll.firstChild; this.stick = this.size.firstChild; [this.back, this.over] = this.stick.children;
    this.g = this.back.getContext('2d'); this.f = this.over.getContext('2d');
    this.watch = new ResizeObserver(() => this.fit()); this.watch.observe(this.scroll);
    this.scroll.addEventListener('scroll', () => { this.dirty = true; this.ask(); }, { passive: true });
    this.scroll.addEventListener('wheel', e => { this.touched = Date.now(); if (e.ctrlKey || e.metaKey) { e.preventDefault(); this.zoom(this.zx * Math.exp(-e.deltaY * 0.0035), this.local(e).x); } }, { passive: false });
    this.listen(); const typed = () => { this.texts = null; this.redraw(); }; document.fonts?.addEventListener?.('loadingdone', typed); document.fonts?.load(`600 13px ${FONT}`).then(typed, () => {});
  }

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
  local(e) { const r = this.stick.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return { x, y, beat: this.beatAt(x), row: this.rowAt(y), touch: e.pointerType === 'touch', shift: e.shiftKey, alt: e.altKey, ctrl: e.ctrlKey || e.metaKey, button: e.button, ev: e }; }

  // ---- size, zoom, scrolling
  fit() {
    const W = this.scroll.clientWidth, H = this.scroll.clientHeight, d = Math.min(window.devicePixelRatio || 1, 3); if (!W || !H) return;
    if (W !== this.W || H !== this.H || d !== this.dpr) { this.W = W; this.H = H; this.dpr = d; for (const c of [this.back, this.over]) { c.width = Math.round(W * d); c.height = Math.round(H * d); c.style.width = `${W}px`; c.style.height = `${H}px`; } this.resized?.(); }
    this.measure();
  }
  measure() { this.scroll.classList.toggle('fits', this.gutter + this.whole * this.zx <= this.W + 1); this.size.style.width = `${Math.ceil(this.gutter + this.beats * this.zx)}px`; this.size.style.height = `${Math.ceil(this.top + this.rows * this.rowH + this.bottom)}px`; this.redraw(); }
  zoom(zx, anchor = this.gutter + (this.W - this.gutter) / 2) {
    const b = this.beatAt(anchor); this.zx = Math.min(Math.max(zx, this.minZoom()), this.maxZoom); this.measure(); this.scroll.scrollLeft = this.gutter + b * this.zx - anchor; this.redraw();
  }
  /** show this stretch of beats, filling the width */
  zoomTo(a, b) { this.zx = Math.min(Math.max((this.W - this.gutter - 16) / (b - a), this.minZoom()), this.maxZoom); this.measure(); this.scroll.scrollLeft = a * this.zx - 8; this.redraw(); }
  /** scroll only as far as needed to see beats a..b */
  reveal(a, b = a) { const m = 24, l = this.x(a), r = this.x(b); if (l < this.gutter + m || r - l > this.W - this.gutter) this.scroll.scrollLeft += l - this.gutter - m; else if (r > this.W - m) this.scroll.scrollLeft += r - this.W + m; }
  revealRow(row) { const y = this.y(row); if (y < this.top) this.scroll.scrollTop += y - this.top; else if (y + this.rowH > this.H - this.bottom) this.scroll.scrollTop += y + this.rowH - this.H + this.bottom; }
  /** turn the page when the playhead leaves the view, unless the person is busy here */
  follow(beat) { const x = this.x(beat); if (!this.drag && Date.now() - this.touched > 1500 && (x > this.W - 40 || x < this.gutter)) this.scroll.scrollLeft += x - this.gutter - 40; }

  // ---- drawing
  redraw() { this.dirty = true; this.ask(); }
  ask() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.render(); }); }
  render() {
    if (!this.W) return; const { g, f, dpr } = this;
    if (this.dirty) { this.dirty = false; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, this.W, this.H); this.paint(g); }
    f.setTransform(dpr, 0, 0, dpr, 0, 0); f.clearRect(0, 0, this.W, this.H); f.textBaseline = 'middle'; f.textAlign = 'left'; this.front(f);
    if (this.app.player.playing || this.drag) { this.push(); this.ask(); }
  }
  /** text cut to a width, with an ellipsis */
  clipText(g, text, w) {
    if (w < 12) return ''; const k = `${g.font}|${text}|${Math.floor(w / 4)}`, c = this.texts ||= new Map(); if (c.size > 4000) c.clear();
    if (!c.has(k)) { let t = text; if (g.measureText(t).width > w) { while (t.length > 1 && g.measureText(`${t}…`).width > w) t = t.slice(0, -1); t = t.length > 1 ? `${t.trimEnd()}…` : ''; } c.set(k, t); }
    return c.get(k);
  }

  // ---- pointers
  listen() {
    const el = this.over, tap = { t: 0 }; let down = null, long = 0;
    const slop = p => p.touch ? 7 : 3;
    addEventListener('keydown', () => { tap.t = 0; }, true); addEventListener('pointerdown', e => { if (e.target !== el) tap.t = 0; }, true);   // two clicks with something else in between are no double click
    el.addEventListener('pointerdown', e => {
      if (this.pinch) return; const p = this.local(e), hit = this.hit(p); this.touched = Date.now(); this.app.focus?.(this); this.scroll.focus({ preventScroll: true });
      if (e.button === 2) return; if (e.button === 1) { e.preventDefault(); down = { p, hit, pan: [this.scroll.scrollLeft, this.scroll.scrollTop] }; el.setPointerCapture(e.pointerId); return; }
      down = { p, hit, id: e.pointerId, moved: false, make: !p.touch || this.grabs(hit, p) }; if (down.make) el.setPointerCapture(e.pointerId); this.down(hit, p);
      if (p.touch) long = setTimeout(() => { if (down && !down.moved) { down = null; this.menu(hit, p); } }, 480);
    });
    el.addEventListener('pointermove', e => {
      const p = this.local(e); this.touched = Date.now(); if (!down) { if (!p.touch) { const h = this.hit(p); el.style.cursor = this.cursor(h, p); this.over_?.(h, p); } return; }
      if (down.pan) { this.scroll.scrollLeft = down.pan[0] + down.p.x - p.x; this.scroll.scrollTop = down.pan[1] + down.p.y - p.y; return; }
      if (!down.moved && Math.hypot(p.x - down.p.x, p.y - down.p.y) > slop(p)) { down.moved = true; clearTimeout(long); if (down.make) { this.drag = this.press(down.hit, down.p); this.ask(); } }
      if (this.drag) { this.last = p; this.drag.move(p); this.ask(); }
    });
    const up = e => {
      clearTimeout(long); if (!down) return; const p = this.local(e), d = down; down = null; if (d.pan) return;
      if (this.drag) { const g = this.drag; this.drag = null; g.end?.(p); this.redraw(); return; }
      if (d.moved) return; const now = Date.now();
      if (now - tap.t < 380 && Math.hypot(p.x - tap.x, p.y - tap.y) < 14) { tap.t = 0; this.dbl(d.hit, p); } else { Object.assign(tap, { t: now, x: p.x, y: p.y }); this.click(d.hit, p); }
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', () => { clearTimeout(long); down = null; this.stop(); });
    el.addEventListener('pointerleave', () => { if (!down) this.over_?.(null, null); });
    el.addEventListener('contextmenu', e => { e.preventDefault(); if (e.pointerType === 'touch') return; const p = this.local(e); this.menu(this.hit(p), p); });
    // one finger scrolls unless it is on something that can be grabbed; two fingers zoom
    const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), mid = t => this.local({ clientX: (t[0].clientX + t[1].clientX) / 2, clientY: 0 }).x;
    el.addEventListener('touchstart', e => {
      if (e.touches.length === 2) { e.preventDefault(); clearTimeout(long); down = null; this.stop(); this.pinch = { d: dist(e.touches), zx: this.zx }; }
      else if (e.touches.length === 1) { const p = { ...this.local(e.touches[0]), touch: true }; if (this.grabs(this.hit(p), p)) e.preventDefault(); }
    }, { passive: false });
    el.addEventListener('touchmove', e => { if (this.pinch && e.touches.length === 2) { e.preventDefault(); this.zoom(this.pinch.zx * dist(e.touches) / this.pinch.d, mid(e.touches)); } }, { passive: false });
    for (const k of ['touchend', 'touchcancel']) el.addEventListener(k, e => { if (e.touches.length < 2) this.pinch = null; });
  }
  /** give up the drag in progress (Escape, a second finger) */
  stop() { if (!this.drag) return false; const g = this.drag; this.drag = null; g.cancel?.(); this.redraw(); return true; }
  /** scroll along while dragging near an edge */
  push() {
    if (!this.drag || !this.last || this.drag.still) return; const p = this.last, m = 28, s = this.scroll, l = s.scrollLeft, t = s.scrollTop, pace = d => Math.sign(d) * Math.min(Math.abs(d) * 0.35, 14);
    if (p.x < this.gutter + m && l > 0) s.scrollLeft += pace(p.x - this.gutter - m); else if (p.x > this.W - m) s.scrollLeft += pace(p.x - this.W + m);
    if (!this.drag.sideways) { if (p.y < this.top + 14 && t > 0) s.scrollTop += pace(p.y - this.top - 14); else if (p.y > this.H - this.bottom - 14) s.scrollTop += pace(p.y - this.H + this.bottom + 14); }
    if (s.scrollLeft !== l || s.scrollTop !== t) this.drag.move({ ...p, beat: this.beatAt(p.x), row: this.rowAt(p.y) });
  }
}

export const coarse = () => matchMedia('(pointer: coarse)').matches;
/** a low window with a mouse: thinner strips and rows (style.css uses the same condition) */
export const low = () => matchMedia('(max-height: 740px) and (pointer: fine)').matches;
export const FONT = '"Barlow Semi Condensed", "Barlow", "Arial Narrow", system-ui, sans-serif';
/** a small label beside the pointer that says what a drag is doing */
export function tag(g, text, x, y, W, H) {
  g.font = `600 14px ${FONT}`; const w = g.measureText(text).width + 16, l = Math.max(4, Math.min(x + 14, W - w - 4)), t = Math.max(4, Math.min(y - 34, H - 28));
  box(g, l, t, w, 24, 4); g.fillStyle = '#f3f7f9'; g.fill(); g.fillStyle = '#161d22'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(text, l + 8, t + 12.5);
}
/** rounded rectangle path */
export function box(g, x, y, w, h, r = 4) { g.beginPath(); g.roundRect(x, y, Math.max(w, 0.5), h, Math.min(r, Math.max(w, 0.5) / 2, h / 2)); }
/** mix two #rrggbb colours */
export function mix(a, b, k) { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = p(a), y = p(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; }
