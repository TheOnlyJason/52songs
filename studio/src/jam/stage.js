// The stage: the window a jam happens in. Takes keys, touches and MIDI, runs the band's clock, shows who plays, who looks up and what everybody did.
import { icon, esc } from '../ui.js';
import { Jam } from './jam.js';
import { keyName } from './ear.js';
import { figure, PLAYERS } from './figures.js';
import { YOURS } from './kit.js';
import { ORDERS } from './leader.js';
import { Voice } from './voice.js';
import { Best } from './best.js';
import { chapterOf } from './keep.js';

const TICK = 25, AHEAD = 0.16, AHEAD_HIDDEN = 1.7, PAST = 7, SOON = 0.35;
/** the computer's keys as two rows of a piano, as in FL Studio: Z and Q are a C */
const LOW = ['KeyZ', 'KeyS', 'KeyX', 'KeyD', 'KeyC', 'KeyV', 'KeyG', 'KeyB', 'KeyH', 'KeyN', 'KeyJ', 'KeyM', 'Comma', 'KeyL', 'Period', 'Semicolon', 'Slash'], HIGH = ['KeyQ', 'Digit2', 'KeyW', 'Digit3', 'KeyE', 'KeyR', 'Digit5', 'KeyT', 'Digit6', 'KeyY', 'Digit7', 'KeyU', 'KeyI', 'Digit9', 'KeyO', 'Digit0', 'KeyP'];
export const KEYS = new Map([...LOW.map((c, i) => [c, i]), ...HIGH.map((c, i) => [c, i + 12])]);
const letterOf = c => ({ Comma: ',', Period: '.', Semicolon: ';', Slash: '/' })[c] || c.replace(/^(Key|Digit)/, ''), BLACK = new Set([1, 3, 6, 8, 10]), black = n => BLACK.has(n % 12), color = Object.fromEntries(PLAYERS.map(([id, , c]) => [id, c]));
/** what can be asked for: [what, the computer's key, how that key is called] */
const STEER = [['down', 'ArrowDown', '\u2193'], ['build', 'ArrowUp', '\u2191'], ['drop', 'Enter', 'Enter'], ['drums', 'ArrowLeft', '\u2190'], ['all', 'ArrowRight', '\u2192'], ['solo', 'KeyA', 'A'], ['nod', 'Space', 'Space']], ASK = new Map(STEER.map(([w, c]) => [c, w]));
const GROOVE = ['Quiet hi-hat', 'Soft beat', 'Easy groove', 'Full groove', 'Opening up', 'Wide open', 'All out'];

export class Stage {
  constructor(host, { stand, shut, make, seed = Date.now() % 1e6 }) {
    Object.assign(this, { host, stand, shut, seed, jam: null, octave: 48, down: new Map(), touches: new Map(), lines: [], over: false });
    host.innerHTML = `<div class="jam"><div class="jam-top"><h2>Live Jam</h2><p class="jam-now" role="status"></p><span class="jam-lcd"><b data-is="bpm">&ndash;</b><small>BPM</small><b data-is="key">&ndash;</b></span><button type="button" class="ic" data-do="shut" aria-label="Leave the jam" title="Leave the jam">${icon('close')}</button></div><div class="jam-band"></div><div class="jam-view"><canvas aria-hidden="true"></canvas></div><div class="jam-steer" role="group" aria-label="Tell the band">${STEER.map(([w, , k]) => `<button type="button" data-ask="${w}"${w === "nod" ? ' title="That was good, stay here"' : ""}>${w === "nod" ? "Nice" : ORDERS[w].name}<kbd>${k}</kbd></button>`).join("")}</div>
      <div class="jam-hand"><label class="field">Your sound <select>${Object.entries(YOURS).map(([id, s]) => `<option value="${id}">${esc(s.name)}</option>`).join('')}</select></label><span class="jam-octave"><button type="button" class="ic" data-do="lower" aria-label="Keys an octave lower" title="Keys an octave lower">${icon('minus')}</button><span>Octave</span><button type="button" class="ic" data-do="higher" aria-label="Keys an octave higher" title="Keys an octave higher">${icon('plus')}</button></span><button type="button" data-do="midi" hidden>MIDI keyboard</button><button type="button" data-do="voice" aria-pressed="false" hidden>Listen to my voice</button><span class="gap"></span><button type="button" data-do="best" hidden>Best moments</button><button type="button" data-do="stop">Stop the band</button></div><div class="jam-keys" role="group" aria-label="Keys to play"></div><div class="jam-best" hidden></div></div>`;
    const $ = s => host.querySelector(s); this.$ = $; this.now = $('.jam-now'); this.canvas = $('canvas'); this.keys = $('.jam-keys'); this.who = Object.fromEntries(PLAYERS.map(([id, name, c]) => { const el = figure(id, name, c); $('.jam-band').append(el); return [id, { el, svg: el.querySelector('.body'), text: el.querySelector('small'), hit: 0 }]; }));
    host.addEventListener('click', e => { const b = e.target.closest('[data-do], [data-ask]'); if (!b) return; if (b.dataset.ask) this.ask(b.dataset.ask); else this.do(b.dataset.do); if (e.detail) b.blur(); }); $('select').onchange = e => { stand.releaseAll(); stand.sound = e.target.value; this.sounds?.push([this.jam ? this.time() : 0, stand.sound]); e.target.blur(); }; $('select').value = stand.sound; stand.changed = state => { if (this.over || !this.jam) return; if (state === 'running') this.tell(this.playing ? 'The sound is back' : 'Play something that goes round. The band listens.'); else { this.letGo(); this.tell('The sound was interrupted. Press a key to go on'); } };
    this.taps = { keydown: e => this.key(e, true), keyup: e => this.key(e, false) }; for (const k in this.taps) window.addEventListener(k, this.taps[k], true); this.blur = () => this.letGo(); window.addEventListener('blur', this.blur); this.seen = () => { this.letGo(); this.tick(); }; document.addEventListener('visibilitychange', this.seen);
    host.addEventListener('cancel', e => { e.preventDefault(); this.escape(); }); this.fit = () => { this.layKeys(); this.size = null; }; window.addEventListener('resize', this.fit); this.layKeys(); this.pointers(); this.keys.tabIndex = -1; this.keys.focus({ preventScroll: true });
    this.voice = new Voice({ onOrder: (w, words) => { if (w !== 'stop' || this.playing) this.ask(w, words); }, onChange: (s, why) => this.heardYou(s, why) }); this.$('[data-do=voice]').hidden = !Voice.here;
    this.best = new Best(this.$('.jam-best'), { stand, make, tell: x => this.tell(x), back: () => this.keys.focus({ preventScroll: true }) });
    this.midi(); this.begin();
  }
  get playing() { return Boolean(this.jam?.on.drums); }
  get ending() { const b = this.jam?.boss; return Boolean(b && (b.mode.kind === 'end' || b.queue.some(q => q.kind === 'stop'))); }
  tell(text) { if (this.now.textContent !== text) this.now.textContent = text; }
  async begin() {
    const { stand } = this; this.tell('Loading the instruments'); const waking = stand.wake(x => { if (!this.over) this.tell(`Loading the instruments, ${Math.round(x * 100)} %`); }), wakes = stand.wakes; try { await waking; } catch (e) { console.error(e); this.tell('There is no sound here. Is the connection working, and does this device have a loudspeaker?'); return; }
    if (this.over) { stand.rest(wakes); return; } this.fresh(); this.timer = setInterval(() => this.tick(), TICK); const draw = () => { if (this.over) return; this.paint(); this.frame = requestAnimationFrame(draw); }; draw();
  }
  /** a new jam: nobody knows anything yet */
  fresh() { const kept = this.keep(); this.jam = new Jam({ seed: this.seed++ }); this.jam.onChapter = () => this.keep(); this.sounds = [[-1, this.stand.sound]]; this.zero = this.stand.now(); this.lines = []; this.heardNone = true; this.tell('Play something that goes round. The band listens.'); this.$('[data-do=best]').hidden = !this.best.any; return kept; }
  /** what was played until now is remembered */
  keep() { const j = this.jam; if (!j || j.kept === j.clock) return false; const c = chapterOf(j, this.sounds); if (!c || !this.best.add(c)) return false; j.kept = j.clock; return true; }
  time() { return this.stand.now() - this.zero; }

  // ---- what the person does
  play(n, v, t) { if (!this.jam) return; if (this.best.on) this.best.quiet(); if (!this.best.host.hidden) this.best.hide(); if (this.stand.silent) this.stand.resume().catch(() => {}); if (this.down.has(n)) { this.down.set(n, this.down.get(n) + 1); return; } this.down.set(n, 1); this.stand.press(n, v); this.jam.down(t ?? this.time(), n, v); this.mark(n, true); if (this.heardNone) { this.heardNone = false; this.tell('Listening for your beat'); } }
  release(n, t) { const k = this.down.get(n); if (!k) return; if (k > 1) { this.down.set(n, k - 1); return; } this.down.delete(n); this.stand.release(n); this.jam?.up(t ?? this.time(), n); this.mark(n, false); }
  letGo() { for (const n of [...this.down.keys()]) { this.down.set(n, 1); this.release(n); } this.touches.clear(); this.pressed = new Map(); }
  key(e, on) {
    const step = KEYS.get(e.code), menu = e.target.closest?.('select'); this.pressed ||= new Map(); if (e.key === 'Meta') this.letGo(); if (!on && this.pressed.has(e.code)) { e.preventDefault(); e.stopPropagation(); const n = this.pressed.get(e.code); this.pressed.delete(e.code); this.release(n); return; } if (menu && step === undefined) return; const want = ASK.get(e.code); if (want && on && !e.ctrlKey && !e.metaKey && !e.altKey && !((e.code === 'Enter' || e.code === 'Space') && e.target.closest?.('button'))) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) this.ask(want); return; } if (step === undefined || e.ctrlKey || e.metaKey || e.altKey) { if (on && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) this.escape(); } else if (e.key !== 'Tab' && e.key !== 'Enter' && e.key !== ' ' && !e.key.startsWith('Arrow')) e.stopPropagation(); return; }
    e.preventDefault(); e.stopPropagation(); if (!on || e.repeat || this.pressed.has(e.code)) return; const n = this.octave + step; this.pressed.set(e.code, n); this.play(n, e.shiftKey ? 1.05 : 0.75, this.stand.session && this.stand.at(e) - this.zero);
  }
  pointers() {
    const under = e => { const k = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-n]'); if (!k) return null; const r = k.getBoundingClientRect(); return [+k.dataset.n, 0.45 + 0.6 * Math.min(Math.max((e.clientY - r.top) / r.height, 0), 1)]; }, k = this.keys;
    k.addEventListener('pointerdown', e => { const u = under(e); if (!u) return; e.preventDefault(); try { k.setPointerCapture(e.pointerId); } catch { /* fine */ } this.touches.set(e.pointerId, u[0]); this.play(...u, this.stand.session && this.stand.at(e) - this.zero); });
    k.addEventListener('pointermove', e => { if (!this.touches.has(e.pointerId)) return; const u = under(e), was = this.touches.get(e.pointerId); if (!u || u[0] === was) return; this.release(was); this.touches.set(e.pointerId, u[0]); this.play(...u); });
    for (const ev of ['pointerup', 'pointercancel']) k.addEventListener(ev, e => { const n = this.touches.get(e.pointerId); if (n === undefined) return; this.touches.delete(e.pointerId); this.release(n); }); k.addEventListener('contextmenu', e => e.preventDefault());
  }
  /** a MIDI keyboard, wherever the browser lets this page ask for one (not inside claude.ai) */
  midi() {
    const rule = document.permissionsPolicy || document.featurePolicy; if (!navigator.requestMIDIAccess || (rule && !rule.allowsFeature('midi'))) return; this.$('[data-do=midi]').hidden = false;
  }
  async useMidi() {
    try { const m = this.access ||= await navigator.requestMIDIAccess(); const take = () => { let n = 0; for (const i of m.inputs.values()) { n++; i.onmidimessage = e => this.message(e); } this.tell(n ? 'Your MIDI keyboard is connected. Play' : 'No MIDI keyboard found. Plug it in and try again'); }; m.onstatechange = take; take(); } catch { this.tell('This page may not read MIDI keyboards here. The keys below and on your computer work'); }
  }
  message(e) { if (!this.jam || this.over) return; const [s, a, b] = e.data, t = this.stand.at(e) - this.zero; if ((s & 240) === 144 && b) this.play(a, 0.2 + 0.85 * b / 127, t); else if ((s & 240) === 128 || (s & 240) === 144) this.release(a, t); else if ((s & 240) === 176 && a === 64) { if (b > 63 && !this.pedal) this.ask('nod'); this.pedal = b > 63; } }
  /** Escape: a last note; again: silence at once; again: out */
  escape() { if (!this.best.host.hidden) { this.best.hide(); return; } this.do(!this.playing ? 'shut' : this.ending ? 'hush' : 'stop'); }
  /** tell the band something: by button, key, pedal or voice. They look up, and it happens on the next bar */
  ask(what, words) {
    const j = this.jam; if (!j) return; const at = j.ask(what), said = words ? `\u201c${String(words).trim().slice(-40)}\u201d: ` : ''; if (at === null) { this.tell('There is no band yet. Play something that goes round'); return; }
    if (what === 'nod') { this.flash = performance.now(); if (j.boss.mode.kind === 'end') { this.tell(`${said}The moment is marked`); return; } this.tell(`${said}They stay here, and the moment is marked`); return; } this.tell(`${said}${{ down: 'Breaking it down', build: 'Building up', drop: 'Dropping it', drums: 'Only the drums', all: 'Everybody in', solo: 'The lead takes a solo', stop: 'Last note coming' }[what]}`);
  }
  heardYou(state, why) { const b = this.$('[data-do=voice]'); b.setAttribute('aria-pressed', String(state === 'on')); b.textContent = state === 'on' ? 'Hearing your voice' : 'Listen to my voice'; if (this.over) return; if (state === 'on') this.tell('Say \u201cbreak it down\u201d, \u201cbuild\u201d, \u201cdrop it\u201d, \u201cjust drums\u201d, \u201ceverybody\u201d, \u201ctake a solo\u201d or \u201cnice\u201d'); else if (why) this.tell({ refused: 'This page may not hear you here. The buttons and keys do the same', deaf: 'No microphone was found. The buttons and keys do the same', lost: 'The voice recognition does not answer. The buttons and keys do the same' }[why]); }
  do(what) {
    if (what === 'best') { if (!this.playing) this.best.show(); return; } if (what === 'voice') { if (this.voice.wanted) this.voice.stop(); else this.voice.start(); return; } if (what === 'stop' && this.playing && !this.ending) { this.ask('stop'); return; }
    if (what === 'shut') return this.shut(); if (what === 'midi') return this.useMidi(); if (what === 'lower' || what === 'higher') { this.letGo(); this.octave = Math.min(Math.max(this.octave + (what === 'lower' ? -12 : 12), 24), 72); return this.layKeys(); }
    if ((what === 'stop' || what === 'hush') && this.jam) { const played = this.playing; this.letGo(); this.stand.hush(0.25); const kept = this.fresh(); if (played) this.tell(kept ? 'The band has stopped. Your best moments are kept' : 'The band has stopped. Play, and they come in again.'); }
  }

  // ---- the band
  tick() {
    const s = this.stand, j = this.jam; if (!j || !s.session || this.over) return; const now = this.time(); if (this.$('[data-do=best]').hidden !== (this.playing || !this.best.any)) this.$('[data-do=best]').hidden = this.playing || !this.best.any; if (this.best.on) return; for (const e of j.plan(now + (document.hidden ? AHEAD_HIDDEN : AHEAD) + s.lead, now)) { s.play({ ...e, t: e.t + this.zero, p: j.clock.p }); this.lines.push(e); } if (this.lines.length > 1500) this.lines.splice(0, 500);
    for (const e of j.events.splice(0)) this.news(e);
  }
  news(e) {
    const j = this.jam; if (e.kind === 'move' && e.by === 'band') this.tell({ trade: 'The lead answers what you played. Then it is your turn', build: 'The band builds up. Go with them', break: 'A short stop, all together', chord: 'A new chord under your riff' }[e.move] || ''); else if (e.kind === 'yours') this.tell('Your turn'); else if (e.kind === 'back') this.tell('Together again'); else if (e.kind === 'land') this.tell('There it is. All together'); else if (e.kind === 'end') { const kept = this.fresh(); this.tell(kept ? 'That was it. Your best moments are kept' : 'That was it. Play, and they come in again.'); if (kept) this.best.show(); } else if (e.kind === 'found') this.tell(`The drummer has found you: ${Math.round(e.bpm)} beats a minute`); else if (e.kind === 'moved') this.tell(`The drummer goes with you: ${Math.round(e.bpm)} beats a minute`); else if (e.kind === 'in') this.tell(e.who === 'bass' ? `The bass is in: ${keyName(j.key)}` : e.who === 'keys' ? 'The keys fill what you leave free' : 'The lead is in');
    else if (e.kind === 'accident') this.tell('You played that note twice, so the band plays it too'); else if (e.kind === 'turned') this.tell('You have gone somewhere else. Bass and keys listen for the new key'); else if (e.kind === 'key') this.tell(`Now in ${keyName(j.key)}`); else if (e.kind === 'over') { this.stand.releaseAll(); const kept = this.fresh(); this.tell(kept ? 'You stopped, so the band did. Your best moments are kept' : 'You stopped, so the band did. Play, and they come in again.'); }
  }

  // ---- what is seen
  layKeys() {
    const w = this.keys.clientWidth || innerWidth, coarse = matchMedia('(pointer: coarse)').matches, whites = Math.max(8, Math.min(Math.floor(w / (coarse ? 46 : 44)), 22)); this.keys.replaceChildren(); let n = this.octave, i = 0; const codes = new Map([...KEYS].map(([c, k]) => [this.octave + k, letterOf(c)])); this.lit = new Map();
    while (i < whites) { const b = document.createElement('div'), dark = black(n); b.dataset.n = n; b.className = dark ? 'dark' : 'white'; if (dark) b.style.left = `${i / whites * 100}%`; else { b.style.left = `${i / whites * 100}%`; i++; } b.style.width = `${(dark ? 0.62 : 1) / whites * 100}%`; if (!coarse) { const l = document.createElement('span'); l.textContent = codes.get(n) || ''; b.append(l); } if (n % 12 === 0) { const c = document.createElement('i'); c.textContent = `C${n / 12 - 1}`; b.append(c); } this.keys.append(b); this.lit.set(n, b); if (this.down.has(n)) b.classList.add('on'); n++; }
  }
  mark(n, on) { this.lit.get(n)?.classList.toggle('on', on); }
  /** what a player is doing, in two or three words */
  doing(id, looking) {
    const j = this.jam, p = j.pulse; if (j.boss.mode.kind === 'end') return 'Last note'; if (looking) return looking.what === 'in' ? 'About to come in' : looking.text || 'Watch'; if (id === 'drums') return j.on.drums ? j.boss.mode.kind === 'build' ? 'Building up' : !j.plays('drums') ? 'Resting' : GROOVE[j.degree] : this.heardNone ? 'Ready' : p.hits.length < 5 ? 'Listening' : 'Looking for your beat'; const m = j.boss.mode; if (j.lost && j.on[id]) return 'Listening for the key'; if (m.kind === 'trade' && id === 'lead') return m.turn?.who === 'you' ? 'Listening to you' : 'Answering you'; if (m.kind === 'solo' && id === 'lead') return 'Solo'; if (j.on[id] && !j.plays(id)) return j.lost ? 'Listening for the key' : 'Resting'; if (j.on[id]) return id === 'bass' ? j.state.chord ? `On ${j.state.chord}` : 'Playing' : id === 'keys' ? j.heat.value < -0.35 ? 'Filling the space' : 'Between your notes' : 'Playing';
    return id === 'bass' ? j.on.drums ? 'Listening for the key' : 'Waiting' : 'Waiting';
  }
  paint() {
    const j = this.jam; if (!j) return; const t = this.time(), heard = t - this.stand.latency, st = j.state, set = (k, v) => { const el = this.$(`[data-is=${k}]`); if (el.textContent !== v) el.textContent = v; }; set('bpm', st.bpm ? String(Math.round(st.bpm)) : '\u2013'); set('key', st.key || '\u2013');
    const beat = j.clock ? j.beatOf(heard) : 0, looks = j.looks.filter(l => l.from <= beat && l.at > beat); for (const [id] of PLAYERS) { const w = this.who[id], look = looks.find(l => l.who === id || l.who === 'all'), on = j.plays(id), text = this.doing(id, look); if (w.text.textContent !== text) w.text.textContent = text; w.el.classList.toggle('up', Boolean(look)); w.el.classList.toggle('in', on); }
    for (let i = this.lines.length - 1; i >= 0 && this.lines[i].t > heard - 0.3; i--) { const l = this.lines[i]; if (l.t <= heard && l.t > (this.last || 0)) this.who[l.who].hit = Math.max(this.who[l.who].hit, Math.min(l.v, 1)); } this.last = heard;
    for (const id in this.who) { const w = this.who[id], sway = this.flash && performance.now() - this.flash < 700 ? 5 * Math.sin((performance.now() - this.flash) / 700 * Math.PI) : j.on[id] ? Math.max(0, Math.cos((beat % 1) * 2 * Math.PI)) * 2.2 : 0; w.hit *= 0.86; w.svg.style.transform = `translateY(${(sway - w.hit * 2).toFixed(2)}px)`; w.el.style.setProperty('--hit', w.hit.toFixed(2)); }
    this.roll(heard);
  }
  /** the last seconds: the person on top, the band below, on one time axis */
  roll(t) {
    const c = this.canvas, r = c.parentNode, W = r.clientWidth, H = r.clientHeight, d = Math.min(devicePixelRatio || 1, 2), g = c.getContext('2d'); if (!W || H < 30) return; if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    const j = this.jam, left = 58, now = W - 36, px = (now - left) / PAST, x = s => now + (s - t) * px, lanes = [['you', 0.4], ['lead', 0.13], ['keys', 0.17], ['bass', 0.13], ['drums', 0.17]], y = {}; let at = 0; g.font = '500 13px Barlow, sans-serif'; g.textBaseline = 'middle';
    for (const [id, h] of lanes) { y[id] = [at * H + 1, h * H - 2]; g.fillStyle = id === 'you' ? '#2f3a42' : '#29333a'; g.fillRect(0, y[id][0], W, y[id][1]); at += h; }
    if (j.clock) for (const [b, s] of j.clock.laid) { if (b % 1 || s < t - PAST || s > t + SOON) continue; const one = (((b - j.one) % j.bar) + j.bar) % j.bar === 0; g.fillStyle = one ? '#5d6e79' : '#3d4a53'; g.fillRect(Math.round(x(s)), 0, 1, H); }
    const bars = (id, list, lo, hi, end) => { const [top, h] = y[id], size = Math.max(3, Math.min(7, h / (hi - lo + 1))); g.fillStyle = id === 'you' ? '#f2b134' : color[id]; for (const m of list) { if (m.t < t - PAST - 3 || m.t > t + SOON) continue; const a = Math.max(x(m.t), left), z = Math.max(Math.min(x(end(m)), W), a + 3); if (z <= left) continue; g.globalAlpha = m.t > t ? 0.35 : 0.45 + 0.5 * Math.min(m.v, 1); g.fillRect(a, top + h - 3 - (m.n - lo) / Math.max(hi - lo, 1) * (h - size - 5) - size, z - a, size); } g.globalAlpha = 1; };
    const mine = j.notes.slice(-160), ns = mine.map(m => m.n), lo = Math.min(...ns, 48), hi = Math.max(...ns, 72); bars('you', mine, lo, hi, m => m.end ?? Math.min(t, m.t + 8)); const recent = this.lines.slice(-400); for (const [id, a, z] of [['lead', 55, 88], ['keys', 50, 86], ['bass', 26, 46]]) bars(id, recent.filter(m => m.who === id), a, z, m => m.t + m.d);
    if (j.clock) for (const m of j.marks) { if (m.t < t - PAST || m.t > t) continue; g.fillStyle = '#f59d4c'; g.beginPath(); g.moveTo(x(m.t) - 6, 0); g.lineTo(x(m.t) + 6, 0); g.lineTo(x(m.t), 9); g.fill(); }   // moments that are kept
    { const [top, h] = y.drums, rows = { kick: 0.82, floor: 0.7, tom: 0.62, snare: 0.5, rim: 0.5, hat: 0.2, open: 0.2, ride: 0.2, crashride: 0.16, crash: 0.1 }; g.fillStyle = color.drums; for (const m of recent) { if (m.who !== 'drums' || m.t < t - PAST || m.t > t + SOON) continue; const s = 2 + 3 * Math.min(m.v, 1); g.globalAlpha = m.t > t ? 0.35 : 0.5 + 0.5 * Math.min(m.v, 1); g.fillRect(x(m.t) - 1, top + rows[m.x] * h - s / 2, 4, s + 1); } g.globalAlpha = 1; }
    for (const [id] of lanes) { const [top, h] = y[id]; g.fillStyle = id === 'you' ? '#2f3a42' : '#29333a'; g.fillRect(0, top, left - 6, h); g.fillStyle = '#b1bec6'; g.fillText({ you: 'You', lead: 'Lead', keys: 'Keys', bass: 'Bass', drums: 'Drums' }[id], 8, top + h / 2); } g.fillStyle = '#f59d4c'; g.fillRect(now, 0, 2, H);
  }
  closed() { this.keep(); this.best.quiet(); this.best.making?.abort(); this.over = true; this.voice.stop(); clearInterval(this.timer); cancelAnimationFrame(this.frame); this.letGo(); for (const k in this.taps) window.removeEventListener(k, this.taps[k], true); window.removeEventListener('blur', this.blur); window.removeEventListener('resize', this.fit); document.removeEventListener('visibilitychange', this.seen); if (this.access) { this.access.onstatechange = null; for (const i of this.access.inputs.values()) i.onmidimessage = null; } this.stand.changed = null; const { wakes } = this.stand; if (this.stand.session) this.stand.hush(0.2).then(() => this.stand.rest(wakes), () => {}); else this.stand.rest(wakes); }
}
