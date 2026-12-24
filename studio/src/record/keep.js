import { blobs } from '../blobs.js';
import { ownFiles, roots, used } from '../model.js';
export { used };
import { again } from './waves.js';

export const WORDS = { look: 'Looking for it', here: 'In this browser', alone: 'In this browser only', going: 'Being saved with the song', page: 'Saved with the song', coming: 'On its way to this browser', missing: 'Not found', offline: 'Not here yet: the page does not answer. It is looked for again', loose: 'Not kept: it is gone when you close this page', full: 'Only in this browser: the page has no more room', failed: 'Only in this browser for now' };
export class Keep {
  constructor(app) {
    Object.assign(this, { app, is: new Map(), slow: new Set(), subs: new Set(), line: Promise.resolve(), told: new Set(), assets: Promise.resolve(window.claude?.use?.('assets')).catch(() => null).then(a => a || null) });
    const soon = () => { clearTimeout(this.timer); this.timer = setTimeout(() => this.look(), 300); }; soon(); app.on(what => { if (what.has('project') || what.has('week')) soon(); }); const once = () => { for (const [src, s] of this.is) if (/failed|offline/.test(s.k)) this.is.delete(src); this.look(); }; addEventListener('online', once); setInterval(() => { if ([...this.is.values()].some(s => s.k === 'offline')) once(); }, 60000);
  }
  on(fn) { this.subs.add(fn); }
  state(src) { return this.is.get(src)?.k || 'look'; }
  set(src, k, done) { this.is.set(src, { k, done }); for (const fn of this.subs) fn(src, k); }
  look() { if (this.app.project) for (const src of [...ownFiles(this.app.project).values(), ...roots(this.app.project)]) if (!this.is.has(src)) { this.set(src, 'look'); this.settle(src); } }
  async settle(src) {
    if (await blobs.here(src)) { this.rest(src, 'here'); if (!this.slow.has(src)) return this.go(src); return void setTimeout(() => { this.slow.delete(src); if (this.app.project && used(this.app.project).has(src)) this.go(src); else this.is.delete(src); }, 20000); }   // slow: versions while somebody is at work on a recording; only the one that stays is sent
    const p = this.app.project, of = p.samples[used(p).get(src)]?.of, remade = async () => Boolean(of && await this.remake?.(src)); if (of && await blobs.here(of.src) && await remade()) return;   // sung anew here: sooner there than from the page
    this.set(src, 'coming'); const bytes = await blobs.get(src); this.set(src, bytes ? 'page' : bytes === null ? 'missing' : 'offline'); again(src); if (bytes) return this.app.player.renew(); if (await remade()) return;
    if (![...ownFiles(this.app.project).values()].includes(src) || this.told.has(this.app.state.week)) return; if (!used(this.app.project).has(src)) { clearTimeout(this.lost); this.lost = setTimeout(() => this.lack(), 500); } else { this.told.add(this.app.state.week); this.app.say('A recording of this song is not on this device. The rest plays.', { label: 'What to do', run: () => this.app.shell.show('record') }, 12000); }
  }
  lack() {
    const p = this.app.project, gone = [...ownFiles(p)].filter(([, src]) => this.state(src) === 'missing' && !used(p).has(src)); if (!gone.length || this.told.has(this.app.state.week)) return; this.told.add(this.app.state.week);
    const where = k => p.tracks.find(t => t.voices.some(v => v.layers.some(la => la.y === `*${k}`)))?.name, l = [...new Set(gone.map(([k]) => p.samples[k].name || `the sound of ${where(k)}`))], one = l.length === 1, all = l.slice(0, 3).concat(l.length > 3 ? `${l.length - 3} more` : []), text = one ? l[0] : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`;
    this.app.say(`${text[0].toUpperCase()}${text.slice(1)} ${one ? 'is' : 'are'} not on this device. The rest plays. Add the ${one ? 'file' : 'files'} again and ${one ? 'it is' : 'they are'} back.`, { label: one ? 'Find it' : 'Find them', run: () => this.app.sounds.choose() }, 15000);
  }
  /** not with the page: then it is worth knowing whether at least this browser keeps it */
  rest(src, k) { const loose = blobs.loose(src); this.set(src, loose ? 'loose' : k); if (loose && k !== 'here' && !this.told.has(src)) { this.told.add(src); this.app.say('This browser does not keep the new sound. It is gone when you close the page: Export saves it as a file.', null, 12000); } }
  /** the sound is here (again): whatever was known about it does not count any more */
  fresh(src) { if (/missing|offline|failed|full|loose/.test(this.state(src))) { again(src); this.is.delete(src); this.app.player.renew(); } this.look(); }
  forget(src) { this.is.delete(src); again(src); this.app.player.forget(src); this.look(); }
  go(src) {
    this.line = this.line.then(async () => {
      const a = await this.assets, d = a && await blobs.online(src); if (d) return this.set(src, 'page'); if (!a) return this.rest(src, 'alone'); if (d === undefined) return this.rest(src, 'failed'); this.set(src, 'going', 0);
      const send = () => blobs.send(src, a, x => this.set(src, 'going', x));
      try { await send().catch(async e => { if (e?.code !== 'store_unavailable') throw e; await new Promise(r => setTimeout(r, 3000)); return send(); }); this.set(src, 'page'); }
      catch (e) { const full = e?.code === 'quota_or_state', off = /not_granted|capability|unsupported/.test(e?.code || ''); this.rest(src, full ? 'full' : off ? 'alone' : 'failed'); if (full && !this.told.has('full')) { this.told.add('full'); this.app.say('The page has no more room for recordings and sounds. The new one stays in this browser only.', null, 9000); } }
    }); return this.line;
  }
  /** a version of a recording that the song does not use any more: it can be sung again, so the page need not keep it. needed(): asked again when its turn comes */
  retire(src, needed) {
    this.line = this.line.then(async () => { const a = await this.assets; if (!a || needed() || !await blobs.online(src) || needed()) return; try { await blobs.withdraw(src, a); this.slow.add(src); this.is.delete(src); if (needed()) this.look(); } catch { /* the next look comes round to it */ } }); return this.line;
  }
  retry(src) { this.set(src, 'look'); again(src); return this.settle(src); }
}
