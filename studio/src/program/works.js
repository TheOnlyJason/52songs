import { dialog } from '../ui.js';
import { CHECKS, browser } from './checks.js';

const SIGN = { yes: 'Works', part: 'Partly', no: 'Does not work', wait: 'Trying', ask: 'Not tried' }, el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
export function works(app, where) {
  const box = el('div', 'program'), head = el('p', '', `Tried right now, in ${where}. What would ask you something waits for your press.`), send = el('button', 'main', 'Copy this'), list = el('ul'), got = new Map(), rows = new Map(); send.type = 'button'; box.append(head, send, list);
  for (const c of CHECKS) { const li = el('li'), name = el('b', '', c.name), sign = el('span', 'sign'), text = el('span', 'text'); li.append(name, sign, text); list.append(li); rows.set(c.id, { li, sign, text }); }
  const show = (c, is, text) => { const r = rows.get(c.id); r.li.dataset.is = is; r.sign.textContent = SIGN[is]; r.text.textContent = text; r.li.querySelector('button')?.remove(); if (is === 'ask') { const b = el('button', '', c.ask); b.type = 'button'; b.setAttribute('aria-label', `${c.ask}: ${c.name}`); b.onclick = () => one(c, true); r.li.append(b); } };
  const one = async (c, pressed) => { show(c, 'wait', ''); let r; try { r = await c.run(app, pressed); } catch (e) { console.warn(`${c.id}: ${e.stack || e}`); r = { is: 'no', text: 'It did not answer as it should.', code: e.message || e.name }; } got.set(c.id, r); show(c, r ? r.is : 'ask', r?.text || ''); };
  const copy = () => [`52songs studio, what works here`, `${where}, ${browser()}`, `${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC, window ${innerWidth} x ${innerHeight}`, ...CHECKS.map(c => { const r = got.get(c.id); return `${c.name}: ${r ? `${SIGN[r.is]}. ${r.text}${r.code ? ` [${r.code}]` : ''}` : SIGN[got.has(c.id) ? 'ask' : 'wait']}`; })].join('\n');
  send.onclick = () => { const text = copy(); navigator.clipboard.writeText(text).then(() => { send.textContent = 'Copied'; }, () => { let t = box.querySelector('textarea'); if (!t) { t = el('textarea'); t.readOnly = true; t.rows = 6; t.setAttribute('aria-label', 'What works here, as text'); send.after(t); } t.value = text; t.focus(); t.select(); head.textContent = 'Copying was not allowed. The text is below, selected: copy it with the keys.'; }); };
  const d = dialog('What works here', box, [], { light: true });
  (async () => { const slow = new Set(['engine', 'delay', 'video']); for (const c of CHECKS) if (!slow.has(c.id)) one(c); else show(c, 'wait', ''); for (const c of CHECKS) if (slow.has(c.id) && d.open && box.isConnected) await one(c); })(); return d;   // these compute: one after the other, or each would find the other's work in its time
}
