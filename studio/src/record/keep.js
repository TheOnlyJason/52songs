import { blobs } from '../blobs.js';
import { heldFiles, ownFiles, roots, used } from '../model.js';
export { used };
import { again } from './waves.js';
import { loopOf } from './carry.js';

export const WORDS = { look: 'Looking for it', here: 'In this browser', alone: 'In this browser only', going: 'Being saved with the song', page: 'Saved with the song', coming: 'On its way to this browser', missing: 'Not found', offline: 'Not here yet: the page does not answer. It is looked for again', loose: 'Not kept: it is gone when you close this page', full: 'Only in this browser: the page has no more room', failed: 'Only in this browser for now' };
export class Keep {
  constructor(app) {
    Object.assign(this, { app, is: new Map(), slow: new Set(), subs: new Set(), line: Promise.resolve(), told: new Set(), tries: new Map(), assets: this.ask() });
    const soon = () => { clearTimeout(this.timer); this.timer = setTimeout(() => this.look(), 300); }; soon(); app.on(what => { if (what.has('project') || what.has('week')) soon(); }); const once = (which = /failed|offline|alone/) => { for (const [src, s] of this.is) if (which.test(s.k)) this.is.delete(src); this.look(); }; addEventListener('online', () => once()); setInterval(() => this.anew(once), 60000);
  }
  ask() { return Promise.resolve(window.claude?.use?.('assets')).catch(() => null).then(a => a || null); }
  /** what did not reach the page is sent again by itself, but not for ever: some failures stay. A page that gave no room for files when it was opened may have been asked too early */
  anew(once) { if (window.claude?.use && [...this.is.values()].some(s => s.k === 'alone')) this.assets = this.assets.then(a => a || this.ask()); const due = [...this.is].filter(([src, s]) => /failed|alone/.test(s.k) && (this.tries.get(src) || 0) < 5 && this.needs().has(src)); for (const [src] of due) this.tries.set(src, (this.tries.get(src) || 0) + 1); if ([...this.is.values()].some(s => s.k === 'offline')) once(/offline/); for (const [src] of due) this.go(src); }
  on(fn) { this.subs.add(fn); }
  state(src) { return this.is.get(src)?.k || 'look'; }
  set(src, k, done) { this.is.set(src, { k, done }); for (const fn of this.subs) fn(src, k); }
  needs() { const p = this.app.project; return new Set(p ? [...ownFiles(p).values(), ...heldFiles(p), ...roots(p)] : []); }
  look() { for (const src of this.needs()) if (!this.is.has(src)) { this.set(src, 'look'); this.settle(src); } }
  async settle(src) {
    if (await blobs.here(src)) { this.rest(src, 'here'); if (!this.slow.has(src)) return this.go(src); return void setTimeout(() => { this.slow.delete(src); if (this.app.project && used(this.app.project).has(src)) this.go(src); else this.is.delete(src); }, 20000); }   // slow: versions while somebody is at work on a recording; only the one that stays is sent
    const p = this.app.project, of = p.samples[used(p).get(src)]?.of, remade = async () => Boolean(of && await this.remake?.(src)); if (of && await blobs.here(of.src) && await remade()) return;   // sung anew here: sooner there than from the page
    this.set(src, 'coming'); const bytes = await blobs.get(src); this.set(src, bytes ? 'page' : bytes === null ? 'missing' : 'offline'); again(src); if (bytes) return this.app.player.renew(); if (await remade()) return;
    if (!this.lacking(p, /missing|offline/).some(x => x.src === src)) return; clearTimeout(this.lost); this.lost = setTimeout(() => this.lack(), 500);
  }
  /** the person's own sounds that a song plays and that are not here: [{src, name, sound}]; sound: no recording but a sound of an instrument */
  lacking(p = this.app.project, states = /missing/) {
    const heard = used(p), where = k => p.tracks.find(t => t.voices.some(v => v.layers.some(la => la.y === `*${k}`)))?.name;
    return [...new Map([...ownFiles(p)].map(([k, src]) => [src, k]))].filter(([src]) => states.test(this.state(src))).map(([src, k]) => heard.has(src) ? { src, name: loopOf(p, k)?.name || 'Recording', sound: false } : { src, name: p.samples[k].name || `the sound of ${where(k)}`, sound: true });
  }
  lack() {
    if (blobs.guest) return;   // nothing a guest could do about it, and nothing of theirs is lost
    const p = this.app.project, lost = p ? this.lacking() : [], late = !lost.length, gone = late && p ? this.lacking(p, /offline/) : lost, mark = x => `${p.week} ${x.src} ${late}`; if (gone.every(x => this.told.has(mark(x)))) return; for (const x of gone) this.told.add(mark(x));
    const l = [...new Set(gone.filter(x => x.sound).map(x => x.name))], sung = gone.filter(x => !x.sound).length, look = { label: 'What to do', run: () => this.app.shell.show('record') }; if (sung && !l.length && !late) return this.app.say('A recording of this song is not on this device. The rest plays.', look, 12000);
    const all = [...(sung ? [sung > 1 ? `${sung} recordings` : 'a recording'] : []), ...l.slice(0, 3), ...(l.length > 3 ? [`${l.length - 3} more`] : [])], one = all.length === 1, text = one ? all[0] : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`, says = `${text[0].toUpperCase()}${text.slice(1)} ${one ? 'is' : 'are'} not on this device. The rest plays.`;
    if (late) return this.app.say(`${text[0].toUpperCase()}${text.slice(1)} ${one ? 'has' : 'have'} not arrived yet: the page does not answer. The rest plays.`, look, 12000);
    if (sung) this.app.say(says, look, 15000); else this.app.say(`${says} Add the ${one ? 'file' : 'files'} again and ${one ? 'it is' : 'they are'} back.`, { label: one ? 'Find it' : 'Find them', run: () => this.app.sounds.choose() }, 15000);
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
