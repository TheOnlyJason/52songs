import { STOPS } from '../engine.js';
import { finished, markOf } from './mark.js';

const one = x => `${x < 0 ? '−' : ''}${Math.abs(x).toFixed(1)}`, plus = x => `${x > 0.049 ? '+' : ''}${one(x)}`, place = hz => hz >= 1000 ? `${hz / 1000} kHz` : `${hz} Hz`, apart = ({ was, now }) => Math.round((now.loud - was.loud) * 10) / 10;
const louder = m => { const d = apart(m); return Math.abs(d) < 0.3 ? 'as loud as before' : `${one(Math.abs(d))} dB ${d > 0 ? 'louder' : 'softer'}`; };
/** what was done to the whole mix, for somebody who has never seen a mixer */
export function deeds({ did, was, now }) {
  const { strip: s, width, push, held } = did, turn = ([, d], what) => `${what} ${one(Math.abs(d))} dB ${d > 0 ? 'up' : 'down'}`, out = [louder({ was, now })];
  if (s.low) out.push(turn(s.low, 'deep bass')); for (const k of ['a', 'b']) if (s[k]) out.push(turn(s[k], `around ${place(s[k][0])}`)); if (s.high) out.push(turn(s.high, 'highs')); if (width) out.push(width > 0 ? 'a little wider' : 'a little narrower'); if (push > 0.2 || held) out.push('short peaks held back'); const text = out.join(', '); return `${text[0].toUpperCase()}${text.slice(1)}.`;
}
/** the finished sound: one button in the panel of the Mix Doctor, its numbers, and the comparison at equal loudness */
export class Final {
  constructor(doctor) { this.doctor = doctor; this.app = doctor.app; this.equal = true; this.app.takes?.on(() => this.level()); }
  get guide() { const g = this.app.brain?.guide, bands = g?.hook?.bands || g?.bands; return bands ? { name: g.name, bands, loud: g.loud, wide: g.hook?.wide ?? g.wide } : null; }
  get mark() { return finished(this.app.project) ? markOf(this.app.project) : null; }
  /** While the take is open the finished song plays as loud as the unfinished one: the louder of two always seems the better one. */
  level() {
    const { takes, player } = this.app, t = takes?.open, ours = Boolean(this.take && t?.id === this.take), m = ours && this.equal && markOf(t.shown < 0 ? t.lines[t.last + 1].project : this.app.project), k = m ? 10 ** ((m.was.loud - m.now.loud) / 20) : 1, turn = takes?.compare?.on;
    if (turn) { if (turn.t === t && ours) { turn.gain = [1, k]; player.setEvened(turn.gain[turn.side]); } } else if (ours || this.comparing) player.setEvened(this.mark ? k : 1);
    if (ours !== Boolean(this.comparing)) { this.comparing = ours; if (this.doctor.state !== 'busy') this.doctor.draw(); }
  }
  async run(like) {
    const { app, doctor: d } = this, p = app.project; if (app.readOnly) return app.say('This is the original. Switch to My version to change it.'); d.together(); const old = d.state, halt = d.halt = new AbortController(), mine = () => d.halt === halt; d.state = 'final'; d.text = 'Listening to all sections'; d.at = 0; d.resume = old; this.trouble = null; d.draw(true);
    try {
      const [{ finish }, { stretches }] = await Promise.all([import('./finishing.js'), import('./stretch.js')]); if (!mine()) return; const r = await finish(p, { guide: like ? this.guide : null, signal: halt.signal, on: at => { if (mine()) d.busy(at < 0.5 ? 'Listening to all sections' : 'Listening once more, with the finished sound', at); } }); if (!mine()) return;
      d.halt = null; d.state = old; if (app.project !== p) { d.draw(); return app.say('The song has changed meanwhile. Press it again.'); } const text = deeds(r.mark), take = d.propose(like ? `Balanced like ${this.guide.name}` : 'Finished sound', r.project, text); this.take = take?.id; this.equal = true; this.level(); d.draw(true); if (take) { d.loop(stretches(app.project)[0]); d.announce(`The finished sound is in the song. ${text}`); }
    } catch (e) { if (!mine()) return; d.halt = null; d.state = old; if (e.name !== 'AbortError') { this.trouble = d.excuse(e, 'That did not work. Try it again; if that does not help, load the page again.'); } d.draw(true); }
  }
  off() { const { app, doctor: d } = this, m = this.mark; if (!m) return; import('./mark.js').then(({ unfinished }) => { if (app.project.brain?.finish !== m) return; d.propose('Finished sound taken off', unfinished(app.project), 'The whole mix is as it was before.'); d.draw(); }); }
  card({ el, button }) {
    const { app, doctor: d, guide, mark: m } = this, c = el('section', 'whole-mix', el('h4', '', m ? m.like ? `Balanced like ${m.like}` : 'Finished sound' : 'Finish the sound')); if (!STOPS) return null; const still = d.state !== 'new' && d.state !== 'done' || app.readOnly, go = (label, run, k, cls) => { const b = button(label, run, cls); b.dataset.k = k; b.disabled = still; return b; };
    if (!m) c.append(el('p', 'why', 'One press makes the whole mix as loud, clear and even as this song allows, measured against the average of many records. One press takes it back.')); else {
      c.append(el('p', 'why', deeds(m))); if (this.comparing) { c.classList.add('comparing'); const b = button('Same loudness for both', () => { this.equal = !this.equal; this.level(); d.draw(); }); b.dataset.k = 'equal'; b.setAttribute('aria-pressed', String(this.equal)); c.append(el('p', 'row', b), el('p', 'dim', this.equal ? 'Before and after play equally loud now, so that louder does not win by itself. The song keeps its new loudness.' : 'You hear the new loudness as it is.')); } c.append(this.table(m, el));
    }
    if (this.trouble) c.append(el('p', 'warn', this.trouble)); const row = el('p', 'row', go(m ? 'Finish it again' : 'Finish the sound', () => this.run(false), 'final', m || d.state === 'new' ? '' : 'main')); if (guide) row.append(go(`Balance like ${guide.name}`, () => this.run(true), 'like')); if (m && !this.comparing) row.append(go('Take it off', () => this.off(), 'off')); c.append(row);
    if (!guide && app.shell.tools.has('brain') && app.brain?.learnFrom) { const b = button('Add a song you love', () => app.shell.show('brain'), 'plain'); b.dataset.k = 'guide'; c.append(el('p', 'dim', 'It can also go by the balance of a song you love.'), b); } return c;
  }
  table({ was, now, like, sections }, el) {
    const t = el('table', 'numbers'), head = el('tr', '', ...['Whole mix', 'Before', 'After', 'Usual'].map(x => el('th', '', x))), rows = [['Loudness, LUFS', one(was.loud), one(now.loud), '−14 to −8'], ['Highest peak, dB', plus(was.peak), plus(now.peak), 'below −1'], [like ? 'Off its balance by' : 'Off the average by', `${one(was.far)} dB`, `${one(now.far)} dB`, 'little'], ['Width', `${Math.round(was.wide * 100)} %`, `${Math.round(now.wide * 100)} %`, '3 % or more'], ...(was.range ? [['Loudest section above the usual one', `${one(was.range)} dB`, `${one(now.range)} dB`, 'as before']] : [])];
    t.append(el('thead', '', head), el('tbody', '', ...rows.map(([n, ...v]) => { const h = el('th', '', n); h.scope = 'row'; return el('tr', '', h, ...v.map((x, i) => el('td', i === 2 ? 'dim' : '', x))); }))); return el('div', '', t, el('p', 'dim', sections > 1 ? 'Measured in a short piece of every section.' : 'Measured in the whole song.'));
  }
}
