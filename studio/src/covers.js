import { bring } from './arrive.js';
import { prepare } from './model.js';

const MOST = 200;
/** The small cover that stands beside the name of a song wherever songs are listed. Drawn when it comes into sight, one after the other: each needs the whole song */
export class Covers {
  constructor(app) { Object.assign(this, { app, kept: new Map(), queue: Promise.resolve() }); this.sight = new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { this.sight.unobserve(e.target); this.queue = this.queue.then(() => this.fill(e.target)); } }); }
  /** song: an entry of the list of songs. The name stands beside it, so it is hidden from screen readers */
  small(song) { const e = document.createElement('span'); e.className = 'cover'; e.setAttribute('aria-hidden', 'true'); e.song = song; const had = this.kept.get(this.key(song)); if (had) this.put(e, had); else this.sight.observe(e); return e; }
  key({ week, at }) { return `${week} ${at || 0}`; }
  put(e, from) { const c = document.createElement('canvas'); c.width = from.width; c.height = from.height; c.getContext('2d').drawImage(from, 0, 0); e.replaceChildren(c); }
  async load({ week, gone }) { const { app } = this; if (week === app.state.week) return app.project; if (/^o/.test(week)) return app.store.load(week, Boolean(gone)); const r = await fetch(`./songs/w${week}.json`); return r.ok ? r.json() : null; }
  async fill(e) {
    if (!e.isConnected) return; const { song } = e, key = this.key(song); try { if (!this.kept.has(key)) { const p = await this.load(song); if (!p) return; const c = await this.draw(p); if (song.week === this.app.state.week) return this.put(e, c); this.kept.set(key, c); while (this.kept.size > MOST) this.kept.delete(this.kept.keys().next().value); } this.put(e, this.kept.get(key)); } catch (x) { console.warn(`cover: ${x.message}`); }
  }
  async draw(p) { const { coverOf } = await bring('clip/cover.js', { quiet: true }); return coverOf(prepare(p), { w: 30, square: true, bare: true, scale: 2 }); }
  /** the one beside the name of the open song follows its work, a moment later: a knob that is being turned must not wait for a picture */
  follow(e) {
    const { app } = this; let of = null, timer = 0; const look = () => { clearTimeout(timer); timer = setTimeout(async () => { const p = app.project; if (!p || p === of) return; of = p; try { const c = await this.draw(p); if (of === p) this.put(e, c); } catch (x) { console.warn(`cover: ${x.message}`); } }, 350); };
    app.on(w => { if (w.has('week')) { of = null; e.replaceChildren(); } if (w.has('project') || w.has('week')) look(); }); look();
  }
}
