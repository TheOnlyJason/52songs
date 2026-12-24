import { STOPS } from '../engine.js';
import { PLACES, placeOf } from '../speakers.js';

const whole = x => `${Math.round(x)} dB`;
/** what the check says about a small loudspeaker, for somebody who has never seen a mixer */
export function said({ place, lost, fix, held }) {
  const { on } = placeOf(place), x = lost.find(k => k.id === fix?.id) || lost[0]; if (held) return `${on} your ${held.name} falls only ${whole(held.loss)} behind the rest now. For headphones the low end is as it was.`;
  return x ? `${on} your ${x.name} gets lost: it falls ${whole(x.loss)} further behind the rest than on headphones.` : `${on} no instrument of the hook gets lost.`;
}
/** the card "How it sounds elsewhere". A bass that a phone cannot play is no fault of the mix, so nothing here counts among the things to look at. */
export class Away {
  constructor(doctor) { this.doctor = doctor; this.app = doctor.app; this.known = new WeakMap(); this.halt = null; this.app.player.on(what => { if (what === 'place') doctor.draw(); }); }
  get place() { return this.app.player.place; }
  get(place = this.place || 'phone') { return this.known.get(this.app.project)?.[place]; }
  put(project, r) { this.known.set(project, { ...this.known.get(project), [r.place]: r }); }
  forget() { this.halt?.abort(); this.halt = null; this.trouble = null; }
  async look(place = this.place || 'phone') {
    const { app, doctor } = this, project = app.project; if (!STOPS || place === 'car' || this.get(place)) return; this.forget(); const halt = this.halt = new AbortController(); doctor.draw();
    try { const { elsewhere } = await import('./elsewhere.js'), r = await elsewhere(project, { place, signal: halt.signal }); this.put(project, r); } catch (e) { if (this.halt === halt && e.name !== 'AbortError') this.trouble = doctor.excuse(e, 'That could not be measured. Try it again.'); }
    if (this.halt === halt) { this.halt = null; doctor.draw(); }
  }
  hear(id) { const { player } = this.app; player.setPlace(id); if (!player.playing) player.play().catch(() => {}); }
  use(r) {
    const { app, doctor } = this, x = r.lost.find(k => k.id === r.fix.id); if (app.readOnly) return app.say('This is the original. Switch to My version to change it.'); this.put(r.fix.project, { ...r, lost: [], fix: null, held: { name: x.name, loss: r.fix.proof.loss } });
    const take = doctor.propose(r.fix.title, r.fix.project, `Your ${x.name} is heard ${placeOf(r.place).on.toLowerCase()} now. The low end stays as it is.`); if (take && app.project !== r.fix.project) this.put(app.project, { ...r, lost: [], fix: null, held: { name: x.name, loss: r.fix.proof.loss } }); this.hear(r.place); doctor.loop({ from: r.from, to: r.to }); doctor.draw();
  }
  card({ el, button }) {
    const { app, place } = this, at = place || 'phone', r = this.get(at), c = el('section', 'whole-mix away', el('h4', '', 'How it sounds elsewhere')), seg = el('div', 'row'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Hear it as from');
    for (const p of [{ id: null, name: 'As it is' }, ...PLACES]) { const b = button(p.name, () => this.hear(p.id)); b.dataset.k = `place ${p.id}`; b.setAttribute('aria-pressed', String((place || null) === p.id)); seg.append(b); }
    c.append(seg, el('p', 'dim', 'Only what you hear changes, never the song or a file. These are typical loudspeakers, not one certain device.')); if (!STOPS || at === 'car') return c;
    if (r) { const line = el('p', 'why', said(r)); c.append(line); if (r.fix) { c.append(el('p', 'fix', r.fix.title, el('small', 'dim', ` then ${whole(r.fix.proof.loss)}, the low end stays`))); const b = button('Try this fix', () => this.use(r)); b.dataset.k = 'away fix'; b.disabled = app.readOnly; c.append(el('p', 'row', b)); } else if (r.lost.length) c.append(el('p', 'dim', at === 'earphone' ? 'Moving it nearer to the middle in the Mixer helps.' : 'More of its middle and highs, or another sound, helps.')); }
    else if (this.halt) c.append(el('p', 'dim', `Measuring what gets lost ${placeOf(at).on.toLowerCase()}`)); else { const b = button('What gets lost there?', () => this.look(at)); b.dataset.k = 'away look'; c.append(el('p', 'row', b)); }
    if (this.trouble) c.append(el('p', 'warn', this.trouble)); return c;
  }
}
