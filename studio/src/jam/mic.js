import { Hearing } from './hearing.js';
import { phoneCall } from '../record/headset.js';
export const WHY = { NotAllowedError: 'refused', SecurityError: 'refused', NotFoundError: 'none', OverconstrainedError: 'none', NotReadableError: 'busy', AbortError: 'busy' };
const OVER = [0, 12, 19, 24, 28, 31, 34, 36];
/**
 * Is this the band, heard back through the loudspeaker? m: {t, n, one: a single clear pitch}, no louder than the loudspeaker is here; band: notes {t, d, n, who} by the time they leave the speaker.
 * One clear pitch that is neither a note of the band nor an overtone of one can only be the person.
 */
export const echo = (m, band, over = OVER) => !m.one || band.some(e => e.who !== 'drums' && m.t > e.t - 0.06 && m.t < e.t + e.d + 0.35 && over.includes(m.n - e.n));
/**
 * How loudly the loudspeaker reaches the microphone, in dB. What the microphone hears within a second is the band and perhaps the person,
 * never less than the band: so every second gives an upper limit, and the lowest limit is close to the truth.
 */
export class Leak {
  constructor() { this.gain = null; this.out = []; this.mic = -90; this.from = null; }
  add(t, mic, out) { this.from ??= t; this.out.push([t, out]); while (this.out[0][0] < t - 1.4) this.out.shift(); this.mic = Math.max(this.mic, mic); if (t - this.from < 1) return; this.close(); this.from = t; }
  close() { const end = this.out.at(-1)[0], out = this.out.reduce((m, [t, l]) => t >= this.from && t < end - 0.2 ? Math.max(m, l) : m, -90), g = this.mic - out; if (out > -45 && (this.gain === null || g < this.gain)) this.gain = g; else if (this.gain !== null) this.gain += 0.1; this.mic = -90; }   // creeps up again: somebody may turn the volume up
  loud(secs) { const end = this.out.at(-1)?.[0] ?? 0; return this.out.reduce((m, [t, l]) => t > end - secs ? Math.max(m, l) : m, -90); }
  covers(l, spare = 4) { const out = this.loud(0.45); return this.gain === null ? out > -45 : l < out + this.gain + spare; }
  /** notes that are exactly the band's, at the band's times, too loud for what was known: the volume was turned up. Too high a guess comes down again within a second */
  louder(l) { this.gain = Math.max(this.gain ?? -90, l - this.loud(0.45)); }
}
/**
 * How far the sound context's clock is behind the stand's. It moves in steps and messages come late on a busy page, both only make the distance look greater: the least one is true.
 * Only of the last third of a second, for when the device drops sound that clock falls behind for good
 */
export class Apart {
  constructor() { this.seen = []; }
  add(t, far) { this.seen = this.seen.filter(s => t - s[0] < 0.3); this.seen.push([t, far]); return Math.min(...this.seen.map(s => s[1])); }
}
const TAPS = [0.15, 0.4, 0.65, 0.9];
export class Mic {
  static get here() { return Boolean(window.isSecureContext && navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode); }
  constructor({ stand, onDown, onUp, onChange, band }) { Object.assign(this, { stand, onDown, onUp, onChange, band }); this.on = false; this.phones = false; this.apart = new Apart(); this.wave = new Float32Array(1024); }
  /** allowing it the first time may load the page again, so this has to come from a click and before anything worth keeping */
  async start() {
    if (this.on || this.turn) return; const turn = this.turn = {}; let s; const want = device => navigator.mediaDevices.getUserMedia({ audio: { ...(device ? { deviceId: { exact: device } } : {}), echoCancellation: !this.phones, noiseSuppression: false, autoGainControl: false, channelCount: 1, latency: 0 } }); this.other = false; try { s = await want(); const own = await this.better(s.getAudioTracks()[0]); if (own) { s.getTracks().forEach(t => t.stop()); s = await want(own); this.other = true; } } catch (e) { if (this.turn !== turn) return; this.turn = null; this.onChange('off', WHY[e?.name] || 'none'); return; }
    if (this.over || this.turn !== turn) { s.getTracks().forEach(t => t.stop()); return; } this.stream = s; if (navigator.audioSession) navigator.audioSession.type = 'play-and-record';
    try {
      let ctx = this.stand.ctx, from; try { from = ctx.createMediaStreamSource(s); } catch { ctx = this.own = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); from = ctx.createMediaStreamSource(s); }   // Firefox refuses a microphone whose rate differs from the context's
      if (!ctx.jamMic) { await ctx.audioWorklet.addModule(new URL('./mic-worklet.js', import.meta.url)); ctx.jamMic = true; } if (this.turn !== turn) return; const track = s.getAudioTracks()[0], late = track.getSettings?.().latency, delay = this.measured ?? (late > 0 && late < 0.3 ? late : 0.02); this.delay = delay; this.leak = new Leak(); this.room = null;
      this.passed = new Set(); this.level = -90; const h = new Hearing(ctx.sampleRate, { down: (t, n, v, now, l, one) => this.heard(t, n, v, l, one), up: (t, n) => { if (this.passed.delete(n)) this.onUp(t, n); } }), node = this.node = new AudioWorkletNode(ctx, 'jam-mic', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' });
      node.port.onmessage = ({ data }) => { const now = this.stand.now(); this.shift = this.apart.add(now, now - ctx.currentTime); h.push(data.x, (data.end - data.x.length) / ctx.sampleRate + this.shift - this.delay); this.level = h.level; this.listen(h); };
      from.connect(node); this.from = from; track.onended = () => this.stop('lost'); this.on = true; if (!this.phones && !this.band(-1).some(e => e.t > this.stand.now() - 1)) this.tap(); this.onChange('on');
    } catch (e) { if (this.turn !== turn) return; console.error(e); this.stop('none'); }
  }
  /** wireless headphones sound like a telephone while their microphone is on: then the one of the computer listens */
  async better(track) { const l = await navigator.mediaDevices.enumerateDevices().catch(() => []), settings = track.getSettings?.() || {}; return phoneCall({ label: track.label, settings, device: settings.deviceId, devices: l.filter(d => d.kind === 'audioinput').map(d => ({ id: d.deviceId, name: d.label, group: d.groupId })) })?.own?.id; }
  tap() { const t = this.stand.now() + this.stand.lead; this.room = { t, levels: [] }; for (const x of TAPS) this.stand.play({ who: 'drums', t: t + x, n: 60, v: 0.8, d: 0.1, x: 'rim' }); }
  listen(h) {
    const { meter } = this.stand; meter.getFloatTimeDomainData(this.wave); const out = 10 * Math.log10(this.wave.reduce((a, y) => a + y * y, 0) / 1024 + 1e-9); this.leak.add(h.t, h.level, out); const r = this.room; if (!r) return; r.levels.push([h.t, h.level]); if (h.t < r.t + TAPS.at(-1) + 0.4) return;
    this.room = null; const late = TAPS.map(x => { const at = r.t + x, before = Math.max(...r.levels.filter(([t]) => t < at && t > at - 0.05).map(l => l[1]), -90); return r.levels.find(([t, l]) => t > at + 0.004 && t < at + 0.24 && l > before + 12)?.[0] - at; }).filter(x => x > 0).sort((a, b) => a - b); if (late.length >= 3 && late.at(-1) - late[0] < 0.04) this.measured = this.delay = Math.max(0, Math.min(0.2, this.delay + late[late.length >> 1] - this.stand.latency - 0.01));
  }
  heard(t, n, v, l, one) {
    if (this.room) return; if (!this.phones && this.leak.covers(l)) { const m = { t, n, one }, band = this.band(t - 4); if (echo(m, band, [0, 12]) || (this.leak.covers(l, 1) && echo(m, band))) return; }   // a high overtone never carries the whole loudness of the band
    if (!this.phones) { const same = this.band(t - 2).some(e => e.who !== 'drums' && e.n === n && Math.abs(e.t - t) < 0.05); this.suspect = [...(this.suspect || []), same].slice(-4); if (this.suspect.filter(Boolean).length > 2) { this.suspect = []; this.leak.louder(l); return; } }
    this.passed.add(n); this.onDown(t, n, v);
  }
  stop(why) { const was = this.on; this.on = false; this.turn = null; if (this.node) { this.node.port.onmessage = null; this.node.disconnect(); } try { this.from?.disconnect(); } catch { /* gone with its context */ } this.stream?.getTracks().forEach(t => { t.onended = null; t.stop(); }); this.own?.close().catch(() => {}); for (const n of this.passed || []) this.onUp(this.stand.now(), n); this.node = this.from = this.stream = this.own = null; this.passed = new Set(); this.apart = new Apart(); if (navigator.audioSession) navigator.audioSession.type = 'playback'; if (was || why) this.onChange('off', why); }
  end() { this.over = true; this.onChange = () => {}; this.stop(); }
}
