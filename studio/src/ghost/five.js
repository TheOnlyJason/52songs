import { AskError, ask, claude } from '../ask.js';
import { chordsOf } from '../brain/harmony.js';
import { noteName } from '../theory.js';
import { index, round } from '../model.js';
import { linesOf, sounding } from '../score.js';
import { icon } from '../ui.js';
import { answered, five, hookOf, joined, measured, question, withTune, writeFive } from './hooks.js';

const SOON = 0.15, el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; }, SVG = 'http://www.w3.org/2000/svg';
const picture = (tag, more) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(more)) e.setAttribute(k, v); return e; };

// a timer would wait at least 4 ms, a few hundred times
const breath = () => new Promise(go => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); go(); }; c.port2.postMessage(0); });

/** five tunes for one hook, over the band of the song. Only the player gets them; the song changes when one is kept */
class Five {
  constructor(host, { app, H, name, shut }) {
    Object.assign(this, { app, host, H, shut, from: app.project, cards: [], first: 0, second: 0, made: new Map(), over: false, round: 0 }); const p = this.from, root = this.root = el('div', 'ghost-tunes'), top = el('div', 'ghost-tunes-top'), close = el('button', 'ic'); close.innerHTML = icon('close'); close.setAttribute('aria-label', 'Close'); close.onclick = () => shut(); top.append(el('h2', '', `Five tunes for ${name}`), close);
    this.say = el('p', 'ghost-tunes-say'); this.say.setAttribute('role', 'status'); this.list = el('div', 'ghost-tunes-list'); this.list.setAttribute('role', 'group'); this.list.setAttribute('aria-label', 'Tunes. Keys 1 to 9 play one, with Shift only its second half, Enter keeps it'); this.list.tabIndex = -1; const row = this.row = el('div', 'ghost-tunes-row'), b = (cls, text, fn) => { const x = el('button', cls, text); x.onclick = fn; row.append(x); return x; };
    this.keepIt = b('main ghost-tunes-keep', 'Keep this tune', () => this.keep()); this.hold = b('ghost-tunes-hold', 'Pause', () => this.pause()); this.asks = b('ghost-tunes-ask', 'Ask Claude for one more', () => this.deeper()); this.asks.hidden = true; claude().then(c => { this.asks.hidden = !c; }); this.like = b('ghost-tunes-like', 'More like this', () => this.more(true)); b('ghost-tunes-other', 'Five others', () => this.more(false));
    root.append(top, this.list, this.say, row); host.append(root); host.addEventListener('keydown', e => this.key(e));
    // Space and Enter belong to the music, not to the button that was clicked last
    root.addEventListener('click', e => { if (e.detail) this.list.focus({ preventScroll: true }); }); this.off = app.model.on(c => this.renewed(c)); this.old = this.own(); this.like.disabled = this.keepIt.disabled = true; this.write({}, 'Writing five tunes', () => this.begin()).then(n => { if (n === 0 && !this.over) { shut(); app.say('No tune was found that fits these chords'); } });
  }
  // the first tunes play while the others are still being written; first: what to do when they are there. How many there were in the end, null when something else came between
  async write(how, text, first) {
    const job = this.job = {}, work = writeFive(this.from, this.H, how); let shown = false, slice = performance.now(); this.tell(text); const show = l => { if (shown) this.grow(l); else { shown = true; this.fill(l); first(); } };
    for (;;) { const r = work.next(); if (r.done) { if (r.value.length) show(r.value); this.job = null; if (r.value.length) this.now(); return r.value.length; } if (r.value) show(r.value); if (r.value || performance.now() - slice > (shown ? 24 : 90)) { await breath(); slice = performance.now(); if (this.over || this.taken || this.job !== job) return null; } }
  }
  grow(l) { const { cards, first, second } = this, a = cards[first], b = cards[second]; this.cards = [...l, ...cards.filter(c => c.by === 'claude'), ...(this.old ? [this.old] : [])]; this.first = Math.max(this.cards.indexOf(a), 0); this.second = Math.max(this.cards.indexOf(b), 0); this.draw(); }
  own() {
    const { H, from: p } = this, old = H.track ? sounding(p, H.track, H.from, H.from + H.bars * p.bar).filter(m => m.t >= H.from - 0.01).map(m => ({ t: round(m.t - H.from), l: m.m.l, n: m.n })) : []; return old.length ? { id: 'old', title: 'The tune you have', about: 'As it is in the song now, with what you changed', notes: old, facts: measured(old, p.bar, H.bars), project: p } : null;
  }
  // The song goes on changing while this is open: an answer of Claude's, a loop that was fitted, another device. Whoever changes it gives the song to the player, so the tune has to be put back, over the song as it is now
  renewed(c) {
    if (this.over || this.taken) return; const { app, H: was, first, second } = this, p = app.project, at = p && p.sections.findIndex(s => Math.abs(s.t - was.from) < 0.01), H = c.kind === 'load' || !p ? null : hookOf(p, at < 0 ? null : at); if (!H || H.why || H.bars !== was.bars) { this.shut(); return void app.say('The song has changed, and this hook with it. Open the tunes again'); }
    const band = (q, h) => JSON.stringify([q.bar, h.key.tonic, [...h.key.pcs], chordsOf(q).filter(x => x.at >= h.from - 0.01 && x.at < h.from + h.bars * q.bar - 0.01).map(x => [round(x.at - h.from), x.root])]), stays = band(this.from, was) === band(p, H), had = this.cards.filter(x => x !== this.old), half = Boolean(this.job); this.job = null; this.from = p; this.H = H; this.old = this.own(); this.made.clear();
    const cards = stays && !half ? had.map(x => ({ ...x, project: withTune(p, H, x.notes, x.title) })) : five(p, H, { seed: this.round }); if (!cards.length) { this.shut(); return void app.say('The song has changed, and no tune was found that fits it now'); } this.cards = [...cards, ...(this.old ? [this.old] : [])]; const again = k => !stays ? 0 : k >= had.length ? (this.old ? this.cards.length - 1 : 0) : Math.max(this.cards.findIndex(c => c.id === had[k].id), 0); this.first = again(first); this.second = again(second); this.draw();
    if (!this.began) return void this.begin(); app.player.update(this.project); app.player.setLoop([H.from, H.from + H.bars * p.bar]); if (stays) this.now(); else this.tell('The song has other chords now: five tunes for them');
  }
  fill(l) { this.cards = [...l, ...(this.old ? [this.old] : [])]; this.first = this.second = 0; this.made.clear(); this.draw(); }
  get project() {
    const { cards, first, second, H, from } = this, a = cards[first], b = cards[second]; if (a === b) return a.project; const k = `${a.id} ${b.id}`; if (!this.made.has(k)) this.made.set(k, withTune(from, H, joined(a.notes, b.notes, H.bars * from.bar / 2), 'Hook')); return this.made.get(k);
  }
  async begin() {
    this.began = true; const v = this.app.player, { H, from } = this; this.app.clip?.panel?.live.end(); v.pause(); this.was = { rest: v.rest }; v.setPattern(null, null); v.ahead = SOON; v.update(this.project); v.setLoop([H.from, H.from + H.bars * from.bar]); this.tell('Loading the sounds'); this.list.children[0]?.querySelector('button')?.focus({ preventScroll: true });
    try { await v.play(H.from); } catch (e) { console.error(e); if (!this.over) this.tell('The sounds did not load. Is the connection working?'); return; } if (this.over) return; this.now(); const paint = () => { if (this.over) return; this.paint(); this.frame = requestAnimationFrame(paint); }; paint();
  }
  tell(text) { this.say.textContent = text; }
  now() { const { cards, first, second } = this; this.tell(`${first === second ? `You hear ${cards[first].title}` : `The first half of ${cards[first].title}, the second half of ${cards[second].title}`}${this.job ? '. The others are being written' : ''}`); }
  choose(k, half) {
    if (!this.cards[k] || !this.began) return; if (half !== 2) this.first = k; if (half !== 1) this.second = k; const v = this.app.player, on = v.playing; v.update(this.project); this.mark(); this.now(); if (!on && !this.still) v.play(this.H.from).catch(() => {});
  }
  pause() { const v = this.app.player; this.still = v.playing; if (v.playing) v.pause(); else v.play(v.rest).catch(() => {}); this.hold.textContent = this.still ? 'Play' : 'Pause'; }
  more(like) {
    const c = this.cards[this.first], kind = like && c.kind || null; if (like && !kind) return this.tell('Choose one of the new tunes first'); this.round++; this.write({ seed: kind ? c.seed + 5 * this.round : this.round, kind }, kind ? `Writing more like ${c.title}` : 'Writing five others', () => this.began ? this.choose(0) : this.begin()).then(n => { if (n === null || this.over) return; this.tell(!n ? 'No more tunes fit here' : kind ? `${n} more like ${c.title}` : 'Five others'); });
  }
  async deeper() {
    if (this.wait) { this.wait.abort(); return; } const stop = this.wait = new AbortController(); this.asks.textContent = 'Stop asking'; this.tell('Claude writes another tune, the others play on');
    try { const a = await ask(question(this.from, this.H, this.cards.filter(c => c !== this.old)), { json: true, signal: stop.signal }); if (this.over || stop.signal.aborted) return; const c = answered(this.from, this.H, a, this.cards); if (!c) return this.tell('What Claude wrote did not fit your song. Ask again if you like.'); this.cards.splice(this.cards.length - (this.old ? 1 : 0), 0, c); this.draw(); this.choose(this.cards.indexOf(c)); }
    catch (e) { if (!this.over) this.tell(e.stopped || stop.signal.aborted ? 'Stopped' : e instanceof AskError ? e.message : 'Claude did not answer properly. Try it again.'); if (!(e instanceof AskError)) console.warn(e); } finally { this.wait = null; this.asks.textContent = 'Ask Claude for one more'; }
  }
  keep() {
    if (this.taken || this.over || !this.cards.length) return; const { app, cards, first, second, H } = this, a = cards[first], b = cards[second], made = this.project, sung = this.old && linesOf(this.from, H.from, H.from + H.bars * this.from.bar, { track: H.track }).length; if (made === this.from) return this.shut(); this.taken = true; const f = app.ghost.next.follow, name = first === second ? a.title : `${a.title}, then ${b.title}`, n = H.spans.length;
    f.mine = true; try { app.edit(`tune for the hook: ${name}`, () => made, { by: [a, b].some(c => c.by === 'claude') ? 'claude' : 'studio' }); } finally { f.mine = false; } app.brain?.learn?.('hook', { kind: a.kind || a.by || 'old', half: first === second ? null : b.kind || b.by || 'old' }); this.stay = true; this.shut(); const t = index(app.project).lanes.get(H.track || app.project.tracks.at(-1).id)?.find(c => c.t >= H.from - 0.01); if (t) app.select([t.id], t.id); app.say(`${name}${n > 1 ? ` is in all ${n} hooks` : ' is in your song'}${this.old && first !== cards.indexOf(this.old) && second !== cards.indexOf(this.old) ? sung ? ', in place of the tune you had. Your words are on it' : ', in place of the tune you had' : ''}`, { label: 'Undo', run: () => app.undo() });
  }
  key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const d = /^Digit([1-9])$/.exec(e.code); if (d) { this.choose(+d[1] - 1, e.shiftKey ? 2 : 0); e.preventDefault(); return; } const at = e.target.closest?.('button'); if (e.key === ' ' && !(at && !at.closest('.ghost-tunes-list'))) { this.pause(); e.preventDefault(); } else if (e.key === 'Enter' && !(at && !at.closest('.ghost-tunes-list'))) { this.keep(); e.preventDefault(); } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && this.cards.length) { const k = Math.min(Math.max(this.first + (e.key === 'ArrowDown' ? 1 : -1), 0), this.cards.length - 1); this.choose(k); this.list.children[k].querySelector('button').focus(); e.preventDefault(); }
  }

  draw() {
    const { H, from } = this, long = H.bars * from.bar, key = H.key, held = this.list.contains(document.activeElement); this.list.replaceChildren(...this.cards.map((c, k) => {
      const card = el('div', 'ghost-tunes-card'), all = el('button', 'ghost-tunes-all'), f = c.facts, room = `${f.notes} notes, room for ${f.notes} syllables. ${noteName(f.low, key)} to ${noteName(f.top, key)}, highest in bar ${f.peak}`; all.append(el('b', '', `${k + 1}  ${c.title}`), el('span', '', c.about), el('small', '', room)); all.onclick = () => this.choose(k); const halves = el('div', 'ghost-tunes-halves'), lo = f.low - 2, hi = f.top + 2;
      for (const h of [1, 2]) { const b = el('button', 'ghost-tunes-half'), a = (h - 1) * long / 2, s = picture('svg', { viewBox: `0 0 ${long / 2} ${hi - lo}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' }); b.setAttribute('aria-label', `${h === 1 ? 'First' : 'Second'} half of ${c.title}`); b.title = `Only the ${h === 1 ? 'first' : 'second'} half`; b.onclick = () => this.choose(k, h); for (const m of c.notes) if (m.t >= a - 0.01 && m.t < a + long / 2 - 0.01) s.append(picture('rect', { x: m.t - a, y: hi - m.n - 0.7, width: Math.max(m.l - 0.06, 0.08), height: 1.4 })); b.append(s, el('i')); halves.append(b); } card.append(all, halves); return card; })); if (held) this.list.focus({ preventScroll: true }); this.mark();
  }
  mark() { const { first, second } = this; [...this.list.children].forEach((card, k) => { const [a, b] = card.querySelectorAll('.ghost-tunes-half'); a.setAttribute('aria-pressed', String(k === first)); b.setAttribute('aria-pressed', String(k === second)); card.querySelector('.ghost-tunes-all').setAttribute('aria-pressed', String(k === first && k === second)); card.classList.toggle('on', k === first || k === second); }); this.keepIt.disabled = false; this.keepIt.textContent = first !== second ? 'Keep this mix' : this.cards[first] === this.old ? 'Keep what I have' : 'Keep this tune'; this.like.disabled = first !== second || !this.cards[first].kind; }
  paint() { const v = this.app.player, { H, from } = this, long = H.bars * from.bar, at = v.playing ? (v.position - H.from) / (long / 2) : -1; [...this.list.children].forEach((card, k) => card.querySelectorAll('.ghost-tunes-half i').forEach((i, h) => { const on = at >= h && at < h + 1 && k === (h ? this.second : this.first); i.style.opacity = on ? 1 : 0; if (on) i.style.left = `${(at - h) * 100}%`; })); }
  closed() {
    this.over = true; this.off(); this.wait?.abort(); cancelAnimationFrame(this.frame); const { app, was } = this, v = app.player, back = app.state.mode === 'loop'; if (!this.began) return; v.ahead = null; if (!this.stay) v.pause(); v.setPattern(back ? app.state.pattern : null, back ? app.state.clip : null); v.setLoop(app.state.looping ? app.state.loop : null); v.update(app.project); if (!this.stay) { v.rest = was?.rest ?? 0; v.tell('seek'); }
  }
}

export function install(app) {
  const api = app.tunes = { stage: null, open(at = null) {
    if (api.stage) return; if (app.readOnly) return void app.say('This is the original. Switch to My version to change it.'); const { takes } = app; if (takes?.open) takes.settle(takes.open.shown < 0 ? 'back' : 'kept', { quiet: true }); const H = hookOf(app.project, at); if (!H) return void app.say('There is no hook of at least four bars in this song'); if (H.why) return void app.say(`${H.why} sings this hook. Mute it first to hear other tunes there`); if (!app.player.allow()) return void app.say('This browser cannot play the studio\'s sounds'); app.player.wake().catch(() => {});
    app.ghost.next.tunesHeard(); const name = H.spans[0].name.replace(/\s*\([^)]*\)\s*$/, ''), shut = app.shell.stage({ name: 'Five tunes for the hook', open(host) { const s = api.stage = new Five(host, { app, H, name: name === 'Loop' ? 'this loop' : name, shut: () => shut() }); return { closed() { s.closed(); api.stage = null; } }; } });
  } };
  const hooked = i => { const H = hookOf(app.project, i); return H && app.project.sections[i] && H.from === app.project.sections[i].t; };
  api.item = id => { const t = app.index.tracks.get(id); return !app.readOnly && t?.kind === 'notes' && ['vocal', 'lead'].includes(t.role) && hookOf(app.project)?.track === id ? { label: 'Five tunes for the hook', run: () => api.open() } : null; };
  app.adds.track.push(id => [api.item(id)].filter(Boolean));
  app.adds.section.push(i => hooked(i) ? [{ label: 'Five tunes for this hook', off: app.readOnly, run: () => api.open(i) }] : []); app.adds.find.push(() => app.project && hookOf(app.project) ? [{ id: 'tunes', label: 'Five tunes for the hook', words: 'hooks melody ideas another tune chorus', run: () => api.open() }] : []);
}
