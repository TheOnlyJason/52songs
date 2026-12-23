// Recordings stay with the song: every one that the open song uses is kept in this browser and with the page, so that it is there on another device.
// blobs.js does the carrying; this file decides when, and knows how each one stands.
import { blobs } from '../blobs.js';
import { index } from '../model.js';
import { again } from './waves.js';

export const WORDS = { look: 'Looking for it', here: 'In this browser', going: 'Being saved with the song', page: 'Saved with the song', coming: 'On its way to this browser', missing: 'Not found', full: 'Only in this browser: the page has no more room', failed: 'Only in this browser for now' };
/** the recordings a song plays: Map src -> name in p.samples */
export function used(p) { const x = index(p), out = new Map(); for (const c of p.clips) { const q = x.pats.get(c.p), t = q && x.tracks.get(q.track); if (t) for (const n of new Set(q.notes.map(m => m.x || 0))) for (const la of t.voices[n]?.layers || []) { const s = la.y[0] === '*' && p.samples[la.y.slice(1)]; if (s?.src?.startsWith('own:')) out.set(s.src, la.y.slice(1)); } } return out; }

export class Keep {
  constructor(app) {
    Object.assign(this, { app, is: new Map(), subs: new Set(), line: Promise.resolve(), told: new Set(), assets: Promise.resolve(window.claude?.use?.('assets')).catch(() => null).then(a => a || null) });
    const soon = () => { clearTimeout(this.timer); this.timer = setTimeout(() => this.look(), 300); }; soon(); app.on(what => { if (what.has('project') || what.has('week')) soon(); }); addEventListener('online', () => { for (const [src, s] of this.is) if (s.k === 'failed') this.is.delete(src); this.look(); });
  }
  on(fn) { this.subs.add(fn); }
  /** how a recording stands: a key of WORDS */
  state(src) { return this.is.get(src)?.k || 'look'; }
  set(src, k, done) { this.is.set(src, { k, done }); for (const fn of this.subs) fn(src, k); }
  look() { if (this.app.project) for (const src of used(this.app.project).keys()) if (!this.is.has(src)) { this.set(src, 'look'); this.settle(src); } }
  async settle(src) {
    const row = await blobs.row(src); if (row) { this.set(src, 'here'); return this.go(src); }
    this.set(src, 'coming'); const bytes = await blobs.get(src); this.set(src, bytes ? 'page' : 'missing'); again(src); if (bytes) return this.app.player.renew();
    if (used(this.app.project).has(src) && !this.told.has(this.app.state.week)) { this.told.add(this.app.state.week); this.app.say('A recording of this song is not on this device. The rest plays.', { label: 'What to do', run: () => this.app.shell.show('record') }, 12000); }
  }
  /** one after the other to the page. A second try only when the service asks for it */
  go(src) {
    this.line = this.line.then(async () => {
      const a = await this.assets, d = a && await blobs.online(src); if (d) return this.set(src, 'page'); if (!a) return; if (d === undefined) return this.set(src, 'failed'); this.set(src, 'going', 0);
      const send = () => blobs.send(src, a, x => this.set(src, 'going', x));
      try { await send().catch(async e => { if (e?.code !== 'store_unavailable') throw e; await new Promise(r => setTimeout(r, 3000)); return send(); }); this.set(src, 'page'); }
      catch (e) { const full = e?.code === 'quota_or_state', off = /not_granted|capability|unsupported/.test(e?.code || ''); this.set(src, full ? 'full' : off ? 'here' : 'failed'); if (full && !this.told.has('full')) { this.told.add('full'); this.app.say('The page has no more room for recordings. The new one stays in this browser only.', null, 9000); } }
    }); return this.line;
  }
  /** once more, when the person asks */
  retry(src) { this.set(src, 'look'); again(src); return this.settle(src); }
}
