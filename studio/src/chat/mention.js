const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const bare = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** "@" and some letters before the cursor: which places and instruments are offered, those that begin with the letters first */
export function offered(p, before) {
  const m = /(?:^|\s)@([\p{L}\p{N}' -]{0,24})$/u.exec(before); if (!m) return null; const w = bare(m[1]); if (/ $/.test(m[1]) && !w) return null;
  const all = [...p.sections.map(s => ({ name: s.name.replace(/ \(.*\)$/, ''), kind: `bars ${Math.round(s.t / p.bar) + 1}-${Math.round((s.t + s.len) / p.bar)}` })), ...p.tracks.map(t => ({ name: t.name, kind: 'instrument' }))], bar = /^(?:bars? )?(\d+)(?: (\d+))?$/.exec(w);
  const list = all.filter((o, i) => all.findIndex(k => k.name === o.name) === i && (!w || ` ${bare(o.name)}`.includes(` ${w}`))).sort((a, b) => Number(bare(b.name).startsWith(w)) - Number(bare(a.name).startsWith(w))); if (bar && +bar[1] >= 1 && +bar[1] <= Math.round(p.length / p.bar)) list.push({ name: bar[2] ? `bars ${bar[1]}-${bar[2]}` : `bar ${bar[1]}`, kind: 'place' });
  return { from: before.length - m[1].length - 1, list: list.slice(0, 7) };
}

let count = 0;
/** offers sections, instruments and bars while "@..." is typed; what is chosen stands there as plain words, which Claude and the simple wishes both understand */
export function mentions(field, project) {
  const box = el('ul', 'chat-mentions'); box.id = `mentions-${++count}`; box.setAttribute('role', 'listbox'); box.setAttribute('aria-label', 'Sections and instruments'); box.hidden = true; let at = null, now = 0; field.setAttribute('aria-autocomplete', 'list'); field.setAttribute('aria-controls', box.id);
  const shut = () => { box.hidden = true; at = null; field.removeAttribute('aria-activedescendant'); }, mark = i => { now = i; [...box.children].forEach((li, k) => li.setAttribute('aria-selected', String(k === i))); const li = box.children[i]; if (li) { field.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); } };
  const take = i => { const { from, list } = at, end = field.selectionStart, text = `${list[i].name} `; field.setRangeText(text, from, end, 'end'); shut(); field.dispatchEvent(new Event('input', { bubbles: true })); field.focus({ preventScroll: true }); };
  // The panel cuts off what reaches over its edge, and on a phone there is little room above the field.
  const fitIn = () => { const panel = field.closest('.tool.chat'); if (!panel) return; const f = field.getBoundingClientRect(), room = f.top - panel.getBoundingClientRect().top - 6; box.style.bottom = `${field.offsetParent.clientHeight - field.offsetTop + 2}px`; box.style.maxHeight = `${Math.min(Math.max(room, 60), 232)}px`; };
  const look = () => { const p = project(), r = p && field.selectionStart === field.selectionEnd ? offered(p, field.value.slice(0, field.selectionStart)) : null; if (!r?.list.length) return shut(); at = r; box.replaceChildren(...r.list.map((o, i) => { const li = el('li'); li.id = `${box.id}-${i}`; li.setAttribute('role', 'option'); li.append(el('span', '', o.name), el('small', '', o.kind)); li.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); take(i); }; return li; })); box.hidden = false; fitIn(); mark(0); };
  field.addEventListener('input', look); field.addEventListener('blur', shut);
  field.addEventListener('keydown', e => { if (box.hidden) return; const d = { ArrowDown: 1, ArrowUp: -1 }[e.key], n = box.children.length; if (d) mark((now + d + n) % n); else if ((e.key === 'Enter' && !e.ctrlKey && !e.metaKey) || e.key === 'Tab') take(now); else if (e.key === 'Escape') shut(); else return; e.preventDefault(); e.stopImmediatePropagation(); }, true);
  return box;
}
