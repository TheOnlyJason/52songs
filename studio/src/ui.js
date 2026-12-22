// Small interface parts: icons, menus, short messages, dialogs.

const P = {
  play: '<path d="M7 4.5v15l12-7.5z"/>', pause: '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/>', stop: '<path d="M6 6h12v12H6z"/>',
  loop: '<path d="M7 7h9l-2-2 1.4-1.4L19.800 8l-4.400 4.400L14 11l2-2H7a2 2 0 0 0-2 2v2H3v-2a4 4 0 0 1 4-4zm10 10H8l2 2-1.400 1.400L4.200 16l4.400-4.400L10 13l-2 2h9a2 2 0 0 0 2-2v-2h2v2a4 4 0 0 1-4 4z"/>',
  undo: '<path d="M9 6V2L3 8l6 6v-4h5a4 4 0 0 1 0 8H8v2h6a6 6 0 0 0 0-12z"/>', redo: '<path d="M15 6V2l6 6-6 6v-4h-5a4 4 0 0 0 0 8h6v2h-6a6 6 0 0 1 0-12z"/>',
  copy: '<path d="M8 3h11v13h-3v5H5V8h3zm2 2v3h6v6h1V5zm-3 5v9h7v-9z"/>', cut: '<path d="M11 2h2v20h-2zM3 6h6v2H5v8h4v2H3zm18 0v12h-6v-2h4V8h-4V6z"/>', trash: '<path d="M9 3h6l1 2h4v2H4V5h4zM6 9h12l-1 12H7zm3 2v8h2v-8zm4 0v8h2v-8z"/>',
  mute: '<path d="M4 9h4l5-4v14l-5-4H4zm11.600.200L17 7.800l2 2 2-2 1.400 1.400-2 2 2 2-1.400 1.400-2-2-2 2-1.400-1.400 2-2z"/>', sound: '<path d="M4 9h4l5-4v14l-5-4H4zm11-1a5 5 0 0 1 0 8l-1-1.700a3 3 0 0 0 0-4.600zm2-3.500a9 9 0 0 1 0 15l-1-1.700a7 7 0 0 0 0-11.600z"/>',
  minus: '<path d="M5 11h14v2H5z"/>', plus: '<path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/>', more: '<path d="M5 10h4v4H5zm5.500 0h3v4h-3zM15 10h4v4h-4z"/>', down: '<path d="m6 9 6 6 6-6z"/>', help: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 16h-2v-2h2zm1.800-7.200-1 1A2.600 2.600 0 0 0 13 14h-2a4 4 0 0 1 1.300-3l1.200-1.200a1.500 1.500 0 1 0-2.600-1H9a3.500 3.500 0 1 1 5.800 2z"/>',
  file: '<path d="M11 3h2v9l3-3 1.400 1.400L12 15.800l-5.400-5.400L8 9l3 3zM5 18h14v2H5z"/>', out: '<path d="M10 4a6 6 0 1 0 3.700 10.700l4.800 4.800 1.400-1.400-4.800-4.800A6 6 0 0 0 10 4zm0 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM7 9h6v2H7z"/>', in: '<path d="M10 4a6 6 0 1 0 3.700 10.700l4.800 4.800 1.400-1.400-4.800-4.800A6 6 0 0 0 10 4zm0 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM9 7h2v2h2v2h-2v2H9v-2H7V9h2z"/>',
  key: '<path d="M4 4h16v16H4zm2 2v12h3v-6H8V6zm5 0v6h-1v6h4v-6h-1V6zm5 0v6h-1v6h3V6z"/>', ghost: '<path d="M4 6h9v4H4zm7 6h9v4h-9z" opacity=".55"/><path d="M8 9h9v4H8z"/>', follow: '<path d="M3 4h2v16H3zm5 7h8l-3-3 1.400-1.400L19.800 12l-5.400 5.400L13 16l3-3H8z"/>', one: '<path d="M4 4h10v3H7v7H4zm6 6h10v10H10zm2 2v6h6v-6z"/>', close: '<path d="m6.400 5 5.600 5.600L17.600 5 19 6.400 13.400 12l5.600 5.600-1.400 1.400-5.600-5.600L6.400 19 5 17.600l5.600-5.600L5 6.400z"/>',
};
export const icon = name => `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">${P[name]}</svg>`;
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const CMD = /Mac|iP(hone|ad)/.test(navigator.platform) ? 'Cmd' : 'Ctrl';
export const $ = (sel, root = document) => root.querySelector(sel);

/** a short message at the bottom; action: {label, run}; read out by screen readers */
let gone = 0;
export function say(text, action, ms = action ? 9000 : 2600) {
  const el = $('#say'); el.textContent = text; if (action) { const b = document.createElement('button'); b.textContent = action.label; b.onclick = () => { el.classList.remove('on'); action.run(); }; el.append(' ', b); }
  el.classList.add('on'); clearTimeout(gone); gone = setTimeout(() => el.classList.remove('on'), ms);
}

/** menu at a point of the window: items {label, hint (information at the right), key (shortcut), run, off, on} or '-' */
export function menu(items, x, y) {
  const el = $('#menu'), back = document.activeElement, keyboard = back?.matches?.(':focus-visible'); const list = items.filter(Boolean);
  el.replaceChildren(...list.map(i => { if (i === '-') return document.createElement('hr'); const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', i.on === undefined ? 'menuitem' : 'menuitemcheckbox'); if (i.on !== undefined) b.setAttribute('aria-checked', String(Boolean(i.on))); b.disabled = Boolean(i.off); const s = document.createElement('span'); s.textContent = i.label; b.append(s); if (i.hint || i.key) { const k = document.createElement(i.key ? 'kbd' : 'small'); k.textContent = i.hint || i.key.replace('Ctrl', CMD); b.append(k); } b.onclick = () => { close(); i.run(); }; return b; }));
  const close = () => { el.hidden = true; removeEventListener('pointerdown', away, true); removeEventListener('keydown', keys, true); removeEventListener('blur', close); if (keyboard) back.focus({ preventScroll: true }); else document.activeElement?.blur?.(); };
  const away = e => { if (!el.contains(e.target)) close(); };
  const keys = e => {
    const b = [...el.querySelectorAll('button:not(:disabled)')], at = b.indexOf(document.activeElement);
    if (e.key === 'Escape' || e.key === 'Tab') close(); else if (e.key === 'ArrowDown') b[(at + 1) % b.length].focus(); else if (e.key === 'ArrowUp') b[(at - 1 + b.length) % b.length].focus(); else if (e.key === 'Home') b[0].focus(); else if (e.key === 'End') b[b.length - 1].focus(); else if (e.key !== 'Enter' && e.key !== ' ') return void e.stopPropagation(); else return void e.stopPropagation();
    e.preventDefault(); e.stopPropagation();
  };
  el.hidden = false; const w = el.offsetWidth, h = el.offsetHeight; el.style.left = `${Math.max(6, Math.min(x, innerWidth - w - 6))}px`; el.style.top = `${Math.max(6, Math.min(y, innerHeight - h - 6))}px`;
  setTimeout(() => { addEventListener('pointerdown', away, true); addEventListener('keydown', keys, true); addEventListener('blur', close); }); el.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
}
/** open a menu under a button */
export const under = (button, items) => { const r = button.getBoundingClientRect(); menu(items, r.left, r.bottom + 4); };

/** dialog with a title and content (an element or trusted markup); returns the <dialog> */
export function dialog(title, content, buttons = []) {
  const d = $('#dialog'); d.innerHTML = `<form method="dialog"><h2></h2><div class="body"></div><p class="row"></p><button class="x" value="close" aria-label="Close">${icon('close')}</button></form>`; $('h2', d).textContent = title;
  if (typeof content === 'string') $('.body', d).innerHTML = content; else $('.body', d).append(content);
  for (const b of buttons) { const el = document.createElement('button'); el.type = 'button'; el.textContent = b.label; if (b.main) el.className = 'main'; el.onclick = () => { if (b.run?.(d) !== false) d.close(); }; $('.row', d).append(el); }
  if (!d.open) d.showModal(); return d;
}
