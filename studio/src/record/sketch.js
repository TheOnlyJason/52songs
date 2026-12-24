import { dialog, icon } from '../ui.js';
import { SOUNDS, levelled, store, take } from './files.js';
import { channelsOf, decode } from './waves.js';
import { Draft } from './draft.js';
import { ear } from './mic.js';
import { toNotes } from '../split/to-notes.js';
import { listen } from '../split/listen.js';
import { sketch } from './free.js';
import { compose, filled } from './seed.js';
import { versions } from './into.js';
import { warm } from '../engine.js';
import { el } from './dom.js';

const LONGEST = 180, WISH = '52songs-studio/hum', QUIET = 5e-4;
const wait = ms => new Promise(r => setTimeout(r, ms)), clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const named = (kind, at = new Date()) => `${kind === 'drums' ? 'Beat' : 'Tune'}, ${at.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })} ${at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

/** Hum first: no song, no count-in, no tempo. phase: off, asking, on, busy, done, failed */
export class Sketch {
  constructor(app, mic, rec) { Object.assign(this, { app, mic, rec, phase: 'off', turn: 0 }); mic.on(s => { if (this.phase === 'on' && this.ears && s !== 'on') this.done(); }); }
  static wished() { try { const w = localStorage.getItem(WISH) === '1'; localStorage.removeItem(WISH); return w; } catch { return false; } }

  /** listen: at once, from the click that opened it; here: {t, len, name}, bars of the open song that get another tune */
  open({ listen = false, words = '', here = null } = {}) {
    const { app } = this; if (this.box?.isConnected && this.sheet.open) return; if (this.rec.phase !== 'idle' || app.record.hum.on) return app.say('The microphone is in use: stop that first'); if (here && app.readOnly) return app.edit(); this.here = here && { ...here, week: app.state.week }; if (app.player.playing) app.player.pause(); app.sounds?.ready.then(() => warm(compose({ kind: 'tune', bpm: 100, bar: 4, bars: 2, lead: 0, notes: [{ t: 0, n: 60, l: 1, v: 1 }] }, app.sounds, { title: 'x' }))).catch(() => {});
    const b = (k, text, run, more = {}) => el('button', { textContent: text, data: { k }, onclick: run, ...more }), pad = (drum, text) => { const n = el('button', { className: 'pad', textContent: text, onpointerdown: e => { e.preventDefault(); this.tap(drum, e.timeStamp, n); }, onclick: e => { if (!e.detail) this.tap(drum, e.timeStamp, n); } }); return n; };
    this.big = el('button', { className: 'round', data: { k: 'big' }, onclick: () => this.press() }); this.words = el('p', { className: 'say', role: 'status' }); this.time = el('output', { className: 'clock' }); this.pads = el('div', { className: 'pads' }, pad('kick', 'Low'), pad('snare', 'High'));
    this.beat = b('beat', 'With a beat', () => this.set({ beat: this.how.beat === undefined ? 0 : this.how.beat + 1 }, 'a beat')); this.play = b('play', 'Play', () => app.player.playing ? app.player.pause() : this.hear());
    this.next = el('div', { className: 'onward' }, this.beat, b('song', 'Make it a song', () => this.song()), b('again', 'Again', () => this.start()));
    this.fine = el('div', { className: 'fine' }, this.play, this.slower = b('slower', 'Half the tempo', () => this.set({ faster: this.how.faster / 2 }, 'half the tempo')), this.quicker = b('quicker', 'Twice the tempo', () => this.set({ faster: this.how.faster * 2 }, 'twice the tempo')), b('shift', 'Move the beat', () => this.set({ shift: (this.how.shift + 0.5) % 1 }, 'move the beat'), { title: 'By half a beat, when the beat lies between your notes' }));
    this.other = el('div', { className: 'other' }, b('memo', 'Take a voice memo', () => this.choose()), b('tap', 'Tap a beat with two thumbs', () => this.tapping()));
    this.box = el('div', { className: 'record sketch' }, this.words, this.time, this.pads, this.big, this.next, this.fine, this.other); const { box } = this; this.sheet = dialog(here ? `A new tune for ${here.name}` : 'Hum it', box); this.sheet.classList.add('hum'); this.sheet.addEventListener('close', () => this.shut(box), { once: true });
    this.off ||= app.player.on(() => this.label()) || true; this.be('off', words || (here ? 'Tap, then hum it or beatbox a beat. You hear it in the song, and can compare it with what is there.' : 'Tap, then hum, sing or beatbox. No tempo, no count-in: it finds them by itself.')); if (listen) this.start(); else this.big.focus({ preventScroll: true });
  }
  be(phase, words) {
    this.phase = phase; if (!this.box) return; const { big, box } = this, tapping = Boolean(this.hits) && phase === 'on', text = { off: 'Hum it', asking: 'One moment', on: 'Done', busy: 'Writing it down', failed: 'Try again' }[phase]; box.dataset.phase = phase; if (words !== undefined) this.words.textContent = words;
    big.hidden = phase === 'done'; big.disabled = phase === 'busy' || phase === 'asking'; big.replaceChildren(el('span', { innerHTML: icon(phase === 'on' ? 'stop' : 'record') }), text || ''); this.pads.hidden = !tapping; this.time.hidden = phase !== 'on'; this.next.hidden = this.fine.hidden = phase !== 'done'; this.other.hidden = /busy|done/.test(phase) || tapping; this.label();
    cancelAnimationFrame(this.raf); if (phase === 'on') this.look(); if (phase === 'done') this.beat.focus({ preventScroll: true }); else if (!big.disabled) big.focus({ preventScroll: true });
  }
  label() { if (!this.play || this.phase !== 'done') return; this.play.textContent = this.app.player.playing ? 'Stop' : 'Play'; }
  look() { const s = (performance.now() - this.since) / 1000; this.time.textContent = clock(s); if (!this.hits) this.big.style.setProperty('--level', Math.min(Math.max(...this.mic.level()) * 1.6, 1)); if (s > LONGEST) return this.done(); this.raf = requestAnimationFrame(() => this.look()); }
  press() { if (this.phase === 'on') return this.done(); if (/off|failed/.test(this.phase)) return this.start(); }

  async start() {
    const { app, mic } = this, turn = ++this.turn, over = () => turn !== this.turn; if (app.player.playing) app.player.pause(); this.hits = this.ears = null; this.mine = mic.state !== 'on'; this.be('asking', 'Waiting for the microphone');
    if (this.mine) { try { localStorage.setItem(WISH, '1'); } catch { /* the page asks again, then */ } const open = await mic.open({ device: this.rec.opts.device, echo: false }); if (over()) return; Sketch.wished(); if (!open) return this.be('failed', mic.words || 'The microphone did not open.'); }
    try {
      const n = await ear(mic.ctx), parts = []; if (over()) return n.disconnect(); this.draft = new Draft({ sketch: true, rate: mic.ctx.sampleRate }); let end; const ended = new Promise(r => { end = r; }); n.port.onmessage = ({ data }) => { if (data.end) return end(); const d = { frame: data.frame, mic: data.mic }; parts.push(d); this.draft?.add(d); };
      mic.src.connect(n, 0, 0); n.port.postMessage({ on: true }); this.ears = { parts, rate: mic.ctx.sampleRate, stop: async () => { n.port.postMessage({ on: false }); await Promise.race([ended, wait(400)]); n.port.postMessage({ gone: true }); n.disconnect(); } }; this.since = performance.now(); this.be('on', 'Listening. Hum the way you have it in your head.');
    } catch (e) { console.error(e); if (!over()) { this.quiet(); this.be('failed', 'The microphone is open, but nothing could be recorded.'); } }
  }
  quiet() { if (this.mine) this.mic.close(); }
  /** another way was chosen while the microphone listened */
  leave() { this.turn++; const { ears } = this; this.ears = null; if (ears) { ears.stop(); this.draft?.drop(); this.draft = null; this.quiet(); } }
  tapping() { this.leave(); if (this.app.player.playing) this.app.player.pause(); this.hits = []; this.ears = null; this.since = performance.now(); this.be('on', 'Tap your beat with both thumbs, a few bars of it.'); }
  tap(drum, at, n) { if (!this.hits || this.phase !== 'on') return; this.hits.push({ at: at / 1000, drum, v: 0.8 }); navigator.vibrate?.(8); n.classList.remove('hit'); void n.offsetWidth; n.classList.add('hit'); }

  /** sound can only be allowed inside a click, and this is the last one before the sketch plays */
  allow() { const { player } = this.app; if (this.app.project) player.wake().catch(() => {}); else player.allow(); }
  async done() {
    if (this.phase !== 'on') return; const turn = this.turn, { ears, hits } = this; this.be('busy', 'Finding the notes, the tempo and the key.'); if (hits) { this.allow(); return this.write({ kind: 'drums', notes: [], hits }, null, turn); } await ears.stop(); this.quiet(); this.allow(); await this.read(this.whole(ears.parts), ears.rate, turn);
  }
  whole(parts) { if (!parts.length) return []; const n = Math.max(...parts.map(p => p.mic.length)), size = parts.reduce((s, p) => s + p.mic[0].length, 0), all = Array.from({ length: n }, () => new Float32Array(size)); let at = 0; for (const p of parts) { all.forEach((x, i) => x.set(p.mic[i] || p.mic[0], at)); at += p.mic[0].length; } return all; }
  /** what was recorded or taken from a file; kept: the file is stored already */
  async read(channels, rate, turn, kept = null) {
    const power = channels.map(x => x.reduce((s, v) => s + v * v, 0)); let x = channels[power.indexOf(Math.max(...power))], top = 0; for (const v of x || []) top = Math.max(top, Math.abs(v)); if (top < QUIET) return this.fail('Nothing came in. Is the right microphone chosen, and is it switched on?');
    if (!kept) x = x.map(v => v * Math.min(0.89 / top, 200)); try { const [heard, sound] = await Promise.all([this.notes(x.slice(0, LONGEST * rate), rate), kept || this.here ? kept : store([x], rate, { name: named('tune'), bits: 16 }).catch(e => { console.error(e); return null; })]); await this.write(heard, sound, turn); } catch (e) { console.error(e); this.fail('That could not be read. Try it once more.'); }
  }
  /** here when the worker cannot be loaded: a tune must not be lost because the connection is */
  notes(x, rate) { return toNotes({ left: x, right: null, rate }, { kind: 'auto' }).catch(() => listen(x, null, rate, 'auto')); }
  fail(words) { this.draft?.drop(); this.draft = null; this.be('failed', words); }
  async write(heard, sound, turn) {
    const { app } = this; if (turn !== this.turn) return; this.how = { faster: 1, shift: 0, beat: undefined }; if (!sketch(heard, this.how)) return this.fail(heard.kind === 'drums' ? 'That were too few hits for a beat.' : 'No tune was heard. Come closer to the microphone, or be a little louder.');
    if (this.here) return this.into(heard, turn); this.heard = heard; this.sound = sound && { ...sound, amp: levelled(sound.wave.loud) * (sound.gain || 1) }; await app.tools; await app.sounds.ready; if (turn !== this.turn) return; const p = this.make({ title: app.songs.free(named(heard.kind)) }); await app.songs.start(p); if (sound) app.record.keep.fresh(sound.src); if (app.state.week !== p.week) return this.fail('The sketch could not be opened. It is in the menu of songs.'); this.draft?.end(); this.draft = null; app.shell.go('notes');
    this.be('done', this.about()); this.beat.hidden = heard.kind === 'drums'; this.fit(); this.hear();
  }
  async into(heard, turn) {
    const { app, here } = this; await app.tools; await app.sounds.ready; if (turn !== this.turn) return; if (app.state.week !== here.week || app.readOnly) return this.fail('Another song is open now. Nothing was changed.'); const l = versions(app.project, heard, here, app.sounds.put), drums = heard.kind === 'drums'; if (!l) return this.fail(drums ? 'This song has no drums that could play it.' : 'No tune was heard. Come closer to the microphone, or be a little louder.');
    this.draft?.end(); this.draft = null; this.be('off'); this.sheet.close(); if (app.takes.propose({ tool: 'record', title: `${drums ? 'My beat' : 'My tune'} in ${here.name}`, versions: l })) app.do.song.to(here.t, true); else app.say('That is what plays there already');
  }
  make(more) { this.now = sketch(this.heard, this.how); return compose(this.now, this.app.sounds, { sound: this.sound, beat: this.how.beat, ...more }); }
  about() { const { now } = this, n = (now.notes || now.hits).length; return `${now.bpm} BPM${now.key ? `, ${now.key}` : ''}, ${n} ${now.hits ? 'hits' : 'notes'}. It is kept as "${this.app.project.title}".`; }
  fit() { this.slower.disabled = !this.now.slower; this.quicker.disabled = !this.now.quicker; this.beat.textContent = this.how.beat === undefined ? 'With a beat' : 'Another beat'; }
  hear() { const { app } = this; app.set({ mode: 'song', loop: [0, app.length, app.project.sections[0].name], looping: true }); app.player.seek(0); app.player.play(0).catch(() => { this.words.textContent = `${this.about()} It could not be played just now.`; }); }
  set(how, label) { const { app } = this, was = this.how; this.how = { ...was, ...how }; if (!sketch(this.heard, this.how)) { this.how = was; return; } const { week, title, src } = app.project, made = this.make({ week, title }); if (!app.edit(label, () => ({ ...made, src }), { whole: true })) return; this.words.textContent = this.about(); this.fit(); this.hear(); }
  song() { const { app } = this; if (!app.edit('chords, bass and drums', filled)) return; this.sheet.close(); app.arranger?.open([0, app.length]); }

  choose() { const f = el('input', { type: 'file', accept: SOUNDS }); f.onchange = () => f.files[0] && this.memo(f.files[0]); f.click(); }
  async memo(file) {
    this.leave(); const { turn } = this; this.hits = null; this.allow(); this.be('busy', `Reading "${file.name}"`); let sound, kept; try { kept = await take(file); sound = await decode(await file.arrayBuffer(), 44100); } catch (e) { if (!e.plain) console.error(e); return turn === this.turn && this.fail(e.plain ? e.message : `"${file.name}" could not be read.`); } if (turn !== this.turn) return; await this.read(channelsOf(sound), sound.sampleRate, turn, kept);
  }
  async recover(id, about) { const parts = await Draft.parts(id); this.open(); this.here = null; this.turn++; this.be('busy', 'Finding the notes, the tempo and the key.'); this.allow(); await this.read(this.whole(parts), about.rate, this.turn); await Draft.erase(id); }

  /** closed while it listens: what was hummed so far still counts, and opens when it is written down */
  shut(box) { if (box !== this.box) return; cancelAnimationFrame(this.raf); if (this.phase === 'on' && (this.ears || this.hits?.length)) this.done(); else if (this.phase !== 'busy') { this.turn++; Sketch.wished(); if (this.phase === 'asking') this.mic.close(); this.phase = 'off'; } }
}
