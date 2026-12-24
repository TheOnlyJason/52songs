import * as M from '../model.js';
import { el } from '../record/dom.js';
import { icon } from '../ui.js';
import { firstSound, joined, lineAt, linesFrom, linesOf, rowFor } from './lines.js';

const TAIL = 1, AHEAD = 4.2, NOW = 0.28, LEVEL = 1.2, bars = (p, a, b) => { const x = Math.floor(a / p.bar + 1e-6) + 1, y = Math.max(Math.ceil(b / p.bar - 1e-6), x); return x === y ? `bar ${x}` : `bars ${x} to ${y}`; };
export class Singing {
  constructor(app, wish) { Object.assign(this, { app, wish, step: null, levels: new Map() }); }
  get rec() { return this.app.record.rec; }
  get mic() { return this.app.record.mic; }

  open(i) {
    const { app } = this; if (this.box || !app.record) return; if (app.readOnly) return app.edit(); if (this.rec.phase !== 'idle') return app.say('Something is being recorded: stop that first'); const s = app.project.sections[i]; if (!s) return; const { player: pl } = app;
    if (pl.playing) pl.pause(); this.i = i; this.from = s.t; this.to = s.t + s.len; this.name = s.name; this.week = app.state.week; this.text = app.words?.lines ? linesFrom(app.words.lines(this.from, this.to), app.project, this.from, this.to) : linesOf(app.project, this.from, this.to); this.mine = []; this.take = this.made = null; this.own = false; this.before = { mode: app.state.mode, loop: app.state.loop, looping: app.state.looping, rest: pl.rest };
    app.set({ mode: 'song', looping: false }); this.back = document.activeElement; this.build(); this.say_ = app.say; app.say = (...a) => this.note(...a);
    this.keys = e => { if (document.querySelector('#dialog').open) return; const t = this.box.contains(e.target) && e.target.tagName === 'BUTTON'; if (e.key === 'Tab') { const l = [...this.box.querySelectorAll('button:not([hidden]):not(:disabled)')].filter(b => b.offsetWidth), at = l.indexOf(document.activeElement); e.preventDefault(); l[(at + (e.shiftKey ? -1 : 1) + l.length) % l.length]?.focus(); } else if (e.key === 'Escape') { e.preventDefault(); this.away(); } else if (e.key === ' ' || e.key === 'Enter') { if (!t) { e.preventDefault(); if (!e.repeat) this.main.click(); } } if (!t || !/^( |Enter)$/.test(e.key)) e.stopPropagation(); }; addEventListener('keydown', this.keys, true);
    this.seen = () => { if (!document.hidden && this.box && this.awake) this.light(true); }; document.addEventListener('visibilitychange', this.seen); this.be('ready'); this.box.tabIndex = -1; this.box.focus({ preventScroll: true }); const draw = () => { if (!this.box) return; this.frame(); requestAnimationFrame(draw); }; requestAnimationFrame(draw);
  }
  build() {
    const b = (text, run, cls = '') => el('button', { type: 'button', textContent: text, className: cls, onclick: run }), x = el('button', { type: 'button', className: 'ic', ariaLabel: 'Close', title: 'Close', onclick: () => this.away() }); x.innerHTML = icon('close');
    this.main = b('', () => this.press(), 'sg-main'); this.again = b('Again', () => this.start()); this.keep = b('Keep', () => this.close()); this.raw = b('As I sang it', () => this.plain()); this.other = b('Listen', () => this.listen()); this.row = el('div', { className: 'sg-row' }, this.again, this.keep, this.raw, this.other);
    this.bar = el('i'); this.words = el('div', { className: 'sg-words' }, this.now = el('p', { className: 'sg-now' }), this.next = el('p', { className: 'sg-next' })); this.count = el('output', { className: 'sg-count', hidden: true }); this.pic = el('canvas', { className: 'sg-tune' }); this.pic.setAttribute('aria-hidden', 'true'); this.info = el('p', { className: 'sg-note' }); this.info.setAttribute('role', 'status'); this.deed = b('', () => {}); this.deed.hidden = true;
    this.box = el('div', { id: 'singing' }, el('header', {}, el('h2', { textContent: this.name }), this.where = el('span'), x), el('div', { className: 'sg-bar' }, this.bar), this.words, this.count, this.pic, el('footer', {}, el('div', { className: 'sg-say' }, this.info, this.deed), this.row, this.main)); this.box.setAttribute('role', 'dialog'); this.box.setAttribute('aria-modal', 'true'); this.box.setAttribute('aria-label', `Sing ${this.name}`); document.body.append(this.box); document.body.classList.add('singing'); this.line = null;
  }
  note(text, action) { if (!this.box) return; this.info.textContent = text || ''; this.deed.hidden = !action?.label || action.label === 'Show the notes' || action.label === 'Make it sit in the song'; if (action) { this.deed.textContent = action.label; this.deed.onclick = () => { this.deed.hidden = true; action.run(); }; } }
  be(step) {
    this.step = step; if (!this.box) return; const { main, again, keep, raw, other } = this, playing = this.app.player.playing, on = (e, v) => { e.hidden = !v; }; this.box.dataset.step = step; on(again, /review|cut/.test(step)); on(keep, /review|cut/.test(step)); on(raw, step === 'review'); on(other, /ready|cut/.test(step)); on(this.count, step === 'count'); raw.setAttribute('aria-pressed', String(this.own)); raw.disabled = Boolean(this.busy); other.textContent = playing ? 'Stop' : step === 'cut' ? 'Listen' : 'Hear it first';
    main.textContent = { ready: 'Sing', asking: 'Allow the microphone', wait: 'One moment', count: 'Stop', on: 'Stop', saving: 'One moment', cut: 'Go on from there', review: playing ? 'Stop' : 'Listen' }[step]; main.disabled = /asking|wait|saving/.test(step); if (step === 'ready' && !this.info.textContent) this.info.textContent = this.text.lines.length ? 'With headphones the band stays out of your recording.' : 'This part has no words yet: sing what comes to you.';
  }
  press() { const { step } = this; if (step === 'ready') return this.start(); if (step === 'on' || step === 'count') return this.stop(); if (step === 'cut') return this.start(this.goOn); if (step === 'review') return this.listen(); }
  stop() { this.why = 'stop'; if (this.step === 'count') { this.why = 'none'; this.rec.cancel(); } else this.rec.stop(); }

  /** at: the beat to go on from, with what was sung before it */
  async start(at) {
    const { app, rec, mic } = this, { player: pl } = app, turn = this.turn = (this.turn || 0) + 1, mine = () => this.box && this.turn === turn; if (/wait|asking|count|on$|saving/.test(this.step)) return; const part = typeof at === 'number' && this.take ? at : null; this.light(true); this.note('');
    if (pl.playing) pl.pause(); if (mic.state !== 'on') {
      this.be('asking'); try { sessionStorage.setItem(this.wish, JSON.stringify({ week: this.week, i: this.i, at: Date.now() })); } catch { /* then it opens by hand */ } const ok = await mic.open({ device: rec.opts.device, echo: rec.opts.echo }); try { sessionStorage.removeItem(this.wish); } catch { /* fine */ } if (!mine()) return; if (!ok) { this.be(this.made ? 'review' : 'ready'); return this.note(mic.words); } }
    this.be('wait'); this.why = null; this.count.textContent = ''; this.began = part ?? this.from; this.mine = part === null ? [] : this.mine.filter(q => q[0] < part); this.own = false; if (part === null) this.redo = this.made; pl.seek(this.began); this.live(true); const p = app.project, row = this.redo ? M.trackOf(p, this.redo)?.id : part !== null && this.made ? M.trackOf(p, this.made)?.id : rowFor(p, this.from, this.to); this.got = false; this.tail = (app.index.lanes.get(row) || []).some(c => c.id !== this.made && c.t > this.to - 0.01 && c.t < this.to + TAIL) ? 0 : TAIL;   // the last word may ring on, but not over what is sung there already
    await rec.start({ track: row, hum: { beats: this.to - this.began + this.tail, count: 1, click: rec.opts.click, alone: false, done: d => this.done(d, part), none: () => { if (this.box) this.ended(); } } }); if (!mine()) return; if (rec.phase === 'idle' && this.step === 'wait') { this.live(false); this.be(this.made ? 'review' : 'ready'); }
  }
  /** the recorder's sound, before it goes into the song: joined with what was there, on its place, about as loud as the last one had to be */
  async done(d, part) {
    const { app, rec } = this, { spb } = rec, { bar } = app.project, beats = d.sound.secs / spb, end = this.began + beats; if (this.why === null && beats >= this.to - this.began + this.tail - 0.2) this.why = 'end'; if (!this.box) this.why ||= 'stop'; const cut = this.why === null;
    if (part !== null && this.take.sound.rate === d.sound.rate) d = { ...d, sound: joined(this.take.sound, d.sound, (part - this.from) * spb, bar * spb) }; else if (part !== null) return void (this.got = Boolean(await rec.place(d)));
    this.take = d; rec.from = this.from; const old = part !== null ? this.made : this.redo; if (old && app.index.clips.has(old)) app.edit('sing it again', p => M.removeClips(p, [old])); const made = await rec.place(d); if (!made) return; this.made = made; this.got = true; this.first = Math.floor((this.from + firstSound(d.sound) / spb) / bar + 1e-6) * bar;
    const g = this.levels.get(this.week) ?? LEVEL, { track } = this.text, last = Math.min(end, this.to); app.model.swap({ ...app.model.line, project: this.quiet(M.setClips(app.project, [made], c => ({ ...c, g })), track, this.from, last) });
    this.cut = cut; if (cut) { this.at = Math.max(Math.floor(end / bar + 1e-6), 0) + 1; this.goOn = Math.max((this.at - 2) * bar, this.from); }
  }
  /** the instrument that sang this tune so far is silent where the person sings it now */
  quiet(p, track, a, b) { return track ? this.rec.hushed(p, track, a, b) : p; }
  ended() {
    this.live(false); if (!this.got) { this.redo = null; const { step } = this; this.be(this.made ? 'review' : 'ready'); if (this.why === 'none' && step) this.note(''); return; } this.redo = null; this.own = false;
    if (this.cut) { this.be('cut'); return this.note(`You were cut off in bar ${this.at}. What you sang before is kept.`); } this.be('review'); this.play(); this.settle();
  }
  play() { const { player: pl } = this.app; pl.play(Math.max(this.first ?? this.from, this.from)).then(() => this.be(this.step)).catch(() => {}); this.be(this.step); }
  listen() { const { player: pl } = this.app; if (pl.playing) { pl.pause(); return this.be(this.step); } if (this.step === 'ready') { this.first = this.from; } this.light(true); this.play(); }
  async settle() { const { app } = this, { made } = this; this.busy = true; this.be(this.step); try { await app.tune?.finish(made); const { voice } = app.tune || {}; for (let k = 0; k < 600 && voice?.due && this.box; k++) await new Promise(r => setTimeout(r, 25)); const c = app.index.clips.get(made); if (c?.g) this.levels.set(this.week, c.g); } catch (e) { console.error(e); } finally { this.busy = false; if (this.box) { this.be(this.step); const { sound, found } = this.take, more = found?.share > 0.12 ? 'The band is in your recording, too: with headphones it is not.' : sound.over ? 'It was too loud in places: hold the microphone a little further away.' : ''; if (more) this.info.textContent = `${this.info.textContent.replace(/\.?$/, '.')} ${more}`; } } }
  /** as it was sung, at the same level; pressed again: made to sit */
  async plain() { const { app } = this, v = app.tune?.voice; if (!v || this.busy) return; if (this.own) { this.own = false; return this.settle(); } if (!await v.open(this.made)) return; v.edit('as I sang it', () => v.found, { k: 1, x: undefined, up: 0 }); this.own = true; this.note('This is how you sang it, at the same level.'); this.be(this.step); }

  /** what the microphone hears, on its way to the recording, as a line on the tune */
  live(on) {
    const { rec } = this; if (!on) { rec.tap = null; this.ear?.terminate(); this.ear = null; return; } this.ear ||= new Worker(new URL('./pitch-worker.js', import.meta.url), { type: 'module' });
    this.ear.onmessage = ({ data }) => { const { spb } = rec; for (const [s, n] of data) { const b = rec.from + s / spb; if (b >= this.began - 0.2) this.mine.push([b, n]); } };
    rec.tap = (mic, rate) => { const pl = this.app.player; if (!pl.engine || !rec.t0) return; const x = mic[0].slice(); this.ear?.postMessage({ x, rate, end: pl.engine.now() - rec.t0 - rec.delay.s }, [x.buffer]); };
  }
  light(on) { this.awake = on; if (!on) { const l = this.lamp; this.lamp = null; l?.then?.(k => k?.release?.()).catch(() => {}); return; } if (this.lamp && !this.lampOut) return; this.lampOut = false; this.lamp = Promise.resolve(navigator.wakeLock?.request?.('screen')).then(k => { k?.addEventListener?.('release', () => { this.lampOut = true; }); return k; }).catch(() => null); }
  /** Esc, the cross: while something is recorded it only stops, so that nothing is lost by a slip */
  away() { if (/count|on$/.test(this.step)) return this.stop(); if (/wait|saving|asking/.test(this.step)) { if (this.step === 'asking') { this.turn++; this.close(); } return; } this.close(); }
  close() {
    const { app } = this, { player: pl } = app; if (!this.box) return; const { made } = this; if (pl.playing) pl.pause(); this.live(false); this.light(false); removeEventListener('keydown', this.keys, true); document.removeEventListener('visibilitychange', this.seen); this.box.remove(); this.box = null; document.body.classList.remove('singing'); app.say = this.say_; this.step = null; const b = this.before; if (app.state.week === this.week) { app.set({ mode: b.mode, loop: b.loop, looping: b.looping }); pl.seek(this.from); if (made && app.index.clips.has(made)) { const c = app.index.clips.get(made); app.select([made], made); app.say(`Your voice is in ${this.name}, ${bars(app.project, c.t, c.t + c.len)}`); } } this.back?.focus?.({ preventScroll: true });
  }

  get beat() { const { rec, app } = this, { player: pl } = app; return /count|on$/.test(this.step) ? rec.from + rec.time / rec.spb : pl.playing ? pl.position : this.step === 'cut' ? this.goOn : this.from; }
  frame() {
    const { app, rec, text } = this, { player: pl } = app, p = app.project; if (!p || app.state.week !== this.week) return this.close();
    if (rec.phase !== this.phase) { this.phase = rec.phase; if (/count|on$/.test(rec.phase) && this.step !== rec.phase && /wait|count/.test(this.step)) this.be(rec.phase); else if (rec.phase === 'saving' && /count|on$/.test(this.step)) this.be('saving'); } if (pl.playing !== this.played) { this.played = pl.playing; if (/ready|review|cut/.test(this.step)) this.be(this.step); }
    if (/ready|review|cut/.test(this.step) && pl.playing && pl.position >= this.to + TAIL) pl.pause(); const beat = this.beat, { lines } = text, i = lineAt(lines, beat), done = Math.min(Math.max((beat - this.from) / (this.to - this.from), 0), 1);
    if (this.step === 'count' && rec.count) { const k = Math.max(Math.ceil(-rec.time / rec.spb - 1e-3), 0), n = rec.count - k + 1, on = rec.time > -rec.count * rec.spb; if (on && k && this.count.textContent !== String(n)) { this.count.textContent = n; navigator.vibrate?.(35); this.count.classList.remove('hit'); void this.count.offsetWidth; this.count.classList.add('hit'); this.be('count'); } }
    if (this.line !== i || !this.drawn) { this.drawn = true; this.line = i; const l = lines[i]; this.now.replaceChildren(...(l?.words || []).flatMap((w, k) => [k ? ' ' : '', el('span', { textContent: w.text })])); this.now.style.setProperty('--n', String(Math.max(l?.text.length || 0, 14))); this.next.textContent = lines[i + 1]?.text || ''; }
    const l = lines[i]; if (l) [...this.now.children].forEach((s, k) => { const on = beat >= l.words[k].t - 1e-3 && /on$|review|cut|ready/.test(this.step) && (pl.playing || this.step === 'on'); if (s.classList.contains('sung') !== on) s.classList.toggle('sung', on); }); this.bar.style.transform = `scaleX(${done})`; const w = `Bar ${Math.min(Math.max(Math.floor((beat - this.from) / p.bar + 1e-6) + 1, 1), Math.ceil((this.to - this.from) / p.bar - 1e-6))} of ${Math.ceil((this.to - this.from) / p.bar - 1e-6)}`; if (this.where.textContent !== w) this.where.textContent = w; this.draw(beat);
  }
  draw(beat) {
    const c = this.pic, r = c.getBoundingClientRect(); if (r.width < 40 || r.height < 30) return; const dpr = Math.min(devicePixelRatio || 1, 3), W = r.width, H = r.height; if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); } const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const { notes } = this.text, spb = 60 / this.app.project.bpm, zx = W * (1 - NOW) / (AHEAD / spb), X = b => W * NOW + (b - beat) * zx, sungs = this.mine.filter(q => q[1]).map(q => q[1]).sort((a, b) => a - b), mid = sungs[sungs.length >> 1], all = notes.map(n => n.n), [lo, hi] = all.length ? [Math.min(...all) - 3, Math.max(...all) + 3] : [(mid ?? 60) - 8, (mid ?? 60) + 8], Y = n => H - 8 - (n - lo) / Math.max(hi - lo, 8) * (H - 16), th = Math.min(Math.max((H - 16) / Math.max(hi - lo, 8), 6), 14);
    const tune = b => notes.find(n => b >= n.t - 0.1 && b < n.end + 0.05)?.n, octave = v => 12 * Math.round(v / 12), whole = all.length && mid !== undefined ? octave([...all].sort((a, b) => a - b)[all.length >> 1] - mid) : 0; g.lineCap = 'round';
    for (const n of notes) { const a = X(n.t), z = X(n.end); if (z < 0 || a > W) continue; g.strokeStyle = n.t <= beat && n.end > beat ? '#c4d0d7' : '#6b7d88'; g.lineWidth = th * 0.6; g.beginPath(); g.moveTo(a + th * 0.3, Y(n.n)); g.lineTo(Math.max(z - th * 0.3, a + th * 0.3 + 1), Y(n.n)); g.stroke(); }
    g.strokeStyle = '#f59d4c'; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); let on = false, last = null; for (const [b, v] of this.mine) { const x = X(b); if (x < -20 || x > W) { on = false; continue; } if (!v || (last !== null && b - last > 0.6)) { on = false; last = b; if (!v) continue; } const t = tune(b), n = v + (t === undefined ? whole : octave(t - v)), y = Y(Math.min(Math.max(n, lo), hi)); if (on) g.lineTo(x, y); else g.moveTo(x, y); on = true; last = b; } g.stroke(); g.fillStyle = '#ffffff66'; g.fillRect(Math.round(W * NOW), 0, 1.5, H);
  }
}
