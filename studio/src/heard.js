import { dialog } from './ui.js';
import { lengthOf } from './model.js';

const KEY = w => `52songs-studio/heard/w${w}`, NEARLY = 0.9, SHORT = 20, NO = '52songs-studio/heard/no', ENOUGH = 2;   // seconds: a sketch of a few bars has been heard a dozen times. Whoever says no for a second song means it for all
const noes = () => { try { return Number(localStorage.getItem(NO)) || 0; } catch { return 0; } };
const names = p => p.sections.flatMap(s => Array.from({ length: Math.max(Math.round(s.len / p.bar), 1) }, (_, b) => ({ name: `${s.i}/${s.k || 0}/${b}`, from: s.t + b * p.bar })));
/** Which bars of a song were ever played, and one question before its first file. Bars go by their section, so that a moved chorus stays heard */
export class Heard {
  constructor(app) { this.app = app; this.bars = new Set(); this.week = null; app.player.on(what => { if (what === 'play') this.follow(); }); app.heardOnce = () => this.once(); }
  read(week) { if (this.week === week) return; this.week = week; try { const r = JSON.parse(localStorage.getItem(KEY(week))) || {}; this.bars = new Set(r.bars); this.asked = Boolean(r.asked); } catch { this.bars = new Set(); this.asked = false; } }
  write() { try { localStorage.setItem(KEY(this.week), JSON.stringify({ bars: [...this.bars], ...(this.asked ? { asked: true } : {}) })); } catch { /* then it is asked once more */ } }
  follow() {
    clearInterval(this.timer); const { app } = this, v = app.player; this.timer = setInterval(() => {
      if (!v.playing) return clearInterval(this.timer); const p = app.project; if (!p || v.pattern || app.elsewhere || v.live !== p) return; this.read(app.state.week); const at = names(p).findLast(b => b.from <= v.position + 1e-3); if (at && !this.bars.has(at.name)) { this.bars.add(at.name); this.write(); }
    }, 300);
  }
  /** how long the song is, '3:21', when it is worth asking; else '' */
  due() {
    const p = this.app.project; if (!p) return ''; this.read(this.app.state.week); const all = names(p), secs = lengthOf(p) * 60 / p.bpm; return this.asked || noes() >= ENOUGH || secs < SHORT || all.filter(b => this.bars.has(b.name)).length >= all.length * NEARLY ? '' : `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;
  }
  settled() { this.asked = true; this.write(); }
  hear() { const { app } = this; this.settled(); if (app.state.mode !== 'song') app.set({ mode: 'song' }); app.do.song.to(0, true); }
  /** true: go on with the file. false: it is being heard first */
  async once() {
    const long = this.due(); if (!long) return true; this.settled();
    return new Promise(done => { let go = true; const box = document.createElement('p'); box.textContent = `Hear it once from the beginning? ${long}`; dialog('Before the first file', box, [{ label: 'Make the file', run: () => {} }, { label: 'Hear it', main: true, run: () => { go = false; this.hear(); } }]).addEventListener('close', () => { if (go) try { localStorage.setItem(NO, String(noes() + 1)); } catch { /* asked again */ } done(go); }, { once: true }); });
  }
}
