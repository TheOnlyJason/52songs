import * as M from '../model.js';
import { dialog, icon, say, under } from '../ui.js';
import { bring } from '../arrive.js';
import { sized } from '../sized.js';
import { beganAt, inWords, ranked, said, started, tally, weekOf } from './count.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const store = name => ({ get: () => { try { return localStorage.getItem(`52songs-studio/year-${name}`) || ''; } catch { return ''; } }, set: v => { try { localStorage.setItem(`52songs-studio/year-${name}`, v); } catch { /* for this visit */ } } }), place = store('place'), began = store('began'), seen = store('seen'), asked = store('asked');
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const json = async f => { const r = await fetch(new URL(f, import.meta.url)); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); };

/** The year: an idea for every week. A song of one's own says itself which week it belongs to (`project.year`); `project.idea` is the week whose idea it was begun from */
class Year {
  constructor(app) {
    Object.assign(this, { app, cards: null, busy: false }); const menu = app.songs.menu.bind(app.songs); app.songs.menu = () => { const [first, ...rest] = menu(); return [first, { label: 'My 52 songs', hint: 'one for every week', run: () => this.wall() }, ...rest]; };
  }
  /** all songs of one's own, the open one as it is now; a friend's song is nobody's week */
  all() { const { songs, state, project, store } = this.app, here = songs.here && project && !store.foreign(state.week) ? [{ week: state.week, title: project.title, year: project.year, idea: project.idea, done: project.done, since: project.since, at: Infinity }] : []; return [...here, ...songs.live.filter(s => !here.some(h => h.week === s.week) && !store.foreign(s.week))]; }
  songs(week) { return ranked(this.all().filter(s => s.year === week)); }
  tally() { return tally(this.cards, w => this.songs(w)); }
  /** which week of their own year it is */
  now() { const at = beganAt([...this.all(), ...this.app.songs.gone.filter(s => !this.app.store.foreign(s.week))], +began.get()); if (at) began.set(at); return weekOf(at); }
  /** a song that need not be open. change: project -> project; false when it could not be done */
  async put({ week }, label, change) {
    const { app } = this, { songs } = app; if (week === app.state.week) return Boolean(app.edit(label, change)); const p = await app.store.load(week); if (!p) { say('This song could not be loaded. Is the connection working?'); return false; }
    const q = change(p), s = songs.all.find(k => k.week === week); app.store.mark(week, M.pack(q), 0); if (s) Object.assign(s, { year: q.year, done: q.done, since: q.since, at: Date.now() }); return true;
  }
  /** the same with a message that can take it back */
  async set(song, label, patch, text) {
    const before = {}, change = to => p => { const q = { ...p }; for (const [k, v] of Object.entries(to)) if (v) q[k] = v; else delete q[k]; return q; }, open = song.week === this.app.state.week; for (const k in patch) before[k] = song[k]; if (!await this.put(song, label, change(patch))) return;
    this.fresh(); this.tell(text(), { label: 'Undo', now: open, run: async () => { if (open && song.week === this.app.state.week) this.app.undo(); else await this.put(song, 'undo', change(before)); this.fresh(); } });
  }
  /** The window of the wall lies over the messages of the page, and an Undo there could not be pressed */
  tell(text, action) {
    if (!this.box?.isConnected) return say(text, action); const { note } = this, b = el('button', '', action.label); b.onclick = () => { note.hidden = true; action.run(); }; note.replaceChildren(el('span', '', text), b); note.hidden = false;
  }
  fresh() { if (this.box?.isConnected) this.draw(); this.line?.redraw(); }
  finish(song, on) { return this.set(song, on ? 'this one is done' : 'not done yet', { done: on ? Date.now() : 0 }, () => { const n = this.cards && this.tally().done; return on ? `“${song.title}” is done${n > 1 ? `. That makes ${inWords(n)} of your 52` : n === 1 ? '. The first of your 52' : ''}` : `“${song.title}” is not done yet`; }); }
  /** after an MP3 or a video was saved, once for each song: the button of that message, or null */
  offer(name) {
    const { app } = this, p = app.project; if (!/\.(mp3|mp4|webm)$/i.test(name) || !app.songs.here || app.readOnly || !p.year || p.done || app.store.foreign(app.state.week)) return null; const { week } = app.state, l = asked.get().split(' '); if (l.includes(week)) return null; asked.set([...l, week].filter(Boolean).slice(-200).join(' '));
    return { label: 'This one is done', run: async () => { this.cards ||= await json('./cards.json').catch(() => null); const s = this.all().find(x => x.week === week); if (s) await this.finish(s, true); } };
  }

  async wall() {
    const { app } = this; try { this.cards ||= await json('./cards.json'); } catch { return say('Your 52 songs could not be loaded. Is the connection working?'); } await app.songs.look();
    const page = el('div', 'year-page'), count = this.count = el('p', 'year-count'), find = this.find = el('input', 'year-find'), none = this.none = el('p', 'year-none', 'No week has that. Try a genre, a word of the story or a number.'), box = this.box = el('div', 'year-wall'); Object.assign(find, { type: 'search', placeholder: 'Find a week: trap, rain, 7', autocomplete: 'off', spellcheck: false }); find.setAttribute('aria-label', 'Find a week'); find.oninput = () => this.thin(); this.note = el('p', 'year-note'); this.note.hidden = true; this.note.setAttribute('role', 'status'); page.append(find, none, box, this.note); this.draw();
    const d = this.d = dialog('My 52 songs', page, [], { light: true }); d.querySelector('header').append(count); const typed = e => { if (e.target.matches('input, textarea') || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || e.key === ' ') return; find.focus(); };   // the letter that is typed lands in the field
    find.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape' && find.value) { e.preventDefault(); find.value = ''; this.thin(); } else if (e.key === 'Enter') { e.preventDefault(); box.querySelector('.year-card:not([hidden]) button')?.focus(); } };
    d.addEventListener('keydown', typed); d.addEventListener('close', () => d.removeEventListener('keydown', typed), { once: true }); box.addEventListener('pointerdown', e => { const c = e.target.closest('.year-card'); if (c) place.set(c.dataset.week); }); box.addEventListener('focusin', e => { const c = e.target.closest('.year-card'); if (c) place.set(c.dataset.week); });
    const to = +place.get() || app.project?.year || this.next()?.week; if (to > 1) box.querySelector(`[data-week="${to}"]`)?.scrollIntoView({ block: 'center' }); return d;
  }
  /** only the weeks that have every word somewhere; a number is a week */
  thin() {
    const words = plain(this.find.value).split(/\s+/).filter(Boolean), fits = c => { const own = this.songs(c.week).map(s => s.title), text = plain([c.title, c.genre, c.say, c.line, ...own].join(' ')); return words.every(w => /^\d+$/.test(w) ? c.week === +w : text.includes(w)); };
    let n = 0; for (const c of this.cards) { const yes = fits(c); n += yes; this.box.querySelector(`[data-week="${c.week}"]`).hidden = !yes; } this.none.hidden = n > 0; if (words.length) this.box.closest('dialog')?.scrollTo?.(0, 0);
  }
  /** the first week that is not begun */
  next() { return this.cards?.find(c => !c.done && !this.songs(c.week).length) || null; }
  /** for the start page: {next: {week, title, genre, say} or null, done, begun, waiting, made, of} */
  async glance() { this.cards ||= await json('./cards.json'); return { next: this.next(), ...this.tally(), of: this.cards.length }; }
  draw() {
    const n = this.tally(), w = n.done + n.begun ? this.now() : 0; this.count.textContent = `${w ? `Your week ${w}. ` : ''}${n.done + n.begun ? `${said(n)}, ${n.waiting} waiting` : `${n.waiting} ideas are waiting`}.${n.made ? ` ${started(inWords(n.made))} ${n.made > 1 ? 'are' : 'is'} made for you to hear.` : ''}`; this.box.replaceChildren(...this.cards.map(c => this.card(c))); this.thin(); }
  card(c) {
    const own = this.songs(c.week), [song] = own, made = c.done && !song, a = el('article', `year-card ${made ? 'made' : song ? song.done ? 'done' : 'begun' : 'waiting'}`), top = el('div', 'year-top'), act = el('div', 'year-act'), more = el('button', 'ic'); a.dataset.week = c.week;
    top.append(el('span', 'year-week', `Week ${c.week}`), el('span', 'year-state', made ? 'Made for you to hear' : !song ? '' : song.done ? 'Done' : song.idea === c.week ? 'Begun from the idea' : 'Yours')); const title = el('h3', '', song ? song.title : c.title);
    const go = el('button', made || song ? '' : 'go', made ? 'Play it' : song ? song.done ? 'Open it' : 'Go on' : 'Start this song'); go.onclick = () => made ? this.play(c) : song ? this.open(song.week) : this.start(c, go); go.setAttribute('aria-label', `${go.textContent}: ${title.textContent}`);
    more.innerHTML = icon('more'); more.setAttribute('aria-label', `More for week ${c.week}`); more.onclick = e => under(e.currentTarget, this.menu(c, own)); act.append(go, more); a.append(top, title, el('small', '', song && song.idea !== c.week ? 'A song of your own' : c.genre), el('p', '', song && song.idea !== c.week ? `The idea was “${c.title}”` : c.say), act);
    if (!made && !song) { const mine = el('button', 'year-own', 'Something of my own instead'); mine.setAttribute('aria-label', `Something of my own for week ${c.week}`); mine.setAttribute('aria-haspopup', 'menu'); mine.onclick = e => under(e.currentTarget, this.instead(c)); a.append(mine); } return a;
  }
  instead(c) {
    const { app } = this, now = app.state.week; return [{ title: `A song of my own for week ${c.week}` }, { label: 'A new empty song', run: () => this.empty(c) }, ...this.all().slice(0, 40).map(s => ({ label: `“${s.title}”`, hint: [s.week === now && 'open now', s.year && `week ${s.year} now`].filter(Boolean).join(', '), off: s.week === now && app.readOnly, run: () => this.give(s, c.week) }))];
  }
  async empty(c) { this.d.close(); await this.app.songs.make({ style: 'empty', bpm: 120, key: 'A minor', meter: '4/4', title: `My week ${c.week}`, year: c.week }); }
  menu(c, own) {
    const { app } = this, here = app.songs.here && app.project, mine = here && here.year === c.week, off = app.readOnly, [s] = own, shut = off && s?.week === app.state.week;
    return [{ title: `Week ${c.week}: ${c.title}` }, ...(own.length > 1 ? own.slice(1).map(s => ({ label: `Open “${s.title}”`, run: () => this.open(s.week) })) : []), s && { label: s.done ? 'Not done yet' : 'This one is done', off: shut, run: () => this.finish(s, !s.done) }, ...(own.length && !c.done ? [{ label: 'Start once more from the idea', run: () => this.start(c, null, s) }] : []), ...(s && c.done ? [{ label: `Play “${c.title}”`, hint: 'Made for you to hear', run: () => this.play(c) }] : []), ...(c.stand ? [{ label: 'What stands in for what', run: () => this.told(c) }] : []), here && !mine && { label: `“${here.title}” is my week ${c.week}`, off, run: () => this.give(this.all()[0], c.week) }, s && { label: `Take “${s.title}” off this week`, off: shut, run: () => this.give(s, null) }].filter(Boolean);
  }
  told(c) { const list = el('dl', 'year-told'); for (const [idea, sound] of c.stand) list.append(el('dt', '', idea), el('dd', '', sound === 'nothing yet' ? 'Not here yet' : `Here: ${sound}`)); dialog(`What stands in for what in “${c.title}”`, list, [{ label: 'Back to my 52 songs', main: true, run: d => { setTimeout(() => this.wall()); } }], { light: true }); }
  /** a song belongs to this week from now on, or to none. A week is done with one song, so it is not done any more where it was */
  give(song, week) { return this.set(song, week ? `week ${week}` : 'off the week', { year: week, since: !week ? 0 : song.since || (song.year ? 0 : Date.now()), ...(week ? {} : { done: 0 }) }, () => week ? `“${song.title}” is your week ${week} now` : `“${song.title}” belongs to no week now. It is kept, under My songs`); }

  async open(week) { this.d?.close(); if (week !== this.app.state.week) await this.app.songs.open(week); }
  async play(c) { const { app } = this; app.player.allow(); this.d?.close(); const week = String(c.week).padStart(2, '0'); if (app.state.week !== week) await app.songs.open(week); await app.player.play(0).catch(() => {}); }
  async start(c, button, before) {
    if (this.busy) return; this.busy = true; const { app } = this, { player } = app; player.allow(); button?.setAttribute('aria-busy', 'true');   // browsers allow sound only inside the click
    try {
      const [{ songOf }, { newId }] = await Promise.all([bring('year/make.js'), bring('rack/songs.js'), app.sounds.ready]); this.plans ||= await json('./songs.json'); const p = songOf(this.plans[c.week], { title: app.songs.free(c.title), genre: c.genre, week: newId() }), at = Date.now();
      await app.songs.start(M.prepare({ ...p, year: c.week, idea: c.week, brain: { notes: [{ i: 0, text: `What it tells: ${c.say}`, by: 'studio', kind: 'wish', at }, { i: 1, text: `The first line of the hook in the idea: “${c.line}”. The picture behind it: ${c.image}`.slice(0, 300), by: 'studio', kind: 'wish', at }], words: { about: c.say } } })); const { week } = app.state; this.d?.close(); app.whole({ quiet: true }); if (!app.upright()) { app.shell.go('rack'); app.rack?.home(); } await player.play(0).catch(() => {});
      if (before) return say(`“${app.project.title}” is begun. Your first one, “${before.title}”, is kept, under My songs`, { label: 'Undo', now: true, run: () => this.back(week, before) }, 15000);
      say(`“${c.title}” is begun: ${sized(app.project)}. The rest is yours`, app.words ? { label: 'Write its words', run: () => app.words.begin() } : null, 15000);
    } catch (e) { console.error(e); say('This song could not be started. Is the connection working?'); } finally { this.busy = false; button?.removeAttribute('aria-busy'); }
  }
  /** the new beginning goes to the deleted songs, and the one before is open again */
  async back(week, before) { const { app } = this, { songs } = app; if (app.state.week !== week) return; const p = app.project, s = songs.all.find(k => k.week === week); app.player.pause(); app.store.mark(week, M.pack(p), Date.now()); if (s) Object.assign(s, { gone: Date.now(), title: p.title }); await songs.open(before.week); say(`“${before.title}” is your week ${before.year} again`); }

  /** Once in every week of the person's own year, on opening: where they stand and what comes next. Only for who has begun, and never in the first week */
  async weekly() {
    const { app } = this; if (this.line || app.state.desk === 'start' || app.store.guest || document.body.classList.contains('listening') || innerHeight <= 500) return; await app.songs.looked; const mine = this.all().filter(s => s.year), now = this.now(); if (!mine.length || now < 2 || +seen.get() === now) return;
    try { this.cards ||= await json('./cards.json'); } catch { return; } if (this.line) return; seen.set(now); const line = this.line = el('div', 'year-line'), text = el('p'), act = el('div', 'year-go'), shut = el('button', 'ic'), done = () => { line.remove(); this.line = null; dispatchEvent(new Event('resize')); }; line.setAttribute('role', 'region'); line.setAttribute('aria-label', 'Your 52 songs this week'); shut.innerHTML = icon('close'); shut.setAttribute('aria-label', 'Close'); shut.onclick = done;
    line.redraw = () => {
      const [last] = this.all().filter(s => s.year && !s.done && this.songs(s.year)[0].week === s.week).sort((a, b) => b.at - a.at), next = this.next(), ways = []; if (last) { const b = el('button', '', 'Go on'); b.setAttribute('aria-label', `Go on with ${last.title}`); b.onclick = () => { done(); this.open(last.week); }; ways.push(b); } if (next) { const b = el('button', '', `Begin week ${next.week}`); b.onclick = async () => { await this.start(next, b); if (app.project.year === next.week) done(); }; ways.push(b); }
      const go = [last && `go on with “${last.title}”`, next && `begin week ${next.week}, “${next.title}”`].filter(Boolean).join(', or '); text.replaceChildren(el('b', '', `Your week ${now}.`), ` ${said(this.tally())}.${go ? ` ${started(go)}?` : ''}`); act.replaceChildren(...ways, shut);
    }; line.redraw(); line.append(text, act); document.getElementById('room').before(line); dispatchEvent(new Event('resize'));
  }
}
export function install(app) { app.year = new Year(app); app.tools?.then(() => setTimeout(() => app.year.weekly())); document.addEventListener('visibilitychange', () => { if (!document.hidden && app.booted) app.year.weekly(); }); app.shell?.helps.set('My 52 songs', 'An idea for every week of the year, from the song menu. Start this song makes a song of your own from it: its band, beat, chords, tempo and a first tune; its story lies ready in Words and in the Brain. Something of my own instead puts a new empty song or one you have into that week. This one is done, in the menu of the card, counts it.'); }
