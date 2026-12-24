import { icon } from '../ui.js';
import { bare, dress, isLoop, keptIn, orderFor, tuneOf } from './dress.js';
import { melodyIn, restyle } from './restyle.js';
const SOON = 0.15, FAR = 56, TWICE = 340, KEPT = '52songs-studio/feed/kept', WAYS = ['Chords that lean on your tune', 'Other chords', 'Chords from another side'];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const kept = { get() { try { return JSON.parse(localStorage.getItem(KEPT)) || {}; } catch { return {}; } }, add(id) { try { const k = this.get(); localStorage.setItem(KEPT, JSON.stringify({ ...k, [id]: (k[id] || 0) + 1 })); } catch { /* storage can be blocked */ } } };

// right after a swipe browsers now and then swallow the click of a tap: a finger that goes up on the button counts
const press = (b, run, after = () => {}) => { let at = -1e4; const fn = () => { run(); after(); }; b.addEventListener('pointerup', e => { if (e.pointerType !== 'touch' || !b.contains(document.elementFromPoint(e.clientX, e.clientY))) return; at = performance.now(); fn(); }); b.addEventListener('click', e => { if (performance.now() - at < 700) after(); else (e.detail ? fn : run)(); }); };   // after a click the keys belong to the cards again, not to the button

export class Feed {
  constructor(host, { app, shut, sung = null, part = null }) {
    const p = app.project, s = part === null ? null : p.sections[part]; Object.assign(this, { app, host, shut, part, start: s ? s.t : 0, from: p, tune: s ? melodyIn(p, part) : tuneOf(p, sung), sung, at: 0, ways: new Map(), made: new Map(), over: false, turn: 0 }); this.base = s ? p : bare(p, this.tune); this.looks = orderFor(s ? { ...p, genre: '' } : this.base, kept.get());
    const root = this.root = el('div', 'feed-all'), top = el('div', 'feed-top'), close = el('button', 'ic'); close.innerHTML = icon('close'); close.setAttribute('aria-label', 'Close'); press(close, () => shut()); this.where = el('span', 'feed-where'); top.append(el('h2', '', s ? `${s.name} in another style` : 'Your tune in 16 styles'), this.where, close);
    this.box = el('div', 'feed-box'); this.box.tabIndex = 0; this.box.setAttribute('role', 'group'); this.box.setAttribute('aria-label', 'Styles. Arrow up and down: another style. Left and right: other chords. Enter: keep it'); this.live = el('p', 'feed-say'); this.live.setAttribute('role', 'status');
    const row = el('div', 'feed-row'), b = (cls, text, fn) => { const x = el('button', cls, text); press(x, fn, () => { if (!this.over) this.box.focus({ preventScroll: true }); }); row.append(x); return x; }; b('feed-back', 'Style before', () => this.go(-1)); const other = b('feed-chords', 'Other chords', () => this.chords(1)); other.hidden = Boolean(s); this.keepIt = b('main feed-keep', 'Keep this one', () => this.keep()); this.hold = b('feed-hold', 'Pause', () => this.pause()); b('feed-next', 'Next style', () => this.go(1));
    root.append(top, this.box, this.live, row); host.append(root); this.listen(); this.off = app.on(what => { if (what.has('project') && !this.over && !this.taken) this.renewed(); }); this.card = this.draw(); this.box.append(this.card); this.begin();
  }
  /** the song changed while the styles were open: by Claude, by another device, by a sound that got ready. The cards go on, made from the song as it is now */
  renewed() {
    const { app } = this, p = app.project, v = app.player; if (p.week !== this.from.week) return this.shut(); if (this.part !== null) { const s = this.from.sections[this.part], at = p.sections.findIndex(k => k.name === s.name); if (at < 0) { app.say(`${s.name} is not in the song any more`); return this.shut(); } this.part = at; this.start = p.sections[at].t; }
    const tune = this.part === null ? tuneOf(p, this.sung) : melodyIn(p, this.part), was = this.tune.len; if (tune) { this.tune = tune; this.from = p; this.base = this.part === null ? bare(p, tune) : p; this.made.clear(); const card = this.draw(); this.card.replaceWith(card); this.card = card; }
    v.update(this.version()); if (this.tune.len !== was || this.part !== null) v.setLoop([this.start, this.start + this.tune.len]); this.ahead();
  }
  get look() { return this.looks[this.at]; }
  version(at = this.at) { const look = this.looks[at], way = this.ways.get(look.id) || 0, k = `${look.id} ${way}`; if (!this.made.has(k)) this.made.set(k, this.part === null ? dress(this.base, look, way, this.tune) : restyle(this.from, [this.part], look) || this.from); return this.made.get(k); }
  async begin() {
    const v = this.app.player; this.app.clip?.panel?.live.end(); v.pause(); this.was = { rest: v.rest }; v.setPattern(null, null); v.ahead = SOON; v.update(this.version()); v.setLoop([this.start, this.start + this.tune.len]); this.tell('Loading the sounds');
    try { await v.play(this.start); } catch (e) { console.error(e); if (!this.over) this.tell('The sounds did not load. Is the connection working?'); return; } if (this.over) return; this.now(); if (matchMedia('(pointer: coarse)').matches) this.tell('Swipe up for the next style, tap twice to keep it'); else this.tell('Arrow down for the next style, Enter to keep it'); this.ahead(); const paint = () => { if (this.over) return; this.paint(); this.frame = requestAnimationFrame(paint); }; paint(); this.box.focus({ preventScroll: true });
  }
  tell(text) { this.live.textContent = text; }
  now() { const way = this.ways.get(this.look.id) || 0; this.where.textContent = `${this.at + 1} of ${this.looks.length}`; this.tell(this.part === null ? `${this.look.name}. ${WAYS[way]}` : `${this.look.name}. Melody and chords stay as they are`); }
  /** two cards ahead are there before they are asked for */
  async ahead() { const turn = ++this.turn, { engine } = this.app.player; for (const d of [1, 2, -1]) { const at = this.at + d; if (at < 0 || at >= this.looks.length) continue; try { await engine?.prepare(this.version(at)); } catch (e) { console.warn('a style could not be fetched ahead', e); } if (this.over || turn !== this.turn) return; } this.settled = this.at; }
  async show(way) {
    const v = this.app.player, next = this.version(), at = this.at, old = this.card; this.card = this.draw(); this.box.append(this.card); this.slide(old, this.card, way); v.update(next); this.where.textContent = `${at + 1} of ${this.looks.length}`;
    if (v.live !== next && v.playing) { this.tell(`${this.look.name}: fetching its sounds, the one before plays on`); for (let k = 0; k < 600 && !this.over && this.version() === next && v.live !== next; k++) await new Promise(r => setTimeout(r, 50)); } if (this.over || this.version() !== next) return; this.now(); if (!v.playing && !this.still) v.play(v.rest); this.ahead();
  }
  go(d) { const to = this.at + d; if (to < 0 || to >= this.looks.length) { this.nudge(d); this.tell(d > 0 ? 'That was the last of the 16 styles' : 'This is the first one'); return; } this.at = to; this.show(d > 0 ? 'up' : 'down'); }
  chords(d) { if (this.part !== null) return; const { id } = this.look; this.ways.set(id, ((this.ways.get(id) || 0) + d + WAYS.length) % WAYS.length); this.show(d > 0 ? 'left' : 'right'); }
  pause() { const v = this.app.player; this.still = v.playing; if (v.playing) v.pause(); else v.play(v.rest); this.hold.textContent = this.still ? 'Play' : 'Pause'; }
  async keep() {
    if (this.taken) return; this.taken = true; const { app, look } = this, v = this.version(), p = this.from; kept.add(look.id); app.brain?.learn?.('style', { style: look.id }); this.card.classList.add('kept');
    if (this.part !== null) { this.stay = true; app.feed.change([this.part], look, v); this.shut(); return; }
    if (isLoop(p, this.tune) && !app.readOnly || !app.songs?.start) { app.edit(`my tune as ${look.name}`, () => keptIn(p, v)); this.stay = true; this.shut(); app.say(`Your tune is ${look.name} now`, { label: 'Undo', run: () => app.undo() }); return; }
    const week = `o${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`; this.shut(); try { await app.songs.start({ ...keptIn(p, v), week, src: week, title: app.songs.free?.(`${p.title}, ${look.name}`.slice(0, 60)) || p.title }); app.say(`A new song of yours: this tune as ${look.name}. The song before is in the song menu`); } catch (e) { console.error(e); app.say('That could not be kept. Try again'); }
  }

  draw() {
    const card = el('div', 'feed-card'), { look, tune } = this; card.dataset.look = look.id; card.append(el('b', 'feed-name', look.name), el('span', 'feed-about', look.about));
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), lo = Math.min(...tune.notes.map(m => m.n), 72) - 2, hi = Math.max(...tune.notes.map(m => m.n), 60) + 2, make = (tag, a) => { const e = document.createElementNS(ns, tag); for (const k in a) e.setAttribute(k, a[k]); svg.append(e); return e; }; svg.setAttribute('viewBox', '0 0 1000 400'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
    const x = t => t / tune.len * 1000, y = n => 390 - (n - lo) / (hi - lo) * 380; for (let b = 0; b < tune.len; b += this.from.bar) make('rect', { x: x(b), y: 0, width: 2, height: 400, class: 'bar' }); card.notes = tune.notes.map(m => ({ m, e: make('rect', { x: x(m.t), y: y(m.n) - 9, width: Math.max(x(m.l) - 5, 6), height: 18, rx: 6, class: 'note' }) })); card.line = make('rect', { x: 0, y: 0, width: 4, height: 400, class: 'here' }); card.append(svg); card.style.setProperty('--hue', String(this.at * 47 % 360)); return card;
  }
  paint() {
    const v = this.app.player, { card, tune } = this, t = Math.max((v.playing ? v.position : v.rest) - this.start, 0) % tune.len; card.line.setAttribute('transform', `translate(${t / tune.len * 1000} 0)`); for (const { m, e } of card.notes) { const on = v.playing && t >= m.t && t < m.t + m.l; if (e.on !== on) { e.on = on; e.classList.toggle('on', on); } } card.style.setProperty('--beat', v.playing ? (1 - t % 1).toFixed(2) : '0');
  }
  slide(old, card, way) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; old.style.transform = ''; if (calm) { old.remove(); return; } const [x, y] = { up: [0, 1], down: [0, -1], left: [1, 0], right: [-1, 0] }[way], o = { duration: 200, easing: 'ease-out' };
    card.animate([{ transform: `translate(${x * 100}%, ${y * 100}%)` }, { transform: 'none' }], o); old.animate([{ transform: 'none' }, { transform: `translate(${-x * 100}%, ${-y * 100}%)` }], o).finished.catch(() => {}).then(() => old.remove());
  }
  nudge(d) { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) this.card.animate([{ transform: 'none' }, { transform: `translateY(${-d * 24}px)` }, { transform: 'none' }], 220); }
  listen() {
    const { box } = this; let from = null, tap = 0; box.addEventListener('pointerdown', e => { if (from || e.button) return; from = [e.clientX, e.clientY, e.pointerId]; try { box.setPointerCapture(e.pointerId); } catch { /* fine */ } });
    box.addEventListener('pointermove', e => { if (from?.[2] !== e.pointerId) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; this.card.style.transform = Math.abs(dy) > Math.abs(dx) ? `translateY(${dy}px)` : `translateX(${dx}px)`; });
    const end = (e, off) => { if (from?.[2] !== e.pointerId) return; const dx = e.clientX - from[0], dy = e.clientY - from[1], far = Math.max(Math.abs(dx), Math.abs(dy)); from = null; this.card.style.transform = ''; if (off) return; if (far >= FAR) { tap = 0; if (Math.abs(dy) > Math.abs(dx)) this.go(dy < 0 ? 1 : -1); else this.chords(dx < 0 ? 1 : -1); } else if (far < 12) { const now = performance.now(); if (now - tap < TWICE) { tap = 0; this.keep(); } else tap = now; } };
    box.addEventListener('pointerup', e => end(e)); box.addEventListener('pointercancel', e => end(e, true));
    this.root.addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const on = e.target.closest?.('button'), fn = { ArrowDown: () => this.go(1), ArrowUp: () => this.go(-1), ArrowRight: () => this.chords(1), ArrowLeft: () => this.chords(-1), ...(on ? {} : { Enter: () => this.keep(), ' ': () => this.pause() }) }[e.key]; if (!fn) { if (e.key !== 'Escape' && e.key !== 'Tab' && !on) e.stopPropagation(); return; } e.preventDefault(); e.stopPropagation(); if (!e.repeat) fn(); });
  }
  closed() {
    this.over = true; this.off(); cancelAnimationFrame(this.frame); const { app, was } = this, v = app.player, back = app.state.mode === 'loop'; v.ahead = null; if (!this.stay) v.pause(); v.setPattern(back ? app.state.pattern : null, back ? app.state.clip : null); v.setLoop(app.state.looping ? app.state.loop : null); v.update(app.project); if (!this.stay) { v.rest = was.rest ?? 0; v.tell('seek'); }
  }
}
