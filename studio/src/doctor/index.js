import { index } from '../model.js';
import { STOPS } from '../engine.js';
import { apply } from '../ops.js';
import { overlap } from './chart.js';
import { Away } from './away.js';
import { Final, deeds } from './final.js';
import { against, byHand, inFull, spoken } from './say.js';
import { bring } from '../arrive.js';

const el = (tag, cls, ...inside) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...inside.filter(x => x !== null && x !== undefined)); return e; };
const button = (label, run, cls = '') => { const b = el('button', cls, label); b.type = 'button'; b.onclick = run; return b; };
const count = n => n === 1 ? 'One thing to look at' : `${n} things to look at`;

export class Doctor {
  constructor(app) {
    this.app = app; this.state = 'new'; this.result = null; this.known = new WeakMap(); this.alone = null; this.open = new Set(); this.final = new Final(this); this.away = new Away(this); this.hand = new Map(); this.fine = new Map(); this.mixed = this.waits = null; this.wide = false; this.did = false;
    app.model.on(c => { if (c.kind === 'load') this.forget(); }); app.on(what => { if (what.has('project')) this.follow(); }); app.player.on(what => { if (what === 'stop') { this.silenced = true; this.together(); this.later(); } }); let was = null; app.takes?.on(() => { const t = app.takes.open; if (was?.tool === 'doctor' && !t) this.restore(); was = t; this.later(); });
  }
  forget() { this.stop(); this.mixed = this.waits = null; this.away.forget(); this.glance = null; this.final.trouble = this.trouble = null; this.result?.close?.(); this.result = null; this.known = new WeakMap(); this.open.clear(); this.fine.clear(); this.state = 'new'; this.alone = null; this.draw(); }
  stop() { this.halt?.abort(); this.halt = null; this.caught(); this.release(); }
  /** what Mix it has set going for the wait ends with it */
  release() { if (this.began && this.ours) this.app.player.pause(); if (this.began) this.restore(); this.began = false; }
  // Keyed by the project itself: Undo and Redo bring back the same object, so the cards follow them.
  get now() { return this.known.get(this.app.project) || null; }
  get high() { return this.result?.vitals.some(v => v.id === 'peak' && !v.ok); }
  get steps() { return (this.now || this.last)?.steps || []; }
  follow() {
    this.together();   // closing a take says 'project' without a change of the song: then the player still has the reduced one
    this.away.follow();
    if (this.state !== 'final' && this.final.trouble) { this.final.trouble = null; if (this.state !== 'busy') this.draw(); } this.final.level(); const n = this.now, seen = `${Boolean(n)} ${this.app.readOnly} ${JSON.stringify(this.final.mark)} ${JSON.stringify(this.app.project.mix)}`; if (!this.result) { if (seen !== this.seen && this.state === 'new') { this.seen = seen; this.draw(); } return; } if (n === this.shown && seen === this.seen) return; if (n) this.last = n; this.shown = n; this.seen = seen; if (this.state !== 'busy' && this.state !== 'final') this.draw();
  }
  busy(text, at) { this.text = text; this.at = at; const p = this.host?.querySelector('progress'), t = this.host?.querySelector('.now'); if (!p || !t) return; if (t.textContent !== text) t.textContent = text; if (at === undefined) p.removeAttribute('value'); else p.value = at; }

  /** Everything with one press (mixing.js). Resolves to the sentence that says what one hears now, or why there is none: Claude presses it, too */
  async mix() {
    const { app } = this, tell = text => { app.say(text); return text; }; if (app.readOnly) return tell('This is the original. Switch to My version to change it.'); if (!STOPS) return tell(NOT_HERE); if (app.project.tracks.some(t => t.solo && !t.mute)) return tell(SAY.solo); this.together(); this.stop(); this.away.forget(); this.result?.close?.(); const halt = this.halt = new AbortController(), p = app.project; Object.assign(this, { state: 'mixing', result: null, last: null, shown: null, mixed: null, waits: null, trouble: null, glance: null, text: 'Listening to every instrument', at: 0 }); this.draw(true); const asked = this.decision();
    try {
      const { carried, hookOf, mix } = await bring('doctor/mixing.js'); if (this.halt !== halt) return ''; const hook = hookOf(p); if (hook && !app.player.playing) { this.loop(hook); this.began = true; } const m = await mix(p, { heard: q => { if (this.halt === halt && app.project === p && this.ours) { this.ahead = { from: p, to: q }; app.player.update(q); return true; } return false; }, notes: app.brain?.notes || [], hand: byHand(app.model, app.takes?.list), signal: halt.signal, on: (text, at) => { if (this.halt === halt) this.busy(text, at); } }); if (this.halt !== halt) return ''; this.state = 'new';
      const put = () => { const now = app.project === p ? m : carried(m, app.project, p); if (now) return this.mixedIn({ ...m, ...now }, now.project); this.caught(); this.release(); this.draw(true); return tell('The song has other parts now than when you pressed. Press Mix it once more.'); };
      this.halt = null; this.waits = { put, asked }; if (this.free) return this.come(); this.caught(); this.draw(true); app.say('The mix is ready', app.engaged ? undefined : { label: 'Hear it', run: () => this.hearIt() }); return 'The mix is ready. It comes in when the music stops.';
    } catch (e) { if (this.halt !== halt) return ''; this.halt = null; this.state = 'new'; this.caught(); this.release(); if (e.name === 'AbortError') { this.draw(true); return ''; } this.trouble = this.excuse(e, 'The mix could not be made. Press it once more; if that does not help, load the page again.'); this.draw(true); return tell(this.trouble); }
  }
  /** is it this panel's own loop that plays? Then nobody is listening to anything else */
  get ours() { const { app } = this; return !app.engaged && app.player.playing && Boolean(this.region) && app.state.loop === this.region; }
  /** the change that is open, and which side of it is heard */
  decision() { const t = this.app.takes?.open; return t ? `${t.id} ${t.shown}` : ''; }
  /** Somebody listens, sings, films themselves or has not decided about another change yet: nothing moves and nothing changes until they have, or ask for it. With a change that was open already when they pressed Mix it, that press was the decision */
  get free() { const { app, waits: w } = this, open = this.decision(); return Boolean(w) && !app.engaged && (this.ours || !app.player.playing) && (!open || open === w.asked); }
  later() { if (this.waits) setTimeout(() => { if (this.free) this.come(); }, 700); }
  come() { const w = this.waits; this.waits = null; return w.put(); }
  hearIt() { const { app } = this, open = this.decision(); if (!this.waits || app.engaged) return; if (open && open !== this.waits.asked) return app.say('First keep or undo the change that is open. Then the mix comes in'); this.come(); }
  mixedIn(m, project) {
    const { app } = this, here = this.ours; this.began = false; this.final.equal = true; this.mixed = { ...m, project }; this.ahead = null; const take = this.propose('Mixed', project, 'Notes, words and parts are as they were.'); if (!take) { this.mixed = null; this.draw(true); app.say('The song is mixed like this already.'); return 'The song is mixed like this already.'; }
    this.mixed.from = take.lines[0].project; this.mixed.of = new Set([...take.lines.map(l => l.project), app.project]); this.final.level(); this.draw(true); this.announce(m.said); if (here) this.loop(m.check.stretches[0]); else { this.restore(); if (!app.player.playing) app.takes.itself?.taken(); } setTimeout(() => { const at = this.host?.getBoundingClientRect(); if (app.takes.open === take && !(at?.height && at.top < innerHeight - 200)) app.say(m.said); }, 600); return m.said;
  }
  async listen() {
    const { app } = this; this.together(); this.stop(); this.away.forget(); this.result?.close?.(); this.last = this.shown = null; this.hand = byHand(this.app.model, this.app.takes?.list); const halt = this.halt = new AbortController(), p = app.project; Object.assign(this, { state: 'busy', result: null, trouble: null, surveyed: false, glance: null, text: 'Getting ready', at: 0 }); this.open.clear(); this.draw(true);
    const mine = () => this.halt === halt;
    try {
      const { check } = await bring('doctor/checkup.js'); if (!mine()) return; const r = await check(p, { notes: app.brain?.notes || [], signal: halt.signal, on: (what, d) => {
        if (!mine()) return; if (what === 'listen') this.busy(`Listening to ${d.name.replace(/\s*\([^)]*\)/g, '')}, every instrument by itself`, d.at * 0.9); if (what === 'glance' && this.state === 'busy') { this.glance = d; this.draw(); if (d.found.length) this.announce(`Already heard: ${d.found.map(x => x.title).join('. ')}`); } if (what === 'found') { this.glance = null; this.result = d; this.last = this.shown = { steps: [] }; this.known = new WeakMap([[d.project, this.last]]); this.tell(d); if (d.found.length) this.open.add(d.found[0].id); this.state = 'fixing'; this.rest = ''; this.draw(); } if (what === 'fix') this.draw(); if (what === 'sections') this.more(d.at); if (what === 'more') { this.surveyed = true; this.draw(); }
      } }); if (!mine()) return r.close(); this.result = r; this.state = 'done'; this.halt = null; this.tell(r); this.draw(); app.say(r.found.length ? `This gets in the way: ${r.found[0].title}${r.found.length > 1 ? '. There is more in the list' : ''}` : this.high ? HIGH : 'Everything comes through'); if (!this.away.run) this.away.look();
    } catch (e) { if (!mine()) return; this.halt = null; this.result = null; this.state = 'new'; if (e.name !== 'AbortError') this.trouble = this.excuse(e, 'The check-up broke off. Try it again; if that does not help, load the page again.'); this.draw(true); }
  }
  excuse(e, other) { if (SAY[e.message]) return SAY[e.message]; if (e.name === 'NotSupportedError') return NOT_HERE; console.warn(`doctor: ${e.stack || e}`); return other; }
  more(at) { const text = `Listening to all sections: ${Math.round(at * 100)} %`; if (this.rest === '' || !this.host?.querySelector('.now')) { this.rest = text; this.draw(); } else { this.rest = text; this.host.querySelector('.now').textContent = text; } }
  tell(r) { const { brain } = this.app; if (!brain?.heard) return; const [hook, verse] = ['hook', 'verse'].map(k => r.heard.find(h => h.key === k)); brain.heard.set('mix', { project: r.project, at: r.at, sections: r.heard, lift: hook && verse ? Math.round((hook.loud - verse.loud) * 10) / 10 : null, found: r.found.map(x => ({ kind: x.kind, title: x.title, tracks: x.tracks, bars: x.bars, hz: x.hz })) }); brain.tell?.(); }

  asks(x) { return against(x, this.hand); }
  // a yes counts as long as the instrument stays where it was put
  agreed(x) { const a = this.asks(x); return Boolean(a) && this.fine.get(x.id) === this.level(a); }
  level(a) { return a.id ? index(this.app.project).tracks.get(a.id)?.vol ?? 1 : 'section'; }
  leave(x) { const a = this.asks(x); this.fine.set(x.id, this.level(a)); this.draw(); this.announce('It stays as it is.'); }
  propose(title, project, about) { const { app } = this; return app.takes?.propose({ tool: 'doctor', title, about, versions: [{ project }] }); }
  put(title, steps, about, after) {
    const { app } = this, project = this.build(steps); if (!project) { app.say('The song has changed too much for this. Check the mix again.'); return null; } this.known.set(project, { steps, after }); const take = this.propose(title, project, about); if (take && app.project !== project && !this.now) this.known.set(app.project, { steps, after }); this.follow(); return take;
  }
  build(steps) { let p = this.result.project; for (const s of steps) { const r = apply(p, s.ops); if (r.failed.length) return null; p = r.project; } return p; }
  // the change opens a bar elsewhere, which draws the page anew and would take the focus along
  hold(mine, id) { const { host } = this; if (mine && !host.contains(document.activeElement)) ([...host.querySelectorAll('.card, .away')].find(c => c.dataset.card === id) || host).focus({ preventScroll: true }); }
  use(x) { const mine = this.host?.contains(document.activeElement); if (!this.now) return this.app.say('The song has changed since this check. Check it again first.'); if (this.put(inFull(x.fix.title), [...this.steps, { id: x.id, title: x.fix.title, ops: x.fix.ops }], x.title)) this.hear(x); this.hold(mine, x.id); }
  back(k) {
    const { app, steps } = this, s = steps[k], rest = steps.filter(q => q !== s), mine = this.host.contains(document.activeElement); if (!this.now) return app.say('The song has changed since then. Undo takes back the last steps.');
    this.put(`Taken back: ${inFull(s.title)}`, rest); this.hold(mine, s.id);
  }
  async everything() {
    const { app } = this, r = this.result; if (app.readOnly) return app.say('This is the original. Switch to My version to change it.'); if (!this.now || this.steps.length) return app.say('The song has changed since this check. Check it again first.'); this.together(); this.silenced = false; const halt = this.halt = new AbortController(); this.state = 'mending'; this.text = 'Working out what fits together'; this.at = undefined; this.draw(true);
    try {
      const m = await r.mend({ signal: halt.signal, skip: r.found.filter(x => this.asks(x)).map(x => x.id), on: (what, d) => { if (this.halt === halt && what === 'listen') this.busy('Listening once more, with all fixes', d.at); } }); if (this.halt !== halt) return; this.halt = null; this.state = 'done';
      const worse = m.after && m.after.found.some(x => !r.found.some(o => o.id === x.id && o.score >= x.score - 0.05)); if (!m.after || worse || app.project !== r.project) { this.draw(); return app.say(app.project !== r.project ? 'The song has changed meanwhile. Check it again.' : 'Together these fixes get in each other\'s way. Try them one by one.'); }
      if (!this.put(m.steps.length === 1 ? inFull(m.steps[0].title) : `Mix Doctor: ${m.steps.length} fixes`, m.steps, m.steps.map(s => inFull(s.title)).join('. '), m.after)) return this.draw(); this.tell(m.after); this.draw(true); this.announce(`${m.steps.length === 1 ? 'One fix is' : `${m.steps.length} fixes are`} in the song.`); this.quietly(r.stretches[0]);
    } catch (e) { if (this.halt !== halt) return; this.halt = null; this.state = 'done'; if (e.name !== 'AbortError') { console.warn(`doctor: ${e.stack || e}`); app.say('That did not work. Try the fixes one by one.'); } this.draw(); }
  }

  loop(s) { const { app } = this; if (app.engaged) return; const b = app.project.bar, from = s.from, to = Math.min(s.to, from + 8 * b), { mode, loop, looping } = app.state; if (!this.region || loop !== this.region) this.before = { mode, loop, looping }; this.region = [from, to]; app.set({ mode: 'song', loop: this.region, looping: true }); const p = app.player; if (!p.playing || p.position < from || p.position >= to) { p.seek(from); if (!p.playing) p.play().catch(() => {}); } }
  /** after a wait: only where nothing else plays */
  quietly(s) { if (this.ours || !this.silenced && !this.app.player.playing) this.loop(s); }
  // unless the person has marked another part meanwhile
  restore() { const { app } = this; if (this.region && app.state.loop === this.region) app.set(this.before); this.region = null; }
  hear(x) { const b = this.app.project.bar, s = x.kind === 'jump' ? { from: Math.max((x.bars[0] - 3) * b, 0), to: x.bars[1] * b } : this.result.stretches.find(q => q.key === x.key); this.together(); if (s) this.loop(s); }
  // Soloing through the song itself would be an edit and a step for Undo, so only the player gets this version.
  only(x) {
    const { app } = this, p = app.project, kick = x.kind === 'clash' ? app.brain?.facts?.drums : null, ids = new Set(x.tracks), t = kick && index(p).tracks.get(kick.track); if (this.alone === x.id) { this.together(); app.player.stop(true); return; }
    this.together(); this.loop(this.result.stretches.find(q => q.key === x.key)); app.player.update({ ...p, tracks: p.tracks.map(k => ({ ...k, solo: ids.has(k.id), mute: ids.has(k.id) ? false : k.mute })), patterns: t ? p.patterns.map(q => q.track === t.id ? { ...q, notes: q.notes.filter(n => t.voices[n.x || 0]?.row === kick.kick) } : q) : p.patterns }); this.alone = x.id; this.marks();
  }
  together() { if (!this.alone) return; this.alone = null; this.app.player.update(this.app.project); this.marks(); }
  /** the player goes back from the version it was ahead with */
  caught() { const { ahead, app } = this; this.ahead = null; if (ahead && app.project === ahead.from && app.player.project === ahead.to) app.player.update(ahead.from); }
  marks() { for (const b of this.host?.querySelectorAll('[data-only]') || []) b.setAttribute('aria-pressed', String(b.dataset.only === this.alone)); }

  panel(host) { this.host = host; host.tabIndex = -1; this.live = el('p', 'live'); this.live.setAttribute('role', 'status'); this.draw(true); return { hidden: () => { this.together(); this.restore(); } }; }
  // Screen readers only announce changes in an element that stays, and the rest of the panel is drawn anew.
  announce(text) { if (this.live) this.live.textContent = text; }
  draw(top) {
    const { host } = this; if (!host) return; const { state } = this, y = host.scrollTop, on = document.activeElement?.closest?.('[data-k], .card, .away'), mine = on && on !== host && host.contains(on), key = mine ? on.dataset.k : null, card = mine && on?.closest?.('.card, .away')?.dataset.card, place = c => [...host.querySelectorAll('.card, .away')].find(e => e.dataset.card === c), was = card && place(card)?.getBoundingClientRect().top, out = []; if (state === 'new') out.push(...this.hello()); else if (state === 'busy') out.push(this.wait('Stop'), ...this.early()); else if (state === 'mixing') out.push(this.wait('Stop'));
    else if (state === 'final' && !this.result) out.push(this.wait('Stop'));
    else { if (state === 'mending' || state === 'final') out.push(this.wait('Stop')); out.push(...this.report()); } if (this.live.parentNode !== host) host.replaceChildren(this.live); for (const e of [...host.children]) if (e !== this.live) e.remove(); host.append(...out); host.scrollTop = top ? 0 : y; const now = card && place(card); if (now && !top) host.scrollTop += now.getBoundingClientRect().top - was;
    if (mine) { const again = key && host.querySelector(`[data-k="${CSS.escape(key)}"]`); (again && !again.disabled ? again : now || host.querySelector('[data-k=go]') || host).focus({ preventScroll: true }); } this.marks();
  }
  /** the one press, or what it has done */
  one() {
    const { app, mixed: m } = this, c = el('section', 'one'); if (this.waits) { const b = button('Hear it', () => this.hearIt(), 'main'); b.dataset.k = 'mix'; c.append(el('h4', '', 'The mix is ready'), el('p', 'why', 'It comes in when the music stops, or at once if you want.'), el('p', 'row', b)); return c; } const press = (label, cls) => { const b = button(label, () => this.mix(), cls); b.dataset.k = 'mix'; b.disabled = app.readOnly || !STOPS; return b; }; if (!m?.of?.has(app.project) || app.project === m.from && !app.takes?.open) { c.append(el('h4', '', 'Mix it'), el('p', 'why', 'One press: every instrument is heard by itself, what gets in the way is put right, and the song becomes as loud as other songs. It takes up to a minute, and nothing changes before it is done. Notes, words and parts stay as they are.'), el('p', 'row', press('Mix it', 'main'))); return c; }
    const did = el('details', 'did', el('summary', '', 'What I did'), el('ul', '', ...m.list.map(x => el('li', '', x))), el('p', 'dim', 'Before and After play equally loud here, so that louder does not win by itself.')); did.open = this.did; did.ontoggle = () => { this.did = did.open; }; if (m.left.length) did.append(el('p', 'dim', `Not solved: ${m.left.map(x => x.title).join('. ')}. Another sound for it, or other notes, may help.`)); const seen = this.final.measured({ el, button }); did.append(el('details', '', el('summary', '', 'The numbers'), el('ul', '', ...m.steps.map(s => el('li', '', this.told(s.title))), el('li', '', deeds(m.mark))), ...(seen || [])));
    c.append(el('h4', '', 'Mixed'), el('p', 'said', m.said), did); const lost = m.left.find(x => x.kind === 'masked' || x.kind === 'lost'), t = lost && index(app.project).tracks.get(lost.tracks[0]); if (t?.kind === 'notes' && app.sounds?.open && !app.readOnly) { const b = button(`Another sound for ${t.name.replace(/^[A-Z](?=[a-z])/, x => x.toLowerCase())}`, () => app.sounds.open({ track: t.id })); b.dataset.k = 'sound'; c.append(el('p', 'row', b)); } return c;
  }
  hello() {
    const top = STOPS && this.one(), shown = top && top.querySelector('.did'), f = shown ? null : this.final.card({ el, button }), out = top ? [top] : [], deep = el('details', 'deep', el('summary', '', 'One thing at a time')); deep.open = this.wide || Boolean(f && this.final.comparing); deep.ontoggle = () => { this.wide = deep.open; }; if (this.trouble) out.push(el('p', 'warn', this.trouble)); if (!STOPS) { if (!this.trouble) out.push(el('p', 'warn', NOT_HERE)); out.push(this.away.card({ el, button })); return out; }
    if (f && this.final.comparing) deep.append(f); deep.append(el('p', '', 'Listens to the hook and a verse, every instrument by itself, then to all sections, and says what gets in the way and how to fix it.')); const b = button('Check the mix', () => this.listen()); b.dataset.k = 'go'; deep.append(el('p', 'row', b), el('p', 'dim', 'The first results come after about three seconds, the fixes some ten seconds later. Nothing in the song changes until you say so.')); if (f && !this.final.comparing) deep.append(f); deep.append(this.away.card({ el, button })); out.push(deep); return out;
  }
  early() {
    const g = this.glance; if (!g) return []; const measured = `Measured in the first ${g.bars[1] - g.bars[0] + 1} bars of ${g.name.replace(/\s*\([^)]*\)/g, '')}. More to come.`;
    return g.found.length ? [el('h3', '', 'Already heard'), ...g.found.map(x => el('article', 'card', el('h4', '', x.title), el('p', 'why', x.text)))] : [el('h3', '', 'Nothing in the way so far'), this.values(g.vitals), el('p', 'dim', measured)];
  }
  wait(label) { const p = el('progress'); p.max = 1; if (this.at !== undefined) p.value = this.at; const now = el('p', 'now', this.text || ''); now.setAttribute('role', 'status'); const b = button(label, () => { const next = { mending: 'done', final: this.resume, mixing: 'new' }[this.state] || 'new'; this.stop(); this.glance = null; this.state = next; this.draw(true); }); b.dataset.k = 'go'; p.setAttribute('aria-label', 'Progress'); return el('div', 'wait', now, p, b); }
  fixed(x) { const a = this.now?.after; return a ? !a.found.some(q => q.id === x.id) : this.steps.some(s => s.id === x.id || (x.fix && JSON.stringify(s.ops) === JSON.stringify(x.fix.ops))); }
  // a fix that the engine has not confirmed yet may still be withdrawn
  fix(x) { return x.fix && !x.fix.proof ? undefined : x.fix; }
  report() {
    const f = this.final.card({ el, button }), first = f && this.final.comparing, r = this.result, { found } = r, out = first ? [f] : [], after = this.now?.after, open = found.filter(x => !this.fixed(x) && !this.agreed(x)), fixing = this.state === 'fixing', busy = this.state !== 'done'; const head = el('h3', '', !found.length ? fixing ? 'Nothing found so far' : this.high ? HIGH : 'No faults found' : after && !after.found.length ? 'Better: nothing left to fix' : open.length ? count(open.length) : after || this.steps.every(s => r.found.find(x => x.id === s.id)?.fix?.gone !== false) ? 'All of it is taken care of' : 'The fixes are in. Check again to see what is left'); out.push(head);
    if (!found.length && !fixing) out.push(el('p', '', 'Nothing gets in the way of anything else in the parts that were checked. The numbers are below.')); if (this.high && !fixing) out.push(el('p', '', `The highest peak is so close to the top that an MP3 can go over it and crackle on some players. ${this.app.readOnly ? 'Finish the sound, in My version, holds' : 'Finish the sound holds'} it back.`));
    const row = el('p', 'row'), fixable = open.filter(x => this.fix(x) && !this.asks(x)).length; if (fixing) out.push(el('p', 'dim now', this.rest || 'Trying out fixes and measuring them')); if (fixable > 1 && !this.steps.length && this.now && !busy && !this.app.readOnly) { const b = button('Fix everything', () => this.everything(), 'main'); b.dataset.k = 'all'; row.append(b); } if (!busy) { const b = button('Check again', () => this.listen()); b.dataset.k = 'go'; row.append(b); } if (row.childNodes.length) out.push(row);
    const stale = el('p', 'warn stale', 'The song has changed since this check.'); stale.hidden = Boolean(this.now); out.push(stale);
    if (this.steps.length && this.now) out.push(el('div', 'applied', el('p', 'dim', after ? 'In the song now, measured together:' : 'In the song now. Check again to measure them together:'), el('ul', '', ...this.steps.map((s, k) => { const b = button('Take back', () => this.back(k)); b.dataset.k = `back ${s.id} ${k}`; b.setAttribute('aria-label', `Take back: ${s.title}`); b.disabled = this.state === 'mending' || this.app.readOnly; return el('li', '', this.told(s.title), b); }))));
    const cards = found.filter(x => !this.agreed(x)).map(x => this.card(x)), rest = f && !first ? [f] : []; out.push(...(open.length ? [...cards, ...rest] : [...rest, ...cards])); out.push(this.away.card({ el, button }), this.numbers()); return out;
  }
  told(title) { const { text, size } = spoken(title); return el('span', '', text, size ? el('small', 'dim', ` ${size}`) : null); }
  card(x) {
    const { app } = this, t = index(app.project).tracks, name = id => id === 'kick' ? 'Kick' : id === 'rest' ? 'Everything else' : t.get(id)?.name ?? id, asks = this.asks(x), done = this.fixed(x), c = el('article', `card${done ? ' done' : ''}`, el('h4', '', asks ? asks.id ? `${name(asks.id)} is very ${asks.way} now. Is that what you want?` : `${x.title}. Is that what you want?` : x.title), el('p', 'why', asks ? `You turned it ${asks.way === 'quiet' ? 'down' : 'up'}, by hand or with a wish. ${asks.id ? `${x.title}. ` : ''}${x.text}` : x.text)), fix = this.fix(x), after = this.now?.after; c.dataset.card = x.id; c.tabIndex = -1; if (done) { c.append(el('p', 'ok', this.now?.after ? 'Fixed, measured again' : 'The fix is in the song')); return c; }
    if (x.picture) { const show = this.open.has(x.id), b = button(show ? 'Hide the picture' : 'Show the picture', () => { show ? this.open.delete(x.id) : this.open.add(x.id); this.draw(); }, 'plain'); b.dataset.k = `see ${x.id}`; b.setAttribute('aria-expanded', String(show)); if (show) c.append(overlap(x.picture.map(l => ({ name: name(l.id), db: l.db })), x.hz, x.kind)); c.append(b); }
    const pair = x.tracks.length && !['lost', 'lopsided', 'hollow'].includes(x.kind), row = el('p', 'row'); if (after) c.append(el('p', 'dim', this.steps.some(s => s.id === x.id) ? 'Better now, but not all of it is gone. Check again to go on from here.' : 'Still there. Check again to go on from here.')); else if (fix) c.append(el('p', 'fix', this.told(fix.title), fix.gone ? null : el('span', 'dim', ' (helps, but does not solve all of it)'))); else if (fix === null) c.append(el('p', 'dim', this.result.found.filter(q => this.fix(q)).length > 1 ? 'No single change that was tried helps enough here. Fix everything may: it takes one trouble after the other.' : 'No single change that was tried helps enough here. Changing the notes or the sound may.')); else c.append(el('p', 'dim', 'Looking for a fix'));
    if (asks) { const b = button('Yes, leave it', () => this.leave(x)); b.dataset.k = `leave ${x.id}`; row.append(b); }
    if (fix && !this.now && !app.readOnly) { const b = button('Check again first', () => this.listen(), 'main'); b.dataset.k = `again ${x.id}`; b.disabled = this.state !== 'done'; row.append(b); } else if (fix && !after) { const b = button('Try this fix', () => this.use(x), asks ? '' : 'main'); b.dataset.k = `fix ${x.id}`; b.disabled = this.state === 'mending' || app.readOnly; row.append(b); }
    if (pair) { const b = button(x.tracks.length > 1 ? 'Hear only these two' : 'Hear only this one', () => this.only(x)); b.dataset.k = `only ${x.id}`; b.dataset.only = x.id; row.append(b); } else { const b = button('Listen', () => this.hear(x)); b.dataset.k = `hear ${x.id}`; row.append(b); }
    const other = fix === null && x.tracks.map(id => t.get(id)).find(k => k && k.kind === 'notes'); if (other && app.sounds?.open && !app.readOnly) { const b = button(`Another sound for ${other.name}`, () => app.sounds.open({ track: other.id })); b.dataset.k = `sound ${x.id}`; row.append(b); } c.append(row); return c;
  }
  values(vitals, now, here = 'Here') {
    const t = el('table', 'numbers'), cell = (tag, text, cls) => el(tag, cls, text), head = el('tr', '', cell('th', 'Measured'), cell('th', now ? 'Before' : here), ...(now ? [cell('th', 'After')] : []), cell('th', 'Usual')); t.append(el('thead', '', head)); const body = el('tbody'); for (const v of vitals) { const a = now?.find(q => q.id === v.id), mark = q => el('td', q.ok ? '' : 'off', q.value); const n = el('th', '', v.name); n.scope = 'row'; body.append(el('tr', '', n, mark(v), ...(now ? [a ? mark(a) : el('td')] : []), cell('td', v.usual, 'dim'))); } t.append(body); return t;
  }
  numbers() {
    const t = this.values(this.result.vitals, this.now?.after?.vitals, !this.now ? 'Before the change' : this.steps.length ? 'Before the fix' : 'Here'), [a, b] = this.result.stretches; return el('div', '', t, el('p', 'dim', `Measured in ${a.name.replace(/\s*\([^)]*\)/g, '')}${b ? ` and ${b.name.replace(/\s*\([^)]*\)/g, '')}` : ''}, up to 20 seconds of each, and in a short piece of every section. The numbers of the instruments are those of ${a.name.replace(/\s*\([^)]*\)/g, '')}. A number outside the usual range is not wrong by itself: some styles want it. There is a card above when it gets in the way of something.`));
  }
}
const HIGH = 'Nothing in the way, only the peaks are high';
const SAY = { zero: 'The volume of the whole mix is at zero. Turn it up in the Mixer first.', full: 'The whole mix has too many effects already. Take two away in the Mixer first.', empty: 'There is nothing to hear yet. Add some notes, or switch instruments on that are muted.', solo: 'Only some instruments can be heard right now, because they are on solo. Switch solo off to check the whole mix.' };
const NOT_HERE = 'This browser cannot work out the instruments one by one, so the Mix Doctor cannot listen here. It works in Chrome, Edge and Safari.';

export function install(app) { const d = app.doctor = new Doctor(app); d.final.level(); app.shell.side({ id: 'doctor', name: 'Mix Doctor', short: 'Doctor', icon: 'doctor', order: 40, help: 'Mix it does everything with one press and says in one sentence what you hear now. Or one thing at a time: it listens to every instrument, says in plain words what gets in the way and offers a fix that has been measured. Finish the sound makes the whole mix as loud, clear and even as the song allows. Every change can be heard before and after and taken back.', open: host => d.panel(host) }); app.adds.more.push(() => [{ label: 'Mix it', run: () => { app.shell.show('doctor'); d.mix(); } }, { label: 'Check the mix', run: () => { app.shell.show('doctor'); if (STOPS) d.listen(); } }]); }
