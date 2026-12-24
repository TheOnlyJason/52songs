// Enough of a page for modules that only listen for events: used by the scripts beside this one that run in Node
const none = () => {};
globalThis.addEventListener ??= none; globalThis.removeEventListener ??= none; globalThis.innerWidth ??= 1200;
globalThis.document ??= { addEventListener: none, removeEventListener: none, hidden: false, createElement: () => ({ style: {}, classList: { add: none, remove: none, toggle: none }, append: none, setAttribute: none, addEventListener: none }), querySelector: () => null, querySelectorAll: () => [], body: { classList: { add: none, remove: none, toggle: none } }, documentElement: { style: { setProperty: none } } };
globalThis.matchMedia ??= () => ({ matches: false, addEventListener: none });
globalThis.localStorage ??= (() => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i], get length() { return m.size; } }; })();
export const SRC = '/tmp/claude-0/s/704629355729/scratchpad/review/tree/studio/src/', SONGS = '/tmp/claude-0/s/704629355729/scratchpad/review/tree/studio/songs/';
