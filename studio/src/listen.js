import { icon } from './ui.js';
import { clock } from './theory.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
/** What somebody sees who opens a link to a song: its name and Play, and nothing that looks like work. found: false when the song is not there (any more) */
export function listen(app, { found = true, own = false } = {}) {
  const { store } = app, away = own && !store.db, silent = own && !away && store.silent, gone = away ? ['Sign in to Claude to hear this song', 'It is kept for people who are signed in. If you are, load the page again.'] : silent ? ['The song did not arrive', 'Is the connection working? Load the page again to try once more.'] : ['This song is not here', 'It was deleted, or the link is not complete.'];
  const pl = app.player, page = el('div', 'listen'), title = el('p', 'name', found ? app.project.title : gone[0]), under = el('p', 'part', found ? 'Made in the 52songs studio' : gone[1]), play = el('button', 'go'), bar = el('input', 'way'), time = el('p', 'time', ''), into = el('button', 'into', found ? 'Open it in the studio' : 'Look at the studio'); let going = 0, held = false;
  title.setAttribute('role', 'heading'); title.setAttribute('aria-level', '1'); page.setAttribute('role', 'dialog'); page.setAttribute('aria-modal', 'true'); page.setAttribute('aria-label', title.textContent); play.type = into.type = 'button'; bar.type = 'range'; bar.min = 0; bar.step = 0.01; bar.setAttribute('aria-label', 'Place in the song');
  const rest = [...document.body.children].filter(e => e.id !== 'dialog' && e.tagName !== 'SCRIPT'); page.append(title, under, ...found ? [play, bar, time] : [], into); document.body.append(page); for (const e of rest) e.inert = true; document.body.classList.add('listening');
  // The studio behind this page listens on the window, and after a click on the slider nothing in here has the keyboard: no key may get past
  const keys = e => { if (document.querySelector('dialog[open]')) return; e.stopPropagation(); if (e.key === ' ' && e.target !== play && e.target !== into) { e.preventDefault(); if (!e.repeat) play.click(); } }; addEventListener('keydown', keys, true);
  const close = () => { cancelAnimationFrame(going); off = true; removeEventListener('keydown', keys, true); page.remove(); for (const e of rest) e.inert = false; document.body.classList.remove('listening'); document.querySelector('#play').focus({ preventScroll: true }); }; let off = false; into.onclick = close;
  if (!found) return into.focus({ preventScroll: true });
  const show = () => {
    const end = app.length, at = pl.playing ? pl.position : pl.rest, busy = pl.status === 'loading' && wanted; play.innerHTML = icon(pl.playing ? 'pause' : 'play'); play.setAttribute('aria-label', pl.playing ? 'Pause' : 'Play'); play.classList.toggle('busy', busy); bar.max = end; if (!held) bar.value = at; bar.style.setProperty('--x', end ? bar.value / end : 0); bar.setAttribute('aria-valuetext', clock(bar.value * 1, app.project)); time.textContent = busy ? 'Loading the sounds' : pl.status === 'failed' ? 'The sounds did not load. Press Play to try again.' : `${clock(bar.value * 1, app.project)} of ${clock(end, app.project)}`; if (title.textContent !== app.project.title) title.textContent = app.project.title;
  }; let wanted = false;
  // somebody's own version arrives a moment after the song itself: nobody should hear the wrong one first
  const ready = async () => { await Promise.race([store.ready, new Promise(r => setTimeout(r, 4000))]); for (let i = 0; store.db && !store.live && i < 40; i++) await new Promise(r => setTimeout(r, 100)); };
  play.onclick = async () => { if (pl.playing) { wanted = false; pl.pause(); return show(); } wanted = true; show(); const woken = pl.wake().catch(() => {}); await ready(); await woken; if (off || !wanted) return; pl.play(pl.rest >= app.length - 0.1 ? 0 : pl.rest).catch(() => {}); show(); };
  bar.oninput = () => { held = true; show(); }; bar.onchange = () => { held = false; const b = +bar.value; if (pl.playing) pl.play(b).catch(() => {}); else pl.seek(b); show(); };
  if (window.claude?.use && !own) store.ready.then(() => { if (!store.db) under.textContent = 'This is the song as it was made. If somebody has sent you their own version of it, sign in to Claude to hear that.'; });
  app.set({ mode: 'song', looping: false }); pl.seek(0); play.focus({ preventScroll: true }); pl.on(() => !off && show()); app.on(() => !off && show()); const frame = () => { if (off) return; if (pl.playing) show(); going = requestAnimationFrame(frame); }; show(); frame();
}
