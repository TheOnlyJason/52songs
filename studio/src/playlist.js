// The timeline: instruments as rows, loops as blocks. Above them the whole song in miniature, its sections, and the bars.
import { FONT, View, box, coarse, low, mix, tag } from './view.js';
import * as M from './model.js';
import { barBeat, gridBeats, snapTo } from './theory.js';
import { dialog, esc, icon } from './ui.js';

const NAME = 17, INK = '#161d22', PANEL = '#38444c', GO = '#f59d4c', HOOK = '#f0bf55';
const ranges = new WeakMap(), signed = v => `${v > 0 ? '+' : '−'}${Math.abs(v)}`;

export class Playlist extends View {
  constructor(host, app) {
    super(host, app, { gutter: 172, top: 68, label: 'Song timeline. Comma and full stop go to the previous and next block, Alt with up and down to the other instruments, arrow keys move the block and change its pitch.' });
    this.heads = document.createElement('div'); this.heads.className = 'heads'; this.heads.append(document.createElement('div')); this.stick.append(this.heads);
    app.on(what => { if (what.has('project') || what.has('week')) { this.rowsFit(); this.head(); this.measure(); } else this.redraw(); });
  }
  get beats() { return this.app.project ? this.app.length + this.app.project.bar * 2 : 16; }
  get rows() { return this.app.project ? this.app.project.tracks.length : 1; }
  minZoom() { return Math.max(0.2, (this.W - this.gutter - 4) / this.beats); }
  resized() { this.rowsFit(); this.head(); }
  rowsFit() {
    const touch = coarse(), narrow = this.host.clientWidth < 560, small = low(); [this.mini, this.parts, this.bars] = small ? [18, 21, 19] : [24, 23, 21]; this.top = this.mini + this.parts + this.bars; this.gutter = narrow ? 92 : touch ? 150 : 172; this.rowH = Math.min(Math.max((this.H - this.top) / this.rows, touch ? 50 : small ? 33 : 38), 64);
  }
  /** when a song opens: some bars around its hook */
  home(part) { const p = this.app.project, n = (this.W - this.gutter) / (coarse() ? 26 : 23); this.zoomTo(Math.max(part.t - p.bar * 2, 0), part.t + Math.max(n - 2, 6) * p.bar); this.app.state.clip && this.revealRow(this.rowOfClip(this.app.state.clip)); }
  show(ids) { const cs = ids.map(i => this.app.index.clips.get(i)).filter(Boolean); if (cs.length) this.reveal(Math.min(...cs.map(c => c.t)), Math.max(...cs.map(c => c.t + c.len))); }
  rowOfClip(id) { const t = M.trackOf(this.app.project, id); return this.app.project.tracks.indexOf(t); }

  // ---- the names at the left: real buttons and sliders
  head() {
    const p = this.app.project, box = this.heads.firstChild, act = this.app.do; if (!p || !this.H) return;
    Object.assign(this.heads.style, { top: `${this.top}px`, width: `${this.gutter}px`, height: `${this.H - this.top}px` }); this.heads.classList.toggle('small', this.gutter < 140);
    const ids = `${p.week} ${p.tracks.map(t => t.id)}`; if (this.headIds !== ids) {
      this.headIds = ids; box.replaceChildren(...p.tracks.map(t => {
        const el = document.createElement('div'); el.className = 'head'; el.style.setProperty('--c', t.color);
        el.innerHTML = `<i></i><button type="button" class="name" id="track-${t.id}" title="Volume, pitch and more"><span>${esc(t.name)}</span><b></b></button><input type="range" id="vol-${t.id}" min="0" max="1.6" step="0.01" aria-label="${esc(t.name)}: volume"><button type="button" class="m" id="mute-${t.id}" aria-label="Mute ${esc(t.name)}" title="Mute">M</button><button type="button" class="s" id="solo-${t.id}" aria-label="Solo ${esc(t.name)}" title="Solo: hear only this. With Shift: add it to the others">S</button>`;
        const [, name, vol, m, s] = el.children; name.onclick = () => this.trackPanel(t.id); vol.oninput = () => act.tracks.volume(t.id, +vol.value); vol.ondblclick = () => act.tracks.volume(t.id, 1); m.onclick = () => act.tracks.mute(t.id); s.onclick = e => act.tracks.solo(t.id, e.shiftKey);
        el.oncontextmenu = e => { e.preventDefault(); this.trackPanel(t.id); }; return el;
      }));
    }
    const solo = p.tracks.some(t => t.solo); this.leds = [];
    p.tracks.forEach((t, i) => {
      const el = box.children[i], [led, name, vol, m, s] = el.children, v = t.vol ?? 1; el.style.height = `${this.rowH}px`; this.leds.push(led); el.classList.toggle('off', Boolean(t.mute || (solo && !t.solo)));
      name.lastChild.textContent = [t.tr ? signed(t.tr) : '', this.gutter < 140 && t.mute ? 'M' : '', this.gutter < 140 && t.solo ? 'S' : ''].filter(Boolean).join(' '); if (document.activeElement !== vol) vol.value = v; vol.title = `Volume ${Math.round(v * 100)} %`; vol.style.setProperty('--v', `${v / 1.6 * 100}%`);
      m.setAttribute('aria-pressed', String(Boolean(t.mute))); s.setAttribute('aria-pressed', String(Boolean(t.solo))); for (const k of [vol, m, s]) k.disabled = this.app.readOnly;
    });
  }
  trackPanel(id) {
    const { app } = this, act = app.do, get = () => app.index.tracks.get(id), el = document.createElement('div'); el.className = 'panel';
    el.innerHTML = `<label class="wide"><span>Volume</span><input id="panel-vol" type="range" min="0" max="1.6" step="0.01"><output></output></label><div class="wide"><span>Pitch of the whole track</span><div class="step"><button type="button" id="panel-down" aria-label="Pitch down">${icon('minus')}</button><output></output><button type="button" id="panel-up" aria-label="Pitch up">${icon('plus')}</button></div></div><p><button type="button" id="panel-mute">Mute</button> <button type="button" id="panel-solo">Solo</button> <button type="button" id="panel-all">Select all its blocks</button></p>`;
    const [vol, tr] = el.querySelectorAll('output'), range = el.querySelector('input'), show = () => { const t = get(); if (!t) return; range.value = t.vol ?? 1; vol.textContent = `${Math.round((t.vol ?? 1) * 100)} %`; tr.textContent = t.tr ? signed(t.tr) : '0'; el.querySelector('#panel-mute').setAttribute('aria-pressed', String(Boolean(t.mute))); el.querySelector('#panel-solo').setAttribute('aria-pressed', String(Boolean(t.solo))); for (const b of el.querySelectorAll('input, button:not(#panel-all)')) b.disabled = app.readOnly; };
    range.oninput = () => act.tracks.volume(id, +range.value); const on = (k, fn) => { el.querySelector(k).onclick = fn; }; on('#panel-down', () => act.tracks.pitch(id, -1)); on('#panel-up', () => act.tracks.pitch(id, 1)); on('#panel-mute', () => act.tracks.mute(id)); on('#panel-solo', () => act.tracks.solo(id)); on('#panel-all', () => { act.blocks.track(id); d.close(); });
    show(); const off = app.on(show), d = dialog(get().name, el); d.addEventListener('close', off, { once: true });
  }

  // ---- drawing
  paint(g) {
    const { app, W, H, gutter: G, top: T, rowH, zx } = this, p = app.project; if (!p) return;
    const S = app.state, x = app.index, len = app.length, X = b => Math.round(this.x(b)), a = this.from, b = this.to, solo = p.tracks.some(t => t.solo), end = Math.min(X(len), W);
    this.heads.firstChild.style.transform = `translateY(${-this.scroll.scrollTop}px)`; g.textBaseline = 'middle';
    g.fillStyle = '#273138'; g.fillRect(G, T, W - G, H - T); g.fillStyle = '#313c44'; if (end > G) g.fillRect(G, T, end - G, H - T);
    // light and dark groups of four bars, lines at bars and, zoomed in, at beats
    const four = p.bar * 4; g.fillStyle = '#ffffff09'; for (let t = Math.floor(a / four / 2) * 2 * four + four; t < Math.min(b, len); t += 2 * four) g.fillRect(X(t), T, X(Math.min(t + four, len)) - X(t), H - T);
    const every = p.bar * zx >= 11 ? 1 : 4, line = (t, c) => { g.fillStyle = c; g.fillRect(X(t), T, 1, H - T); };
    if (zx >= 13) for (let t = Math.ceil(a); t < Math.min(b, len); t++) if (t % p.bar) line(t, '#2b353c'); for (let n = Math.floor(a / p.bar / every) * every; n * p.bar < Math.min(b, len); n += every) line(n * p.bar, n % 4 ? '#262f36' : '#1d252a');
    p.tracks.forEach((t, r) => { const y = Math.round(this.y(r + 1)); if (y > T && y < H + 2) { g.fillStyle = '#20282e'; g.fillRect(G, y - 1, W - G, 1); } });
    const moving = this.drag && !this.drag.copy ? this.drag.ids : null;
    for (const sel of [false, true]) p.tracks.forEach((t, r) => {
      const y = Math.round(this.y(r)); if (y > H || y + rowH < T) return; const quiet = Boolean(t.mute || (solo && !t.solo));
      for (const c of x.lanes.get(t.id)) if (S.sel.has(c.id) === sel && c.t + c.len > a && c.t < b) { g.globalAlpha = moving && moving.has(c.id) ? 0.3 : 1; this.block(g, c, t, y, { sel, quiet, open: c.id === S.clip }); g.globalAlpha = 1; }
    });
    if (S.loop && S.looping) { g.fillStyle = '#10151866'; const l = Math.max(X(S.loop[0]), G), r = Math.min(X(S.loop[1]), W); if (l > G) g.fillRect(G, T, l - G, H - T); if (r < W) g.fillRect(Math.max(r, G), T, W - Math.max(r, G), H - T); }
    this.strips(g, X, len);
  }
  /** one block, with its name, its notes in small, and a line wherever the loop starts again */
  block(g, c, t, y, { sel, quiet, open } = {}) {
    const q = this.app.index.pats.get(c.p), X = Math.round(this.x(c.t)), w = Math.max(Math.round(this.x(c.t + c.len)) - X - 1, 2), Y = y + 2, h = this.rowH - 5, off = quiet || c.mute, base = off ? mix(t.color, '#3b474f', 0.7) : t.color, G = this.gutter, l = Math.max(X, G), r = Math.min(X + w, this.W);
    box(g, X, Y, w, h, 4); g.fillStyle = sel ? mix(base, '#ffffff', 0.38) : base; g.fill();
    const strip = Math.min(NAME, h); g.beginPath(); g.roundRect(X, Y, w, strip, [Math.min(4, w / 2), Math.min(4, w / 2), 0, 0]); g.fillStyle = sel ? '#ffffff66' : '#10181d2e'; g.fill();
    // notes
    let rg = ranges.get(q.notes); if (!rg) { let lo = 200, hi = -1; for (const n of q.notes) { lo = Math.min(lo, n.n); hi = Math.max(hi, n.n); } const m = (lo + hi) / 2, s = Math.max(hi - lo, 9); ranges.set(q.notes, rg = [m + s / 2, s]); }
    const y0 = Y + strip + 3, hh = Y + h - y0 - 3, drums = t.kind === 'drums', nr = drums ? Math.max(t.rows.length - 1, 1) : rg[1], nh = Math.max(2, Math.min(3.5, hh / (nr + 1))); g.fillStyle = off ? '#1a222899' : '#141b20c4';
    if (hh > 4) for (let k = 0; k * q.len - (c.off || 0) < c.len - 1e-4; k++) for (const n of q.notes) {
      const s = k * q.len - (c.off || 0) + n.t; if (s < -1e-4 || s > c.len - 1e-4 || n.t > q.len - 1e-4) continue; const nx = this.x(c.t + s); if (nx > r) break; const nw = drums ? 2.5 : Math.max(Math.min(n.l, c.len - s) * this.zx - 1, 1.5); if (nx + nw < l) continue;
      g.fillRect(nx, y0 + (drums ? M.rowOf(t, n) / nr : (rg[0] - n.n) / nr) * (hh - nh), nw, nh);
    }
    g.fillStyle = '#10181d73'; for (let b = q.len - (c.off || 0); b < c.len - 1e-3; b += q.len) { const px = Math.round(this.x(c.t + b)); if (px > l && px < r) { g.fillRect(px, Y, 1, h); g.beginPath(); g.moveTo(px - 4, Y); g.lineTo(px + 5, Y); g.lineTo(px + 0.5, Y + 5); g.fill(); } }
    if (c.mute) { g.save(); box(g, X, Y, w, h, 4); g.clip(); g.strokeStyle = '#141b2055'; g.lineWidth = 2; g.beginPath(); for (let d = l - h - ((l - X) % 9); d < r; d += 9) { g.moveTo(d, Y + h); g.lineTo(d + h, Y); } g.stroke(); g.restore(); }
    // name and pitch
    if (r - l > 20) {
      g.font = `600 13px ${FONT}`; g.textAlign = 'left'; let right = r - 4;
      if (c.tr) { const s = signed(c.tr), tw = g.measureText(s).width + 8; if (r - l > tw + 6) { right -= tw + 2; box(g, right + 2, Y + 2, tw, strip - 4, 3); g.fillStyle = '#141b20'; g.fill(); g.fillStyle = '#fff'; g.fillText(s, right + 6, Y + strip / 2 + 0.5); } }
      g.fillStyle = off && !sel ? '#0f1519bb' : INK; g.fillText(this.clipText(g, q.name || '', right - l - 6), l + 5, Y + strip / 2 + 0.5);
    }
    if (sel) { box(g, X + 0.75, Y + 0.75, w - 1.5, h - 1.5, 3.5); g.strokeStyle = open ? '#ffffff' : '#ffffffaa'; g.lineWidth = 1.5; g.stroke(); }
  }
  /** song in miniature, sections, bars */
  strips(g, X, len) {
    const { app, W, H, gutter: G, top: T, zx } = this, p = app.project, S = app.state, x = app.index, full = W - G, mx = b => G + b / this.beats * full, a = this.from, b = this.to;
    g.fillStyle = '#20282e'; g.fillRect(G, 0, W - G, this.mini); const mh = (this.mini - 5) / p.tracks.length; p.tracks.forEach((t, r) => { g.fillStyle = t.color; g.globalAlpha = t.mute ? 0.25 : 0.85; for (const c of x.lanes.get(t.id)) g.fillRect(mx(c.t), 2 + r * mh, Math.max(c.len / this.beats * full - 0.6, 0.8), Math.max(mh - 0.5, 1)); }); g.globalAlpha = 1;
    if (this.zx > this.minZoom() * 1.02) { const l = mx(a), r = mx(Math.min(b, this.beats)); g.fillStyle = '#12181cb0'; g.fillRect(G, 0, l - G, this.mini); g.fillRect(r, 0, W - r, this.mini); g.strokeStyle = '#e8eef1'; g.lineWidth = 1; g.strokeRect(l + 0.5, 0.5, Math.max(r - l - 1, 6), this.mini - 2); }
    const y1 = this.mini, y2 = this.mini + this.parts; g.fillStyle = '#2b353c'; g.fillRect(G, y1, W - G, this.parts + this.bars); g.font = `600 13px ${FONT}`; g.textAlign = 'left';
    p.sections.forEach((s, i) => { const l = X(s.t), r = X(s.t + s.len); if (r < G || l > W) return; const on = this.hover?.kind === 'section' && this.hover.i === i, L = Math.max(l, G); box(g, l + 1, y1 + 2, r - l - 2, this.parts - 4, 3); g.fillStyle = s.hook ? on ? '#ffd377' : HOOK : on ? '#7d909c' : i % 2 ? '#5b6b75' : '#667782'; g.fill(); g.fillStyle = s.hook ? '#231a06' : '#f2f6f8'; g.fillText(this.clipText(g, s.name, Math.min(r, W) - L - 10), L + 6, y1 + this.parts / 2 + 0.5); });
    if (S.loop) { const l = X(S.loop[0]), r = X(S.loop[1]); g.fillStyle = S.looping ? '#f59d4c' : '#7a8a94'; g.globalAlpha = S.looping ? 0.42 : 0.3; g.fillRect(l, y2, r - l, this.bars); g.globalAlpha = 1; for (const e of [l, r]) g.fillRect(e - 1.5, y2, 3, this.bars); }
    const pace = [1, 2, 4, 8, 16, 32].find(k => k * p.bar * zx > 34) || 64; g.fillStyle = '#c4d0d7'; g.font = `500 13px ${FONT}`; for (let n = Math.max(Math.floor(a / p.bar / pace) * pace, 0); n * p.bar < Math.min(b, len); n += pace) { const l = X(n * p.bar); g.fillStyle = '#5d6e79'; g.fillRect(l, y2 + 3, 1, this.bars - 3); g.fillStyle = '#c4d0d7'; g.fillText(String(n + 1), l + 4, y2 + this.bars / 2 + 1.5); }
    g.fillStyle = '#1b2126'; g.fillRect(G, T - 1, W - G, 1); g.fillStyle = PANEL; g.fillRect(0, 0, G, H); g.fillStyle = '#1b2126'; g.fillRect(G - 1, 0, 1, H); g.fillStyle = '#9fb0b9'; g.textAlign = 'right'; ['Whole song', 'Sections', 'Bars'].forEach((s, i) => g.fillText(this.clipText(g, s, G - 14), G - 8, [this.mini / 2, y1 + this.parts / 2, y2 + this.bars / 2][i] + 1)); g.textAlign = 'left';
  }
  front(g) {
    const { app, W, H, gutter: G, top: T } = this, p = app.project, d = this.drag, S = app.state, v = app.player; if (!p) return;
    this.leds?.forEach((el, i) => { const k = v.playing ? Math.round(v.light(p.tracks[i].id) * 20) / 20 : 0; if (el.k !== k) { el.k = k; el.style.opacity = 0.5 + 0.5 * Math.min(k, 1); el.style.boxShadow = k > 0.15 ? `0 0 ${Math.round(k * 9)}px ${p.tracks[i].color}` : ''; } });
    g.save(); g.beginPath(); g.rect(G, 0, W - G, H); g.clip();
    if (d?.kind === 'move') { for (const id of d.ids) { const c = app.index.clips.get(id), t = app.index.tracks.get(d.to) || M.trackOf(p, id); this.block(g, { ...c, t: c.t + d.dt }, t, Math.round(this.y(p.tracks.indexOf(t))), { sel: true, open: id === d.lead }); } }
    if (d?.kind === 'size') for (const id of d.ids) { const c = app.index.clips.get(id), t = M.trackOf(p, id), n = M.index(d.preview(p)).clips.get(id); this.block(g, n || c, t, Math.round(this.y(p.tracks.indexOf(t))), { sel: true, open: id === d.lead }); }
    if (d?.kind === 'box') { const l = this.x(Math.min(d.a, d.b)), r = this.x(Math.max(d.a, d.b)), t = this.y(Math.min(d.r, d.s)), b = this.y(Math.max(d.r, d.s)); g.fillStyle = '#ffffff1f'; g.fillRect(l, Math.max(t, T), r - l, b - Math.max(t, T)); g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(l + 0.5, Math.max(t, T) + 0.5, r - l, b - Math.max(t, T)); }
    if (d?.kind === 'region') { const l = this.x(d.a), r = this.x(d.b); g.fillStyle = '#f59d4c66'; g.fillRect(l, this.mini + this.parts, r - l, this.bars); g.fillStyle = '#f59d4c1c'; g.fillRect(l, T, r - l, H - T); }
    // playhead: in loop mode it runs inside the block whose loop is open
    let pos = v.position; if (S.mode === 'loop') { const c = app.index.clips.get(S.clip), q = c && app.index.pats.get(c.p); pos = c ? c.t + (((pos - (c.off || 0)) % q.len) + q.len) % q.len : -1; if (c && pos > c.t + c.len) pos = -1; } else if (v.playing && S.follow) this.follow(pos);
    if (pos >= 0) { const x = Math.round(this.x(pos)), full = W - G; g.fillStyle = GO; if (x >= G - 6 && x <= W + 6) { g.fillRect(x - 1, T - 4, 2, H); g.beginPath(); g.moveTo(x - 7, T - this.bars + 6); g.lineTo(x + 7, T - this.bars + 6); g.lineTo(x, T - 3); g.fill(); } g.fillRect(G + pos / this.beats * full - 1, 0, 2, this.mini); }
    g.restore(); if (d?.text && this.last) tag(g, d.text, this.last.x, this.last.y, W, H);
  }

  // ---- what is where
  hit(p) {
    const { app, gutter: G, top: T } = this, q = app.project; if (!q || p.x < G) return null; const S = app.state;
    if (p.y < this.mini) return { kind: 'mini' }; if (p.y < this.mini + this.parts) { const i = q.sections.findIndex(s => p.beat >= s.t && p.beat < s.t + s.len); return i < 0 ? null : { kind: 'section', i }; }
    if (p.y < T) { const near = S.loop && S.loop.map(b => Math.abs(this.x(b) - p.x)); return near && Math.min(...near) < (p.touch ? 16 : 7) ? { kind: 'edge', side: near[0] < near[1] ? 0 : 1 } : { kind: 'ruler' }; }
    const r = Math.floor(p.row), t = q.tracks[r]; if (!t) return { kind: 'none' }; const z = p.touch ? 18 : 8, more = p.touch ? 10 : 0, lane = app.index.lanes.get(t.id); let found = null;
    for (const c of lane) { const l = this.x(c.t), e = this.x(c.t + c.len), sel = S.sel.has(c.id), m = sel ? more : 0; if (p.x < l - m || p.x >= e + m) continue; const w = e - l, k = Math.min(z, w / 4), edge = p.x > e - k ? 'r' : p.x < l + k && w > 36 ? 'l' : null; if (!found || sel) found = { kind: 'clip', id: c.id, edge, track: t.id, r }; }
    return found || { kind: 'lane', track: t.id, r };
  }
  grabs(h) { return Boolean(h && (/mini|ruler|edge/.test(h.kind) || (h.kind === 'clip' && this.app.state.sel.has(h.id)))); }
  cursor(h) { return !h ? 'default' : h.kind === 'clip' ? h.edge ? 'ew-resize' : 'grab' : { mini: 'grab', section: 'pointer', ruler: 'pointer', edge: 'ew-resize' }[h.kind] || 'default'; }
  over_(h) { const same = h?.kind === this.hover?.kind && h?.i === this.hover?.i && h?.id === this.hover?.id; if (same) return; const part = h?.kind === 'section' || this.hover?.kind === 'section'; this.hover = h; const c = h?.kind === 'clip' && this.app.index.clips.get(h.id), t = c ? `${this.app.index.pats.get(c.p).name}, bar ${barBeat(c.t, this.app.project)}` : h?.kind === 'section' ? `${this.app.project.sections[h.i].name}: repeat, copy, move or remove` : ''; this.over.title = t; if (part) this.redraw(); }

  // ---- dragging
  snap(b, free) { return free ? b : snapTo(b, gridBeats(this.app.project, this.app.state.snap)); }
  press(h, p) {
    const { app } = this, S = app.state; if (!h) return null;
    if (h.kind === 'mini') { const go = q => { this.scroll.scrollLeft = ((q.x - this.gutter) / (this.W - this.gutter) * this.beats) * this.zx - (this.W - this.gutter) / 2; }; return { still: true, move: go }; }
    if (h.kind === 'section') return null;
    if (h.kind === 'ruler' || h.kind === 'edge') {
      const fix = h.kind === 'edge' ? S.loop[1 - h.side] : this.snap(p.beat), d = { kind: 'region', sideways: true, a: fix, b: fix, move: q => { const b = Math.min(Math.max(this.snap(q.beat, q.shift), 0), app.length); d.a = Math.min(fix, b); d.b = Math.max(fix, b); d.text = d.b > d.a ? `Repeat ${this.words(d.b - d.a)}` : ''; }, end: () => { if (d.b - d.a > 0.05) app.set({ loop: [d.a, d.b], looping: true, mode: 'song' }); else app.set({ looping: false }); } }; return d;
    }
    if (h.kind === 'lane' || h.kind === 'none') { const d = { kind: 'box', a: p.beat, b: p.beat, r: p.row, s: p.row, move: q => { d.b = q.beat; d.s = Math.min(Math.max(q.row, 0), this.rows); }, end: q => { const [a, b, r, s] = [Math.min(d.a, d.b), Math.max(d.a, d.b), Math.min(d.r, d.s), Math.max(d.r, d.s)], got = app.project.tracks.flatMap((t, i) => i + 1 > r && i < s ? app.index.lanes.get(t.id).filter(c => c.t < b && c.t + c.len > a).map(c => c.id) : []); app.select(q.shift || p.shift ? [...S.sel, ...got] : got); } }; return d; }
    if (app.readOnly) { app.edit(); return null; }
    if (!S.sel.has(h.id)) app.select(p.shift || p.ctrl ? [...S.sel, h.id] : [h.id], h.id); else if (S.clip !== h.id) app.select(S.sel, h.id);
    const x = app.index, ids = new Set(app.state.sel), c0 = x.clips.get(h.id), q0 = x.pats.get(c0.p); this.redraw(); return h.edge ? this.sizing(h, p, ids, c0, q0) : this.moving(h, p, ids, c0, q0);
  }
  moving(h, p, ids, c0) {
    const { app } = this, pr = app.project, own = [...ids].map(i => app.index.clips.get(i)), first = Math.min(...own.map(c => c.t)), lanes = new Set([...ids].map(i => M.trackOf(pr, i).id)), from = app.index.tracks.get(h.track), free = lanes.size === 1 && from.kind === 'notes';
    const d = { kind: 'move', ids, lead: h.id, dt: 0, to: null, copy: p.alt, move: q => {
      d.dt = Math.max(this.snap(q.beat - p.beat, q.shift), -first); d.copy = q.alt; const t = pr.tracks[Math.min(Math.max(Math.floor(q.row), 0), pr.tracks.length - 1)]; d.to = free && t !== from && t.kind === 'notes' ? t.id : null;
      const n = d.dt / pr.bar; d.text = [d.copy ? 'Copy to' : 'Bar', `${d.copy ? 'bar ' : ''}${barBeat(c0.t + d.dt, pr)}`, d.dt && !d.copy ? `(${this.words(Math.abs(d.dt))} ${n < 0 ? 'earlier' : 'later'})` : '', d.to ? `, played by ${t.name}` : t !== from && !free ? lanes.size > 1 ? '' : ', drums stay on their row' : ''].filter(Boolean).join(' ').replace(' ,', ','); if (d.was !== d.copy) { d.was = d.copy; this.redraw(); }
    }, end: () => {
      if (!d.dt && !d.to) return; let made = [...ids]; const many = ids.size > 1 ? 'blocks' : 'block';
      app.edit(d.copy ? `copy ${many}` : `move ${many}`, q => { let r = q; if (d.copy) { const [u, m] = M.duplicateClips(q, ids, d.dt); r = u; made = m; } else r = M.moveClips(q, ids, d.dt); return d.to ? M.retrackClips(r, made, d.to) : r; }); app.select(made, d.copy ? made[0] : h.id); if (d.to) app.hear?.();
    } }; return d;
  }
  sizing(h, p, ids, c0, q0) {
    const { app } = this, r = h.edge === 'r', at = r ? c0.t + c0.len : c0.t, start = c0.t - (c0.off || 0);
    const d = { kind: 'size', sideways: true, ids, lead: h.id, by: 0, preview: pr => [...ids].reduce((u, i) => { const c = M.index(u).clips.get(i); return M.resizeClip(u, i, h.edge, (r ? c.t + c.len : c.t) + d.by); }, pr), move: q => {
      const raw = at + q.beat - p.beat; let b = this.snap(raw, q.shift); if (r && !q.shift) { const k = start + Math.max(Math.round((raw - start) / q0.len), 1) * q0.len; if (Math.abs(k - raw) <= Math.abs(b - raw) + 0.15) b = k; } d.by = b - at; const c = M.index(d.preview(app.project)).clips.get(h.id), n = c.len / q0.len; d.text = `${this.words(c.len)}${n > 1.01 ? `, loop plays ${+n.toFixed(2)} times` : ''}`;
    }, end: () => { if (d.by) app.edit(r ? 'block length' : 'block start', d.preview); } }; return d;
  }
  /** a length in words */
  words(b) { const p = this.app.project, n = b / p.bar; return n >= 0.999 && Math.abs(n - Math.round(n * 2) / 2) < 1e-3 ? `${+n.toFixed(1)} bar${n > 1.01 ? 's' : ''}` : `${+b.toFixed(2)} beat${Math.abs(b - 1) < 1e-3 ? '' : 's'}`; }

  // ---- clicking
  click(h, p) {
    const { app } = this, S = app.state; if (!h) return;
    if (h.kind === 'mini') this.press(h, p).move(p); else if (h.kind === 'section') this.menu(h, p);
    else if (h.kind === 'ruler' || h.kind === 'edge') { if (S.mode === 'loop') app.set({ mode: 'song' }); app.player.seek(Math.min(this.snap(p.beat), app.length)); }
    else if (h.kind === 'clip') { if (p.shift || p.ctrl) { const s = new Set(S.sel); s.has(h.id) ? s.delete(h.id) : s.add(h.id); app.select(s); } else app.select([h.id], h.id); } else app.set({ sel: new Set() });
  }
  dbl(h, p) { if (!h) return; if (h.kind === 'clip') this.app.do.blocks.open(h.id); else if (h.kind === 'lane') this.menu(h, p); else if (h.kind === 'ruler') this.app.player.play(this.snap(p.beat)).catch(() => {}); }
  menu(h, p) {
    const { app } = this, act = app.do, x = app.index, pr = app.project, at = [p.ev.clientX, p.ev.clientY]; if (!h) return;
    if (h.kind === 'clip') { if (!app.state.sel.has(h.id)) app.select([h.id], h.id); else if (app.state.clip !== h.id) app.select(app.state.sel, h.id); return app.menu(app.blockMenu(), ...at); }
    if (h.kind === 'section') { const i = h.i, s = pr.sections[i], S = app.state, on = S.looping && S.loop && S.loop[0] === s.t && S.loop[1] === s.t + s.len; return app.menu([{ label: on ? 'Stop repeating it' : 'Hear only this section, over and over', run: () => act.sections.loop(i) }, { label: 'Play from here', run: () => { app.set({ mode: 'song' }); app.player.play(s.t).catch(() => {}); } }, '-', { label: 'Add a copy right after it', off: app.readOnly, run: () => act.sections.repeat(i) }, { label: 'Move it earlier', off: app.readOnly || i === 0, run: () => act.sections.move(i, -1) }, { label: 'Move it later', off: app.readOnly || i === pr.sections.length - 1, run: () => act.sections.move(i, 1) }, { label: 'Remove it from the song', off: app.readOnly || pr.sections.length < 2, run: () => act.sections.remove(i) }], ...at); }
    const t = Math.min(Math.max(snapTo(p.beat - pr.bar / 2, pr.bar), 0), app.length);
    if (h.kind === 'ruler' || h.kind === 'edge') return app.menu([{ label: 'Play from here', run: () => app.player.play(this.snap(p.beat)).catch(() => {}) }, { label: 'Repeat the marked part', on: app.state.looping, run: act.song.repeat }, { label: 'Paste blocks here', off: app.readOnly || !act.blocks.canPaste, run: () => act.blocks.paste(p.beat) }], ...at);
    if (h.kind !== 'lane') return; const track = x.tracks.get(h.track), seen = new Set(), loops = x.lanes.get(h.track).map(c => x.pats.get(c.p)).filter(q => !seen.has(q.id) && seen.add(q.id));
    app.menu([{ label: `New empty loop at bar ${barBeat(t, pr).replace(/\.1$/, '')}`, off: app.readOnly, run: () => act.blocks.create(h.track, t) }, { label: 'Paste blocks here', off: app.readOnly || !act.blocks.canPaste, run: () => act.blocks.paste(p.beat) }, { label: `Select all blocks of ${track.name}`, run: () => act.blocks.track(h.track) }, '-', ...loops.map(q => ({ label: q.name, hint: this.words(q.len), off: app.readOnly, run: () => act.blocks.place(q.id, t) }))], ...at);
  }

  // ---- keys: from block to block
  key(e) {
    const { app } = this, p = app.project, d = { ',': -1, '.': 1 }[e.key], v = e.altKey && { ArrowUp: -1, ArrowDown: 1 }[e.key]; if ((!d && !v) || !p) return false; const c = app.index.clips.get(app.state.clip), lane = t => app.index.lanes.get(t.id) || []; let to;
    if (!c) to = p.tracks.map(lane).find(l => l.length)?.[0]; else if (d) { const l = lane(M.trackOf(p, c.id)); to = l[l.indexOf(c) + d]; } else for (let r = this.rowOfClip(c.id) + v; r >= 0 && r < p.tracks.length && !to; r += v) to = [...lane(p.tracks[r])].sort((a, b) => Math.abs(a.t - c.t) - Math.abs(b.t - c.t))[0];
    if (to) { app.select([to.id], to.id); this.show([to.id]); this.revealRow(this.rowOfClip(to.id)); const q = app.index.pats.get(to.p); app.announce(`${M.trackOf(p, to.id).name}, ${q.name}, bar ${barBeat(to.t, p)}, ${this.words(to.len)}${to.tr ? `, ${M.step(to.tr)}` : ''}`); } return true;
  }
}
