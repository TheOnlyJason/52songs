import * as M from '../model.js';
import { dialog, icon, say, under } from '../ui.js';
import { bring } from '../arrive.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const PLACE = '52songs-studio/year-place', kept = { get: () => { try { return Number(localStorage.getItem(PLACE)) || 0; } catch { return 0; } }, set: w => { try { localStorage.setItem(PLACE, w); } catch { } } };
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const json = async f => { const r = await fetch(new URL(f, import.meta.url)); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); };

/** The year: an idea for every week. A song of one's own says itself which week it belongs to (`project.year`); `project.idea` is the week whose idea it was begun from */
class Year {
  constructor(app) {
    Object.assign(this, { app, cards: null, busy: false }); const menu = app.songs.menu.bind(app.songs); app.songs.menu = () => { const [first, ...rest] = menu(); return [first, { label: 'My 52 songs', hint: 'one for every week', run: () => this.wall() }, ...rest]; };
  }
  /** songs of one's own for a week, the one that was changed last first */
  songs(week) { const { songs, state, project } = this.app, here = songs.here && project ? [{ week: state.week, title: project.title, year: project.year, idea: project.idea, at: Infinity }] : []; return [...here, ...songs.live.filter(s => !here.some(h => h.week === s.week))].filter(s => s.year === week).sort((a, b) => b.at - a.at); }

  /** the first week that waits for a song: what the start page names */
  async next() { this.cards ||= await json('./cards.json'); return this.cards.find(c => !c.done && !this.songs(c.week).length) || null; }

  async wall() {
    const { app } = this; try { this.cards ||= await json('./cards.json'); } catch { return say('Your 52 songs could not be loaded. Is the connection working?'); } await app.songs.look();
    const page = el('div', 'year-page'), find = this.find = el('input', 'year-find'), none = this.none = el('p', 'year-none', 'No week has that. Try a genre, a word of the story or a number.'), box = this.box = el('div', 'year-wall'); Object.assign(find, { type: 'search', placeholder: 'Find a week: trap, rain, 7', autocomplete: 'off', spellcheck: false }); find.setAttribute('aria-label', 'Find a week'); find.oninput = () => this.thin(); page.append(find, none, box); this.draw();
    const d = this.d = dialog('My 52 songs', page, [], { light: true }), typed = e => { if (e.target.matches('input, textarea') || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || e.key === ' ') return; find.focus(); };   // the letter that is typed lands in the field
    find.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape' && find.value) { e.preventDefault(); find.value = ''; this.thin(); } else if (e.key === 'Enter') { e.preventDefault(); box.querySelector('.year-card:not([hidden]) button')?.focus(); } };
    d.addEventListener('keydown', typed); d.addEventListener('close', () => d.removeEventListener('keydown', typed), { once: true }); box.addEventListener('pointerdown', e => { const c = e.target.closest('.year-card'); if (c) kept.set(c.dataset.week); }); box.addEventListener('focusin', e => { const c = e.target.closest('.year-card'); if (c) kept.set(c.dataset.week); });
    const to = kept.get() || app.project?.year || this.next()?.week; if (to > 1) box.querySelector(`[data-week="${to}"]`)?.scrollIntoView({ block: 'center' }); return d;
  }
  /** only the weeks that have every word somewhere; a number is a week */
  thin() {
    const words = plain(this.find.value).split(/\s+/).filter(Boolean), fits = c => { const own = this.songs(c.week).map(s => s.title), text = plain([c.title, c.genre, c.say, c.line, ...own].join(' ')); return words.every(w => /^\d+$/.test(w) ? c.week === +w : text.includes(w)); };
    let n = 0; for (const c of this.cards) { const yes = fits(c); n += yes; this.box.querySelector(`[data-week="${c.week}"]`).hidden = !yes; } this.none.hidden = n > 0; if (words.length) this.box.closest('dialog')?.scrollTo?.(0, 0);
  }
  /** the first week that is not begun */
  next() { return this.cards?.find(c => !c.done && !this.songs(c.week).length) || null; }
  /** for the start page: {next: {week, title, genre, say} or null, begun, finished, of} */
  async glance() { this.cards ||= await json('./cards.json'); const done = this.cards.filter(c => c.done), begun = this.cards.filter(c => !c.done && this.songs(c.week).length); return { next: this.next(), begun: begun.length, finished: done.length, of: this.cards.length }; }
  draw() { this.box.replaceChildren(...this.cards.map(c => this.card(c))); this.thin(); }
  card(c) {
    const own = this.songs(c.week), [song] = own, a = el('article', `year-card ${c.done ? 'done' : song ? 'begun' : 'waiting'}`), top = el('div', 'year-top'), act = el('div', 'year-act'), more = el('button', 'ic'); a.dataset.week = c.week;
    top.append(el('span', 'year-week', `Week ${c.week}`), el('span', 'year-state', c.done ? 'Finished' : !song ? '' : song.idea === c.week ? 'Begun from the idea' : 'Yours')); const title = el('h3', '', song && !c.done ? song.title : c.title);
    const go = el('button', c.done || song ? '' : 'go', c.done ? 'Play it' : song ? 'Go on' : 'Start this song'); go.onclick = () => c.done ? this.play(c) : song ? this.open(song.week) : this.start(c, go); go.setAttribute('aria-label', `${go.textContent}: ${title.textContent}`);
    more.innerHTML = icon('more'); more.setAttribute('aria-label', `More for week ${c.week}`); more.onclick = e => under(e.currentTarget, this.menu(c, own)); act.append(go, more); a.append(top, title, el('small', '', song && !c.done && song.idea !== c.week ? 'A song of your own' : c.genre), el('p', '', song && !c.done && song.idea !== c.week ? `The idea was “${c.title}”` : c.say), act); return a;
  }
  menu(c, own) {
    const { app } = this, here = app.songs.here && app.project, mine = here && here.year === c.week, off = app.readOnly;
    return [{ title: `Week ${c.week}: ${c.title}` }, ...(own.length > 1 ? own.slice(1).map(s => ({ label: `Open “${s.title}”`, run: () => this.open(s.week) })) : []), ...(own.length && !c.done ? [{ label: 'Start once more from the idea', run: () => this.start(c) }] : []), ...(c.stand ? [{ label: 'What stands in for what', run: () => this.told(c) }] : []), here && !mine && { label: `“${here.title}” is my week ${c.week}`, off, run: () => this.give(c.week) }, mine && { label: `Take “${here.title}” off this week`, off, run: () => this.give(null) }].filter(Boolean);
  }
  told(c) { const list = el('dl', 'year-told'); for (const [idea, sound] of c.stand) list.append(el('dt', '', idea), el('dd', '', sound === 'nothing yet' ? 'Not here yet' : `Here: ${sound}`)); dialog(`What stands in for what in “${c.title}”`, list, [{ label: 'Back to my 52 songs', main: true, run: d => { setTimeout(() => this.wall()); } }], { light: true }); }
  /** the open song belongs to this week from now on, or to none */
  give(week) { const { app } = this, { title } = app.project; if (!app.edit(week ? `week ${week}` : 'off the week', p => { const { year: _, ...rest } = p; return week ? { ...rest, year: week } : rest; })) return; if (this.box?.isConnected) this.draw(); say(week ? `“${title}” is your week ${week} now` : `“${title}” belongs to no week now`, { label: 'Undo', now: true, run: () => { app.undo(); if (this.box?.isConnected) this.draw(); } }); }

  async open(week) { this.d.close(); if (week !== this.app.state.week) await this.app.songs.open(week); }
  async play(c) { const { app } = this; app.player.allow(); this.d.close(); const week = String(c.week).padStart(2, '0'); if (app.state.week !== week) await app.songs.open(week); await app.player.play(0).catch(() => {}); }
  async start(c, button) {
    if (this.busy) return; this.busy = true; const { app } = this, { player } = app; player.allow(); button?.setAttribute('aria-busy', 'true');   // browsers allow sound only inside the click
    try {
      const [{ songOf }, { newId }] = await Promise.all([bring('year/make.js'), bring('rack/songs.js'), app.sounds.ready]); this.plans ||= await json('./songs.json'); const p = songOf(this.plans[c.week], { title: app.songs.free(c.title), genre: c.genre, week: newId() }), at = Date.now();
      await app.songs.start(M.prepare({ ...p, year: c.week, idea: c.week, brain: { notes: [{ i: 0, text: `What it tells: ${c.say}`, by: 'studio', kind: 'wish', at }, { i: 1, text: `The first line of the hook in the idea: “${c.line}”. The picture behind it: ${c.image}`.slice(0, 300), by: 'studio', kind: 'wish', at }], words: { about: c.say } } })); this.d.close(); app.shell.go('rack'); app.rack?.home(); await player.play(0).catch(() => {});
      say(`“${c.title}” is begun: its band, its chords and a first tune. The rest is yours`, app.words ? { label: 'Write its words', run: () => app.words.begin() } : null, 15000);
    } catch (e) { console.error(e); say('This song could not be started. Is the connection working?'); } finally { this.busy = false; button?.removeAttribute('aria-busy'); }
  }
}
export function install(app) { app.year = new Year(app); app.shell?.helps.set('My 52 songs', 'An idea for every week of the year, from the song menu. Start this song makes a song of your own from it: its band, beat, chords, tempo and a first tune; its story lies ready in Words and in the Brain. A song of your own can be any week: open it, then choose it in the menu of the card.'); }
