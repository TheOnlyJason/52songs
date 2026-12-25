import * as M from '../model.js';
import { dialog, icon, say, under } from '../ui.js';
import { bring } from '../arrive.js';
import { sized } from '../sized.js';
import { beganAt, beginning, inWords, placed, said, sorted, started, tally, weekOf, yearly } from './count.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const store = name => ({ get: () => { try { return localStorage.getItem(`52songs-studio/year-${name}`) || ''; } catch { return ''; } }, set: v => { try { localStorage.setItem(`52songs-studio/year-${name}`, v); } catch { /* for this visit */ } } }), place = store('place'), told = store('told'), seen = store('seen'), asked = store('asked');
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const json = async f => { const r = await fetch(new URL(f, import.meta.url)); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); };

/** The person's year: a place for every week with what they made in it, and one step behind it an idea for the week when nothing comes. What a song says about itself: count.js */
class Year {
  constructor(app) {
    Object.assign(this, { app, cards: null, busy: false }); const menu = app.songs.menu.bind(app.songs); app.songs.menu = () => { const [first, ...rest] = menu(); return [first, { label: 'My 52 songs', hint: 'one for every week', run: () => this.wall() }, ...rest]; };
  }
  /** the open one as it is now; a friend's song is nobody's week */
  all() { const { songs, state, model, store } = this.app, p = model.project, here = songs.here && p && !store.foreign(state.week) ? [{ week: state.week, title: p.title, at: Infinity, ...yearly(p) }] : []; return [...here, ...songs.live.filter(s => !here.some(h => h.week === s.week) && !store.foreign(s.week))]; }
  get began() { const { songs, store } = this.app; let word = null; try { word = JSON.parse(told.get() || 'null'); } catch { /* nothing said */ } return beganAt([...this.all(), ...songs.gone.filter(s => !store.foreign(s.week))], word); }
  /** which week of their own year it is; the first one also when nothing is there yet */
  now() { return weekOf(this.began) || 1; }
  weeks() { return sorted(this.all(), this.began); }
  weekOfSong(id) { const s = this.all().find(x => x.week === id); return s ? placed(s, this.began) : 0; }
  begunFrom(card) { return this.all().filter(s => s.idea === card.week); }

  async put({ week }, label, change) {
    const { app } = this, { songs } = app; if (week === app.state.week) return Boolean(app.edit(label, change)); const p = await app.store.load(week); if (!p) { say('This song could not be loaded. Is the connection working?'); return false; }
    const q = change(p), s = songs.all.find(k => k.week === week); app.store.mark(week, M.pack(q), 0); if (s) Object.assign(s, yearly(q), { at: Date.now() }); return true;
  }
  /** the same with a message that can take it back. undefined in a patch: as if nothing had been said */
  async set(song, label, patch, text) {
    const before = {}, change = to => p => { const q = { ...p }; for (const [k, v] of Object.entries(to)) if (v === undefined) delete q[k]; else q[k] = v; return q; }, open = song.week === this.app.state.week; for (const k in patch) before[k] = song[k]; if (!await this.put(song, label, change(patch))) return;
    this.fresh(); this.tell(text(), { label: 'Undo', now: open, run: async () => { if (open && song.week === this.app.state.week) this.app.undo(); else await this.put(song, 'undo', change(before)); this.fresh(); } });
  }
  /** The window lies over the messages of the page, and an Undo there could not be pressed */
  tell(text, action) {
    if (!this.box?.isConnected) return say(text, action); const { note } = this, b = el('button', '', action.label); b.onclick = () => { note.hidden = true; action.run(); }; note.replaceChildren(el('span', '', text), b); note.hidden = false;
  }
  fresh() { if (this.box?.isConnected) this.draw(); this.line?.redraw(); }
  finish(song, on) { return this.set(song, on ? 'this one is done' : 'not done yet', { done: on ? Date.now() : undefined }, () => { const n = tally(this.weeks()).done; return on ? `“${song.title}” is done${n > 1 ? `. That makes ${inWords(n)} of your 52` : n === 1 ? '. The first of your 52' : ''}` : `“${song.title}” is not done yet`; }); }
  /** a song belongs to this week from now on; 0: to none. The year goes on counting as before */
  give(song, week) { const { began } = this; return this.set(song, week ? `week ${week}` : 'off the week', { year: week, ...(began ? { zero: [began, Date.now()] } : { since: 0 }), ...(week ? {} : { counts: undefined }) }, () => week ? `“${song.title}” is your week ${week} now` : `“${song.title}” belongs to no week now. It is kept, under My songs`); }
  count(song, week) { return this.set(song, `counts for week ${week}`, { counts: Date.now() }, () => `“${song.title}” counts for week ${week} now`); }
  /** The person knows better which week it is: somebody comes with two songs made elsewhere */
  ask() {
    const f = el('input', 'wide-field'), go = async () => { const n = Math.round(+f.value); if (!(n >= 1 && n <= 52)) { f.focus(); return false; } const zero = [beginning(n), Date.now()], [last] = this.all().filter(s => s.real).sort((a, b) => b.at - a.at); told.set(JSON.stringify(zero)); seen.set(n); if (last && !(last.week === this.app.state.week && this.app.readOnly)) await this.put(last, `week ${n}`, p => ({ ...p, zero })); this.wall(); };
    Object.assign(f, { type: 'number', min: 1, max: 52, step: 1, value: this.now(), inputMode: 'numeric' }); f.setAttribute('aria-label', 'Which week are you in?'); const d = dialog('Which week are you in?', f, [{ label: 'That is my week', main: true, run: () => { go(); return false; } }], { light: true }); f.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } }; d.querySelector('.body').append(el('p', 'dim', 'Your songs are counted from there.')); f.focus(); f.select();
  }
  /** a file of the open song was saved: that makes it more than a try, and the wall shows it. Returns the button of that message, once for each song, or null */
  offer(name) {
    const { app } = this, p = app.model.project, kind = /\.mp3$/i.test(name) ? 'mp3' : /\.(mp4|webm)$/i.test(name) ? 'clip' : ''; if (!kind || !app.songs.here || app.readOnly || app.store.foreign(app.state.week)) return null; app.model.note({ out: { ...p.out, [kind]: Date.now() } });
    const { week } = app.state, l = asked.get().split(' '); if (p.done || p.year === 0 || l.includes(week)) return null; asked.set([...l, week].filter(Boolean).slice(-200).join(' ')); return { label: 'This one is done', run: async () => { const s = this.all().find(x => x.week === week); if (s) await this.finish(s, true); } };
  }

  // ---- the wall
  async wall() {
    const { app } = this; await app.songs.look(); const page = el('div', 'year-page'), box = this.box = el('div', 'year-wall'), head = this.head = el('div', 'year-count'); this.note = el('p', 'year-note'); this.note.hidden = true; this.note.setAttribute('role', 'status'); page.append(box, this.note); this.view = 'songs'; this.pics?.disconnect();
    this.pics = new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { this.pics.unobserve(e.target); this.paint(e.target); } }, { rootMargin: '300px' }); this.draw(); const d = this.d = dialog('My 52 songs', page, [], { light: true }); d.classList.add('year-open'); d.querySelector('header').append(head); d.addEventListener('close', () => { d.classList.remove('year-open'); this.pics.disconnect(); }, { once: true }); return d;
  }
  draw() {
    if (this.view === 'ideas') return this.drawIdeas(); const weeks = this.weeks(), n = tally(weeks), now = this.now(), last = Math.max(now, ...weeks.keys()), other = el('button', 'year-other', n.done + n.begun ? 'Another week?' : `Not week ${now}?`); other.onclick = () => this.ask(); this.head.replaceChildren(el('span', '', `Your week ${now}. ${said(n)}.`), other);
    const rows = []; for (let w = last; w > 0; w--) { const l = weeks.get(w); if (l) rows.push(this.song(w, l, w === now)); else if (w === now) rows.push(this.free(w)); else { const to = w; while (w > 1 && !weeks.has(w - 1) && w - 1 !== now) w--; rows.push(this.gap(w, to)); } }
    this.box.className = 'year-wall'; this.box.replaceChildren(...rows); const idea = el('button', 'year-ideas', 'Need an idea?'); idea.append(el('small', '', '52 little stories with a band that already plays, for the week when nothing comes')); idea.onclick = () => this.ideas(now); this.box.append(idea);
  }
  /** a week with a song: large, with its cover */
  song(w, own, now) {
    const [s] = own, a = el('article', `year-song ${s.done ? 'done' : 'begun'}`), pic = el('span', 'year-pic'), text = el('div', 'year-text'), act = el('div', 'year-act'), go = el('button', '', s.done ? 'Open it' : 'Go on'), more = el('button', 'ic'), { app } = this; a.dataset.week = w; pic.setAttribute('aria-hidden', 'true'); pic.song = s.week; this.pics.observe(pic);
    const out = [s.out?.mp3 && 'MP3', s.out?.clip && 'Clip'].filter(Boolean).join(' and '); go.onclick = () => this.open(s.week); go.setAttribute('aria-label', `${go.textContent}: ${s.title}`); more.innerHTML = icon('more'); more.setAttribute('aria-label', `More for week ${w}`); more.onclick = e => under(e.currentTarget, this.menu(w, own)); act.append(go, more);
    text.append(el('span', 'year-week', `Week ${w}${now ? ', this week' : ''}`), el('h3', '', s.title), el('span', 'year-state', `${s.done ? 'Done' : 'Begun'}${out ? `. ${out} saved` : ''}`)); if (own.length > 1) { const rest = el('button', 'year-rest', own.length === 2 ? `And “${own[1].title}”` : `And ${inWords(own.length - 1)} more`); rest.onclick = e => under(e.currentTarget, this.others(w, own)); text.append(rest); }
    text.append(act); a.append(pic, text); if (s.week === app.state.week) a.classList.add('open'); return a;
  }
  others(w, own) { return own.slice(1).flatMap(s => [{ title: s.title }, { label: 'Open it', run: () => this.open(s.week) }, { label: `This one counts for week ${w}`, off: this.shut(s), run: () => this.count(s, w) }]); }
  shut(s) { return this.app.readOnly && s.week === this.app.state.week; }
  menu(w, own) { const [s] = own, off = this.shut(s); return [{ title: s.title }, { label: s.done ? 'Not done yet' : 'This one is done', off, run: () => this.finish(s, !s.done) }, { label: 'It belongs to another week', off, sub: () => this.elsewhere(s, w) }, { label: `Take it off week ${w}`, off, run: () => this.give(s, 0) }, ...(own.length > 1 ? ['-', ...this.others(w, own)] : [])]; }
  elsewhere(s, w) { const weeks = this.weeks(), now = this.now(), near = Array.from({ length: Math.max(now + 4, 8) }, (_, k) => k + 1).filter(k => k !== w && k <= 52).sort((a, b) => Math.abs(a - w) - Math.abs(b - w)).slice(0, 14).sort((a, b) => a - b); return near.map(k => ({ label: `Week ${k}`, hint: weeks.get(k)?.[0].title || '', run: () => this.give(s, k) })); }
  /** the week they are in, while nothing is made: the ways to begin */
  free(w) {
    const { app } = this, a = el('article', 'year-free'), act = el('div', 'year-act'), way = (label, run) => { const b = el('button', '', label); b.onclick = run; act.append(b); return b; }; a.dataset.week = w; const tries = this.all().filter(s => !placed(s, this.began) && s.year !== 0).length;
    if (app.record?.sketch) way('Hum it', () => { this.d.close(); app.record.sketch.open({ listen: true }); }).classList.add('go'); way('New song', () => { this.d.close(); app.songs.begin(); }); if (this.all().length) { const b = way('One I have', () => under(b, this.have(w))); b.setAttribute('aria-haspopup', 'menu'); }
    a.append(el('span', 'year-week', `Week ${w}, this week`), el('h3', '', `Your ${this.weeks().size ? 'next' : 'first'} song goes here`), el('p', '', tries ? 'What you begin stands here as soon as something of yours is in it. What you only tried is under My songs.' : 'What you begin stands here as soon as something of yours is in it.'), act); return a;
  }
  /** weeks that went by without a song: one small line for all that follow each other, a box for each would be a reproach */
  gap(from, to) {
    const a = el('button', 'year-gap', from === to ? `Week ${from}` : `Weeks ${from} to ${to}`), one = w => [...this.have(w), '-', { label: 'Need an idea?', run: () => this.ideas(w) }]; a.append(el('small', '', 'Put a song here')); a.dataset.from = from; a.dataset.to = to; a.setAttribute('aria-haspopup', 'menu');
    a.onclick = e => under(e.currentTarget, from === to ? one(from) : Array.from({ length: to - from + 1 }, (_, k) => ({ label: `Week ${to - k}`, sub: () => one(to - k) }))); return a;
  }
  have(w) { const now = this.app.state.week; return [{ title: `A song for week ${w}` }, { label: 'A new empty song', run: () => this.empty(w) }, ...this.all().slice(0, 40).map(s => { const at = placed(s, this.began); return { label: `“${s.title}”`, hint: [s.week === now && 'open now', at && `week ${at} now`].filter(Boolean).join(', '), off: this.shut(s), run: () => this.give(s, w) }; })]; }
  async empty(w) { const zero = this.began ? [this.began, Date.now()] : [beginning(w), Date.now()]; this.d.close(); await this.app.songs.make({ style: 'empty', bpm: 120, key: 'A minor', meter: '4/4', title: `My week ${w}`, more: { year: w, zero } }); }
  async paint(pic) {
    const { app } = this, id = pic.song; try { const p = id === app.state.week ? app.model.project : await app.store.load(id), { coverOf } = await bring('clip/cover.js', { quiet: true }); if (!p || !pic.isConnected) return; const drawn = await coverOf(M.prepare(p), { w: 172, square: true }); pic.replaceChildren(drawn); } catch (e) { console.warn(`cover: ${e.message}`); }
  }

  // ---- the ideas, one step behind
  async ideas(week = this.now()) {
    if (!this.box?.isConnected) await this.wall(); try { this.cards ||= await json('./cards.json'); } catch { return this.tell('The ideas could not be loaded. Is the connection working?', { label: 'Try again', run: () => this.ideas(week) }); } this.view = 'ideas'; this.want = week; this.note.hidden = true;
    const find = this.find = el('input', 'year-find'); Object.assign(find, { type: 'search', placeholder: 'Find an idea: trap, rain, 7', autocomplete: 'off', spellcheck: false }); find.setAttribute('aria-label', 'Find an idea'); find.oninput = () => this.thin(); find.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape' && find.value) { e.preventDefault(); find.value = ''; this.thin(); } else if (e.key === 'Enter') { e.preventDefault(); this.box.querySelector('.year-card:not([hidden]) button')?.focus(); } }; this.none = el('p', 'year-none', 'No idea has that. Try a genre, a word of the story or a number.'); this.draw(); this.d.scrollTo?.(0, 0); const to = +place.get(); if (to > 1) this.box.querySelector(`[data-idea="${to}"]`)?.scrollIntoView({ block: 'center' });
  }
  /** four ideas that sound least like what they made last and most like what they keep; none while the Brain knows no song that they worked on */
  fitting() { const { brain } = this.app; if (!brain?.choose || !this.weeks().size) return []; const l = brain.choose(this.cards.filter(c => c.traits && !this.begunFrom(c).length).map(c => ({ card: c, traits: { ...c.traits, bpm: c.bpm } }))); return l.some(x => x.like > 0) ? l.slice(0, 4).map(x => x.option.card) : []; }
  drawIdeas() { const back = el('button', 'year-back', 'Back to my songs'), all = this.grid = el('div', 'year-all'), grid = (name, l) => { if (name) all.append(el('h3', 'year-part', name)); const g = el('div', 'year-grid'); g.append(...l.map(c => this.card(c))); all.append(g); }, near = this.fitting(); if (near.length) grid('Unlike your last songs', near); grid(near.length ? 'All the others' : '', this.cards.filter(c => !near.includes(c))); back.onclick = () => { this.view = 'songs'; this.draw(); this.d.scrollTo?.(0, 0); }; this.head.replaceChildren(el('span', '', `Ideas for your week ${this.want}. Take one, or leave them all.`), back); this.box.className = 'year-second'; this.box.replaceChildren(this.find, this.none, all); this.thin(); }
  /** only the ideas that have every word somewhere; a number is an idea */
  thin() {
    const words = plain(this.find.value).split(/\s+/).filter(Boolean), fits = c => { const text = plain([c.title, c.genre, c.say, c.line, ...this.begunFrom(c).map(s => s.title)].join(' ')); return words.every(w => /^\d+$/.test(w) ? c.week === +w : text.includes(w)); };
    let n = 0; for (const c of this.cards) { const yes = fits(c); n += yes; this.grid.querySelector(`[data-idea="${c.week}"]`).hidden = !yes; } this.none.hidden = n > 0; for (const g of this.grid.querySelectorAll('.year-grid')) { const some = Boolean(g.querySelector('.year-card:not([hidden])')); g.hidden = !some; if (g.previousElementSibling?.matches('.year-part')) g.previousElementSibling.hidden = !some; } if (words.length) this.d.scrollTo?.(0, 0);
  }
  card(c) {
    const own = this.begunFrom(c), [song] = own, a = el('article', `year-card ${c.done ? 'made' : song ? 'begun' : 'waiting'}`), top = el('div', 'year-top'), act = el('div', 'year-act'), keep = () => place.set(c.week); a.dataset.idea = c.week; top.append(el('span', 'year-week', `Idea ${c.week}`), el('span', 'year-state', c.done ? 'Made for you to hear' : song ? `Yours: ${song.title}` : ''));
    const go = el('button', c.done || song ? '' : 'go', c.done ? 'Play it' : song ? 'Go on' : 'Start this song'), more = el('button', 'ic'); go.onclick = () => { keep(); return c.done ? this.play(c) : song ? this.open(song.week) : this.start(c, go); }; go.setAttribute('aria-label', `${go.textContent}: ${c.title}`); act.append(go);
    if (song || c.stand) { more.innerHTML = icon('more'); more.setAttribute('aria-label', `More for idea ${c.week}`); more.onclick = e => { keep(); under(e.currentTarget, [{ title: c.title }, ...own.slice(1).map(s => ({ label: `Open “${s.title}”`, run: () => this.open(s.week) })), song && !c.done && { label: 'Start once more from the idea', run: () => this.start(c, null, song) }, c.stand && { label: 'What stands in for what', run: () => this.told(c) }].filter(Boolean)); }; act.append(more); }
    a.append(top, el('h3', '', c.title), el('small', '', c.genre), el('p', '', c.say), act); return a;
  }
  told(c) { const list = el('dl', 'year-told'); for (const [idea, sound] of c.stand) list.append(el('dt', '', idea), el('dd', '', sound === 'nothing yet' ? 'Not here yet' : `Here: ${sound}`)); dialog(`What stands in for what in “${c.title}”`, list, [{ label: 'Back to the ideas', main: true, run: () => { setTimeout(() => this.ideas(this.want)); } }], { light: true }); }
  /** for a start page: {now, done, begun} */
  async glance() { await this.app.songs.looked; return { now: this.now(), ...tally(this.weeks()) }; }

  async open(week) { this.d?.close(); if (week !== this.app.state.week) await this.app.songs.open(week); }
  async play(c) { const { app } = this; app.player.allow(); this.d?.close(); const week = String(c.week).padStart(2, '0'); if (app.state.week !== week) await app.songs.open(week); await app.player.play(0).catch(() => {}); }
  async start(c, button, before) {
    if (this.busy) return; this.busy = true; const { app } = this, { player } = app; player.allow(); button?.setAttribute('aria-busy', 'true');   // browsers allow sound only inside the click
    try {
      const [{ songOf }, { newId }] = await Promise.all([bring('year/make.js'), bring('rack/songs.js'), app.sounds.ready]); this.plans ||= await json('./songs.json'); const title = app.songs.free(c.title), p = songOf(this.plans[c.week], { title, genre: c.genre, week: newId() }), at = Date.now(), want = this.want && this.want !== this.now() ? { year: this.want, zero: [this.began || beginning(this.now()), at] } : {};
      await app.songs.start(M.prepare({ ...p, given: title, idea: c.week, ...want, brain: { notes: [{ i: 0, text: `What it tells: ${c.say}`, by: 'studio', kind: 'wish', at }, { i: 1, text: `The first line of the hook in the idea: “${c.line}”. The picture behind it: ${c.image}`.slice(0, 300), by: 'studio', kind: 'wish', at }], words: { about: c.say } } })); const { week } = app.state; this.d?.close(); app.whole({ quiet: true }); if (!app.upright()) { app.shell.go('rack'); app.rack?.home(); } await player.play(0).catch(() => {});
      if (before) return say(`“${app.project.title}” is begun. Your first one, “${before.title}”, is kept, under My songs`, { label: 'Undo', now: true, run: () => this.back(week, before) }, 15000);
      say(`“${c.title}” is begun: ${sized(app.project)}. The rest is yours`, app.words ? { label: 'Write its words', run: () => app.words.begin() } : null, 15000);
    } catch (e) { console.error(e); say('This song could not be started. Is the connection working?'); } finally { this.busy = false; button?.removeAttribute('aria-busy'); }
  }
  async back(week, before) { const { app } = this, { songs } = app; if (app.state.week !== week) return; const p = app.project, s = songs.all.find(k => k.week === week); app.player.pause(); app.store.mark(week, M.pack(p), Date.now()); if (s) Object.assign(s, { gone: Date.now(), title: p.title }); await songs.open(before.week); say(`“${before.title}” is open again`); }

  /** Once in every week of the person's own year, on opening: where they stand and what comes next. Only for who has made something, and never in the first week */
  async weekly() {
    const { app } = this; if (this.line || app.state.desk === 'start' || app.store.guest || document.body.classList.contains('listening') || innerHeight <= 500) return; await app.songs.looked; const now = this.now(); if (now < 2 || +seen.get() === now || !this.weeks().size || this.weeks().has(now) || this.line) return;
    seen.set(now); const line = this.line = el('div', 'year-line'), text = el('p'), act = el('div', 'year-go'), shut = el('button', 'ic'), done = () => { line.remove(); this.line = null; dispatchEvent(new Event('resize')); }; line.setAttribute('role', 'region'); line.setAttribute('aria-label', 'Your 52 songs this week'); shut.innerHTML = icon('close'); shut.setAttribute('aria-label', 'Close'); shut.onclick = done;
    line.redraw = () => {
      const weeks = this.weeks(), [last] = [...weeks.values()].map(l => l[0]).filter(s => !s.done).sort((a, b) => b.at - a.at), ways = [], way = (label, what, run) => { const b = el('button', '', label); b.setAttribute('aria-label', what); b.onclick = () => { done(); run(); }; ways.push(b); }; if (last) way('Go on', `Go on with ${last.title}`, () => this.open(last.week)); way(`Begin week ${now}`, `Begin the song of week ${now}`, () => this.wall());
      text.replaceChildren(el('b', '', `Your week ${now}.`), ` ${said(tally(weeks))}.${last ? ` Go on with “${last.title}”, or begin a new one?` : ''}`); act.replaceChildren(...ways, shut);
    }; line.redraw(); line.append(text, act); document.getElementById('room').before(line); dispatchEvent(new Event('resize'));
  }
}
export function install(app) { app.year = new Year(app); app.tools?.then(() => setTimeout(() => app.year.weekly())); document.addEventListener('visibilitychange', () => { if (!document.hidden && app.booted) app.year.weekly(); }); app.shell?.helps.set('My 52 songs', 'Your year, from the song menu: a place for every week with the song you made in it. A song stands in the week it was begun in, as soon as something of yours is in it. Its menu says when it is done, or that it belongs to another week. Need an idea? has a story and a band for the week when nothing comes.'); }
