import { RELOAD, bring } from './arrive.js';
import { hand } from './hand.js';
import { watch } from './whole.js';
import { say } from './ui.js';

const FIRST = ['brain', 'takes', 'sounds'], REST = ['chat', 'ghost', 'arrange', 'doctor', 'rack', 'mixer', 'record', 'split', 'tune', 'sing', 'jam', 'words', 'feed', 'clip', 'program', 'flp', 'year', 'players'], ALL = [...FIRST, ...REST];
const breath = () => new Promise(r => setTimeout(r));
// the style.css of every tool, joined by the build in the order in which the tools stand here
const sheet = () => new Promise((done, no) => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('./tools.css', import.meta.url).href, onload: done, onerror: no })));
export const styled = sheet().catch(() => new Promise(r => setTimeout(r, 1500)).then(sheet)).then(() => true, () => false);

const NAMES = { brain: 'Project Brain', takes: 'Changes', sounds: 'Sounds', chat: 'Claude', ghost: 'Ghostwriter', arrange: 'Arranger', doctor: 'Mix Doctor', rack: 'Channel Rack', mixer: 'Mixer', record: 'Recording', split: 'Stem separation', tune: 'Pitch and time', sing: 'Singing', jam: 'Live Jam', words: 'Words', feed: 'Styles', clip: 'Clip', program: 'What works here', loop: 'Loops from files', year: 'My 52 songs', flp: 'Opening FL Studio projects', players: 'Feel' };
export const absence = (ids, most = 4) => { const l = ids.map(n => NAMES[n] || n), shown = l.length > most ? l.slice(0, most - 1) : l, rest = l.length - shown.length; return `${rest ? `${shown.join(', ')} and ${rest} more tools` : shown.length > 1 ? `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}` : shown[0]} did not arrive. Is the connection working?`; };
const within = (ms, job) => { let t; return Promise.race([job, new Promise((_, no) => { t = setTimeout(no, ms, new Error('did not arrive')); })]).finally(() => clearTimeout(t)); };
// a slow line that works needs its time: a tool is given up only when it has not come `slow` after its turn
export async function install(app, { slow = 45000 } = {}) {
  const get = n => bring(`${n}/index.js`, { quiet: true, limit: 6 * slow, stuck: 15000 }), lead = app.fresh ? [...FIRST, 'rack'] : [], first = new Map(lead.map(n => [n, get(n)]));
  // On a first visit the start page stands there: what one needs after a press comes before the rest, and if somebody presses meanwhile, their engine does, too
  const gate = Promise.allSettled(first.values()).then(() => lead.length && app.hurry).then(() => { document.head.append(document.getElementById('later')?.content ?? ''); });
  const lost = app.absent = [], coming = new Map([...ALL, 'loop'].map(n => [n, first.get(n) || gate.then(() => get(n))])); for (const p of coming.values()) p.catch(() => {});
  // app.hurry: somebody has pressed a style and waits for its engine. It goes before all tools but the one that is seen then
  const put = async n => { try { const m = await within(slow, coming.get(n)); if (n !== 'rack' && app.hurry) await app.hurry; await within(slow, Promise.resolve(m.install?.(app))); } catch (e) { console.error(`${n}: ${e.stack || e}`); lost.push(n); } await breath(); };   // a breath between two: the page answers fingers meanwhile
  styled.then(ok => { if (!ok) app.say('The tools could not be loaded as they should look. Is the connection working?', RELOAD, 60000); }); await Promise.race([styled, new Promise(r => setTimeout(r, 6000))]); for (const n of FIRST) await put(n);   // one after the other: the rest reads app.brain, app.takes and app.sounds while it installs
  await Promise.all(REST.filter(n => n !== 'flp').map(put)); await put('flp'); await put('loop'); const bar = document.getElementById('take'); if (bar) app.shell.settle(bar); app.shell.all = true; app.shell.edges(); hand(app); watch(app); app.partner.hark();
  if (lost.length) { { const row = [...ALL, 'loop']; lost.sort((a, b) => row.indexOf(a) - row.indexOf(b)); } app.adds.more.push(() => [{ label: 'Load the missing tools', hint: absence(lost, 2).split(' did not')[0], run: RELOAD.run }]); say(absence(lost), RELOAD, 0); }
}
