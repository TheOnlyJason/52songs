import { Partner } from './partner.js';
import { $, announce } from './ui.js';

const KEEP = '52songs-studio/passed', make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const store = { get() { try { const l = JSON.parse(localStorage.getItem(KEEP) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } }, set(l) { try { localStorage.setItem(KEEP, JSON.stringify(l.slice(-60))); } catch { /* for this visit */ } } };
const FIELD = 'textarea, input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=button]), [contenteditable=true]', AFTER = 700, WRITING = 3000;

/** The line below the song: the one place where the page speaks (partner.js decides what). It keeps its height; a long sentence grows upwards over the panel, so that nothing moves under a hand */
export function line(app) {
  const el = make('div', 'line'), words = make('p', 'line-text'), act = make('div', 'line-act'); el.id = 'line'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'What the studio says'); el.hidden = true; const box = make('div', 'line-box'); box.append(words, act); el.append(box); $('#room').after(el);
  let pressed = -1e9, wrote = -1e9, now = null; addEventListener('pointerdown', () => { pressed = performance.now(); }, true); addEventListener('keydown', e => { if (e.target.matches?.(FIELD)) wrote = performance.now(); else pressed = performance.now(); }, true);
  const busy = x => /count|on/.test(x?.phase || ''), silent = () => {
    const { record } = app, t = performance.now(); if (app.recording || busy(record?.rec) || busy(record?.hands) || record?.hum?.on || app.jam?.stage || $('#singing')) return 'all';
    return t - pressed < AFTER || t - wrote < WRITING && document.activeElement?.matches?.(FIELD) || $('dialog[open]') || !$('#menu').hidden ? 'still' : '';
  };
  // on a phone the sentence stands above its buttons, and the bar of an open change lies on top of both
  new ResizeObserver(() => document.body.style.setProperty('--said', `${Math.max(box.offsetHeight, 50)}px`)).observe(box);
  const draw = view => {
    const text = view?.text || ''; if (el.hidden !== !view) { el.hidden = !view; document.body.classList.toggle('speaking', Boolean(view)); }
    if (!view) { now = null; return; } if (words.textContent !== text) words.textContent = text; el.dataset.weight = view.weight; const had = act.contains(document.activeElement);
    act.replaceChildren(...view.buttons.map((b, k) => { const e = make('button', k === 0 && !b.no && view.weight !== 2 ? 'main' : '', b.label); e.type = 'button'; if (b.title) e.title = b.title; e.onclick = () => view.press(k); return e; })); el.classList.toggle('many', view.buttons.length > 1); if (had) act.querySelector('button')?.focus({ preventScroll: true });
    if (now !== text && !view.back) announce(text); now = text;
  };
  const partner = app.partner = new Partner({ draw, silent, store, song: () => app.state.week }); app.model.on(c => { if (c.kind === 'load') partner.opened(); else if (c.kind !== 'swap') partner.changed(); }); return partner;
}
