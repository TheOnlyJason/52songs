// Mix Doctor: listens to the hook and a verse, says in plain words what is in the way, and offers a change that has been measured to help.
// ear, measure, examine, remedy, change and stretch do the thinking (pure, most of it in worker.js), checkup.js runs a check-up, chart.js draws, this is the panel. README.md explains it all.
import { index } from '../model.js';
import { STOPS } from '../engine.js';
import { apply } from '../ops.js';
import { check } from './checkup.js';
import { overlap } from './chart.js';

const el = (tag, cls, ...inside) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...inside.filter(x => x !== null && x !== undefined)); return e; };
const button = (label, run, cls = '') => { const b = el('button', cls, label); b.type = 'button'; b.onclick = run; return b; };
const count = n => n === 1 ? 'One thing to look at' : `${n} things to look at`;

export class Doctor {
  constructor(app) {
    this.app = app; this.state = 'new'; this.result = null; this.known = new WeakMap(); this.alone = null; this.open = new Set();
    app.model.on(c => { if (c.kind === 'load') this.forget(); else if (this.result && this.host) this.follow(); }); app.player.on(what => { if (what === 'stop') this.together(); });
  }
  forget() { this.stop(); this.result?.close?.(); this.result = null; this.known = new WeakMap(); this.open.clear(); this.state = 'new'; this.alone = null; this.draw(); }
  stop() { this.halt?.abort(); this.halt = null; }
  /** which fixes are in the song as it is now: {steps: [{id, title, ops}], after?: a check-up of it}. Undo and Redo bring back the same song, so the cards follow them. Null: the song is another one than was heard */
  get now() { return this.known.get(this.app.project) || null; }
  get steps() { return (this.now || this.last)?.steps || []; }
  follow() { const n = this.now; if (n === this.shown) return; if (n) this.last = n; this.shown = n; if (this.state !== 'busy') this.draw(); }
  busy(text, at) { this.text = text; this.at = at; const p = this.host?.querySelector('progress'), t = this.host?.querySelector('.now'); if (!p || !t) return; if (t.textContent !== text) t.textContent = text; if (at === undefined) p.removeAttribute('value'); else p.value = at; }

  async listen() {
    const { app } = this; this.stop(); this.result?.close?.(); const halt = this.halt = new AbortController(), p = app.project; Object.assign(this, { state: 'busy', result: null, trouble: null, text: 'Getting ready', at: 0 }); this.open.clear(); this.draw(true);
    const mine = () => this.halt === halt;
    try {
      const r = await check(p, { notes: app.brain?.notes || [], signal: halt.signal, on: (what, d) => {
        if (!mine()) return; if (what === 'listen') this.busy(`Listening to ${d.name.replace(/\s*\([^)]*\)/g, '')}, every instrument by itself`, d.at * 0.9); if (what === 'found') { this.result = d; this.last = { steps: [] }; this.known = new WeakMap([[d.project, this.last]]); this.tell(d); if (d.found.length) { this.open.add(d.found[0].id); this.state = 'fixing'; } this.draw(); } if (what === 'fix') this.draw();
      } }); if (!mine()) return r.close(); this.result = r; this.state = 'done'; this.halt = null; this.draw();
    } catch (e) { if (!mine()) return; this.halt = null; this.result = null; this.state = 'new'; if (e.name !== 'AbortError') { this.trouble = e.message === 'empty' ? 'There is nothing to listen to yet. Add some notes first.' : e.name === 'NotSupportedError' ? NOT_HERE : 'The check-up broke off. Try it again; if that does not help, load the page again.'; if (e.message !== 'empty') console.warn(`doctor: ${e.stack || e}`); } this.draw(true); }
  }
  /** what was heard goes to the Brain, for every tool */
  tell(r) { const { brain } = this.app; if (!brain?.heard) return; const [hook, verse] = ['hook', 'verse'].map(k => r.heard.find(h => h.key === k)); brain.heard.set('mix', { project: r.project, at: r.at, sections: r.heard, lift: hook && verse ? Math.round((hook.loud - verse.loud) * 10) / 10 : null, found: r.found.map(x => ({ kind: x.kind, title: x.title, tracks: x.tracks, bars: x.bars, hz: x.hz })) }); brain.tell?.(); }

  // ---------------------------------------------------------------- fixes: always as a proposal
  propose(title, project, about) { const { app } = this; return app.takes?.propose({ tool: 'doctor', title, about, versions: [{ project }] }); }
  /** puts the song that was heard with these steps into the project */
  put(title, steps, about, after) {
    const { app } = this, project = this.build(steps); if (!project) { app.say('The song has changed too much for this. Check the mix again.'); return null; } this.known.set(project, { steps, after }); const take = this.propose(title, project, about); if (take && app.project !== project && !this.now) this.known.set(app.project, { steps, after }); this.follow(); return take;
  }
  build(steps) { let p = this.result.project; for (const s of steps) { const r = apply(p, s.ops); if (r.failed.length) return null; p = r.project; } return p; }
  use(x) { if (!this.now) return this.app.say('The song has changed since this check. Check it again first.'); if (this.put(x.fix.title, [...this.steps, { id: x.id, title: x.fix.title, ops: x.fix.ops }], x.title)) this.hear(x); }
  back(id) {
    const { app, steps } = this, s = steps.find(q => q.id === id), rest = steps.filter(q => q !== s); if (!this.now) return app.say('The song has changed since then. Undo takes back the last steps.');
    this.put(`Taken back: ${s.title}`, rest);
  }
  async everything() {
    const { app } = this, r = this.result; if (!this.now || this.steps.length) return this.listen(); const halt = this.halt = new AbortController(); this.state = 'mending'; this.text = 'Working out what fits together'; this.at = undefined; this.draw(true);
    try {
      const m = await r.mend({ signal: halt.signal, on: (what, d) => { if (this.halt === halt && what === 'listen') this.busy('Listening once more, with all fixes', d.at); } }); if (this.halt !== halt) return; this.halt = null; this.state = 'done';
      const worse = m.after && m.after.found.some(x => !r.found.some(o => o.id === x.id && o.score >= x.score - 0.05)); if (!m.after || worse || app.project !== r.project) { this.draw(); return app.say(app.project !== r.project ? 'The song has changed meanwhile. Check it again.' : 'Together these fixes get in each other\'s way. Try them one by one.'); }
      if (!this.put(m.steps.length === 1 ? m.steps[0].title : `Mix Doctor: ${m.steps.length} fixes`, m.steps, m.steps.map(s => s.title).join('. '), m.after)) return this.draw(); this.tell(m.after); this.draw(true); this.loop(r.stretches[0]);
    } catch (e) { if (this.halt !== halt && this.halt) return; this.halt = null; this.state = 'done'; if (e.name !== 'AbortError') { console.warn(`doctor: ${e.stack || e}`); app.say('That did not work. Try the fixes one by one.'); } this.draw(); }
  }

  // ---------------------------------------------------------------- hearing it
  /** repeats up to eight bars of a stretch */
  loop(s) { const { app } = this, b = app.project.bar, from = s.from, to = Math.min(s.to, from + 8 * b); app.set({ mode: 'song', loop: [from, to], looping: true }); const p = app.player; if (!p.playing || p.position < from || p.position >= to) { p.seek(from); if (!p.playing) p.play().catch(() => {}); } }
  hear(x) { const s = this.result.stretches.find(q => q.key === x.key); this.together(); if (s) this.loop(s); }
  /** only the instruments of a finding, of the drums only the kick. Nothing is written into the song: the player gets a version of its own until it stops */
  only(x) {
    const { app } = this, p = app.project, kick = x.kind === 'clash' ? app.brain?.facts?.drums : null, ids = new Set(x.tracks), t = kick && index(p).tracks.get(kick.track); if (this.alone === x.id) { this.together(); app.player.stop(true); return; }
    this.together(); this.loop(this.result.stretches.find(q => q.key === x.key)); app.player.update({ ...p, tracks: p.tracks.map(k => ({ ...k, solo: ids.has(k.id), mute: ids.has(k.id) ? false : k.mute })), patterns: t ? p.patterns.map(q => q.track === t.id ? { ...q, notes: q.notes.filter(n => t.voices[n.x || 0]?.row === kick.kick) } : q) : p.patterns }); this.alone = x.id; this.marks();
  }
  together() { if (!this.alone) return; this.alone = null; this.app.player.update(this.app.project); this.marks(); }
  marks() { for (const b of this.host?.querySelectorAll('[data-only]') || []) b.setAttribute('aria-pressed', String(b.dataset.only === this.alone)); }

  // ---------------------------------------------------------------- the panel
  panel(host) { this.host = host; host.tabIndex = -1; this.draw(true); return { hidden: () => { this.together(); } }; }
  draw(top) {
    const { host } = this; if (!host) return; const { state } = this, y = host.scrollTop, on = document.activeElement?.closest?.('[data-k]'), key = on && host.contains(on) ? on.dataset.k : null, out = []; if (state === 'new') out.push(...this.hello()); else if (state === 'busy') out.push(this.wait('Stop'));
    else { if (state === 'mending') out.push(this.wait('Stop')); out.push(...this.report()); } host.replaceChildren(...out); host.scrollTop = top ? 0 : y; if (key) host.querySelector(`[data-k="${CSS.escape(key)}"]`)?.focus({ preventScroll: true }); this.marks();
  }
  hello() {
    const out = [el('p', '', 'Listens to the hook and a verse, every instrument by itself, and says what gets in the way and how to fix it.')]; if (this.trouble) out.push(el('p', 'warn', this.trouble)); if (!STOPS) { if (!this.trouble) out.push(el('p', 'warn', NOT_HERE)); return out; }
    const b = button('Check the mix', () => this.listen(), 'main'); b.dataset.k = 'go'; out.push(el('p', 'row', b), el('p', 'dim', 'Takes about ten seconds. Nothing in the song changes until you say so.')); return out;
  }
  wait(label) { const p = el('progress'); p.max = 1; if (this.at !== undefined) p.value = this.at; const now = el('p', 'now', this.text || ''); now.setAttribute('role', 'status'); const b = button(label, () => { const mending = this.state === 'mending'; this.stop(); this.state = mending ? 'done' : 'new'; this.draw(true); }); b.dataset.k = 'go'; p.setAttribute('aria-label', 'Progress'); return el('div', 'wait', now, p, b); }
  /** a finding is dealt with when its own fix is in the song, or when the song was heard again without it */
  fixed(x) { const a = this.now?.after; return a ? !a.found.some(q => q.id === x.id) : this.steps.some(s => s.id === x.id); }
  report() {
    const r = this.result, { found } = r, out = [], after = this.now?.after, open = found.filter(x => !this.fixed(x)), fixing = this.state === 'fixing', busy = this.state !== 'done'; const head = el('h3', '', !found.length ? 'Looks good' : after && !after.found.length ? 'Better: nothing left to fix' : open.length ? count(open.length) : 'All of it is taken care of'); out.push(head);
    if (!found.length) out.push(el('p', '', 'Nothing gets in the way of anything else in the parts that were checked. The numbers are below.'));
    const row = el('p', 'row'), fixable = open.filter(x => x.fix).length; if (fixing) out.push(el('p', 'dim now', 'Trying out fixes and measuring them')); if (fixable > 1 && !this.steps.length && this.now && !busy) { const b = button('Fix everything', () => this.everything(), 'main'); b.dataset.k = 'all'; row.append(b); } if (!busy) { const b = button('Check again', () => this.listen()); b.dataset.k = 'go'; row.append(b); } if (row.childNodes.length) out.push(row);
    const stale = el('p', 'warn stale', 'The song has changed since this check.'); stale.hidden = Boolean(this.now); out.push(stale);
    if (this.steps.length && this.now) out.push(el('div', 'steps', el('p', 'dim', after ? 'In the song now, measured together:' : 'In the song now. Check again to measure them together:'), el('ul', '', ...this.steps.map(s => { const b = button('Take back', () => this.back(s.id)); b.dataset.k = `back ${s.id}`; b.setAttribute('aria-label', `Take back: ${s.title}`); b.disabled = busy; return el('li', '', el('span', '', s.title), b); }))));
    out.push(...found.map(x => this.card(x)), this.numbers()); return out;
  }
  card(x) {
    const { app } = this, t = index(app.project).tracks, name = id => id === 'kick' ? 'Kick' : id === 'rest' ? 'Everything else' : t.get(id)?.name ?? id, done = this.fixed(x), c = el('article', `card${done ? ' done' : ''}`, el('h4', '', x.title), el('p', 'why', x.text)); if (done) { c.append(el('p', 'ok', this.now?.after ? 'Fixed, measured again' : 'The fix is in the song')); return c; }
    if (x.picture) { const show = this.open.has(x.id), b = button(show ? 'Hide the picture' : 'Show the picture', () => { show ? this.open.delete(x.id) : this.open.add(x.id); this.draw(); }, 'plain'); b.dataset.k = `see ${x.id}`; b.setAttribute('aria-expanded', String(show)); if (show) c.append(overlap(x.picture.map(l => ({ name: name(l.id), db: l.db })), x.hz, x.kind)); c.append(b); }
    const pair = x.tracks.length && !['lost', 'lopsided', 'hollow'].includes(x.kind), row = el('p', 'row'); if (x.fix) c.append(el('p', 'fix', x.fix.title, x.fix.gone ? null : el('span', 'dim', ' (helps, but does not solve all of it)'))); else if (x.fix === null) c.append(el('p', 'dim', this.result.found.filter(q => q.fix).length > 1 ? 'No single change that was tried helps enough here. Fix everything may: it takes one trouble after the other.' : 'No single change that was tried helps enough here. Changing the notes or the sound may.')); else c.append(el('p', 'dim', 'Looking for a fix'));
    if (x.fix) { const b = button('Try this fix', () => this.use(x), 'main'); b.dataset.k = `fix ${x.id}`; b.disabled = this.state === 'mending' || app.readOnly || !this.now; row.append(b); }
    if (pair) { const b = button(x.tracks.length > 1 ? 'Only these two' : 'Only this one', () => this.only(x)); b.dataset.k = `only ${x.id}`; b.dataset.only = x.id; row.append(b); } else { const b = button('Listen', () => this.hear(x)); b.dataset.k = `hear ${x.id}`; row.append(b); } c.append(row); return c;
  }
  numbers() {
    const now = this.now?.after?.vitals, t = el('table', 'numbers'), cell = (tag, text, cls) => el(tag, cls, text), head = el('tr', '', cell('th', 'Measured'), cell('th', now ? 'Before' : 'Here'), ...(now ? [cell('th', 'After')] : []), cell('th', 'Usual')); t.append(el('thead', '', head)); const body = el('tbody'); for (const v of this.result.vitals) { const a = now?.find(q => q.id === v.id), mark = q => el('td', q.ok ? '' : 'off', q.value); const n = el('th', '', v.name); n.scope = 'row'; body.append(el('tr', '', n, mark(v), ...(now ? [a ? mark(a) : el('td')] : []), cell('td', v.usual, 'dim'))); } t.append(body);
    const [a, b] = this.result.stretches; return el('div', '', t, el('p', 'dim', `Measured in ${a.name.replace(/\s*\([^)]*\)/g, '')}${b ? ` and ${b.name.replace(/\s*\([^)]*\)/g, '')}` : ''}, up to 20 seconds of each. Numbers are a guide: your ears decide.`));
  }
}
const NOT_HERE = 'This browser cannot work out the instruments one by one, so the Mix Doctor cannot listen here. It works in Chrome, Edge and Safari.';

export function install(app) { const d = app.doctor = new Doctor(app); app.shell.side({ id: 'doctor', name: 'Mix Doctor', short: 'Mix', icon: 'doctor', order: 40, open: host => d.panel(host) }); app.adds.more.push(() => [{ label: 'Check the mix', run: () => { app.shell.show('doctor'); if (STOPS) d.listen(); } }]); }
