import { Partner } from './partner.js';
import { $, announce, lend } from './ui.js';

const KEEP = '52songs-studio/passed', make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const store = { get() { try { const l = JSON.parse(localStorage.getItem(KEEP) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } }, set(l) { try { localStorage.setItem(KEEP, JSON.stringify(l.slice(-60))); } catch { /* for this visit */ } } };
const FIELD = 'textarea, input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=button]), [contenteditable=true]', AFTER = 700, WRITING = 3000;

/** The line below the song: the one place where the page speaks (partner.js decides what). Its place is always kept, and a long sentence grows upwards over the panel, so that nothing moves under a hand */
export function line(app) {
  const el = $('#line'), box = $('#say'), words = make('span', 'line-text'), act = make('div', 'line-act'), gap = document.createTextNode(''), name = make('button', 'line-open'); name.type = 'button'; name.setAttribute('aria-label', 'Next');
  box.classList.remove('on'); box.replaceChildren(words, gap, act, name); el.append(box);   // index.html has said in it that the page did not arrive, if it was late
  let pressed = -1e9, wrote = -1e9, came = -1e9, now = null; addEventListener('pointerdown', () => { pressed = performance.now(); }, true); addEventListener('keydown', e => { if (e.target.matches?.(FIELD)) wrote = performance.now(); else if (e.key !== 'Tab') pressed = performance.now(); }, true);   // Tab asks for the next sentence
  const busy = x => /count|on/.test(x?.phase || ''), silent = () => {
    const { record } = app, t = performance.now(); if (app.recording || busy(record?.rec) || busy(record?.hands) || record?.hum?.on || app.jam?.stage || $('#singing')) return 'all';
    return t - pressed < AFTER || t - wrote < WRITING && document.activeElement?.matches?.(FIELD) || $('dialog[open]') || !$('#menu').hidden ? 'still' : '';
  };
  // nothing outside an open window can be seen above it or pressed: an answer or a warning goes along into it, and comes back before the window is thrown away
  const home = () => { const over = $('dialog[open]'), at = now !== null && partner.shown?.weight < 3 && over || el; if (box.parentNode !== at) at.append(box); box.classList.toggle('over', at !== el); }; document.addEventListener('close', () => { if (box.parentNode !== el) { el.append(box); box.classList.remove('over'); } }, true); addEventListener('studio:covered', () => setTimeout(home));
  name.onclick = () => { box.classList.add('open'); act.querySelector('button')?.focus({ preventScroll: true }); };
  const tall = () => { if (box.parentNode === el) document.body.style.setProperty('--said', `${Math.max(box.offsetHeight, 50)}px`); }; new ResizeObserver(tall).observe(box);
  const draw = view => {
    const { body } = document, text = view?.text ?? null, had = act.contains(document.activeElement), fresh = now !== text; if (fresh) came = performance.now(); now = text; box.classList.toggle('on', Boolean(view)); body.classList.toggle('speaking', Boolean(view)); home(); if (!view) { act.replaceChildren(); gap.data = ''; delete el.dataset.from; delete el.dataset.id; delete el.dataset.weight; return; }
    if (words.textContent !== text) { words.textContent = text; words.title = ''; } el.dataset.weight = box.dataset.weight = view.weight; el.dataset.from = view.from || ''; el.dataset.id = view.id ?? ''; if (fresh) box.classList.remove('open'); box.classList.toggle('many', view.buttons.length > 1);
    gap.data = view.buttons.length ? ' ' : '';
    act.replaceChildren(...view.buttons.map((b, k) => {
      const e = make('button', k === 0 && !b.no && view.weight !== 2 ? 'main' : '', b.label); e.type = 'button'; if (b.title) e.title = b.title; if (b.on !== undefined) e.setAttribute('aria-pressed', String(b.on)); if (b.key) { const key = make('kbd', '', b.key); key.setAttribute('aria-hidden', 'true'); e.append(' ', key); }
      e.onclick = c => { if (!c.detail || pressed > came) view.press(k); }; return e;   // the click of the press that brought the sentence can land on it
    })); if (had) act.querySelector('button')?.focus({ preventScroll: true });
    // on an upright phone the panel ends where the sentence begins, however long it is: there a button would lie under it
    tall(); if (fresh && !view.back) announce(text);
  };
  words.onclick = () => { if (el.dataset.weight === '2' && pressed > came) partner.shown?.handle.take(); };
  const partner = app.partner = new Partner({ draw, silent, asked: () => performance.now() - pressed < 1000, store, song: () => app.state.week }); lend(partner); app.model.on(c => { if (c.kind === 'load') partner.opened(); partner.changed(); });
  /** record: a recording is over, and what came of it is said at once */
  partner.hark = () => { for (const x of [app.record?.rec, app.record?.hands]) x?.on?.(() => { if (x.phase === 'idle' && partner.items.length) partner.settle(); }); }; return partner;
}
