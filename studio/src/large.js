// On a large screen the whole page grows with the window (CSS zoom on <html>). index.html sets it before the first picture; here it follows the window, and the page goes on counting in its own pixels.
const root = document.documentElement, KEEP = '52songs-studio/small', grown = window.grown || (() => 1); let z = 1, small = false, on = false;
try { small = localStorage.getItem(KEEP) === '1'; } catch { /* the usual size */ }
const own = (o, k) => { for (; o; o = Object.getPrototypeOf(o)) { const d = Object.getOwnPropertyDescriptor(o, k); if (d) return d; } return null; }, raw = k => { const d = own(window, k); return () => d.get ? d.get.call(window) : d.value; }, wide = raw('innerWidth'), high = raw('innerHeight'), dots = raw('devicePixelRatio');
let first = dots(), screenful = `${screen.width}x${screen.height}`;

/** with zoom the browser tells places and the pointer in pixels of the window, sizes and styles in those of the page. Everything here counts in those of the page */
function patch() {
  if (on) return; on = true; const by = (proto, names, turn) => { for (const k of names) { const d = proto && Object.getOwnPropertyDescriptor(proto, k); if (d?.get) Object.defineProperty(proto, k, { ...d, get() { return turn(d.get.call(this)); } }); } }, less = v => v / z, box = r => z === 1 ? r : new DOMRect(r.x / z, r.y / z, r.width / z, r.height / z);
  by(MouseEvent.prototype, ['clientX', 'clientY', 'x', 'y', 'pageX', 'pageY', 'offsetX', 'offsetY', 'movementX', 'movementY'], less); by(window.PointerEvent?.prototype, ['clientX', 'clientY', 'x', 'y', 'pageX', 'pageY', 'offsetX', 'offsetY', 'movementX', 'movementY'], less); by(window.Touch?.prototype, ['clientX', 'clientY', 'pageX', 'pageY'], less);
  for (const p of [Element.prototype, Range.prototype]) { const f = p.getBoundingClientRect; p.getBoundingClientRect = function () { return box(f.call(this)); }; }
  for (const k of ['elementFromPoint', 'elementsFromPoint']) { const f = Document.prototype[k]; Document.prototype[k] = function (x, y) { return f.call(this, x * z, y * z); }; }
  for (const [k, f] of [['innerWidth', wide], ['innerHeight', high]]) Object.defineProperty(window, k, { configurable: true, get: () => f() / z }); Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: () => dots() * z });
}
/** an engine that counts in another way keeps the usual size */
const able = (() => { root.style.zoom = ''; const e = document.createElement('div'); e.style.cssText = 'position:absolute;visibility:hidden;width:100px;height:1px;zoom:2'; root.append(e); const ok = Math.abs(e.getBoundingClientRect().width - 200) < 1 && e.offsetWidth === 100; e.remove(); return ok; })();
function size() {
  const now = `${screen.width}x${screen.height}`; if (now !== screenful) { screenful = now; first = dots(); }
  const by = dots() / first;   // the person made the page larger or smaller with the browser: that counts on top, and is not made up for here
  const to = able && !small ? grown(wide() * by, high() * by) : 1; if (to !== 1) patch(); z = to; root.style.zoom = z === 1 ? '' : z; for (const u of ['vh', 'vw', 'dvh']) if (z === 1) root.style.removeProperty(`--${u}`); else root.style.setProperty(`--${u}`, `${1 / z}${u}`);
}
addEventListener('resize', size); size();

export const large = {
  get z() { return z; },
  /** what the switch says where there is something to switch */
  get item() { return able && grown(wide(), high()) > 1 ? { label: 'Larger on this large screen', on: !small, run: () => large.set(!small) } : null; },
  set(to) { small = to; try { if (small) localStorage.setItem(KEEP, '1'); else localStorage.removeItem(KEEP); } catch { /* for this visit */ } size(); dispatchEvent(new Event('resize')); },
};
