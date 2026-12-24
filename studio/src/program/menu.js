const DEEP = 3, LONG = 30;
/** entries of the page's own menus as a template for the menu bar of the system. pick(path) is called with the labels that lead to the entry */
export function template(items, pick, path = []) {
  const out = []; for (const i of items.filter(Boolean)) {
    if (i === '-') { if (out.length && out.at(-1).type !== 'separator') out.push({ type: 'separator' }); continue; } if (i.title) { out.push({ label: i.title, enabled: false }); continue; }
    const label = i.hint ? `${i.label} (${i.hint})` : i.label, way = [...path, i.label]; if (i.sub) { const under = path.length < DEEP && !i.off ? template(i.sub(), pick, way).slice(0, LONG) : []; out.push(under.length ? { label, submenu: under } : { label, enabled: false }); continue; }
    out.push({ label, ...(i.on === undefined ? {} : { type: 'checkbox', checked: Boolean(i.on) }), ...(i.off ? { enabled: false } : {}), ...(i.accelerator ? { accelerator: i.accelerator } : {}), click: () => pick(way) });
  } while (out.at(-1)?.type === 'separator') out.pop(); return out;
}
/** the entry these labels lead to, in the menus as they are now */
export function entry(items, [first, ...rest]) { const i = items.find(k => k && k.label === first); return !i || i.off ? null : rest.length ? i.sub ? entry(i.sub(), rest) : null : i; }
export const shape = t => JSON.stringify(t, (k, v) => typeof v === 'function' ? undefined : v);
