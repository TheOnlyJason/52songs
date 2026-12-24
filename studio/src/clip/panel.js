import { follow, isOwn, lengthOf } from '../model.js';
import { icon } from '../ui.js';
import { AskError, ask, claude } from '../ask.js';
import { STOPS } from '../engine.js';
import { SIGNS, ask as askSign, called, drawings } from './signs.js';
import { Bracket } from './bracket.js';
import { Live } from './live.js';
import { able, fonts, make } from './make.js';
import { FilmError, glances, placeOf, readFilm } from './film.js';
import { BLOCK, CHEST, freePlace, within } from './place.js';
import { soundOf } from './sound.js';
import { painter, sprites } from './paint.js';
import { LONGEST, answer, nameFor, nameOf, openers, post, question } from './say.js';
import { tidy } from '../naming.js';
import { FILMED, LOOKS, SIZE, recordedIn, sceneOf, signOf, textOf, voiceOf } from './scene.js';
import { KINDS, LIMITS, choose, kindFor, secondsOf } from './stretch.js';

const KEEP = '52songs-studio/clip/', KEPT = 6, el = (tag, cls, ...inside) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...inside.filter(x => x !== null && x !== undefined)); return e; };
const button = (text, run, cls = '', title = '') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = run; if (title) b.title = title; return b; }, pressed = (b, on) => b.setAttribute('aria-checked', String(on)), mb = n => `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0)} MB`;
const NO_CODER = 'This browser cannot write videos. Chrome, Edge and Safari can, on a computer also Firefox. The clip plays here all the same.', ODD = 'It is a less common kind of video, because this browser cannot write the usual one: an app may refuse it. Chrome, Edge, and Safari on a Mac or iPhone write the usual one.', NO_FILES = 'This page cannot save files here. The clip plays all the same.', TAPE = 'This browser has to run the clip through once to make the video, unheard. Leave this page in front until then.', EMPTY = 'There is nothing in the song yet. Make a beat or a tune first; the clip comes by itself.';

export class Clip {
  constructor(app, host) {
    Object.assign(this, { app, host, shown: false, kind: 'sing', look: null, say: null, span: null, first: true, named: '', clips: new Map(), pics: new Map(), files: new Map(), jobs: [], songs: new WeakMap(), ideas: null, at: 0 }); this.live = new Live(app, () => this.turned()); this.build();
    app.model.on(() => this.changed()); app.on(what => { if (what.has('side') && this.shown) this.changed(); if (what.has('saves')) this.dress(true); }); const view = app.views.song; this.bracket = new Bracket(this); view.layers.push(this.bracket); able().then(can => { this.can = can; this.dress(); }); fonts().then(ok => { if (ok) { this.pics.clear(); this.draw(true); } });
  }
  get project() { return this.app.project; }
  get long() { const s = this.span; return s ? `${secondsOf(this.project, s.to - s.from).toFixed(1)} s` : ''; }
  /** the length of the clip that is chosen; while the bracket is dragged, that of the bracket */
  get told() { return this.pulled || !this.clip ? this.long : `${secondsOf(this.project, this.clip.len).toFixed(1)} s`; }
  get fewest() { return Math.max(Math.ceil(5 / secondsOf(this.project, this.project.bar)), 1); }
  get clip() { return this.clips.get(this.kind)?.clip || null; }

  // ---- what the clip is of
  show(play) { this.shown = true; if (this.week !== this.app.state.week || this.of !== this.project) this.open(); this.dress(); this.draw(true); this.app.views.song?.redraw(); if (play && this.clip) { this.reveal(); this.live.play(this.clip, 0); } }
  hide() { this.shown = false; this.film?.video.pause(); this.live.end(); this.app.views.song?.redraw(); }
  reveal() { const v = this.app.views.song; if (v?.W && (v.x(this.span.from) < v.gutter || v.x(this.span.to) > v.W)) { v.touched = Date.now(); v.zoomTo(Math.max(this.span.from - this.project.bar * 2, 0), this.span.to + this.project.bar * 2); } }
  open() {
    const { week } = this.app.state, p = this.project; if (!p) return; if (this.week !== week) { this.week = week; Object.assign(this, { kind: 'sing', picked: false, look: null, say: null, span: null, auto: false, first: true, ideas: null, at: 0 }); this.leave(); let o = null; try { o = JSON.parse(localStorage.getItem(KEEP + week)); } catch { /* storage can be blocked */ } if (o && typeof o === 'object') { if (KINDS.some(k => k.id === o.kind)) { this.kind = o.kind; this.picked = true; } if (LOOKS.some(l => l.id === o.look)) this.look = o.look; if (typeof o.say === 'string') this.say = o.say.slice(0, LONGEST); if (o.span && o.span.to <= lengthOf(p) + 1e-6 && o.span.from >= 0 && o.span.to > o.span.from) { this.span = { from: o.span.from, to: o.span.to }; this.first = o.first !== false; } } }
    this.fresh();
  }
  store() { try { localStorage.setItem(KEEP + this.week, JSON.stringify({ ...(this.picked ? { kind: this.kind } : {}), look: this.look, say: this.say, ...(this.auto ? {} : { span: this.span, first: this.first }) })); } catch { /* storage can be blocked */ } }
  fresh() {
    const p = this.project, was = this.of; this.of = p; if (this.span && !this.auto && was && was !== p && was.week === p.week) { const r = follow(was, p, [this.span.from, this.span.to]); if (r) { this.span = { from: r[0], to: r[1] }; this.store(); } else this.auto = true; } if (!this.span || this.auto || this.span.to > lengthOf(p) + 1e-6) { const w = choose(p, this.app.brain?.facts); this.span = { from: w.from, to: w.to }; this.auto = true; this.first = true; this.named = w.name; } else this.named = this.nameOf(this.span); this.cut();
  }
  nameOf({ from, to }) { const p = this.project, on = p.sections.filter(s => s.t < to - 1e-3 && s.t + s.len > from + 1e-3), whole = on.length === 1 && on[0].t === from && on[0].t + on[0].len === to; const a = Math.floor(from / p.bar + 0.01) + 1, z = Math.ceil(to / p.bar - 0.01); return whole ? on[0].name : a === z ? `Bar ${a}` : `Bars ${a} to ${z}`; }
  /** the three clips of this stretch */
  cut() {
    const p = this.project; this.pics.clear(); this.clips.clear(); if (!p.patterns.some(q => q.notes.length) || !p.clips.length) return; const span = { ...this.span, first: this.first };
    for (const k of KINDS) { const clip = k.make(p, span); if (clip) this.clips.set(k.id, { clip }); } this.worded = Boolean(this.clips.size && sceneOf(this.clips.get('sing').clip).lines.length); const heard_ = recordedIn(p, span.from, span.to); if (!this.picked) this.kind = this.worded || heard_ ? 'sing' : 'built'; if (!this.clips.has(this.kind)) this.kind = 'sing'; this.scenes();
  }
  scenes() { this.pics.clear(); for (const x of this.clips.values()) x.scene = sceneOf(x.clip, { say: this.say ?? this.lines_(sceneOf(x.clip))[0] ?? '', look: this.look || undefined, title: nameOf(this.project), me: this.me, film: this.film && { x: this.film.x, y: this.film.y, place: this.film.place } }); }
  lines_(scene) { return openers(this.project, scene); }
  get me() { return this.signed ??= (() => { try { return (localStorage.getItem(`${KEEP}me`) || '').slice(0, 40); } catch { return ''; } })(); }
  sign(name) { this.signed = name.slice(0, 40); try { localStorage.setItem(`${KEEP}me`, this.signed); } catch { /* storage can be blocked */ } this.scenes(); this.dress(true); this.draw(true); }
  get said() { return this.say ?? this.clips.get(this.kind)?.scene?.say ?? ''; }
  changed() { if (this.app.state.week !== this.week || !this.week) { if (this.shown) { this.open(); this.dress(); this.draw(true); } return; } if (!this.shown || this.project === this.of) return; this.fresh(); if (this.live.clip) { if (this.clip) this.live.swap(this.clip); else this.live.end(); } this.dress(); this.draw(true); }
  take(section) { if (this.week !== this.app.state.week) this.open(); this.of = this.project; const w = choose(this.project, this.app.brain?.facts, section); this.span = { from: w.from, to: w.to }; this.named = section.name; this.auto = false; this.first = true; this.store(); this.cut(); this.dress(); if (this.shown) { this.draw(true); this.reveal(); this.live.play(this.clip, 0); } }
  drag(span) { if (span.from === this.span.from && span.to === this.span.to) return; this.span = { from: span.from, to: span.to }; this.auto = this.first = false; this.pulled = true; this.named = this.nameOf(span); this.length(); this.app.views.song?.redraw(); }
  settle() { this.pulled = false; this.store(); this.redo(); this.reveal(); if (this.film) this.seek(); }
  redo() { const on = this.live.playing; this.cut(); this.dress(); this.draw(true); if (on) this.live.play(this.clip, 0); else if (this.live.clip) { this.live.swap(this.clip); this.live.seek(0); } }
  step(which, d) { const { bar } = this.project, end = Math.floor(lengthOf(this.project) / bar + 0.01) * bar, s = { ...this.span }, len = s.to - s.from; if (which === 'start') { s.from = Math.min(Math.max(s.from + d * bar, 0), end - len); s.to = s.from + len; } else s.to = Math.min(Math.max(s.to + d * bar, s.from + this.fewest * bar), end); if (secondsOf(this.project, s.to - s.from) > 60.5) return; this.drag(s); this.settle(); }

  choose(kind) { if (kind === this.kind || !this.clips.has(kind)) return; this.kind = kind; this.picked = true; this.at = 0; this.store(); if (this.film) this.seek(); this.dress(); if (this.live.clip) { if (this.live.playing) this.live.play(this.clip, 0); else { this.live.swap(this.clip); this.live.seek(0); } } this.draw(true); }
  dressIn(look) { this.look = look; this.store(); this.scenes(); this.dress(); this.draw(true); }
  write(text) { this.say = text.slice(0, LONGEST); this.store(); this.scenes(); this.dress(true); this.draw(true); }

  // ---- the sign of the song
  sign_(use, own) { this.app.edit('the sign in the clip', p => { const now = p.brain?.sign || {}, next = { use, ...(own || now.own ? { own: own || now.own } : {}) }; return JSON.stringify(now) === JSON.stringify(next) ? p : { ...p, brain: { ...p.brain, sign: next } }; }, { quiet: true }); }
  get said_() { return [...new Set(this.clips.get('sing').scene.lines.map(textOf))]; }
  async draw_() {
    if (this.drawing) return void this.drawing.abort(); const stop = this.drawing = new AbortController(), p = this.project, { week } = this; this.dress(true);
    try { const w = p.brain?.words || {}, l = drawings(await ask(askSign(p, this.said_, [w.about, w.story].filter(x => typeof x === 'string').join('. ')), { json: true, signal: stop.signal })); if (week !== this.app.state.week || stop.signal.aborted) return; if (l.length) this.sign_(0, [...l, ...(this.project.brain?.sign?.own || [])].slice(0, 6)); else this.app.say('None of the drawings could be used. Try it again.'); } catch (e) { if (!(e instanceof AskError)) console.warn(`clip: ${e.stack || e}`); if (!e.stopped) this.app.say(e instanceof AskError ? e.message : 'The drawings could not be used. Try it again.'); if (e.gone) this.mute = true; } finally { this.drawing = null; this.dress(true); }
  }
  signs() {
    const { scene } = this.clips.get(this.kind), s = this.project.brain?.sign, auto = called(this.project.title || '', this.said_), now = signOf(this.project, this.clips.get('sing').scene.lines), own = Array.isArray(s?.own) ? s.own.map((o, i) => [i, o]).filter(([, o]) => typeof o?.name === 'string') : [], list = [['disc', 'The disc'], ...(auto ? [[auto.id, auto.name]] : []), ...(SIGNS.some(x => x.id === s?.use) && s.use !== auto?.id ? [[s.use, SIGNS.find(x => x.id === s.use).name]] : []), ...own.map(([i, o]) => [i, o.name])], on = !now ? 'disc' : Number.isInteger(s?.use) && own.some(([i]) => i === s.use) ? s.use : now.id;
    this.signPart.hidden = scene.look !== 'line'; this.signRow.replaceChildren(...list.map(([id, name]) => { const b = button(name, () => this.sign_(id)); b.role = 'radio'; pressed(b, id === on); b.disabled = this.app.readOnly; return b; })); this.others.value = ''; this.others.disabled = this.asksSign.disabled = this.app.readOnly; this.asksSign.hidden = this.wise.hidden || Boolean(this.mute); this.asksSign.textContent = this.drawing ? 'Claude is drawing. Stop' : 'Ask Claude to draw one for this song';
  }

  /** Sing it, for exactly this stretch; afterwards the clip plays with the voice */
  voice() {
    const { app } = this, { from, to } = this.span; this.live.end(); const i = Math.max(app.project.sections.findLastIndex(s => s.t <= from + 1e-3), 0);
    app.sing.open(i, { from, to, name: 'The clip', shut: made => { app.shell.show('clip'); if (this.week !== app.state.week) return; this.span = { from, to }; this.auto = false; this.store(); this.cut(); this.dress(); this.draw(true); if (!made) return; app.say('Your voice is in the clip'); this.live.play(this.clip, 0); } });
  }
  // ---- a film of the person's own
  async bring(file) {
    if (!file) return; this.leave(); const turn = this.filming = {}; this.tell('Reading the film.'); try {
      const read = await readFilm(file); if (this.filming !== turn) return; const video = Object.assign(document.createElement('video'), { src: URL.createObjectURL(file), muted: true, playsInline: true, preload: 'auto' }); video.addEventListener('seeked', () => this.draw()); video.addEventListener('loadeddata', () => this.draw(true)); this.film = { ...read, video, x: 0.5, y: 0.5, place: { ...CHEST }, byHand: false, places: new Map(), number: this.films = (this.films || 0) + 1 }; { const own = this.kept_(); if (own) Object.assign(this.film, { place: own, byHand: true }); } this.scenes(); this.dress(); this.draw(true); await this.seek(); await this.free();
    } catch (e) { if (this.filming !== turn) return; console.warn(`clip: ${e.stack || e}`); this.tell(e instanceof FilmError || e.name === 'Lost' ? e.message : 'This film could not be read. Try another one, or save it as MP4 first.'); }
  }
  leave() { this.filming = null; const f = this.film; this.film = null; if (f) { f.video.pause(); URL.revokeObjectURL(f.video.src); f.video.removeAttribute('src'); } if (this.filmed) this.tell(''); }
  tell(text) { this.filmed.textContent = text; }
  spot() { return this.film?.places.get(this.placeKey) || null; }
  get placeKey() { return [this.kind, this.span.from, this.span.to, this.first, this.project.bpm].join('|'); }
  /** where in the film this clip begins: by its sound */
  async seek() {
    const f = this.film, key = this.placeKey, { clip } = this; if (!f || f.places.has(key)) return this.found(); this.tell('Listening for the clip in the film.'); let r; try { r = placeOf(f, await soundOf(clip.p, clip.len, { loud: false })); } catch (e) { console.warn(`clip: ${e.stack || e}`); r = { at: 0, sure: 0, whole: false }; } if (this.film !== f) return; if (!f.places.has(key)) f.places.set(key, r.sure >= 1 || r.why ? r : { ...r, at: Math.max(r.at, 0) }); this.found(); this.dress(true); this.draw(true);
  }
  found() { const r = this.spot(), f = this.film; if (!r) return; const len = secondsOf(this.project, this.clip.len), late = Math.max(-r.at, 0), short = Math.max(r.at + len - f.secs, 0); this.tell(r.by ? `Moved by hand: the clip begins at ${r.at.toFixed(2)} s of the film.` : r.why || (r.sure >= 1 ? `Found: the clip begins ${r.at.toFixed(1)} s into the film. The clean sound lies under it.` : 'The clip is not clearly to be heard in this film. Move it until lips and words fit, or film again while the clip plays here, louder.') + (late + short > 0.3 ? ` The film does not cover all of it: for ${(late + short).toFixed(1)} s its picture stands still.` : '')); }
  nudge(secs) { const r = this.spot(); if (!r) return; this.film.places.set(this.placeKey, { ...r, at: r.at + secs, by: true }); this.found(); this.dress(true); this.draw(true); }
  /** where somebody pulled the words the last time: whoever films the same way again finds them there */
  kept_() { try { const o = JSON.parse(localStorage.getItem(`${KEEP}words`)); return Number.isFinite(o?.x) && Number.isFinite(o?.y) ? within(o) : null; } catch { return null; } }
  wordsTo(place) { this.frameIt({ place: within(place), byHand: true }); try { localStorage.setItem(`${KEEP}words`, JSON.stringify(this.film.place)); } catch { /* for this film, then */ } }
  /** to where neither a face is nor much goes on; not when somebody has chosen a place */
  async free(again = false) {
    const f = this.film; if (!f || (f.byHand && !again)) return; if (again) { f.byHand = false; try { localStorage.removeItem(`${KEEP}words`); } catch { /* fine */ } }
    let place; try { place = freePlace(await glances(f, this.spot()?.at || 0, secondsOf(this.project, this.clip.len), f)); } catch (e) { console.warn(`clip: ${e.stack || e}`); place = { ...CHEST }; } if (this.film === f && !f.byHand) this.frameIt({ place });
  }
  frameIt(o) { if (!this.film) return; Object.assign(this.film, o); this.scenes(); this.dress(true); this.draw(true); }
  /** the film's picture for this beat. The film runs by itself and is only put right when it is off by more than an eye notices */
  shot(b) {
    const f = this.film; if (!f) return undefined; const v = f.video, on = this.live.playing, t = Math.min(Math.max((this.spot()?.at || 0) + b * 60 / this.project.bpm, 0), Math.max(f.secs - 0.05, 0)), off = Math.abs(v.currentTime - t); if (off > (on ? 0.12 : 0.02) && !v.seeking) v.currentTime = t + (on ? 0.05 : 0); if (on && v.paused) v.play().catch(() => {}); else if (!on && !v.paused) v.pause(); if (v.readyState < 2) { const c = f.still; return c && { w: c.width, h: c.height, draw: (g, x, y, w, h) => g.drawImage(c, x, y, w, h) }; }   // it jumps back to its start at every round: the last picture instead of a black one
    if (!(performance.now() - f.kept < 250) && v.videoWidth) { f.kept = performance.now(); const c = f.still ||= new OffscreenCanvas(360, Math.round(360 * v.videoHeight / v.videoWidth)); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); } return { w: v.videoWidth, h: v.videoHeight, draw: (g, x, y, w, h) => g.drawImage(v, x, y, w, h) };
  }

  // ---- the pictures
  painted(id, wide) { const x = this.clips.get(id), key = `${id} ${wide}`; if (!x) return null; let f = this.pics.get(key); if (!f) { const k = wide / SIZE[0]; this.pics.set(key, f = painter(x.scene, sprites(x.scene, k), k)); } return f; }
  get beat() { return this.live.clip ? this.live.beat : this.at; }
  draw(all) { if (!this.shown || !this.clip) return; cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(() => this.frame(all)); }
  frame(all) {
    if (!this.shown || !this.clip) return; const on = this.live.playing, b = this.beat, { len } = this.clip; const shot = this.shot(b); this.painted(this.kind, this.big.width)?.(this.g, b, { shot }); this.turns = (this.turns || 0) + 1;
    KINDS.forEach((k, i) => { const x = this.clips.get(k.id); if (!x) this.smallG[i].fillRect(0, 0, 999, 999); else if (( (all || on && this.turns % 9 === i * 3))) this.painted(k.id, this.small[i].width)(this.smallG[i], (on ? b : k.id === 'sing' ? 0 : x.clip.hookAt ? x.clip.hookAt - 0.1 : (x.clip.turnAt || 0) + 0.5) % x.clip.len, { shot }); });
    if (document.activeElement !== this.slider || on) this.slider.value = b / len * 1000; const s = b * 60 / this.project.bpm; this.clock.textContent = `${s.toFixed(1)} of ${(len * 60 / this.project.bpm).toFixed(1)} s`; if (on) this.draw(); else if (!STOPS && all) return;
  }
  turned() { this.dressPlay(); this.draw(); if (!this.live.clip) this.at = 0; }
  toggle() { if (!this.clip) return; if (this.live.playing) this.live.pause(); else this.live.play(this.clip, this.live.clip ? this.live.beat : this.at); }
  scrub(x) { const b = Math.min(x * this.clip.len, this.clip.len - 1e-3); if (this.live.clip) this.live.seek(b); else this.at = b; this.draw(); }

  // ---- the file
  called_(kind) { return kindFor(kind, this.worded); }
  /** what the files are called: a song that has no name yet lends them its first line */
  get base() { const p = this.project; if (nameOf(p)) return this.app.fileName('').slice(0, -1); return nameFor(p, this.clips.get('sing').scene).normalize('NFD').replace(/[^\w ()'-]+/g, '').trim() || 'My hook'; }
  call(title) { title = tidy(title); if (title && title !== this.project.title) this.app.edit('rename the song', p => ({ ...p, title })); }
  id(kind) { let n = this.songs.get(this.project); if (!n) this.songs.set(this.project, n = `s${this.count = (this.count || 0) + 1}`); const x = this.clips.get(kind); return x && [n, kind, this.span.from, this.span.to, this.first, x.scene.look, x.scene.say, this.me, ...(this.film ? [this.film.number, this.film.x, this.film.y, this.film.place.x, this.film.place.y, this.spot()?.at] : [])].join('|'); }
  file(kind = this.kind) { return this.files.get(this.id(kind)); }
  begin(kinds) {
    for (const kind of kinds) { const id = this.id(kind); if (!id || this.file(kind) || this.jobs.some(j => j.id === id)) continue; const x = this.clips.get(kind); this.jobs.push({ id, kind, called: this.called_(kind).name, clip: x.clip, scene: x.scene, film: this.film && { file: this.film.file, from: this.film.from, secs: this.film.secs, at: this.spot()?.at || 0 }, week: this.week, title: nameFor(this.project, x.scene), name: `${this.base}, ${this.called_(kind).name.toLowerCase()}.mp4`, at: 0 }); } this.trouble = ''; this.dress(); this.work();
  }
  async work() {
    if (this.busy) return; this.busy = true; let made = 0; while (this.jobs.length) {
      const job = this.now = this.jobs[0], stop = this.halt = new AbortController(); job.began = performance.now();
      try {
        const r = await make(job.clip, job.scene, { title: job.title, film: job.film, ctx: this.app.player.ctx, signal: stop.signal, onProgress: x => { job.at = x; this.progress(); }, onSlow: () => { job.slow = true; this.progress(); } }); this.files.set(job.id, { ...r, name: job.name.replace(/mp4$/, r.ext), kind: job.kind }); while (this.files.size > KEPT) this.files.delete(this.files.keys().next().value); made++; this.last = { ...r, ms: performance.now() - job.began };
      } catch (e) { if (e.name !== 'AbortError') { console.warn(`clip: ${e.stack || e}`); this.trouble = e.name === 'NotSupportedError' ? NO_CODER : e.name === 'TooLargeError' ? 'This browser makes the video far too large for the apps. Take a shorter stretch, or make it in Chrome or Edge.' : e.name === 'HiddenError' ? 'The page went out of sight, and the video broke off. Leave it in front and make it again.' : e.name === 'FilmHereError' ? 'This browser cannot put a film into a video. Chrome, Edge and Safari can.' : /memory|allocation|quota/i.test(e.message) ? 'The video did not fit into the memory of this device. Close other tabs, or take a shorter stretch.' : 'The video could not be made. Try it again; a shorter stretch needs less.'; this.jobs.length = 0; } }
      this.jobs = this.jobs.filter(j => j !== job); this.now = null; this.dress();
      const f = this.files.get(job.id); if (f && this.shown && (this.week !== job.week || this.id(job.kind) !== job.id)) { made--; this.app.say(this.week === job.week ? 'The video as it was before your last change is ready' : `The video of "${job.title}" is ready`, { label: 'Save it', run: () => this.save(f) }, 0); }
    }
    this.busy = false; if (made && !this.shown) { const ready = [...this.files.values()].slice(-made); this.app.say(made > 1 ? `${made} videos are ready` : 'The video is ready', made > 1 ? { label: 'Show them', run: () => this.app.shell.show('clip') } : { label: 'Save it', run: () => this.save(ready[0]) }, 0); }
  }
  cancel() { this.jobs = this.jobs.filter(j => j === this.now); this.halt?.abort(); }
  async save(f) { if (await this.app.give(f.name, f.data)) { f.saved = true; this.app.brain?.learn?.('clip', { kind: f.kind }); this.dress(); } }
  /** the picture people see before they press play: the moment the first line is sung to its end, or the one the slider stands on */
  async cover(square) {
    const { clip } = this, x = this.clips.get(this.kind), l = x.scene.lines[0], b = this.beat > 0.01 && !this.live.playing ? this.beat : l ? Math.min(l.syl.at(-1).t + l.syl.at(-1).l * 0.85, l.off - 0.02) : Math.min(this.project.bar, clip.len / 2); await fonts();
    const k = square ? 3000 / SIZE[0] : 1, scene = { ...x.scene, names: x.scene.names.filter(n => b >= n.from - 1e-6 && b < n.to), lines: x.scene.lines.filter(m => b >= m.on - 1e-6 && b < m.off), ...(square ? { say: '', title: '' } : {}) }, c = new OffscreenCanvas(SIZE[0] * k, square ? SIZE[0] * k : SIZE[1]), g = c.getContext('2d'), whole = square ? { setTransform: (a, q, r, d, e, f) => g.setTransform(a, q, r, d, e, f - 340 * k) } : null;
    if (x.scene.lines.length && !scene.lines.length) scene.lines = x.scene.lines.slice(0, 1).map(m => ({ ...m, on: 1e9, off: 1e9 }));
    // the square is cut out of the tall picture, at full sharpness: everything is drawn 340 px higher
    const canvas = whole ? new Proxy(g, { get: (o, key) => key === 'setTransform' ? whole.setTransform : typeof o[key] === 'function' ? o[key].bind(o) : o[key], set: (o, key, v) => { o[key] = v; return true; } }) : g; painter(scene, sprites(scene, k), k)(canvas, b, { still: true, shot: this.shot(b) }); const blob = await c.convertToBlob({ type: 'image/png' }); return this.app.give(`${this.base}, cover${square ? ' square' : ''}.png`, new Uint8Array(await blob.arrayBuffer()));
  }

  // ---- the words around it
  async think() {
    if (this.thinking) return void this.thinking.abort(); const stop = this.thinking = new AbortController(), p = this.project; this.dress(true);
    try { const r = answer(await ask(question(p, this.clips.get(this.kind).scene), { json: true, signal: stop.signal })); if (this.week !== this.app.state.week) return; if (r) { this.ideas = r; this.write(r.lines[0]); } else this.app.say('Claude had no usable answer. Try it again.'); } catch (e) { if (!(e instanceof AskError) || !e.stopped) this.app.say(e.message); if (e.gone) this.mute = true; } finally { this.thinking = null; this.dress(true); }
  }
  async copy() { try { await navigator.clipboard.writeText(this.post.textContent); this.app.say('Copied. Paste it under the video.'); } catch { getSelection().selectAllChildren(this.post); this.app.say('The browser did not let the page copy. The text is marked: copy it by hand.'); } }

  // ---- the panel
  build() {
    const h = this.host, d = Math.min(devicePixelRatio || 1, 2), canvas = (w, cls) => { const c = el('canvas', cls); c.width = Math.round(w * d); c.height = Math.round(w * d / 9 * 16); return c; }; h.replaceChildren(); this.lead = el('p', '', 'The hook as a vertical video to post.'); this.empty = el('p', 'dim'); this.empty.hidden = true;
    this.big = canvas(232, 'clip-big'); this.big.setAttribute('role', 'img'); this.g = this.big.getContext('2d', { alpha: false }); this.small = KINDS.map(() => canvas(62, '')); this.smallG = this.small.map(c => c.getContext('2d', { alpha: false }));
    this.kinds = KINDS.map((k, i) => { const b = button('', () => this.choose(k.id), 'clip-kind', `${k.about} (${i + 1})`); b.role = 'radio'; b.append(this.small[i], el('span', '', k.name)); return b; }); const kinds = el('div', 'clip-kinds', ...this.kinds); kinds.setAttribute('role', 'radiogroup'); kinds.setAttribute('aria-label', 'Which clip');
    this.play = button('', () => this.toggle(), 'clip-play'); this.slider = el('input'); Object.assign(this.slider, { type: 'range', min: 0, max: 1000, step: 1, value: 0 }); this.slider.setAttribute('aria-label', 'Place in the clip'); this.slider.oninput = () => this.scrub(+this.slider.value / 1000); this.clock = el('small', 'dim'); this.big.onclick = () => { if (!this.dragged) this.toggle(); };
    this.about = el('p', 'dim clip-about'); this.go = button('', () => this.press(), 'main'); this.all = button('', () => this.pressAll()); this.stop = button('Stop', () => this.cancel()); this.bar = el('progress'); this.bar.max = 1; this.bar.setAttribute('aria-label', 'Making the video'); this.state = el('p', 'dim clip-state'); this.state.setAttribute('aria-live', 'polite');
    this.called = el('input'); Object.assign(this.called, { type: 'text', maxLength: 60, autocomplete: 'off', id: 'clip-name' }); this.called.onchange = () => this.call(this.called.value); this.called.onkeydown = e => { if (e.key === 'Enter') this.called.blur(); }; const callIt = el('label', '', 'Name of the song'); callIt.htmlFor = 'clip-name'; this.naming = el('div', 'clip-name', callIt, this.called);
    this.foot = el('div', 'clip-foot', this.naming, this.bar, this.state, el('div', 'clip-go', this.go, this.stop, this.all));
    this.field = el('input'); Object.assign(this.field, { type: 'text', maxLength: LONGEST, id: 'clip-say', autocomplete: 'off', placeholder: 'Nothing on top' }); this.field.oninput = () => this.write(this.field.value); this.field.onkeydown = e => { if (e.key === 'Enter') this.field.blur(); }; const label = el('label', '', 'First line on the picture'); label.htmlFor = 'clip-say'; this.lines = el('div', 'clip-chips'); this.mine = el('input'); Object.assign(this.mine, { type: 'text', maxLength: 40, id: 'clip-me', autocomplete: 'off', placeholder: 'Leave it empty for none', value: this.me }); this.mine.oninput = () => this.sign(this.mine.value); this.mine.onkeydown = e => { if (e.key === 'Enter') this.mine.blur(); }; const mineIs = el('label', '', 'Your name on it'); mineIs.htmlFor = 'clip-me'; this.signing = el('div', 'clip-name', mineIs, this.mine); this.wise = button('', () => this.think()); this.wise.hidden = true; claude().then(c => { this.wise.hidden = !c; this.dress(true); });
    this.looks = LOOKS.map(l => { const b = button(l.name, () => this.dressIn(l.id)); b.role = 'radio'; b.dataset.look = l.id; return b; }); const looks = el('div', 'clip-chips', ...this.looks); looks.setAttribute('role', 'radiogroup'); looks.setAttribute('aria-label', 'Look');
    const stepper = (which, name) => { const o = el('output'), b = (d, i, t) => { const e = button('', () => this.step(which, d), 'ic'); e.innerHTML = icon(i); e.setAttribute('aria-label', t); return e; }; return [el('div', 'clip-line', el('span', '', name), el('div', 'step', b(-1, 'minus', `${name}: one bar less`), o, b(1, 'plus', `${name}: one bar more`))), o]; }; const [a, start] = stepper('start', 'Begins at bar'), [b, size] = stepper('len', 'Length'); this.start = start; this.size = size;
    this.title = el('input'); this.title.type = 'checkbox'; this.title.onchange = () => { this.first = this.title.checked; this.store(); this.redo(); }; this.titled = el('label', 'clip-tick', this.title, el('span', '', 'Begin with the first line that is sung')); this.back = button('Let the studio choose', () => { this.auto = true; this.span = null; this.fresh(); this.store(); this.redo(); this.reveal(); });
    const file = el('input'); Object.assign(file, { type: 'file', accept: 'video/*,.mov,.mp4,.webm,.mkv', hidden: true }); file.onchange = () => { this.bring(file.files[0]); file.value = ''; }; this.choose_ = button('Choose a film', () => file.click()); this.away = button('Without the film', () => { this.leave(); this.scenes(); this.dress(); this.draw(true); }); this.chooser = el('div', 'clip-chips', this.choose_, this.away, file); const by = (text, title, secs) => { return button(text, () => this.nudge(secs()), '', title); }, beat = () => 60 / this.project.bpm;
    const lift = d => () => this.wordsTo({ ...this.film.place, y: this.film.place.y + d }); this.filmTools = el('div', 'clip-chips', button('Words higher', lift(-90)), button('Words lower', lift(90)), button('Find a free place for the words', () => this.free(true)), by('1 beat earlier', 'The film comes one beat earlier', beat), by('1 picture earlier', 'The film comes a thirtieth of a second earlier', () => 1 / 30), by('1 picture later', 'The film comes a thirtieth of a second later', () => -1 / 30), by('1 beat later', 'The film comes one beat later', () => -beat())); this.filmTools.setAttribute('aria-label', 'Move the film');
    this.big.onpointerdown = e => { const f = this.film; if (!f) return; const x = e.clientX, y = e.clientY, was = { x: f.x, y: f.y }, r = this.big.getBoundingClientRect(), k = 1080 / r.width, at = { ...f.place }, words = Math.abs((x - r.left) * k - at.x) < BLOCK.w / 2 && Math.abs((y - r.top) * k - at.y) < BLOCK.h / 2 + 40; this.big.setPointerCapture(e.pointerId); this.big.onpointermove = m => { const dx = m.clientX - x, dy = m.clientY - y; if (Math.hypot(dx, dy) < 5 && !this.dragged) return; this.dragged = true; if (words) return this.wordsTo({ x: at.x + dx * k, y: at.y + dy * k }); const v = f.video, z = Math.max(9 / v.videoWidth, 16 / v.videoHeight), over = (n, all) => n * z / all - 1, a = over(v.videoWidth, 9), b = over(v.videoHeight, 16), keep = q => Math.min(Math.max(q, 0), 1); this.frameIt({ x: a > 0.01 ? keep(was.x - dx / r.width / a) : 0.5, y: b > 0.01 ? keep(was.y - dy / r.height / b) : 0.5 }); }; this.big.onpointerup = this.big.onpointercancel = () => { this.big.onpointermove = null; if (this.dragged && !words) this.free(); setTimeout(() => { this.dragged = false; }); }; };
    this.signRow = el('div', 'clip-chips'); this.signRow.setAttribute('role', 'radiogroup'); this.signRow.setAttribute('aria-label', 'Sign'); this.others = el('select', 'field', ...[['', 'Another sign'], ...SIGNS.map(s => [s.id, s.name])].map(([v, t]) => { const o = el('option', '', t); o.value = v; return o; })); this.others.setAttribute('aria-label', 'Another sign'); this.others.onchange = () => { if (this.others.value) this.sign_(this.others.value); }; this.asksSign = button('', () => this.draw_());
    this.post = el('p', 'clip-post'); const part = (title, ...inside) => el('section', 'clip-part', el('h3', '', title), ...inside);
    this.body = el('div', 'clip-body', this.bigBox = el('div', 'clip-stage', this.big, kinds), el('div', 'clip-bar', this.play, this.slider, this.clock), this.about, this.guide = el('p', 'clip-guide', 'A synth plays the tune of the words. With your own voice on it, people stop for it. ', button('Sing it yourself', () => this.voice())), part('Look', looks, this.lookWhy = el('p', 'dim', 'With a film the picture is yours, so a look is only how the words are written. The grey ones would cover you.')), this.signPart = part('A sign for this song', el('p', 'dim', 'One thing that stands for it, moved by the music. It stays with the song.'), this.signRow, this.others, this.asksSign), this.self = part('Put yourself in it', el('p', 'dim', 'Let the clip play here and film with your phone: yourself singing along, your hands on the table, the room nodding to it. Then choose the film: the studio finds the place, lays the clean sound under it and puts the words where your face is not. Pull them in the picture to any other place. The film stays on this device.'), this.chooser, this.filmed = el('p', 'clip-filmed'), this.filmTools), el('section', 'clip-part', el('h3', '', label), this.field, this.lines, this.wise, this.signing), part('Stretch', this.where = el('p', 'dim'), a, b, this.titled, this.back), part('To write under it', this.post, button('Copy', () => this.copy())), this.covers = part('Cover', el('p', 'dim', 'The moment the first line is sung. Stop the clip and move the slider to take another one. The square one has no first line.'), el('div', 'clip-chips', button('Tall, for the post', () => this.cover(false)), button('Square, for streaming', () => this.cover(true)))));
    h.append(this.lead, this.empty, this.body, this.foot); this.app.keys.push(e => this.key(e)); this.dressPlay();
  }
  key(e) { if (!this.shown || e.ctrlKey || e.metaKey || e.altKey || !/^[123]$/.test(e.key) || !this.host.contains(document.activeElement)) return false; this.choose(KINDS[+e.key - 1].id); return true; }
  dressPlay() { const on = this.live.playing; this.play.innerHTML = icon(on ? 'pause' : 'play'); this.play.setAttribute('aria-label', on ? 'Pause the clip' : 'Play the clip'); }
  length() { const p = this.project, { from, to } = this.span; this.start.textContent = String(Math.floor(from / p.bar + 0.01) + 1); this.size.textContent = `${Math.round((to - from) / p.bar)} bars`; const s = secondsOf(p, to - from); this.where.textContent = `${this.named}, ${this.long}${s < LIMITS.least - 0.5 && !this.clips.get('sing')?.clip.twice ? '. That is short: 15 to 30 s is usual' : s > LIMITS.most + 1.5 ? '. That is long: 15 to 30 s is usual' : ''}`; }
  dress(typing) {
    const none = !this.clip; this.body.hidden = this.foot.hidden = none; this.empty.hidden = !none; this.empty.textContent = EMPTY; if (none) return; const { clip } = this, { scene } = this.clips.get(this.kind), p = this.project;
    this.kinds.forEach((b, i) => { const has = this.clips.has(KINDS[i].id); pressed(b, KINDS[i].id === this.kind); b.disabled = !has; b.lastChild.textContent = this.called_(KINDS[i].id).name; b.title = `${this.called_(KINDS[i].id).about} (${i + 1})`; b.classList.toggle('made', Boolean(has && this.file(KINDS[i].id))); }); this.looks.forEach(b => { const { look } = b.dataset; pressed(b, look === (this.film ? Object.keys(FILMED).find(k => FILMED[k] === scene.film.words) : scene.look)); b.disabled = Boolean(this.film) && !FILMED[look]; b.textContent = this.film && FILMED[look] ? { strip: 'Words on strips', edge: 'White words' }[FILMED[look]] : LOOKS.find(l => l.id === look).name; }); this.lookWhy.hidden = !this.film; this.away.hidden = this.filmTools.hidden = !this.film; this.choose_.textContent = this.film ? 'Another film' : 'Choose a film'; this.big.classList.toggle('film', Boolean(this.film)); this.big.setAttribute('aria-label', `Preview: ${this.called_(this.kind).name}`);
    this.about.textContent = `${this.called_(this.kind).about}. ${secondsOf(p, clip.len).toFixed(1)} s, and it loops without a gap.${clip.twice ? ' These bars play twice, because they are short.' : ''}`; if (!typing || document.activeElement !== this.field) this.field.value = this.said; const lines = this.ideas?.lines || this.lines_(scene); this.lines.replaceChildren(...lines.filter(s => s !== this.said).map(s => button(s, () => this.write(s)))); this.wise.textContent = this.thinking ? 'Claude is reading the words. Stop' : 'Ask Claude for three better ones'; if (this.mute) this.wise.hidden = true;
    this.naming.hidden = !isOwn(this.week) || Boolean(nameOf(p)) || this.app.readOnly; if (document.activeElement !== this.called) this.called.value = ''; this.called.placeholder = nameFor(p, scene); this.signs(); this.length(); const sing = this.clips.get('sing').clip, lead = voiceOf(p, this.span.from, this.span.to); this.guide.hidden = !scene.lines.length || Boolean(recordedIn(p, this.span.from, this.span.to)) || !this.app.sing; this.titled.hidden = !lead; this.title.checked = this.first; this.titled.lastChild.textContent = sing.turned ? 'Begin with the title line; what comes before it goes to the end' : 'Begin where the voice begins'; this.back.hidden = this.auto; this.post.textContent = post(p, scene, this.ideas); this.progress();
  }
  progress() {
    if (!this.clip) return; const shut = this.app.saves?.() === false, f = this.file(), id = this.id(this.kind), job = this.jobs.find(j => j.id === id), any = this.now, kinds = [...this.clips.keys()], gone = this.app.record?.absent?.(this.project) || [], ready = kinds.filter(k => this.file(k)), waiting = kinds.map(k => this.file(k)).filter(x => x && !x.saved);
    this.bar.hidden = this.stop.hidden = !any; if (any) this.bar.value = any.at; const left = any && any.at > 0.08 ? Math.max(Math.round((performance.now() - any.began) / any.at * (1 - any.at) / 1000), 1) : 0;
    this.go.hidden = Boolean(job); this.go.disabled = this.can === null || shut; this.go.textContent = f ? f.saved ? 'Save it again' : 'Save the video' : 'Make the video'; const some = ready.length && ready.length === kinds.length; this.all.hidden = this.can === null || shut || kinds.length < 2 || any && kinds.every(k => this.file(k) || this.jobs.some(j => j.id === this.id(k))) || some && !waiting.length; this.all.textContent = some ? `Save all ${kinds.length === 3 ? 'three' : 'two'}, ${kinds.length - waiting.length + 1} of ${kinds.length}` : kinds.length === 3 ? 'Make all three' : 'Make both';
    this.covers.hidden = shut; this.state.textContent = shut ? NO_FILES : this.can === null ? NO_CODER : this.trouble ? this.trouble : any ? `Making ${any.called}${any.week === this.week ? '' : ` of "${any.title}"`}${this.jobs.length > 1 ? `, ${this.jobs.length - 1} more to come` : ''}${left ? `: about ${left} s` : ''}. ${any.slow ? 'This browser has to play it through once, unheard. ' : ''}${this.can?.tape ? 'Leave this page in front.' : 'Go on working meanwhile.'}` : f ? `Ready: ${mb(f.data.length)}, ${f.secs.toFixed(1)} s, ${f.size} by ${f.size / 9 * 16}, ${f.lufs.toFixed(0).replace('-', '−')} LUFS.${f.odd ? ` ${ODD}` : ''}` : this.can?.tape ? TAPE : gone.length ? `Without ${gone.map(x => `"${x.name}"`).join(', ')}: not on this device.` : '';
  }
  press() { const f = this.file(); if (f) this.save(f); else this.begin([this.kind]); }
  pressAll() { const kinds = [...this.clips.keys()]; if (!kinds.every(k => this.file(k))) return this.begin(kinds); const f = kinds.map(k => this.file(k)).find(x => !x.saved); if (f) this.save(f); }
}
