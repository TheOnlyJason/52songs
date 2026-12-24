import { phoneCall } from './headset.js';
export const settings = { get() { try { return JSON.parse(localStorage.getItem('52songs-studio/record')) || {}; } catch { return {}; } }, set(patch) { try { localStorage.setItem('52songs-studio/record', JSON.stringify({ ...this.get(), ...patch })); } catch { /* only for this visit, then */ } } };
const ASKED = '52songs-studio/mic-asked', later = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms, null))]);

/** a worklet that hands over what comes in, with the frame it came in at */
export async function hearing(c) { if (!c.eared) { await c.audioWorklet.addModule(new URL('./ear-worklet.js', import.meta.url)); c.eared = true; } const n = new AudioWorkletNode(c, 'ear', { numberOfInputs: 2, numberOfOutputs: 1, outputChannelCount: [1] }); n.connect(c.destination); return n; }

export function plain(e, allowed) {
  const n = e?.name || ''; if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'No microphone was found. Plug one in, then try again.';
  if (n === 'NotReadableError' || n === 'AbortError') return 'The microphone is there, but another program is using it or it does not answer. Close the other program or plug it in again, then try once more.';
  if (n === 'none') return 'This browser or app does not let the page use a microphone. It works in Chrome, Edge, Firefox and Safari, and in the Claude app on a computer, but not in the phone app.';
  if (allowed === 'unavailable') return 'This page may not use the microphone where it is open now. It works in a browser on a computer or phone, not in the phone app.';
  if (document.body.classList.contains('own-window') || /Claude\//.test(navigator.userAgent)) return `The microphone was not allowed. ${/Mac/.test(navigator.platform) ? 'Open the System Settings of your Mac, choose Privacy & Security, then Microphone, and switch on 52songs studio and Claude, whichever of them is in the list. Then quit the studio with Cmd Q and open it again.' : 'Allow it in the settings of your computer, under privacy, for 52songs studio and Claude. Then close the studio and open it again.'}`;   // a program has no address with a sign beside it
  return 'The microphone was not allowed. Click the sign beside the address of this page, allow the microphone, and try again. On a computer it may also be switched off for the browser in the system settings, under privacy.';
}

export class Mic {
  constructor() { this.state = 'off'; this.subs = new Set(); this.devices = []; this.words = ''; this.now = [0, 0]; this.top = 0; navigator.mediaDevices?.addEventListener?.('devicechange', () => this.look()); }
  on(fn) { this.subs.add(fn); } tell() { for (const fn of this.subs) fn(this.state); }
  get can() { return Boolean(navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode); }
  /** did the page load again because the microphone was asked for? True once */
  static back() { try { const t = +sessionStorage.getItem(ASKED) || +localStorage.getItem(ASKED); sessionStorage.removeItem(ASKED); localStorage.removeItem(ASKED); return Date.now() - t < 120000; } catch { return false; } }
  /** call it from a click. The first time, claude.ai asks the person and loads the page again: that is why the wish is noted down before */
  async open({ device, echo = false } = {}) {
    if (!this.can) { this.words = plain({ name: 'none' }); this.state = 'failed'; this.tell(); return false; }
    const turn = this.turn = (this.turn || 0) + 1; this.shut(); this.state = 'asking'; this.words = ''; this.tell(); try { localStorage.setItem(ASKED, Date.now()); sessionStorage.setItem(ASKED, Date.now()); } catch { /* fine */ }
    const AC = window.AudioContext || window.webkitAudioContext; try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch { /* fine */ } this.ctx = new AC({ latencyHint: 'interactive' }); this.ctx.resume().catch(() => {});
    const want = id => ({ audio: { ...(id ? { deviceId: { exact: id } } : {}), echoCancellation: echo, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 } } }); let s;
    try { try { s = await navigator.mediaDevices.getUserMedia(want(device)); } catch (e) { if (!device || !/NotFound|Overconstrained/.test(e.name)) throw e; s = await navigator.mediaDevices.getUserMedia(want()); } }   // the one from last time is not plugged in
    catch (e) {
      if (e.name === 'NotAllowedError' || e.name === 'SecurityError') await new Promise(r => setTimeout(r, 1500));   // if claude.ai has just asked, the page is loaded again now
      if (turn !== this.turn) return false; const p = await later(Promise.resolve(window.claude?.use?.('permissions')).then(x => x?.state?.('microphone')).catch(() => null), 1500); this.shut(); this.words = plain(e, p?.state ?? p); this.state = 'failed'; Mic.back(); this.tell(); return false;
    }
    Mic.back(); if (turn !== this.turn) { s.getTracks().forEach(t => t.stop()); return false; }
    this.stream = s; const t = this.track = s.getAudioTracks()[0]; this.echo = echo; this.settings = t.getSettings?.() || {}; this.device = this.settings.deviceId || device || 'default'; this.label = t.label || 'Microphone';
    t.addEventListener('ended', () => { if (t !== this.track) return; this.shut(); this.state = 'failed'; this.words = 'The microphone is gone: it was unplugged or switched off.'; this.tell(); });
    const src = this.src = this.ctx.createMediaStreamSource(s), split = this.ctx.createChannelSplitter(2); src.connect(split); this.ears = [0, 1].map(i => { const a = this.ctx.createAnalyser(); a.fftSize = 2048; split.connect(a, i); return a; }); this.room = new Float32Array(2048);
    this.self = this.ctx.createGain(); this.self.gain.value = this.hearing ? 1 : 0; this.mono = this.ctx.createGain(); this.mono.channelCount = 1; this.mono.channelCountMode = 'explicit'; src.connect(this.mono).connect(this.self).connect(this.ctx.destination);
    this.state = 'on'; await this.look(true); this.tell(); return true;
  }
  hear(on) { this.hearing = on; if (this.self) this.self.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.01); }
  /** quiet: the caller tells. When headphones come or go, the way the microphone sounds can have changed */
  async look(quiet) { try { const l = await navigator.mediaDevices.enumerateDevices(); this.devices = l.filter(d => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'communications').map(d => ({ id: d.deviceId, name: d.label || 'Microphone', group: d.groupId })); } catch { this.devices = []; } if (this.track) this.call = phoneCall({ label: this.label, settings: this.track.getSettings?.(), device: this.device, devices: this.devices }); if (!quiet) this.tell(); }
  level() { if (this.state !== 'on') return [0, 0]; return this.ears.map(a => { a.getFloatTimeDomainData(this.room); let m = 0; for (const v of this.room) m = Math.max(m, Math.abs(v)); return m; }); }
  get stereo() { return (this.settings?.channelCount || 1) > 1; }
  shut() { this.stream?.getTracks().forEach(t => t.stop()); this.ctx?.close?.().catch(() => {}); this.call = this.stream = this.track = this.ctx = this.src = this.self = this.ears = null; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* fine */ } }
  close() { this.turn = (this.turn || 0) + 1; this.shut(); if (this.state !== 'off') { this.state = 'off'; this.words = ''; this.tell(); } }
}
