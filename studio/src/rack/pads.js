import { far } from '../far.js';
import * as M from '../model.js';
import * as R from './steps.js';
import { gridOf, loopView } from './groove.js';
import { FEELS, Lag, lagOf, tapInto } from './tap.js';
import { Kit } from './kit.js';
import { dialog, icon, say } from '../ui.js';

const ROWS = [['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O'], ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'], ['Z', 'X', 'C', 'V', 'B', 'N', 'M']], LEVELS = [R.LOUD.X, 1, R.LOUD.o];
const CODES = new Map([...ROWS.flatMap((l, y) => l.map((c, x) => [`Key${c}`, [x, LEVELS[y]]])), ['Comma', [7, LEVELS[2]]], ['Period', [8, LEVELS[2]]]]);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const kept = (k, v) => { try { if (v === undefined) return localStorage.getItem(`52songs-studio/pads-${k}`); localStorage.setItem(`52songs-studio/pads-${k}`, v); } catch { return null; } return null; };

export class Pads {
  constructor(rack) {
    const { app } = rack; Object.assign(this, { rack, app, open: false, on: false, kit: null, letters: null, feel: kept('feel') || 'feel', lag: new Lag(+kept('lag') || 0), count: 0, wish: 0, sound: 'off' });
    this.host = el('div', 'pads'); this.host.hidden = true; const bar = el('div', 'pads-bar'), seg = el('div', 'seg'); this.go = el('button', 'pads-go'); this.go.onclick = () => this.on ? this.end() : this.begin();
    seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', 'Where a tap goes'); seg.append(...FEELS.map(([id, name, title]) => { const b = el('button', '', name); b.setAttribute('role', 'radio'); b.title = title; b.dataset.v = id; b.onclick = () => { this.feel = id; kept('feel', id); this.draw(); }; return b; })); this.seg = seg;
    seg.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const l = [...seg.children]; l[(l.findIndex(b => b.dataset.v === this.feel) + d + l.length) % l.length].click(); seg.querySelector('[aria-checked=true]').focus(); };
    this.note = el('p', 'pads-note'); this.note.setAttribute('role', 'status'); this.grid = el('div', 'pads-grid'); this.blank = el('button', '', 'Empty pattern'); this.blank.title = 'Leave the beat that plays here and begin with an empty one'; this.blank.onclick = () => this.rack.another(this.track.id, true); this.timing = el('button', '', 'Timing'); this.timing.title = 'For Bluetooth and slow speakers: tap along with a few clicks'; this.timing.onclick = () => this.measure(); bar.append(this.go, this.blank, seg, this.timing, this.note); this.host.append(bar, this.grid);
    this.grid.addEventListener('pointerdown', e => { const b = e.target.closest('.pad'); if (!b || e.button) return; e.preventDefault(); b.setPointerCapture?.(e.pointerId); const r = b.getBoundingClientRect(), y = Math.min(Math.max((e.clientY - r.top) / r.height, 0), 1); this.tap(+b.dataset.row, y < 0.28 ? LEVELS[0] : y > 0.76 ? LEVELS[2] : 1, e.timeStamp); });
    this.grid.addEventListener('click', e => { const b = e.target.closest('.pad'); if (b && !e.detail) this.tap(+b.dataset.row, 1, e.timeStamp); });
    // Stop before the first sound is told as a move of the playhead
    addEventListener('keydown', e => this.key(e), true); app.player.on(what => { if (what === 'stop' && (this.on || this.starting) && !this.ours || what === 'seek' && this.starting && !this.on && !this.ours && app.player.turn !== this.turn) this.end(true); if (what === 'volume') this.kit?.loudness(app.player.volume); }); app.on(what => { if (!this.open) return; if (what.has('week') || app.readOnly || (what.has('tool') && app.state.tool === 'play')) return this.close(); if (what.has('desk') || what.has('panel')) { if (this.rack.host.hidden) this.end(); } if (what.has('project')) this.sounds(); });
    navigator.keyboard?.getLayoutMap?.().then(m => { this.letters = m; this.draw(); }, () => {});
  }
  get p() { return this.app.project; }
  get track() { const c = this.rack.cur && this.app.index.tracks.get(this.rack.cur.track); return c?.kind === 'drums' ? c : this.p.tracks.find(t => t.kind === 'drums' && t.role !== 'fx') || this.p.tracks.find(t => t.kind === 'drums'); }
  get ready() { return this.kit?.status === 'ready' && this.sound === 'ready'; }

  toggle() { if (this.open) return this.close(); if (this.app.readOnly) return void this.app.edit(); if (!this.track) return void say('Add a drum first'); this.open = true; this.host.hidden = false; this.kit ||= new Kit(); this.kit.loudness(this.app.player.volume); this.made = null; this.sounds(); this.draw(); this.rack.draw(); }
  close() { if (!this.open) return; this.end(); this.open = false; this.host.hidden = true; this.kit.rest(); this.rack.draw(); }
  sounds() {
    const t = this.track; if (!t) return this.close(); const made = [t.voices, t.vol, t.strip, t.rack, t.fx, this.p.week, this.p.bpm]; if (this.made?.every((x, i) => x === made[i])) return this.draw(); this.made = made; if (this.sound !== 'ready') this.sound = 'loading'; this.draw();
    this.kit.take(this.p, t.id).then(() => { this.sound = 'ready'; this.draw(); }, () => { this.sound = 'failed'; this.made = null; this.draw(); });
  }

  /** the beat of the song that was heard at a moment of the page's clock; before the count-in is over it lies before the loop */
  beatAt(when) {
    const { player } = this.app, { engine, runs } = player; if (!player.playing || !runs.length) return null; const t = engine.now() - player.latency - (performance.now() - when) / 1000; let r = runs[0]; for (const x of runs) if (x.t0 <= t) r = x;
    const b = r.from + (t - r.t0) / r.spb; return r === runs[0] || b >= r.from ? b : r.from;
  }
  tap(row, level, stamp) {
    const { kit, app } = this, t = this.track; if (!t || row >= t.rows.length) return; const when = Math.abs(performance.now() - stamp) < 1000 ? stamp : performance.now(), at = R.blockAt(this.p, t.id, app.spot ?? 0), n = (at?.q || this.p.patterns.find(q => q.track === t.id))?.notes.find(m => M.rowOf(t, m) === row)?.n ?? 60;
    far(kit.latency, app.say); if (kit.silent) kit.resume(); kit.hit(row, R.normalOf(this.p, t.id, row) * level, n); this.flash(row, level); const { cur } = this.rack; if (cur?.track !== t.id || cur.row !== row) this.rack.seek = true; this.rack.choose({ track: t.id, row });
    if (!this.on) return; const { bpm } = this.p, g = gridOf(this.p), raw = this.beatAt(when); if (raw === null) return; let beat = raw + (kit.latency - this.lag.seconds) * bpm / 60; const [a, b] = this.region;
    if (beat < a - g.step / 2) return; if (beat < a) beat = this.first ? a : b - (a - beat); if (beat >= b) beat = a + (beat - b); if (this.pupil) return this.listen({ beat, drum: t.rows[row], level }, when);
    const { last } = app.model, key = `pads ${this.serial} ${this.pass()}`; if (last?.merge === key) last.at = Date.now(); let off = 0; this.first = this.first && raw < a + 1;
    if (app.edit(`play in ${t.rows[row]}`, p => { const [q, o] = tapInto(p, t.id, row, beat, level, { feel: this.feel, size: this.size(), len: b - a, region: this.region }); off = o; return q; }, { merge: key })) { this.count++; this.tell(); if (this.lag.add(off * 60 / bpm)) say('Your taps all come a little beside the beat. With Bluetooth or slow speakers that is the sound, not you', { label: 'Set the timing', now: true, run: () => this.measure() }, 9000); }
  }
  size() { const s = this.rack.grid; return /^(3|6)$/.test(s.id) ? s.beats : undefined; }
  pass() { const { runs } = this.app.player; return runs.length ? runs[runs.length - 1].pass : 0; }

  /** two bars of taps, from the first one on, are only listened to; `fn` gets them */
  teach(fn) { if (!this.open) this.toggle(); if (!this.open) return; this.end(); this.pupil = { fn, taps: [] }; this.begin().then(() => { if (this.on) this.tell('Tap along for two bars: kick, snare, hat'); else this.pupil = null; }); }
  listen(tap, when) {
    const { pupil } = this, { taps } = pupil, bar = this.p.bar * 60000 / this.p.bpm, g = gridOf(this.p).step * 60000 / this.p.bpm; taps.push(tap); if (taps.length === 1) { pupil.from = when; pupil.timer = setTimeout(() => { if (this.pupil === pupil) this.end(); }, 2 * bar - g * 0.5 - (performance.now() - when)); }
    this.tell(`Bar ${Math.min(Math.floor((when - pupil.from + g / 2) / bar) + 1, 2)} of 2, ${taps.length} hits`);
  }
  async begin() {
    const { app, rack } = this, { player } = app; if (app.readOnly || this.on || this.starting || rack.asleep(this.track.id, rack.view.from)) return; app.clip?.panel?.live.end(); const wish = ++this.wish; const t = this.track, S = app.state; this.starting = true; this.turn = player.turn; this.serial = (this.serial || 0) + 1; this.count = 0; this.first = true; this.tell('Getting ready');
    try {
      const bare = R.blockAt(this.p, t.id, rack.view.from); if (!this.pupil && bare && !bare.q.notes.length && bare.q.len <= this.p.bar && bare.c.len >= 2 * this.p.bar) app.edit('two bars to play in', p => R.loopLength(p, bare.q.id, 2 * p.bar));
      const v = loopView(this.p, t.id, rack.view), playing = player.playing, len = Math.max(M.round(v.step * v.count), this.p.bar), section = this.p.sections[R.sectionAt(this.p, v.from)], region = [v.from, Math.min(M.round(v.from + len), Math.max(section.t + section.len, v.from + this.p.bar))]; this.region = region;
      await this.kit.wake(); if (wish !== this.wish) return; this.back = { loop: S.loop, looping: S.looping, mode: S.mode }; app.set({ mode: 'song', loop: [...region, t.rows.length ? 'Pads' : ''], looping: true }); this.turn = player.turn; const spb = 60 / this.p.bpm;
      if (!playing || player.position < region[0] || player.position >= region[1]) { const beats = Math.max(Math.round(this.p.bar), 2) * (this.p.bpm > 150 && this.p.bar === 4 ? 2 : 1), wait = beats * spb; this.ours = true; if (player.playing) player.pause(); this.ours = false; this.started = true; const going = player.play(region[0], { wait }); this.turn = player.turn; await going; if (wish !== this.wish) return; if (!player.playing) return this.end(true); const { kit } = this, heard = player.runs[0].t0 - player.engine.now() + player.latency, from = kit.now() - kit.latency; for (let k = 0; k < beats; k++) kit.tick(k % Math.round(this.p.bar) === 0, from + heard - (beats - k) * spb); this.counted = performance.now() + heard * 1000; }
      this.on = true; this.tell(playing ? 'Tap along' : 'Listen to the clicks, then tap along');
    } catch { if (wish === this.wish) { this.home(); this.tell('The sound could not be started'); } } finally { if (wish === this.wish) this.starting = this.ours = false; this.draw(); }
  }
  home() { const { app, back } = this; this.back = null; if (back) app.set({ loop: back.loop, looping: back.looping, mode: back.mode }); }
  end(stopped) {
    if (!this.on && !this.starting) return; const { app, count } = this; this.wish++; const { pupil } = this; this.pupil = null; if (pupil) { clearTimeout(pupil.timer); if (pupil.taps.length) setTimeout(() => pupil.fn(pupil.taps)); } this.on = this.starting = this.ours = false; this.home(); if (!stopped && this.started) { if (app.player.playing) app.player.pause(); else app.player.turn++; } if (this.counted > performance.now()) this.kit.hush(0.02).catch(() => {}); this.counted = 0; this.started = false; this.draw(); this.tell('');
    const after = app.project, { last } = app.model, mine = last?.merge?.startsWith(`pads ${this.serial} `); if (count) say(`${count} hit${count === 1 ? '' : 's'} played in`, mine && { label: 'Undo the last round', now: true, run: () => app.project === after ? app.undo() : say('Something else was changed since then. Undo at the top goes back step by step') });
  }

  key(e) {
    if (!this.open || this.rack.host.hidden || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || !document.querySelector('#menu').hidden) return; const a = document.activeElement; if (a && (/^(text|number|search|textarea)$/.test(a.type) || a.isContentEditable)) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return this.on ? this.end() : this.close(); }
    const hit = CODES.get(e.code); if (!hit) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat && hit[0] < this.track.rows.length) this.tap(hit[0], hit[1], e.timeStamp);
  }
  async measure() {
    this.end(); const box = el('div', 'panel pads-timing'), pad = el('button', 'main', 'Tap here'), text = el('p', '', 'Listen to the clicks and tap along, here or with any letter key.'), CLICKS = 14, GAP = 0.6; let starts = [], late = [], over = false, timer = 0; pad.disabled = true; text.setAttribute('role', 'status'); box.append(text, pad);
    const now = () => Math.round(this.lag.seconds * 1000), tap = stamp => { const t = performance.now() - stamp < 1000 ? stamp : performance.now(), near = starts.map(s => t - s).sort((a, b) => Math.abs(a - 100) - Math.abs(b - 100))[0]; if (near !== undefined && !over) { late.push(near / 1000); pad.textContent = `${late.length} tap${late.length === 1 ? '' : 's'}`; } }, keys = e => { if (/^Key/.test(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) tap(e.timeStamp); } };
    const finish = () => { if (over) return; over = true; pad.disabled = true; const x = lagOf(late); if (x === null) { text.textContent = 'That was not clear enough. Close this and try again, one tap for each click.'; return; } this.lag.set(x); kept('lag', x); text.textContent = x ? `Done: your taps are moved by ${Math.abs(now())} thousandths of a second from now on.` : 'Done: your sound is quick enough, nothing has to be moved.'; };
    const d = dialog('Set the timing', box, [{ label: 'Without correction', run: () => { over = true; this.lag.set(0); kept('lag', 0); say('Taps count as they come'); } }, { label: 'Close' }]); d.addEventListener('close', () => { clearTimeout(timer); if (!over) this.kit.hush(0.02).catch(() => {}); over = true; removeEventListener('keydown', keys, true); }, { once: true }); addEventListener('keydown', keys, true); pad.onpointerdown = e => tap(e.timeStamp); pad.onclick = e => { if (!e.detail) tap(e.timeStamp); };
    try { await this.kit.wake(); } catch { text.textContent = 'The sound could not be started'; return; } if (over) return; pad.disabled = false; const from = this.kit.now() + 0.7, clock = performance.now() + (0.7 + this.kit.latency) * 1000; starts = Array.from({ length: CLICKS }, (_, k) => clock + k * GAP * 1000); for (let k = 0; k < CLICKS; k++) this.kit.tick(k % 4 === 0, from + k * GAP); timer = setTimeout(finish, (0.7 + CLICKS * GAP) * 1000 + 300);
  }
  flash(row, level) { const b = this.grid.children[row]; if (!b) return; b.dataset.hit = level > 1 ? 'loud' : level < 1 ? 'soft' : 'usual'; clearTimeout(b.dark); b.dark = setTimeout(() => { delete b.dataset.hit; }, 110); }
  tell(text) { this.words = text === undefined ? `${this.count} hit${this.count === 1 ? '' : 's'}` : text; this.note.textContent = this.words || this.hint(); }
  hint() { return this.sound === 'loading' ? 'Getting the pads ready' : this.sound === 'failed' ? 'The pads have no sound here' : matchMedia('(pointer: coarse)').matches ? 'Tap high on a pad for loud, low for soft' : ['loud', 'as usual', 'soft'].map((how, y) => `${ROWS[y].slice(0, 3).map(c => (this.letters?.get(`Key${c}`) || c).toUpperCase()).join(' ')} ${how}`).join(', '); }
  draw() {
    if (!this.open) return; const t = this.track; if (!t) return; const names = JSON.stringify([t.rows, t.color, Boolean(this.letters)]); if (names !== this.names) { this.names = names; this.grid.style.setProperty('--c', t.color); this.grid.replaceChildren(...t.rows.map((n, row) => { const b = el('button', 'pad'), c = ROWS[1][row]; b.dataset.row = row; b.append(el('b', '', n)); if (c) b.append(el('kbd', '', (this.letters?.get(`Key${c}`) || c).toUpperCase())); b.setAttribute('aria-label', `${n}${c ? `, key ${c}` : ''}`); return b; })); }
    this.go.innerHTML = `${icon(this.on ? 'stop' : 'record')}<span>${this.on ? 'Done' : 'Play it in'}</span>`; this.go.classList.toggle('on', this.on); this.go.title = this.on ? 'Stop, and keep what you played' : 'The loop goes round, and what you tap stands in the grid'; this.go.disabled = this.sound === 'failed'; this.blank.disabled = !R.blockAt(this.p, t.id, this.rack.view.from)?.q.notes.length; for (const b of this.seg.children) { const on = b.dataset.v === this.feel; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; } if (!this.on && !this.starting) this.note.textContent = this.hint();
  }
}
