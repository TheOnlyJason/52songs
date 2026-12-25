import { dialog, icon } from '../ui.js';
import { levelled, store, take } from './files.js';
import { channelsOf, decode } from './waves.js';
import { Draft } from './draft.js';
import { straighten, taped } from './tape.js';
import { hearing } from './mic.js';
import { toNotes } from '../split/to-notes.js';
import { listen } from '../split/listen.js';
import { sketch } from './free.js';
import { alone, beatsFor, compose, filled } from './seed.js';
import { canLean, chordsOnly } from './into.js';
import { everywhere } from './theirs.js';
import { warm } from '../engine.js';
import { el } from './dom.js';
import { mend } from './hum.js';

const LONGEST = 180, WISH = '52songs-studio/hum', QUIET = 5e-4;
const wait = ms => new Promise(r => setTimeout(r, ms)), clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const named = (kind, at = new Date()) => `${{ drums: 'Beat', sound: 'Sound' }[kind] || 'Tune'}, ${at.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })} ${at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

/** Hum first: no song, no count-in, no tempo; only a tune for a place of the song can lean on its chords. phase: off, asking, on, busy, done, failed. job: one hum from the first tap to the song, {way, here, ears | leans | hits, over}; what a former one still sends is not looked at */
export class Sketch {
  constructor(app, mic, rec, pick) { Object.assign(this, { app, mic, rec, pick, phase: 'off', job: null }); mic.on(s => { if (this.phase === 'on' && this.job?.ears && s !== 'on') this.done(); }); }
  /** the hum that was asked for when the permission loaded the page again: null, or {here} */
  static wished() { try { const w = JSON.parse(localStorage.getItem(WISH)); localStorage.removeItem(WISH); return w; } catch { return null; } }

  /** listen: at once, from the click that opened it; here: {week, t, len, name}, bars of the open song that get another tune */
  open({ listen = false, words = '', here = null } = {}) {
    const { app } = this; if (this.shown) return; if (/on|asking/.test(this.phase)) this.shut(this.box); if (this.phase === 'busy') return this.show(); if (this.rec.phase !== 'idle' || app.record.hum.on) return app.say('The microphone is in use: stop that first'); if (here && app.readOnly) return app.edit(); this.here = here && { week: app.state.week, ...here }; this.job = null;
    if (app.player.playing) app.player.pause(); app.sounds?.ready.then(() => warm(compose({ kind: 'tune', bpm: 100, bar: 4, bars: 2, lead: 0, notes: [{ t: 0, n: 60, l: 1, v: 1 }] }, app.sounds, { title: 'x' }))).catch(() => {});
    const b = (k, text, run, more = {}) => el('button', { textContent: text, data: { k }, onclick: run, ...more }), pad = (drum, text) => { const n = el('button', { className: 'pad', textContent: text, onpointerdown: e => { e.preventDefault(); this.tap(drum, e.timeStamp, n); }, onclick: e => { if (!e.detail) this.tap(drum, e.timeStamp, n); } }); return n; };
    this.big = el('button', { className: 'round', data: { k: 'big' }, onclick: () => this.press() }); this.words = el('p', { className: 'say', role: 'status' }); this.time = el('span', { className: 'clock' }); this.pads = el('div', { className: 'pads' }, pad('kick', 'Low'), pad('snare', 'High'));
    this.beat = b('beat', 'With a beat', () => this.another()); this.play = b('play', 'Play', () => app.player.playing ? app.player.pause() : this.hear()); this.keep = b('keep', 'Keep the sound', () => this.asSound());
    this.styles = b('styles', 'Hear it in 16 styles', () => { this.sheet.close(); app.feed.start(); });
    this.next = el('div', { className: 'onward' }, this.styles, this.beat, this.whole = b('song', 'Make it a song', () => this.song()), b('again', 'Hum another', () => this.start()));
    this.fine = el('div', { className: 'fine' }, this.play, this.slower = b('slower', 'Half the tempo', () => this.set({ faster: this.how.faster / 2 }, 'half the tempo')), this.quicker = b('quicker', 'Twice the tempo', () => this.set({ faster: this.how.faster * 2 }, 'twice the tempo')), b('shift', 'Shift by half a beat', () => this.set({ shift: (this.how.shift + 0.5) % 1 }, 'shift by half a beat')));
    this.phones = b('phones', 'I wear headphones: play the chords', () => { const { hum } = app.record; hum.set({ phones: !hum.phones }); this.be('off', this.asks()); }, { hidden: !here || !canLean(app.project, here) });
    this.other = el('div', { className: 'other' }, this.phones, this.keep, b('memo', 'Choose a voice memo', () => this.choose()), b('tap', 'Tap a beat with two thumbs', () => this.tapping()));
    this.box = el('div', { className: 'record sketch' }, this.words, this.time, this.pads, this.big, this.next, this.fine, this.other); this.show();
    this.off ||= app.player.on(() => this.label()) || true; this.be('off', [words, this.asks()].filter(Boolean).join(' ')); if (listen) this.start(); else this.big.focus({ preventScroll: true });
  }
  get leans() { return Boolean(this.here && this.app.record.hum.phones && !this.phones.hidden); }
  asks() { return this.leans ? `Tap. After a count-in the chords of ${this.here.name} play softly: hum or beatbox to them.` : this.here ? 'Tap, then hum it or beatbox a beat. You hear it in the song, and can compare it with what is there.' : 'Tap, then hum, sing or beatbox. No tempo, no count-in: it finds them by itself.'; }
  /** the close event of the sheet before may come when this one is open already */
  show() { const { box, here } = this; this.sheet = dialog(here ? `A new tune for ${here.name}` : 'Hum it', box); this.sheet.classList.add('hum'); const closed = () => { if (this.box === box && this.shown) return; this.sheet.removeEventListener('close', closed); this.shut(box); }; this.sheet.addEventListener('close', closed); }
  get shown() { return Boolean(this.sheet?.open && this.box.isConnected); }
  be(phase, words) {
    this.phase = phase; if (!this.box) return; const { app, big, box, job } = this, tapping = Boolean(job?.hits) && phase === 'on', text = { off: 'Hum it', asking: 'One moment', on: 'Done', busy: 'Writing it down', failed: 'Try again' }[phase]; box.dataset.phase = phase; if (words !== undefined) this.words.textContent = words;
    big.hidden = phase === 'done'; big.disabled = phase === 'busy' || phase === 'asking'; big.replaceChildren(el('span', { innerHTML: icon(phase === 'on' ? 'stop' : 'record') }), text || ''); this.pads.hidden = !tapping; this.time.hidden = phase !== 'on'; this.next.hidden = this.fine.hidden = phase !== 'done'; this.other.hidden = /busy|done/.test(phase) || tapping; this.other.classList.remove('gone'); this.keep.hidden = phase !== 'failed' || !job?.raw; this.label();
    this.phones.setAttribute('aria-pressed', String(app.record.hum.phones)); this.phones.disabled = phase === 'on' || phase === 'asking';
    cancelAnimationFrame(this.raf); if (phase === 'on') this.look(); if (phase === 'done') { this.beat.hidden = this.heard.kind === 'drums'; this.styles.hidden = this.beat.hidden || !app.feed; [this.styles, this.beat, this.whole].find(x => !x.hidden).focus({ preventScroll: true }); } else if (!big.disabled) big.focus({ preventScroll: true });
  }
  label() { if (!this.play || this.phase !== 'done') return; this.play.textContent = this.app.player.playing ? 'Stop' : 'Play'; }
  /** once something was heard, a thumb beside "Done" must not throw it away */
  look() { const { job } = this, s = Math.max((performance.now() - job.since) / 1000, 0), text = clock(s); if (this.time.textContent !== text) this.time.textContent = text; if (job.ears || job.leans) { const l = Math.max(...this.mic.level()); this.big.style.setProperty('--level', Math.min(l * 1.6, 1)); if (l > 0.03 || s > 4) this.other.classList.add('gone'); } this.raf = requestAnimationFrame(() => this.look()); }
  press() { if (this.phase === 'on') return this.done(); if (this.phase === 'off') return this.start(); if (this.phase === 'failed') return { tap: () => this.tapping(), memo: () => this.choose() }[this.job?.way]?.() ?? (this.job?.way ? undefined : this.start()); }

  begin(way) {
    const { job } = this; if (job) { job.over = true; if (this.phase === 'asking') { Sketch.wished(); if (job.mine) this.mic.close(); } if (job.ears && this.phase === 'on') { job.ears.stop(); this.quiet(job); } if (job.leans && !job.sung) { this.rec.cancel(); this.quiet(job); } job.drop?.(); } if (this.app.player.playing) this.app.player.pause(); return this.job = { way, here: this.here };
  }
  quiet(job) { if (job.mine) this.mic.close(); }
  async start() {
    const { mic } = this, job = this.begin(''); job.mine = mic.state !== 'on'; this.be('asking', 'Waiting for the microphone');
    if (job.mine) { try { localStorage.setItem(WISH, JSON.stringify({ here: job.here })); } catch { /* the page forgets it, then */ } const open = await mic.open({ device: this.rec.opts.device, echo: false }); if (job.over) return; Sketch.wished(); if (!open) return this.be('failed', mic.words || 'The microphone did not open.'); }
    if (this.leans) return this.lean(job);
    try {
      const rate = mic.ctx.sampleRate, n = await hearing(mic.ctx), parts = []; if (job.over) return n.disconnect(); const draft = new Draft({ sketch: true, rate }); job.drop = () => draft.drop(); job.saved = () => draft.end(); let end, long = 0; const ended = new Promise(r => { end = r; });
      const give = d => { parts.push(d); draft.add(d); }, tape = taped(mic.track, rate, give); n.port.onmessage = ({ data }) => { if (data.end) return end(); const d = { frame: data.frame, wall: data.wall, mic: data.mic }; if (tape) tape.part(d); else give(d); long += d.mic[0].length; if (long > LONGEST * rate && this.job === job && this.phase === 'on') this.done(); };
      mic.src.connect(n, 0, 0); n.port.postMessage({ on: true }); job.ears = { parts, rate, stop: async () => { n.port.postMessage({ on: false }); await Promise.race([ended, wait(400)]); if (tape) tape.stop(); const lost = tape ? tape.tape.lost : straighten(parts, rate); job.ears.holes = lost.map(l => [l.frame, l.frame + l.n].map(f => (f - parts[0].frame) / rate)); n.port.postMessage({ gone: true }); n.disconnect(); } }; job.since = performance.now(); this.be('on', 'Listening. Hum the way you have it in your head.');
    } catch (e) { console.error(e); if (!job.over) { this.quiet(job); this.be('failed', 'The microphone is open, but nothing could be recorded.'); } }
  }
  /** with the chords of the place in the headphones: the recorder plays them, counts in and knows where each moment lies in the song */
  async lean(job) {
    const { app, rec } = this, { here } = job, { looping, mode, week } = app.state; job.leans = true; app.set({ mode: 'song', looping: false }); app.player.seek(here.t);
    let left = false; const back = () => { if (left || job.kept) return; left = true; if (app.state.week === week) app.set({ looping, mode }); }, end = words => { back(); if (job.over || job.sung) return; job.sung = true; this.quiet(job); this.fail(job, words); };
    const done = async ({ sound: { ch, rate, pre, holes } }) => { if (job.over) return; job.sung = true; this.quiet(job); this.be('busy', 'Finding the notes.'); await this.read(job, ch, rate, null, { pre, until: ch[0].length / rate }, holes); };
    await rec.start({ hum: { tune: true, beats: here.len, count: 1, click: false, heard: chordsOnly, done, none: () => end('Nothing came in. Is the right microphone chosen, and is it switched on?') } });
    if (job.over) { rec.cancel(); return back(); } if (rec.phase === 'idle') return end('It could not start. Try it once more.'); job.since = performance.now() + rec.count * rec.spb * 1000; this.be('on', `After the count-in, hum to the chords of ${here.name}.`);
  }
  tapping() { const job = this.begin('tap'); job.hits = []; job.since = performance.now(); this.be('on', 'Tap your beat with both thumbs, a few bars of it.'); }
  tap(drum, at, n) { const { job } = this; if (!job?.hits || this.phase !== 'on') return; job.hits.push({ at: at / 1000, drum, v: 0.8 }); navigator.vibrate?.(8); n.classList.remove('hit'); void n.offsetWidth; n.classList.add('hit'); }

  /** sound can only be allowed inside a click, and this is the last one before the sketch plays */
  allow() { const { player } = this.app; if (this.app.project) player.wake().catch(() => {}); else player.allow(); }
  async done() {
    if (this.phase !== 'on') return; const { job } = this; if (job.leans) { if (this.rec.phase === 'count') { this.begin(''); this.job = null; return this.be('off', this.asks()); } this.be('busy', 'Finding the notes.'); this.allow(); return this.rec.stop(); } this.be('busy', 'Finding the notes, the tempo and the key.'); if (job.hits) { this.allow(); return this.write(job, { kind: 'drums', notes: [], hits: job.hits }, null); } await job.ears.stop(); this.quiet(job); this.allow(); await this.read(job, joined(job.ears.parts), job.ears.rate, null, null, job.ears.holes);
  }
  async read(job, channels, rate, kept = null, along = null, holes = []) {
    const power = channels.map(x => x.reduce((s, v) => s + v * v, 0)); let x = channels[power.indexOf(Math.max(...power))], top = 0; for (const v of x || []) top = Math.max(top, Math.abs(v)); if (top < QUIET) return this.fail(job, kept ? 'There is nothing to hear in this file.' : 'Nothing came in. Is the right microphone chosen, and is it switched on?');
    if (!kept) x = x.map(v => v * Math.min(0.89 / top, 200)); job.cut = !along && x.length > (LONGEST + 1) * rate;
    job.sound = kept; job.raw = { x, rate }; if (!kept && !job.here) await this.stored(job);
    try { const heard = mend(await this.notes(along ? x : x.slice(0, LONGEST * rate), rate), holes); await this.write(job, { ...heard, ...along }, job.sound); } catch (e) { console.error(e); this.fail(job, 'That could not be read.'); }
  }
  async stored(job) { const { raw } = job; try { return job.sound ||= raw && await store([raw.x], raw.rate, { name: named('tune'), bits: 16 }); } catch (e) { console.error(e); return null; } }
  /** here when the worker cannot be loaded: a tune must not be lost because the connection is */
  notes(x, rate) { return toNotes({ left: x, right: null, rate }, { kind: 'auto' }).catch(() => listen(x, null, rate, 'auto')); }
  fail(job, words) { if (job.over) return; this.be('failed', words); if (!this.shown) this.app.say(words, job.raw ? { label: 'Keep the sound', run: () => this.asSound() } : null, 12000); }
  async write(job, heard, sound) {
    const { app } = this; if (job.over) return; this.how = { faster: 1, shift: 0, beat: undefined }; if (!sketch(heard, this.how)) return this.fail(job, heard.kind === 'drums' ? 'Those were too few hits for a beat.' : 'No tune was heard. Come closer to the microphone, or be a little louder.');
    await app.tools; await app.sounds.ready; if (job.over) return; if (job.here) return this.into(job, heard); this.heard = heard; this.sound = louder(sound); if (await this.born(job, this.make({ title: app.songs.free(named(heard.kind)) }))) { this.be('done', this.about()); this.fit(); this.hear(); }
  }
  /** a song of its own, and only when it is really stored, what was recorded goes from the disk */
  async born(job, p) {
    const { app } = this; await app.songs.start(p); if (job.sound) app.record.keep.fresh(job.sound.src); if (app.state.week !== p.week) { this.fail(job, 'The sketch could not be opened. It is in the menu of songs.'); return false; } app.whole({ quiet: true }); if (!app.upright()) app.shell.go('notes'); const { saved } = job; job.drop = null;
    for (let i = 0; i < 20 && /^(Saving|)$/.test(app.state.save || ''); i++) await wait(100); if (app.store.kept) saved?.(); this.unsaved = !app.store.kept; return true;
  }
  async into(job, heard) {
    const { app } = this, { here } = job; if (app.state.week !== here.week || app.readOnly) return this.fail(job, 'Another song is open now. Nothing was changed.'); const places = here.places || [here], l = everywhere(app.project, heard, places, app.sounds.put); if (!l) return this.fail(job, 'No tune was heard. Come closer to the microphone, or be a little louder.');
    const { loop, looping, mode } = app.state; if (mode === 'loop' || (looping && loop && (loop[0] > here.t + 1e-3 || loop[1] <= here.t + 1e-3))) app.set({ mode: 'song', looping: false }); job.kept = true;
    this.be('off'); if (this.shown) this.sheet.close(); this.job = null; if (app.takes.propose({ tool: 'record', title: `${heard.kind === 'drums' ? 'My beat' : 'My tune'} in ${here.name}`, versions: l })) app.do.song.to(here.t, true); else app.say('That is what plays there already'); job.saved?.();
  }
  /** no notes in it, but perhaps words or an idea */
  async asSound() { const { app, job } = this; if (!job?.raw || job.over || !await this.stored(job)) return app.say('The sound could not be kept: this browser has no room left'); const sound = louder(job.sound), p = alone(sound, { title: app.songs.free(named('sound')) }); await app.tools; if (!await this.born(job, p)) return; this.be('off'); if (this.shown) this.sheet.close(); this.job = null; app.say(`Kept as "${p.title}"`); }
  make(more) { this.now = sketch(this.heard, this.how); return compose(this.now, this.app.sounds, { sound: this.sound, beat: this.how.beat, ...more }); }
  about() { const { now, app } = this, n = (now.notes || now.hits).length; return `${now.bpm} BPM${now.key ? `, ${now.key}` : ''}, ${n} ${now.hits ? 'hits' : 'notes'}. ${this.unsaved ? 'It could not be saved: this browser has no room left. Save it to a file with Export.' : `It is kept as "${app.project.title}".`}${this.job?.cut ? ' Only the first three minutes were used.' : ''}`; }
  fit() { this.slower.disabled = !this.now.slower; this.quicker.disabled = !this.now.quicker; this.beat.textContent = this.how.beat === undefined ? 'With a beat' : 'Another beat'; }
  hear() { const { app } = this; app.set({ mode: 'song', loop: [0, app.length, app.project.sections[0].name], looping: true }); app.player.seek(0); app.player.play(0).catch(() => { this.words.textContent = `${this.about()} It could not be played just now.`; }); }
  set(how, label) { const { app } = this, was = this.how; this.how = { ...was, ...how }; const { week, title, src } = app.project, made = sketch(this.heard, this.how) && this.make({ week, title }); if (!made || !app.edit(label, () => ({ ...made, src }), { whole: true })) { this.how = was; this.now = sketch(this.heard, was); return false; } this.words.textContent = this.about(); this.fit(); this.hear(); return true; }
  another() { const { beat } = this.how; this.set({ beat: beat === undefined ? 0 : (beat + 1) % beatsFor(this.app.project) }, 'a beat'); }
  async song() { const { app } = this; if (!app.edit('chords, bass and drums', filled)) return; this.sheet.close(); if (!await app.ghost?.next?.whole()) app.arranger?.open([0, app.length]); }

  choose() { this.pick(([f]) => this.memo(f), false); }
  async memo(file) {
    const job = this.begin('memo'); this.allow(); this.be('busy', `Reading "${file.name}"`); let sound, kept; try { kept = await take(file); sound = await decode(await file.arrayBuffer(), 44100); } catch (e) { if (!e.plain) console.error(e); return this.fail(job, e.plain ? e.message : `"${file.name}" could not be read.`); } if (!job.over) await this.read(job, channelsOf(sound), sound.sampleRate, kept);
  }
  async recover(id, about) { const parts = (await Draft.parts(id)).filter(p => p.mic); if (/on|asking|busy/.test(this.phase)) return; if (this.shown) this.sheet.close(); this.open(); if (!this.shown) return; this.here = null; const job = this.begin(''); job.saved = () => Draft.erase(id); this.be('busy', 'Finding the notes, the tempo and the key.'); this.allow(); await this.read(job, joined(parts), about.micRate || about.rate); }

  /** closed while it listens or writes: what was hummed still counts, and opens when it is written down */
  shut(box) { if (box !== this.box) return; cancelAnimationFrame(this.raf); const { job, phase } = this; if (phase === 'busy' || !job) return; if (phase === 'on' && !(job.leans && this.rec.phase === 'count') && (job.ears || job.leans || job.hits?.length)) return this.done(); this.begin(''); this.job = null; this.phase = 'off'; }
}
const joined = parts => { if (!parts.length) return []; const n = Math.max(...parts.map(p => p.mic.length)), from = parts[0].frame, last = parts.at(-1), size = last.frame + last.mic[0].length - from, all = Array.from({ length: n }, () => new Float32Array(size)); for (const p of parts) all.forEach((x, i) => x.set(p.mic[i] || p.mic[0], p.frame - from)); return all; };
const louder = sound => sound && { ...sound, amp: levelled(sound.wave.loud) * (sound.gain || 1) };
