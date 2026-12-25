// stands in for ui.js: one <dialog> as in the page, whose buttons the test presses; messages are noted
const el = globalThis.document.createElement('div');
export const CMD = 'Ctrl', icon = () => '', esc = s => String(s), announce = () => {}, menu = () => {}, under = () => {}, unmenu = () => {}, placed = s => s;
const d = globalThis.__dialog = { open: false, title: '', buttons: [], on: [], addEventListener(t, f) { if (t === 'close') this.on.push(f); }, close() { if (!this.open) return; this.open = false; this.buttons = []; const l = this.on.splice(0); globalThis.setTimeout(() => { for (const f of l) f(); }, 0); }, press(label) { const b = this.buttons.find(x => x.label === label) || this.buttons[label]; if (!b) throw new Error(`no button ${label}`); if (b.run?.(this) !== false) this.close(); }, showModal() { this.open = true; }, querySelector: () => null };
export const $ = sel => sel === '#dialog' ? d : el;
let last = null, passing = null; export const hush = () => { passing = null; const l = last; last = null; l?.gone?.(); };
export function say(text, action) { hush(); globalThis.__win.said.push(text); last = action || null; passing = action?.now ? action : null; globalThis.__last = { text, action }; }
export const outdated = () => { if (passing) hush(); }, warn = say;   // outdated: what the partner does after an edit
export const calm = () => new Promise(done => { const look = () => d.open ? d.addEventListener('close', () => setTimeout(look), { once: true }) : done(); look(); });
export function dialog(title, content, buttons = []) { d.title = title; d.buttons = buttons; globalThis.__win.asked.push(title); globalThis.__win.w.note(globalThis.__win.name || '', `dialog: ${title}`); d.open = true; return d; }
