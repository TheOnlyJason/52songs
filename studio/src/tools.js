import { hand } from './hand.js';

const FIRST = ['brain', 'takes', 'sounds'], REST = ['chat', 'ghost', 'arrange', 'doctor', 'rack', 'mixer', 'record', 'split', 'tune', 'sing', 'jam', 'words', 'feed', 'clip', 'program', 'flp', 'year'], ALL = [...FIRST, ...REST];
const breath = () => new Promise(r => setTimeout(r));
// the style.css of every tool, joined by the build in the order in which the tools stand here
const sheet = () => new Promise((done, no) => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('./tools.css', import.meta.url).href, onload: done, onerror: no })));
export const styled = sheet().catch(() => new Promise(r => setTimeout(r, 1500)).then(sheet)).then(() => true, () => false);

export async function install(app) {
  document.head.append(document.getElementById('later')?.content ?? '');
  const coming = new Map([...ALL, 'loop'].map(n => [n, import(`./${n}/index.js`)])), failed = (n, e) => console.error(`${n}: ${e.stack || e}`); for (const p of coming.values()) p.catch(() => {});
  const put = async n => { try { await (await Promise.race([coming.get(n), new Promise((_, no) => setTimeout(no, 45000, new Error('did not arrive')))])).install?.(app); } catch (e) { failed(n, e); } await breath(); };   // a breath between two: the page answers fingers meanwhile
  styled.then(ok => { if (!ok) app.say('The tools could not be loaded as they should look. Is the connection working?', { label: 'Try again', run: () => location.reload() }, 60000); }); await Promise.race([styled, new Promise(r => setTimeout(r, 6000))]); for (const n of FIRST) await put(n);   // one after the other: the rest reads app.brain, app.takes and app.sounds while it installs
  await Promise.all(REST.filter(n => n !== 'flp').map(put)); await put('flp'); await put('loop'); const bar = document.getElementById('take'); if (bar) app.shell.settle(bar); app.shell.all = true; app.shell.edges(); hand(app);
}
