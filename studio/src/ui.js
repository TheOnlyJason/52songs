// Small interface parts: icons, menus, short messages, dialogs.

const P = {
  star: '<path d="m12 4.6 2.2 4.7 5.1.6-3.8 3.5 1 5.1-4.5-2.5-4.5 2.5 1-5.1-3.8-3.5 5.1-.6z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>', starred: '<path d="m12 3.6 2.6 5.4 5.9.8-4.3 4.1 1.1 5.9-5.3-2.9-5.3 2.9 1.1-5.9-4.3-4.1 5.9-.8z"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>', pause: '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/>', stop: '<path d="M6 6h12v12H6z"/>',
  loop: '<path d="M7 7h9l-2-2 1.4-1.4L19.800 8l-4.400 4.400L14 11l2-2H7a2 2 0 0 0-2 2v2H3v-2a4 4 0 0 1 4-4zm10 10H8l2 2-1.400 1.400L4.200 16l4.400-4.400L10 13l-2 2h9a2 2 0 0 0 2-2v-2h2v2a4 4 0 0 1-4 4z"/>',
  undo: '<path d="M9 6V2L3 8l6 6v-4h5a4 4 0 0 1 0 8H8v2h6a6 6 0 0 0 0-12z"/>', redo: '<path d="M15 6V2l6 6-6 6v-4h-5a4 4 0 0 0 0 8h6v2h-6a6 6 0 0 1 0-12z"/>',
  copy: '<path d="M8 3h11v13h-3v5H5V8h3zm2 2v3h6v6h1V5zm-3 5v9h7v-9z"/>', cut: '<path d="M11 2h2v20h-2zM3 6h6v2H5v8h4v2H3zm18 0v12h-6v-2h4V8h-4V6z"/>', trash: '<path d="M9 3h6l1 2h4v2H4V5h4zM6 9h12l-1 12H7zm3 2v8h2v-8zm4 0v8h2v-8z"/>',
  mute: '<path d="M4 9h4l5-4v14l-5-4H4zm11.600.200L17 7.800l2 2 2-2 1.400 1.400-2 2 2 2-1.400 1.400-2-2-2 2-1.400-1.400 2-2z"/>', phone: '<path d="M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 3v12h8V5zm3 13.500v1.500h2v-1.500z"/>', sound: '<path d="M4 9h4l5-4v14l-5-4H4zm11-1a5 5 0 0 1 0 8l-1-1.700a3 3 0 0 0 0-4.600zm2-3.500a9 9 0 0 1 0 15l-1-1.700a7 7 0 0 0 0-11.600z"/>',
  minus: '<path d="M5 11h14v2H5z"/>', plus: '<path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/>', more: '<path d="M5 10h4v4H5zm5.500 0h3v4h-3zM15 10h4v4h-4z"/>', down: '<path d="m6 9 6 6 6-6z"/>', help: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 16h-2v-2h2zm1.800-7.200-1 1A2.600 2.600 0 0 0 13 14h-2a4 4 0 0 1 1.300-3l1.200-1.200a1.500 1.500 0 1 0-2.600-1H9a3.500 3.500 0 1 1 5.800 2z"/>',
  file: '<path d="M11 3h2v9l3-3 1.400 1.400L12 15.800l-5.400-5.400L8 9l3 3zM5 18h14v2H5z"/>', out: '<path d="M10 4a6 6 0 1 0 3.700 10.700l4.800 4.800 1.400-1.400-4.800-4.800A6 6 0 0 0 10 4zm0 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM7 9h6v2H7z"/>', in: '<path d="M10 4a6 6 0 1 0 3.700 10.700l4.800 4.800 1.400-1.400-4.800-4.800A6 6 0 0 0 10 4zm0 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM9 7h2v2h2v2h-2v2H9v-2H7V9h2z"/>',
  mic: '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11h2a5 5 0 0 0 10 0h2a7 7 0 0 1-6 6.900V21h-2v-3.100A7 7 0 0 1 5 11z"/>',
  find: '<path d="M10 3a7 7 0 1 0 4.200 12.600l4.900 4.900 1.500-1.500-4.900-4.900A7 7 0 0 0 10 3zm0 2.100a4.900 4.900 0 1 1 0 9.800 4.900 4.900 0 0 1 0-9.800z"/>', section: '<path d="M3 5h18v5H3zm0 7h8v7H3zm10 0h8v7h-8z" opacity=".9"/>', note: '<path d="M9 4l11-2v13.500a3 3 0 1 1-2-2.800V7L11 8.300v9.200a3 3 0 1 1-2-2.800z"/>', set: '<path d="M4 7h8.200a3 3 0 0 1 5.600 0H20v2h-2.200a3 3 0 0 1-5.600 0H4zm0 8h2.200a3 3 0 0 1 5.600 0H20v2h-8.200a3 3 0 0 1-5.600 0H4z"/>',
  year: '<path fill-rule="evenodd" d="M7 2h2v2h6V2h2v2h3a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3zM5 9v10h14V9zm8.500 1.500h2v6.200a1.900 1.900 0 1 1-1.500-1.850V12h-3v5.700a1.900 1.900 0 1 1-1.500-1.850V10.500z"/>', project: '<path fill-rule="evenodd" d="M3 5h7l2 2h8a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zm3 6v2h5v-2zm6 0v2h2v-2zm-3 4v2h5v-2zm6 0v2h3v-2z"/>',
  desk: '<path d="M3 4h18v12H3zm2 2v8h14V6zm4 12h6v2H9z"/>',
  // the tools at the side and below
  chat: '<path d="M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm3 4v2h10V8zm0 4v2h7v-2z"/>', brain: '<path d="M11 3v18H9a3 3 0 0 1-3-3 3.500 3.500 0 0 1-2-6 3.500 3.500 0 0 1 1.500-5A3.500 3.500 0 0 1 9 3zm2 0h2a3.500 3.500 0 0 1 3.500 4 3.500 3.500 0 0 1 1.500 5 3.500 3.500 0 0 1-2 6 3 3 0 0 1-3 3h-2z"/>',
  sounds: '<path d="M10 3a7 7 0 1 0 4.200 12.600l4.600 4.600 1.400-1.400-4.600-4.600A7 7 0 0 0 10 3zm0 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM7 9v2h1V9zm2-2v6h1V7zm2 1v4h1V8z"/>', arrange: '<path d="M3 5h5v4H3zm7 0h4v4h-4zm6 0h5v4h-5zM3 10h11v4H3zm13 0h5v4h-5zM10 15h11v4H10z"/>',
  clip: '<path d="M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 2v16h10V4zm3 4.500 5 3.500-5 3.500z"/>',
  doctor: '<path d="M3 11h4l2-6 4 13 3-9 1 2h4v2h-5l-1-1-2 8h-2L9 10l-1 3H3z"/>', takes: '<path d="M3 5h8v14H3zm2 2v10h4V7zm8-2h8v14h-8z"/>', rack: '<path d="M3 5h4v4H3zm5 0h4v4H8zm5 0h4v4h-4zm5 0h3v4h-3zM3 10h4v4H3zm10 0h4v4h-4zM8 15h4v4H8zm10 0h3v4h-3z"/>', mixer: '<path d="M6 3h2v9h2v3H8v6H6v-6H4v-3h2zm10 0h2v3h2v3h-2v12h-2V9h-2V6h2z"/>',
  piano: '<path d="M3 5h18v14H3zm2 2v10h2.6v-5H7V7zm5 5v5h4v-5h-.8V7h-2.4v5zm7 0h-.6v5H19V7h-2z"/>', record: '<path d="M12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14z"/>', split: '<path d="M3 11h6l5-6h7v2h-6l-4 5 4 5h6v2h-7l-5-6H3z"/>', tune: '<path d="M4 15c3 0 3-8 6-8s3 8 6 8 2-4 4-4v2c-1 0-1 4-4 4-5 0-4-8-6-8s-2 8-6 8z"/>', jam: '<path d="M7 5a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zm10 0a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM2 19c0-4 2-7 5-7s5 3 5 7zm11 0c0-2-.500-4-1.300-5.500C12.600 12.500 14.600 12 17 12c3 0 5 3 5 7z"/>',
  key: '<path d="M4 4h16v16H4zm2 2v12h3v-6H8V6zm5 0v6h-1v6h4v-6h-1V6zm5 0v6h-1v6h3V6z"/>', ghost: '<path d="M4 6h9v4H4zm7 6h9v4h-9z" opacity=".55"/><path d="M8 9h9v4H8z"/>', follow: '<path d="M3 4h2v16H3zm5 7h8l-3-3 1.400-1.400L19.800 12l-5.400 5.400L13 16l3-3H8z"/>', one: '<path d="M4 4h10v3H7v7H4zm6 6h10v10H10zm2 2v6h6v-6z"/>', warn: '<path d="M12 3 22 20H2zm-1 6v5h2V9zm0 6.500v2h2v-2z"/>', pencil: '<path d="M16.200 3.200 20.800 7.800 8.600 20 3.500 20.500 4 15.400zm0 2.900-1.900 1.900 1.700 1.700 1.900-1.900zM6 16.300l-.300 2 2-.300 6.900-6.900-1.700-1.700z"/>', close: '<path d="m6.400 5 5.600 5.600L17.600 5 19 6.400 13.400 12l5.600 5.600-1.400 1.400-5.600-5.600L6.400 19 5 17.600l5.600-5.600L5 6.400z"/>',
};
export const icon = name => `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">${P[name]}</svg>`;
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const MAC = /Mac|iP(hone|ad)/.test(navigator.platform), CMD = MAC ? 'Cmd' : 'Ctrl';
/** keys by what is printed on them here. Ctrl Q stays Control Q: Cmd Q would close the program */
/** the studio as a program of its own has no browser that anybody could see */
export const placed = s => document.body.classList.contains('own-window') ? s.replace(/\b(i)n this browser\b/gi, (_, i) => `${i === 'I' ? 'O' : 'o'}n this ${MAC ? 'Mac' : 'computer'}`).replace(/\b(t)his browser\b/gi, `$1his ${MAC ? 'Mac' : 'computer'}`) : s;
export const keyed = s => MAC ? s.replace(/\bCtrl Q\b/g, 'Control Q').replace(/\bCtrl\b/g, 'Cmd').replace(/\bAlt\b/g, 'Option').replace(/\bDel\b/g, 'Delete') : s;
export const $ = (sel, root = document) => root.querySelector(sel);

/** for screen readers only; the pause makes them read the same words twice */
let due = 0;
export const announce = text => { const live = $('#live'); clearTimeout(due); live.textContent = ''; due = setTimeout(() => { live.textContent = text; }, 60); };
/** a short message at the bottom; action: {label, run, now: only until the next change, gone: called when the message goes, whatever the reason}; ms 0: until something else is said. Screen readers get it from #live */
let gone = 0, passing = null, last = null, since = 0;
export const hush = () => { clearTimeout(gone); passing = null; $('#say').classList.remove('on'); const l = last; last = null; l?.gone?.(); };
export function say(text, action, ms = action ? 9000 : 2600) {
  hush(); const el = $('#say'); let pressed = false; addEventListener('pointerdown', () => { pressed = true; }, { capture: true, once: true }); const meant = e => pressed || !e.detail;   // the click of the tap that brought the message up can land on it
  text = placed(text); el.textContent = text; el.onclick = e => { if (e.target === el && meant(e)) hush(); }; last = action || null;
  if (action) { const b = document.createElement('button'); b.type = 'button'; b.textContent = action.label; b.onclick = e => { if (!meant(e)) return; b.remove(); hush(); action.run(); }; el.append(' ', b); }
  since = ms ? performance.now() : Infinity; el.classList.toggle('stay', !ms); el.classList.add('on'); stand(el);
  // what the message is about can open the line of the next step a moment later
  requestAnimationFrame(() => requestAnimationFrame(() => { if (el.classList.contains('on')) stand(el); })); passing = action?.now ? action : null; clearTimeout(gone); if (ms) gone = setTimeout(hush, ms); announce(text);
}
/** on an upright phone a message stands as low as it can without lying on a button; where that is not possible, on as few as possible */
const upright = globalThis.matchMedia?.('(max-width: 699px) and (min-height: 501px), (max-width: 760px) and (min-height: 501px) and (pointer: coarse)') ?? { matches: false };
function stand(el) {
  if (!upright.matches || $('dialog[open]')) { el.style.removeProperty('top'); el.style.removeProperty('bottom'); return; } const h = el.offsetHeight, w = el.offsetWidth, l = (innerWidth - w) / 2, r = l + w, taken = [...document.querySelectorAll('button, input, select, textarea, a, #next.open .next-text')].filter(b => !el.contains(b) && b.offsetParent && getComputedStyle(b).visibility !== 'hidden').map(b => b.getBoundingClientRect()).filter(q => q.width && q.right > l && q.left < r);
  const line = $('#next.open .next-text')?.getBoundingClientRect(), read = line && taken.find(q => q.top === line.top && q.left === line.left && q.width === line.width);
  const own = $('button', el)?.getBoundingClientRect(), base = el.getBoundingClientRect(), under = (q, top) => own && q.left + q.width / 2 > own.left - 2 && q.left + q.width / 2 < own.right + 2 && q.top + q.height / 2 > own.top - base.top + top - 2 && q.top + q.height / 2 < own.bottom - base.top + top + 2;   // its text lets presses through, its own button does not
  let best = [Infinity, 0]; for (let top = innerHeight - h - 6; top >= 4; top -= 6) { const n = taken.filter(q => q.bottom > top + 1 && q.top < top + h - 1).reduce((m, q) => m + (under(q, top) || q === read ? 100 : 1), 0); if (n < best[0]) best = [n, top]; if (!n) break; } el.style.setProperty('top', `${best[1]}px`, 'important'); el.style.setProperty('bottom', 'auto', 'important');
}
/** another panel was opened: a message without a button that belonged to the last one goes, one that comes with the new one stays */
export const aside = () => { if (!last && performance.now() - since > 400) hush(); };
/** what lies under a message has moved: it looks for its place again */
export const restand = () => { const el = $('#say'); if (el.classList.contains('on')) stand(el); };
/** something changed: "Undo" in a message would now undo that instead */
export const outdated = () => { if (passing) hush(); };

/**
 * Many people double-click everything. The second click of a pair means the thing the first one was for: when something else lies under the pointer by then (a window
 * opened or closed, the page moved up), it goes nowhere; nor does it undo what a button at the edge or at the top has just opened.
 * Whoever has a use for a double press hears of the lost one by the event "twice" (detail: what the first press was on).
 */
const TWICE = 450, OPENS = '#rail button, #head button', control = t => t.closest?.('button, input, select, label, [role=option], .scroll') || t;
let first = null, stray = false;
const alike = (a, b, r) => a === b || (!a.isConnected && a.tagName === b.tagName && a.textContent === b.textContent && Math.abs(r.left - b.getBoundingClientRect().left) < 2 && Math.abs(r.top - b.getBoundingClientRect().top) < 2);   // drawn anew in the same place: the same thing
addEventListener('pointerdown', e => {
  if (e.pointerType !== 'mouse' || e.button) { stray = false; return; } const el = control(e.target), was = first, pair = was && e.timeStamp - was.at < TWICE && Math.hypot(e.clientX - was.x, e.clientY - was.y) < 5;
  stray = Boolean(pair && (!alike(was.el, el, was.r) || el.matches(OPENS))); if (stray) { e.preventDefault(); e.stopImmediatePropagation(); dispatchEvent(new CustomEvent('twice', { detail: was.el })); } else first = { el, r: el.getBoundingClientRect(), at: e.timeStamp, x: e.clientX, y: e.clientY };
}, true);
for (const ev of ['mousedown', 'pointerup', 'mouseup', 'click', 'dblclick']) addEventListener(ev, e => { if (!stray) return; if (ev === 'click' && !e.detail) return; e.preventDefault(); e.stopImmediatePropagation(); if (ev === 'dblclick') stray = false; }, true);

// a finger or button that is still down when a menu opens under it (long press) must not press what is there when it goes up (a key's click has detail 0)
let held = false; for (const [ev, v] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) addEventListener(ev, () => { if (v) held = true; else setTimeout(() => { held = false; }); }, true);

/**
 * Menu at a point of the window, or at a button (under it, or above it where there is more room: never over it).
 * Items: {label, hint (information at the right), key (shortcut), run, sub: () => items of the menu that follows in the same place, off, on}, {title: a line above the ones that follow} or '-'.
 */
let closed = null;   // the button whose menu was closed by pressing it: that press must not open it again
export function menu(items, x, y, opener, byKey, top = y) {
  unmenu(); const el = $('#menu'), home = el.parentNode, over = opener?.closest?.('dialog[open]'), back = document.activeElement, keyboard = byKey || back?.matches?.('button:focus-visible'), list = items.filter(Boolean);
  if (over) over.append(el);   // nothing outside an open dialog can be seen above it or pressed
  el.classList.toggle('marks', list.some(i => i.on !== undefined)); el.replaceChildren(...list.map(i => {
    if (i === '-') return document.createElement('hr'); if (i.title) { const t = document.createElement('p'); t.className = 'title'; t.textContent = i.title; return t; } const b = document.createElement('button'), s = document.createElement('span'); b.type = 'button'; b.tabIndex = -1; b.setAttribute('role', i.on === undefined ? 'menuitem' : 'menuitemcheckbox'); if (i.on !== undefined) b.setAttribute('aria-checked', String(Boolean(i.on))); if (i.sub) b.setAttribute('aria-haspopup', 'menu'); b.disabled = Boolean(i.off); s.textContent = i.label; b.append(s);
    if (i.hint || i.key) { const k = document.createElement(i.key ? 'kbd' : 'small'); k.textContent = i.hint || keyed(i.key); b.append(k); } b.onclick = e => { if (wait && e.detail) return; close(); if (i.sub) menu(i.sub(), x, y, opener, keyboard, top); else i.run(); }; return b;
  }));
  let wait = held; if (wait) { const now = { capture: true, once: true }; addEventListener('pointerdown', () => { wait = false; }, now); addEventListener('pointerup', () => setTimeout(() => { wait = false; }, 500), now); }
  const close = menu.close = () => { if (el.hidden || menu.close !== close) return; el.hidden = true; if (over) home.append(el); removeEventListener('pointerdown', away, true); removeEventListener('touchstart', finger, { capture: true }); removeEventListener('keydown', keys, true); removeEventListener('blur', close); removeEventListener('resize', turned); if (keyboard) back?.focus?.({ preventScroll: true }); else if (el.contains(document.activeElement)) document.activeElement.blur(); };
  // a press beside the menu closes it and does nothing else; only with the mouse a button or a field takes it as well
  const finger = e => { if (el.contains(e.target)) return; e.preventDefault(); close(); };
  const away = e => { if (el.contains(e.target)) return; if (e.pointerType === 'touch') return e.stopPropagation(); if (!e.target.closest('button, input, dialog')) e.stopPropagation(); close(); if (opener?.contains(e.target)) { closed = opener; addEventListener('click', () => setTimeout(() => { closed = null; }), { capture: true, once: true }); } };
  const wide = innerWidth, turned = () => { if (innerWidth !== wide || el.offsetTop + el.offsetHeight > innerHeight) close(); };   // a phone was turned, or shares its screen: the button is somewhere else now
  const keys = e => {
    const b = [...el.querySelectorAll('button:not(:disabled)')], at = b.indexOf(document.activeElement), go = { ArrowDown: at + 1, ArrowUp: at < 0 ? -1 : at - 1, Home: 0, End: -1 }[e.key];
    if (e.key === 'Escape' || e.key === 'Tab') close(); else if (go !== undefined) b.at(go % b.length)?.focus(); else if (e.key !== ' ' || at >= 0) return void e.stopPropagation(); e.preventDefault(); e.stopPropagation();
  };
  el.hidden = false; el.style.maxHeight = ''; const w = el.offsetWidth, h = el.offsetHeight, below = innerHeight - 6 - y, above = top - 6, at = top < y;   // at: at a button
  const up = at && h > below && above > below; let room = at ? Math.max(up ? above : below, 80) : innerHeight - 12; if (el.scrollHeight > room) { const mid = b => b.offsetTop + b.offsetHeight * 0.55, last = [...el.querySelectorAll('button')].filter(b => mid(b) <= room).at(-1); if (last) room = mid(last); }   // too long: it ends in the middle of an entry, so that one sees that it goes on
  el.style.maxHeight = `${room}px`; const real = Math.min(h, room);
  el.style.left = `${Math.max(6, Math.min(x, innerWidth - w - 6))}px`; el.style.top = `${up ? top - real : at ? y : Math.max(6, Math.min(y, innerHeight - real - 6))}px`; el.scrollTop = 0;
  addEventListener('pointerdown', away, true); addEventListener('touchstart', finger, { capture: true, passive: false }); addEventListener('keydown', keys, true); addEventListener('blur', close); addEventListener('resize', turned); (keyboard ? el.querySelector('button:not(:disabled)') : el)?.focus({ preventScroll: true });
}
/** open a menu at a button; byKey: from the keyboard, its first item gets the focus */
export const under = (button, items, byKey = false) => { if (closed === button) { closed = null; return; } const r = button.getBoundingClientRect(); menu(items, r.left, r.bottom + 4, button, byKey, r.top - 4); };
/** close the menu, if one is open */
export const unmenu = () => { if (!$('#menu').hidden) menu.close(); };

/** resolves when no dialog is open: questions that come by themselves wait their turn */
export const calm = () => new Promise(done => { const d = $('#dialog'), look = () => d.open ? d.addEventListener('close', () => setTimeout(look), { once: true }) : done(); look(); });
/** dialog with a title and content (an element or trusted markup); returns the <dialog>. light: a press beside it closes it */
export function dialog(title, content, buttons = [], { light = false } = {}) {
  unmenu(); const d = $('#dialog'); d.innerHTML = `<form method="dialog"><header><h2 id="dialog-title" tabindex="-1"></h2><button class="x" value="close" aria-label="Close">${icon('close')}</button></header><div class="body"></div><p class="row"></p></form>`; $('h2', d).textContent = title;
  if (typeof content === 'string') $('.body', d).innerHTML = content; else $('.body', d).append(content);
  for (const b of buttons) { const el = document.createElement('button'); el.type = 'button'; el.textContent = b.label; if (b.main) el.className = 'main'; el.onclick = () => { if (b.run?.(d) !== false) d.close(); }; $('.row', d).append(el); }
  let finger = false; d.onpointerdown = e => { const beside = light && e.target === d; finger = beside && e.pointerType === 'touch'; if (beside && !finger) d.close(); }; d.onclick = e => { if (finger && e.target === d) d.close(); finger = false; };   // a finger: only when its click has come, or that would go to what lies behind
  const from = document.activeElement; if (!d.open && from?.matches('button:not(:focus-visible)')) from.blur();   // opened with the mouse: afterwards the keys belong to the song again, not to this button
  if (!d.open) d.showModal(); $('h2', d).focus({ preventScroll: true }); d.scrollTop = 0; return d;   // not with `autofocus`: browsers refuse that in a frame
}
