// What the parts of Pitch and time have in common: making elements, number fields, and drawing a list anew without taking the field from under the fingers.
export const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); for (const [k, v] of Object.entries(props)) if (/^(aria-|role|data-)/.test(k)) e.setAttribute(k, v); e.append(...kids.filter(k => k !== null && k !== undefined && k !== false)); return e; };
export class Form {
  field(label, value, unit, { step, min, max, off, set }) {
    const i = h('input', { type: 'number', step, min, max, value: String(value), disabled: off, inputMode: min < 0 ? 'text' : 'decimal' }), l = h('label', { className: 'tn-num' }, h('span', {}, label), i, h('small', {}, unit)); i.told = i.value;   // Enter, and then the browser's own report of the same change: once
    i.onchange = e => { const f = e.target, v = parseFloat(String(f.value).replace(',', '.')); if (f.value === f.told) return; if (!Number.isFinite(v)) { f.value = f.told; return; } f.told = f.value; set(Math.min(Math.max(v, min), max)); }; i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); e.target.onchange(e); } }; return l;
  }
  /** what is written in a field stays under the fingers when the panel is drawn anew */
  fresh(box, kids) {
    const all = e => [...e.querySelectorAll('*')], form = l => l.flatMap(e => [e, ...all(e)]).map(e => `${e.tagName}${e.className}`).join(), now = [...box.children]; if (now.length && form(now) === form(kids)) {   // the same fields: they stay, with new contents
      const next = kids.flatMap(e => [e, ...all(e)]); now.flatMap(e => [e, ...all(e)]).forEach((e, i) => { const k = next[i]; if (!e.children.length && !/^(INPUT|path)$/.test(e.tagName) && e.textContent !== k.textContent) e.textContent = k.textContent; if (!/^(INPUT|SELECT|BUTTON)$/.test(e.tagName)) return; for (const x of ['min', 'max', 'step']) if (x in e) e[x] = k[x]; e.disabled = k.disabled; e.onchange = k.onchange; e.onclick = k.onclick; e.onkeydown = k.onkeydown; if (k.getAttribute('aria-label')) e.setAttribute('aria-label', k.getAttribute('aria-label')); if (e.tagName !== 'BUTTON') { if (e.value !== k.value) e.value = k.value; e.told = k.told; } }); return;
    }
    const at = [...box.querySelectorAll('input, select, button')].indexOf(document.activeElement); box.replaceChildren(...kids); if (at >= 0) box.querySelectorAll('input, select, button')[at]?.focus({ preventScroll: true });
  }
}
