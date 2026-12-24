import { STOPS } from '../engine.js';
import { PLACES, placeOf } from '../speakers.js';
import { many } from './examine.js';
import { bring } from '../arrive.js';

const whole = x => `${Math.round(x)} dB`, and = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`, GONE = 40, CLEARLY = 9, NOTHING = 12;
/** what `elsewhere` found, for somebody who has never seen a mixer */
export function said({ place, lost, held, falls }) {
  const { on } = placeOf(place), now = held ? `${on} your ${held.name} ${many(held.name) ? 'fall' : 'falls'} back only ${whole(held.loss)} more than on headphones now. For headphones the low end is as it was.` : '';
  if (!lost.length) return now || (falls > NOTHING ? `${on} hardly anything of this hook is heard: it is ${whole(falls)} softer there.` : `${on} no instrument of the hook gets lost.`);
  const plural = lost.length > 1 || many(lost[0].name), names = and(lost.map(x => x.name)), gone = lost.every(x => x.behind > GONE), verb = gone ? (plural ? 'are not heard at all' : 'is not heard at all') : lost.some(x => x.loss >= CLEARLY) ? (plural ? 'get lost' : 'gets lost') : (plural ? 'fall back' : 'falls back');
  const text = `${on} your ${names} ${now ? 'still ' : ''}${verb}`, by = lost.filter(x => x.behind <= GONE).map(x => `${lost.length > 1 ? `${x.name} ` : ''}${whole(x.loss)}`); return `${now ? `${now} ` : ''}${text}${by.length ? `. Further behind the rest than on headphones: ${and(by)}` : ''}.`;
}
/** the card "How it sounds elsewhere". A bass that a phone cannot play is no fault of the mix, so nothing here counts among the things to look at. */
export class Away {
  constructor(doctor) { this.doctor = doctor; this.app = doctor.app; this.known = new WeakMap(); this.run = null; this.app.player.on(what => { if (what === 'place') doctor.draw(); }); }
  get place() { return this.app.player.place; }
  get(place = this.place || 'phone') { return this.known.get(this.app.project)?.[place]; }
  put(project, r) { this.known.set(project, { ...this.known.get(project), [r.place]: r }); }
  forget() { this.run?.halt.abort(); this.run = this.trouble = null; }
  follow() {
    const { project } = this.app; if (project === this.seen) return; const cut = this.run && this.run.project !== project, had = this.trouble; if (cut) this.forget(); else this.trouble = null;
    if (cut) this.trouble = 'The song has changed while it was measured. Measure it again.'; if (cut || had || this.get() !== this.shown) this.doctor.draw(); this.seen = project;
  }
  async look(place = this.place || 'phone', again) {
    const { app, doctor } = this, project = app.project; if (place === 'car') place = 'phone'; if (!STOPS || !again && this.get(place)) return; this.forget(); const run = this.run = { place, project, halt: new AbortController() }; doctor.draw();
    try { const { elsewhere } = await bring('doctor/elsewhere.js'), r = await elsewhere(project, { place, signal: run.halt.signal }); if (this.run !== run) return; this.put(project, r); doctor.announce(said(r)); } catch (e) { if (this.run !== run) return; this.trouble = doctor.excuse(e, 'That could not be measured. Try it again.'); doctor.announce(this.trouble); }
    this.run = null; doctor.draw();
  }
  hear(id) { const { player } = this.app; player.setPlace(id); if (id && !player.playing) player.play().catch(() => {}); }
  use(r) {
    const { app, doctor } = this, { fix } = r, x = r.lost.find(k => k.id === fix.id), mine = doctor.host?.contains(document.activeElement); if (app.readOnly) return app.say('This is the original. Switch to My version to change it.'); if (this.get(r.place) !== r) return app.say('The song has changed since this was measured. Measure it again.');
    const next = { ...r, lost: fix.lost, fix: null, full: false, held: { name: x.name, loss: fix.proof.loss } }; this.put(fix.project, next); const take = doctor.propose(fix.title, fix.project, `Your ${x.name} can be heard ${placeOf(r.place).on.toLowerCase()} now. The low end stays as it is.`); if (!take) return;
    if (app.project !== fix.project) this.put(app.project, next); this.hear(r.place); doctor.loop({ from: r.from, to: r.to }); doctor.draw(); doctor.hold(mine, 'away');
  }
  card({ el, button }) {
    const { app, place } = this, at = !place || place === 'car' ? 'phone' : place, r = this.get(at), on = placeOf(at).on.toLowerCase(), c = el('section', 'whole-mix away', el('h4', '', 'How it sounds elsewhere')), seg = el('div', 'row'); c.dataset.card = 'away'; c.tabIndex = -1; this.shown = this.get(); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Hear it as from');
    for (const p of [{ id: null, name: 'As it is' }, ...PLACES]) { const b = button(p.name, () => this.hear(p.id)); b.dataset.k = `place ${p.id}`; b.setAttribute('aria-pressed', String((place || null) === p.id)); seg.append(b); }
    c.append(seg, el('p', 'dim', 'Only what you hear changes, never the song or a file. These are typical loudspeakers, not one certain device.')); if (!STOPS || place === 'car') return c; const measure = (label, again) => { const b = button(label, () => this.look(at, again)); b.dataset.k = 'away look'; c.append(el('p', 'row', b)); };
    if (this.run?.place === at) c.append(el('p', 'dim', `Measuring what gets lost ${on}`));
    else if (!r) measure(`What gets lost ${on}?`);
    else {
      c.append(el('p', 'why', said(r))); if (r.fix) { c.append(el('p', 'fix', r.fix.title, el('small', 'dim', ` then ${whole(r.fix.proof.loss)}, the low end stays`))); const b = button('Try this fix', () => this.use(r)); b.dataset.k = 'away fix'; b.disabled = app.readOnly; c.append(el('p', 'row', b)); }
      else if (r.held) { if (r.lost.length) measure('Measure again', true); } else if (r.lost.length) c.append(el('p', 'dim', r.full ? 'Overtones would help, but its channel has ten effects already. Take one away in the Mixer first.' : at === 'earphone' ? 'Moving it nearer to the middle in the Mixer helps.' : 'More of its middle and highs, or another sound, helps.'));
    }
    if (this.trouble) c.append(el('p', 'warn', this.trouble)); return c;
  }
}
