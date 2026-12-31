// The page as the code that saves sees it: the parts of main.js that open, keep and ask, word for word, with stand-ins for the picture
import fs from 'node:fs';
import * as M from '../../src/model.js';
import { build } from '../../src/rack/styles.js';

export const SRC = new URL('../../src/', import.meta.url).pathname;
const L = fs.readFileSync(`${SRC}main.js`, 'utf8').split('\n');
const from = (a, b = a) => { const i = L.findIndex(l => l.startsWith(a)); if (i < 0) throw new Error(`main.js has no line any more that begins with: ${a}`); if (a === b) return L[i]; const j = L.findIndex((l, k) => k >= i && l === b); return L.slice(i, j + 1).join('\n'); };
export const PAGE = `import { App } from './app.js'; import { actions } from './actions.js'; import { Store } from './store.js'; import { handOver, handedOver } from './dense.js'; import { addressOf } from './shared.js'; import { steps } from './steps.js'; import { Takes } from './takes/index.js'; import { Songs } from './rack/songs.js'; import * as Model from './model.js'; import * as Ops from './ops.js'; import * as Styles from './rack/styles.js';
import { changes, checked, isOwn, kindred, pack, prepare, step } from './model.js'; import { $, calm, dialog, say, warn, hush, announce, menu, unmenu, outdated, placed } from './ui.js';
export { Model as M, Ops, Styles };
const app = new App(), S = () => app.state, pl = app.player, warm = () => {}, draw = () => {}, lost = () => {}, clock = () => '';
Object.assign(app, { say, warn, menu, unmenu, adopt: prepare, announce }); app.model.on(() => outdated()); const act = app.do = actions(app); globalThis.studio = app;
const view = () => ({ fit() {}, home() {}, ask() {}, redraw() {}, reveal() {}, show() {}, revealRow() {}, stop() {}, lettering() {}, rowOfClip: () => 0, scroll: { focus() {}, scrollLeft: 0 }, layers: [], zx: 1, drag: null });
app.views = { song: view(), notes: view() }; app.shell = { show() {}, go() {}, drop() {}, hide() {}, desks: new Map([['notes', {}]]), tools: new Map(), helps: new Map() };
const store = app.store = new Store(app); let songs = []; let shown; app.tools = new Promise(r => { shown = r; }).then(async () => { await new Promise(r => setTimeout(r, globalThis.__win.toolsTake ?? 30)); app.takes = new Takes(app); }); const remember = steps(app);
${from('let opening = 0;')}
${from('const missing = ')}
${from('async function open(week, was = {}) {', '}')}
${from('const day = ')}
${from('let about = null;')}
${from('app.on(() => { if (about ')}
${from('const asked = ')}
${from('app.older = ')}
${from('const few = ')}
${from('app.choose = ')}
addEventListener('hashchange', () => { const w = wanted(); if (w && w !== S().week && (isOwn(w) || songs.some(s => s.week === w))) open(w); });
${from('const wanted = ').replace(/on\('#new-song'.*$/, '')}
${from('const ready = ')}
const here = () => ({ week: S().week, clip: S().clip, at: app.spot ?? app.index.clips.get(S().clip)?.t ?? pl.rest, desk: S().desk, panel: S().panel }), PLACE = '52songs-studio/place', kept = () => { try { return JSON.parse(localStorage.getItem(PLACE)); } catch { return null; } };
const leave = () => { try { if (S().week && S().desk !== 'start') localStorage.setItem(PLACE, JSON.stringify(here())); } catch { /* fine */ } }; addEventListener('pagehide', leave); document.addEventListener('visibilitychange', () => document.hidden && leave());
async function start(was = {}) {
  songs = await (await fetch('./songs/index.json')).json(); const place = was?.week ? was : kept(), linked = null, key = null, to = wanted();
${from('  let last = null; try { last = ').replace('await app.tools; back(place);', 'await app.tools;')}
}
export const snapshot = ${from('window.claude?.hot?.snapshot?.(').replace('window.claude?.hot?.snapshot?.(', '').replace(/\);$/, '')};
export const begin = was => { start(was || {}).catch(e => console.error(e)); };
export async function file(given) { ${from("  f.onchange = async () => {").replace(/^\s*f\.onchange = async \(\) => \{/, '').replace('await unpacked([...f.files])', '{ text: given, sounds: [] }').replace(/ \}; f\.click\(\);$/, '')} }
export const versions = () => store.versions();
export function version(v) { let q; try { q = checked(JSON.parse(v.project)); } catch { return say('This version could not be read'); } if (S().side === 'original') app.set({ side: 'mine' }); store.shelve(); return app.edit('earlier version', () => prepare(q), { whole: true }); }
export { open, app, store };
`;

const FINISHED = { '01': ['house', 168, 'a1b2c3d4e5'], 12: ['ballad', 52, 'f1f2f3f4f5'] };
/** a short song in place of a finished one, so that a run is quick */
export function small(week) {
  const [style, bpm, src] = FINISHED[week]; let p = M.prepare(build({ style, bpm, key: 'E minor', meter: '4/4', title: `Finished ${week}`, week: 'oabcdefg' })); for (let i = 0; i < 3; i++) p = M.repeatSection(p, 0);
  p = { ...p, week, src, sections: p.sections.map(({ i, k, m, ...s }, j) => ({ ...s, name: ['Intro', 'Verse 1', 'Chorus 1', 'Outro'][j], ...(j === 2 ? { hook: true } : {}) })) }; p.tracks[0].role = 'vocal'; delete p.packed; return p;
}
