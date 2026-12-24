import { icon, say } from './ui.js';
import { Board } from './shell.js';
import { STYLES, build } from './rack/styles.js';
import { warm } from './engine.js';
import { firstBars, firstOf, gather } from './firsts.js';
import { another } from './fresh/next.js';
import { prepare } from './model.js';
import { sized } from './sized.js';

const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const COLORS = ['#d95d5d', '#f2b134', '#5aa9e6', '#3fb68b'];
/** the first bar of a style's drums as a picture: what one sees is what one gets to click afterwards */
const picture = style => {
  const g = el('span', 'beat'); g.setAttribute('aria-hidden', 'true'); for (const [r, row] of style.kit.slice(0, 4).entries()) for (const [k, c] of [...row[2].split('|')[0]].entries()) if (/[a-z]/i.test(c)) { const i = el('i'); i.style.cssText = `grid-area:${r + 1}/${k + 1};background:${COLORS[r]}`; if (c === 'o') i.style.opacity = '.55'; g.append(i); } return g;
};
/** other ways in, for those whose tool is there */
const WAYS = [
  { icon: 'play', name: 'Hear a finished song', about: 'Then change what you like', can: () => true, run: app => { app.set({ panel: 'song', desk: 'notes' }); app.do.song.play(); } },
  { icon: 'record', name: 'Sing or play into it', about: 'Voice, guitar, a sound file', tool: 'record' }, { icon: 'pencil', name: 'I have words', about: 'They get a tune and a band', can: app => Boolean(app.words), run: app => app.words.have() }, { icon: 'loop', name: 'Start from a loop', about: 'Its tempo and key become the song’s', can: app => Boolean(app.loops), run: app => app.loops.begin() }, { icon: 'key', name: 'Play on keys', about: 'On the screen or keyboard', tool: 'play' }, { icon: 'jam', name: 'Jam with a band', about: 'Play, and they join in', tool: 'jam' },
  { icon: 'project', name: 'Open an FL Studio project', about: 'Notes, patterns and playlist', can: app => Boolean(app.flp), run: app => app.flp.choose() },
  { icon: 'split', name: 'Take a song apart', about: 'Vocals, drums, bass, the rest', tool: 'split' }, { icon: 'chat', name: 'Ask Claude', about: 'Say what you want to hear', tool: 'chat' },
  { icon: 'desk', name: 'Install as a program', about: 'In a window of its own, on this computer', can: app => app.program?.state === 'available', run: app => app.program.item?.run() },
];

const IN_SIGHT = 6, HURRY = 8000;   // styles that the start shows before "More styles" (style.css)
class Start extends Board {
  constructor(host, app) {
    super(host, app); this.songs = new Map(); this.firsts = new Map(); const tiles = el('div', 'tiles'), ways = el('div', 'ways'), hum = el('button', 'hum'), year = el('button', 'fifty'), box = el('div', 'inside', el('div', 'first', hum, year), el('h2', '', 'Make your own beat'), el('p', '', 'Pick a style. It plays at once, and every step of it is yours to change.'), tiles, el('h3', '', 'Or begin another way'), ways); host.append(box); this.scroll = box; hum.type = 'button'; hum.innerHTML = `<span>${icon('record')}</span>`; hum.append(el('b', '', 'Hum it'), el('small', '', 'A tune in your head? It becomes a song'));
    const which = el('small', '', 'One song a week. This is where they stand'); year.type = 'button'; year.innerHTML = `<span>${icon('year')}</span>`; year.append(el('b', '', 'My 52 songs'), which); year.onclick = async () => { await app.tools; app.year?.wall(); };
    app.tools.then(() => app.year?.glance()).then(g => { if (g?.done + g?.begun) which.textContent = `Your week ${g.now}. ${g.done} done, ${g.begun} begun`; }).catch(() => {});
    hum.onclick = async () => { hum.disabled = true; hum.setAttribute('aria-busy', 'true'); try { await app.tools; } finally { hum.disabled = false; hum.removeAttribute('aria-busy'); } if (box.isConnected) app.record?.sketch.open({ listen: true }); }; box.tabIndex = -1;
    for (const s of [...STYLES.filter(x => x.kit.some(r => /[a-z]/i.test(r[2]))), STYLES.find(x => x.id === 'empty')]) {
      const b = el('button', s.id === 'empty' ? 'tile bare' : 'tile', s.id === 'empty' ? el('span', 'beat') : picture(s), el('b', '', s.id === 'empty' ? 'Empty' : s.name), el('small', '', s.id === 'empty' ? 'Click your own' : `${s.bpm} BPM`)); b.type = 'button'; b.title = `${s.about}, ${s.bpm} BPM`; b.dataset.style = s.id; b.onclick = () => this.make(s, b); b.onpointerenter = () => { if (app.booted && !this.made) warm(build({ style: s.id, own: this.songFor(s) })); }; tiles.append(b);
    }
    const more = el('button', 'tile bare more', el('b', '', 'More styles'), el('small', '', `${tiles.children.length} in all`)); more.type = 'button'; more.onclick = () => { tiles.classList.add('all'); this.gather(STYLES); tiles.children[6].focus({ preventScroll: true }); }; tiles.append(more);
    // before the tools, which are ten times as large and come when the first song is open: somebody may press at once
    this.gather([...tiles.children].slice(0, IN_SIGHT).map(b => STYLES.find(x => x.id === b.dataset.style)));
    this.fill(ways); app.tools.then(() => { this.fill(ways); app.program?.ready.then(() => this.fill(ways)); });
  }
  fill(ways) { const { app } = this, now = WAYS.filter(w => w.tool ? app.shell.tools.has(w.tool) : w.can(app)); ways.replaceChildren(...now.map(w => { const b = el('button', 'way'), t = el('span', '', el('b', '', w.name), el('small', '', w.about)); b.type = 'button'; b.innerHTML = icon(w.icon); b.append(t); b.onclick = () => w.tool ? app.shell.show(w.tool) : w.run(app); return b; })); }
  // only somebody who has no song yet sees this page: they get one of the written ones, and the beat is the one in the picture
  projectOf(s) { return prepare(build({ style: s.id, own: this.songFor(s), bpm: s.bpm, key: s.key })); }
  firstFor(s) { if (!this.firsts.has(s.id)) { const own = this.songFor(s); this.firsts.set(s.id, firstOf(own, () => this.projectOf(s))); } return this.firsts.get(s.id); }
  async gather(styles) { await gather(styles.map(s => this.songFor(s)).filter(Boolean).map(own => `${own.style}-${own.turn}`)); this.check(styles); }
  /** does each recording sound like its song? One after the other and with pauses: somebody is reading here */
  async check(styles) { for (const s of styles) { this.firstFor(s); await new Promise(r => setTimeout(r, 30)); } }
  songFor(s) { if (!this.songs.has(s.id)) this.songs.set(s.id, another(s, [], Math.floor(Math.random() * 4294967296))); return this.songs.get(s.id); }
  async make(s, b) {
    if (this.made) return; this.made = true; const { app } = this, { player } = app; b.classList.add('going'); const first = this.firstFor(s), begun = first && player.begin(firstBars(first.id), first); const began = player.first; if (!began) player.allow(); Promise.resolve(begun).finally(() => { if (!player.engine) { player.rouse(); warm(this.projectOf(s)); } });   // browsers allow sound only inside the click; making the song takes longer
    app.hurry = new Promise(done => { const off = player.on(w => { if (w === 'play' && player.playing || w === 'status' && player.status === 'failed') end(); }), end = () => { off(); app.hurry = null; done(); }; setTimeout(end, HURRY); });
    let told = null; try { if (begun) await Promise.race([begun, new Promise(r => setTimeout(r, 400))]); let played = null; const opened = () => { told = app.model.on(c => { if (c.kind !== 'edit' || !player.first || player.playing) return; told(); told = null; say('The full sound is still loading. You will hear your change in a few seconds.', null, 6000); }); if (began && !player.first) return; if (player.first) player.first.kept = false; played = player.play().catch(() => {}); }; await app.opened; await app.songs.make({ style: s.id, own: this.songFor(s), bpm: s.bpm, key: s.key, title: s.id === 'empty' ? 'My song' : `My ${s.name} song`, opened }); await played; if (!player.playing) return; const press = matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click'; say(s.id === 'empty' ? `It goes round. ${press} a step and you hear it.` : `Your ${s.name} beat: ${sized(app.project)}. ${app.state.panel === 'song' ? `${press} a block to change it` : `${press} steps to change it`}.`, s.id === 'empty' ? { label: 'Hum a tune', run: () => app.record.hum.tune() } : null, s.id === 'empty' ? 12000 : 6000); } finally { told?.(); if (player.first) player.first.kept = false; this.made = false; b.classList.remove('going'); }
  }
}
export function start(app) { app.fresh = true; app.shell.desk({ id: 'start', name: 'Start', order: 5, open: host => new Start(host, app) }); }
