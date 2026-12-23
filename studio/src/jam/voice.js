// What the person says while they play: "break it down", "build", "nice". The browser's own speech recognition, one order per thing said.
import { understood } from './leader.js';
const Speech = () => window.SpeechRecognition || window.webkitSpeechRecognition;
export class Voice {
  /** onOrder(what, words); onChange(state, why): 'on' | 'off'; why: 'refused' | 'deaf' | 'lost' */
  constructor({ onOrder, onChange }) { Object.assign(this, { onOrder, onChange, wanted: false, quick: 0 }); }
  static get here() { return Boolean(Speech()); }
  /** call it from a click. The first time the person is asked, and saying yes may load the page again */
  start() {
    if (this.wanted) return; this.wanted = true; this.quick = 0; this.listen();
  }
  listen() {
    const r = this.r = new (Speech())(), done = new Map(); r.continuous = true; r.interimResults = true; r.lang = 'en-US'; r.maxAlternatives = 1; const began = performance.now();
    r.onstart = () => this.onChange('on'); r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) { const words = e.results[i][0].transcript, what = understood(words); if (what && done.get(i) !== what) { done.set(i, what); this.onOrder(what, words); } } };
    r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') this.end('refused'); else if (e.error === 'audio-capture') this.end('deaf'); };
    r.onend = () => { if (!this.wanted || this.r !== r) return; this.quick = performance.now() - began < 1500 ? this.quick + 1 : 0; if (this.quick > 3) return this.end('lost'); this.again = setTimeout(() => this.wanted && this.listen(), 250); };   // it stops by itself now and then
    try { r.start(); } catch { this.end('lost'); }
  }
  end(why) { this.wanted = false; clearTimeout(this.again); this.onChange('off', why); }
  stop() { if (!this.wanted) return; this.wanted = false; clearTimeout(this.again); try { this.r?.abort(); } catch { /* fine */ } this.onChange('off'); }
}
