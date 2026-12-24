import { STOPS } from '../engine.js';
import { finished, formOf, markOf, remains } from './mark.js';
import { bring } from '../arrive.js';
import { dated, newSound } from './renew.js';

const one = x => `${x < 0 ? '−' : ''}${Math.abs(x).toFixed(1)}`, plus = x => `${x > 0.049 ? '+' : ''}${one(x)}`, place = hz => hz >= 1000 ? `${hz / 1000} kHz` : `${hz} Hz`, apart = ({ was, now }) => Math.round((now.loud - was.loud) * 10) / 10;
const louder = m => { const d = apart(m); return Math.abs(d) < 0.3 ? 'as loud as before' : `${one(Math.abs(d))} dB ${d > 0 ? 'louder' : 'softer'}`; };
/** what was done to the whole mix, for somebody who has never seen a mixer */
export function deeds({ did, was, now, like }) {
  const { strip: s, width, push, held } = did, turn = ([, d], what) => `${what} ${one(Math.abs(d))} dB ${d > 0 ? 'up' : 'down'}`, out = [louder({ was, now })];
  if (s.low) out.push(turn(s.low, 'deep bass')); for (const k of ['a', 'b']) if (s[k]) out.push(turn(s[k], `around ${place(s[k][0])}`)); if (s.high) out.push(turn(s.high, 'highs')); if (width) out.push(width > 0 ? 'a little wider' : 'a little narrower'); if (push > 0.2 || held) out.push(did.own ? 'your limiter set anew' : 'short peaks held back'); if (did.back) out.push('verses a little back, so that the hook still jumps out'); const text = out.join(', '); return `${text[0].toUpperCase()}${text.slice(1)}.${!like && apart({ was, now }) <= -0.3 ? ' Softer, because its highest peaks went too far up: holding them back and staying as loud would squeeze the song too much.' : ''}`;
}
/** the finished sound: one button in the panel of the Mix Doctor, its numbers, and the comparison at equal loudness */
export class Final {
  constructor(doctor) { this.doctor = doctor; this.app = doctor.app; this.equal = true; this.app.takes?.on(() => this.level()); }
  get guide() { const g = this.app.brain?.guide, bands = g?.hook?.bands || g?.bands; return bands ? { name: g.name, bands, loud: g.loud, wide: g.hook?.wide ?? g.wide } : null; }
  get mark() { return remains(this.app.project) ? markOf(this.app.project) : null; }
  /** the finish that the open take brings, or null; found by what is in the take, because a take comes back after loading the page */
  get brought() { const t = this.app.takes?.open; if (t?.tool !== 'doctor') return null; const m = markOf(t.shown < 0 ? t.lines[t.last + 1].project : this.app.project), old = markOf(t.lines[0].project); return m && JSON.stringify(m) !== JSON.stringify(old) ? m : null; }
  /** While the take is open the finished song plays as loud as the one before: the louder of two always seems the better one. */
  level() {
    const { takes, player } = this.app, t = takes?.open, m = this.brought, k = m && this.equal ? 10 ** ((m.was.loud - m.now.loud) / 20) : 1, turn = takes?.compare?.on;
    if (turn) { if (turn.t === t && m) { turn.gain = k > 1 ? [1 / k, 1] : [1, k]; player.setEvened(turn.gain[turn.side]); } } else if (m || this.comparing) player.setEvened(k > 1 ? t.shown < 0 ? 1 / k : 1 : t?.shown >= 0 ? k : 1);
    if (Boolean(m) !== Boolean(this.comparing)) { this.comparing = Boolean(m); if (this.doctor.state !== 'busy' && this.doctor.state !== 'final') this.doctor.draw(); }
  }
  async run(like) {
    const { app, doctor: d } = this, p = app.project; if (app.readOnly) return app.say('This is the original. Switch to My version to change it.'); d.together(); const old = d.state, halt = d.halt = new AbortController(), mine = () => d.halt === halt; d.state = 'final'; d.text = 'Listening to all sections'; d.at = 0; d.resume = old; this.trouble = null; d.draw(true);
    try {
      const [{ finish }, { stretches }] = await Promise.all([bring('doctor/finishing.js'), bring('doctor/stretch.js')]); if (!mine()) return; const r = await finish(p, { guide: like ? this.guide : null, signal: halt.signal, on: at => { if (mine()) d.busy(at < 0.5 ? 'Listening to all sections' : 'Listening once more, with the finished sound', at); } }); if (!mine()) return;
      d.halt = null; d.state = old; if (app.project !== p) { d.draw(); return app.say('The song has changed meanwhile. Press it again.'); } const text = deeds(r.mark), take = d.propose(like ? `Balanced like ${this.guide.name}` : 'Finished sound', r.project, text); if (!take) { d.draw(true); return app.say('The song already sounds like this.'); } this.equal = true; this.level(); d.draw(true); d.loop(stretches(app.project)[0]); d.announce(`The finished sound is in the song. ${text}`);
    } catch (e) { if (!mine()) return; d.halt = null; d.state = old; if (e.name !== 'AbortError') { this.trouble = d.excuse(e, 'That did not work. Try it again; if that does not help, load the page again.'); } d.draw(true); }
  }
  renew() {
    const { app, doctor: d } = this, p = app.project; if (app.readOnly) return app.say('This is the original. Switch to My version to change it.'); d.together(); const q = newSound(p); if (!q) return app.say('This song has the new sound already.');
    d.propose('The new sound', q, `Every instrument has a place between left and right, they share one room, and the bass can be heard on small loudspeakers${q.feel && !p.feel ? ', and the band plays less like a machine' : ''}. The notes stay as they are.${markOf(p) ? ' Finish the sound again afterwards: it was measured for the old one.' : ''}`); d.draw();
  }
  off() { const { app, doctor: d } = this, m = this.mark; if (!m) return; bring('doctor/mark.js').then(({ unfinished }) => { if (app.project.brain?.finish !== m) return; d.propose('Finished sound taken off', unfinished(app.project), 'The whole mix is as it was before.'); d.draw(); }); }
  /** its numbers, and the press for equal loudness, for where the rest is said already */
  measured({ el, button }) {
    const { mark: m } = this; if (!m) return null; const out = [this.table(m, el)]; if (this.comparing) { const b = button('Same loudness for both', () => { this.equal = !this.equal; this.level(); this.doctor.draw(); }); b.dataset.k = 'equal'; b.setAttribute('aria-pressed', String(this.equal)); out.unshift(el('p', 'row', b)); } return out;
  }
  card({ el, button }) {
    const { app, doctor: d, guide, mark: m } = this, c = el('section', 'whole-mix', el('h4', '', m && (this.comparing || finished(app.project)) ? m.like ? `Balanced like ${m.like}` : 'Finished sound' : m ? 'Finished sound, changed since' : 'Finish the sound')); if (!STOPS) return null; const still = d.state !== 'new' && d.state !== 'done' || app.readOnly, go = (label, run, k, cls) => { const b = button(label, run, cls); b.dataset.k = k; b.disabled = still; return b; };
    if (!m) c.append(el('p', 'why', 'One press makes the whole mix louder where there is room, clearer and more even, measured against the average of many records. One press takes it back.')); else {
      c.append(el('p', 'why', deeds(m))); if (this.comparing) { c.classList.add('comparing'); const b = button('Same loudness for both', () => { this.equal = !this.equal; this.level(); d.draw(); }); b.dataset.k = 'equal'; b.setAttribute('aria-pressed', String(this.equal)); c.append(el('p', 'row', b), el('p', 'dim', this.equal ? 'Before and after play equally loud now, so that louder does not win by itself. The song keeps its new loudness.' : 'You hear the new loudness as it is.')); } if (m.form && m.form !== formOf(app.project)) c.append(el('p', 'warn', 'The song has another form now than when it was finished. Finish it again, so that every section is as loud as it should be.')); else if (!finished(app.project)) c.append(el('p', 'dim', 'The whole mix has been changed since it was measured. What you have set yourself stays when you take the finish off.')); c.append(this.table(m, el));
    }
    if (this.trouble) c.append(el('p', 'warn', this.trouble)); const row = el('p', 'row', go(m ? 'Finish it again' : 'Finish the sound', () => this.run(false), 'final', m || d.state === 'new' ? '' : 'main')); if (guide) row.append(go(`Balance like ${guide.name}`, () => this.run(true), 'like')); if (m && !this.comparing) row.append(go('Take it off', () => this.off(), 'off')); c.append(row);
    if (!guide && app.shell.tools.has('brain') && app.brain?.learnFrom) { const b = button('Add a song you love', () => app.shell.show('brain'), 'plain'); b.dataset.k = 'guide'; c.append(el('p', 'dim', 'It can also go by the balance of a song you love.'), b); }
    if (dated(app.project)) c.append(el('p', 'dim', 'This song was made before new songs got a wider, fuller sound. You can hear it with that before you keep it.'), el('p', 'row', go('Give this song the new sound', () => this.renew(), 'renew'))); return c;
  }
  table({ was, now, like, sections }, el) {
    const t = el('table', 'numbers'), head = el('tr', '', ...['Whole mix', 'Before', 'After', 'Usual'].map(x => el('th', '', x))), rows = [['Loudness, LUFS', one(was.loud), one(now.loud), '−14 to −8'], ['Highest peak, dB', plus(was.peak), plus(now.peak), 'below −1'], [like ? 'Off its balance by' : 'Off the average by', `${one(was.far)} dB`, `${one(now.far)} dB`, 'little'], ['Width', `${Math.round(was.wide * 100)} %`, `${Math.round(now.wide * 100)} %`, '3 % or more'], ...(was.range ? [['Loudest section above the usual one', `${one(was.range)} dB`, `${one(now.range)} dB`, 'as before']] : [])];
    t.append(el('thead', '', head), el('tbody', '', ...rows.map(([n, ...v]) => { const h = el('th', '', n); h.scope = 'row'; return el('tr', '', h, ...v.map((x, i) => el('td', i === 2 ? 'dim' : '', x))); }))); return el('div', '', t, el('p', 'dim', `${sections > 1 ? 'Measured in a short piece of every section.' : 'Measured in the whole song.'} The highest peak is the true one, between the samples too, so it can be a little above what the Mixer shows.`));
  }
}
