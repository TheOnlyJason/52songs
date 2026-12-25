import { dialog, placed } from '../ui.js';
import { entry, shape, template } from './menu.js';
import { asked } from './checks.js';
import { bring, sorry } from '../arrive.js';

const FILES = /^(Open a project file|Add a sound file)$/;
export class Program {
  constructor(app) { Object.assign(this, { app, api: null, state: 'unavailable', known: false, own: false, last: '' }); this.ready = this.look(); }
  async look() {
    this.app.store?.ready?.then(() => this.fresh()); const d = this.api = await Promise.resolve(window.claude?.use?.('desktop')).catch(() => null); this.asked = true; if (!d) return this.fresh(); this.own = Boolean(d.Menu && d.window); document.body.classList.toggle('own-window', this.own); if (this.own && this.app.state.save) this.app.set({ save: placed(this.app.state.save) }); await this.fresh(); addEventListener('focus', () => this.fresh()); if (!this.own) return void this.hint(); this.room(); bring('program/diary.js', { quiet: true }).then(m => { this.diary = new m.Diary(this.app); }).catch(() => {});
    addEventListener('beforeunload', () => setTimeout(() => { if (/count|on|saving/.test(this.app.record?.rec.phase)) this.app.say('A recording is running. Stop it first, then close the window.', null, 8000); }));   // Electron keeps the window open then, but asks nothing: it would look as if closing were broken
    if (!document.hasFocus()) window.focus();   // the page lies in a frame, and no key reaches a frame that nobody has pressed yet: the first Space would do nothing. Not beside a chat, where that would take the cursor out of the text
    bring('program/icon.js', { quiet: true }).then(m => d.app?.dock?.setIcon(m.icon())).catch(e => console.warn(`icon: ${e.message}`)); if (await Promise.resolve(d.os?.platform()).catch(() => '') !== 'darwin') return; await this.app.tools; this.mac(); this.bar(); this.app.on(() => { clearTimeout(this.soon); this.soon = setTimeout(() => this.bar(), 400); });   // Windows and Linux have no such menu bar: the buttons of the page are the menu there
  }
  /** a first window may be as small as a panel beside a chat. Once only: afterwards its size is the person's. While Claude installs, the page is loaded in a window that is not shown and cannot be placed */
  async room() {
    const KEY = '52songs-studio/program-placed'; try { if (localStorage.getItem(KEY)) return; } catch { return; } if (document.hidden) return void document.addEventListener('visibilitychange', () => this.room(), { once: true });
    const { availWidth: w, availHeight: h } = screen; try { if (innerWidth < 1200 && w > innerWidth + 100) await this.api.window.place({ anchor: 'center', width: Math.min(1440, w - 40), height: Math.min(900, h - 40) }); localStorage.setItem(KEY, '1'); } catch (e) { console.warn(`window: ${e.message}`); }
  }
  /** what a window on a Mac does with keys and trackpad that a tab does not */
  mac() {
    addEventListener('keydown', e => { if (e.isTrusted && e.metaKey) this.real = { key: e.key.toLowerCase(), at: performance.now() }; }, true);
    for (const ev of ['focusin', 'focusout']) addEventListener(ev, () => setTimeout(() => { if (this.typing !== this.typed) this.bar(); }));
    addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });   // a pinch beside timeline and notes would enlarge the whole window
  }
  get typing() { const e = document.activeElement; return Boolean(e && (/^(text|number|search|textarea|email|url)$/.test(e.type) || e.isContentEditable)); }
  /** a pick in the menu Edit does what its key does, wherever the keyboard is. When the key itself has just been here, the menu heard the same press */
  press(key, shiftKey = false) {
    if (this.real?.key === key && performance.now() - this.real.at < 200) return; const e = new KeyboardEvent('keydown', { key: shiftKey ? key.toUpperCase() : key, code: `Key${key.toUpperCase()}`, metaKey: true, shiftKey, bubbles: true, cancelable: true }); (document.activeElement || document.body).dispatchEvent(e); if (!e.defaultPrevented && key === 'c') document.execCommand('copy');
  }
  /** text has the menu of the system, or Cmd C and V would not work in a field; the song has one that works on blocks and notes */
  get edits() {
    const { model } = this.app, item = (label, key, more = {}, shift) => ({ label, accelerator: `${shift ? 'Shift+' : ''}Cmd+${key.toUpperCase()}`, run: () => this.press(key, shift), ...more });
    return [item('Undo', 'z', { off: !model.canUndo }), item('Redo', 'z', { off: !model.canRedo }, true), '-', item('Cut', 'x'), item('Copy', 'c'), item('Paste', 'v'), item('Duplicate', 'd'), item('Select all', 'a')];
  }
  async fresh() { this.state = await Promise.resolve(this.api?.install?.state()).catch(() => 'unavailable') || 'unavailable'; this.known ||= this.asked; const b = document.querySelector('#get'); b.hidden = !this.offered; b.onclick = () => this.install(); }
  /** also where it cannot be done, in a browser: whoever has heard of it looks for the button, and nothing would say why there is none. Not to somebody who was only sent a song */
  get offered() { return Boolean(this.known) && !this.own && this.state !== 'installed' && !this.app.store?.refused && !matchMedia('(pointer: coarse)').matches; }
  install() { if (this.state === 'available') this.item.run(); else this.way(); }
  get kind() { return this.own && this.state !== 'available' ? 'program' : this.state !== 'unavailable' || /Claude\//.test(navigator.userAgent) ? 'app' : 'browser'; }
  get where() { return { program: 'the installed program', app: 'the Claude app', browser: 'this browser' }[this.kind]; }
  /** Installing has to come straight from the click: Claude refuses it otherwise */
  get item() {
    const i = this.api?.install; if (this.state === 'available') return { label: 'Install as a program', run: () => this.after(i.request()) }; if (this.state === 'installed') return !this.own && i.open ? { label: 'Open the installed program', run: () => this.after(i.open(), true) } : null;
    return i && !this.own && !matchMedia('(pointer: coarse)').matches ? { label: 'Install as a program', run: () => this.way() } : null;
  }
  /** the names are those of Claude's own help page, "Install an artifact as an app" */
  way() {
    const mac = /Mac/.test(navigator.platform), text = this.kind === 'app' ? `<p>The Claude app on this computer cannot install it yet. It may only need an update.</p><ol><li>${mac ? 'At the very top of the screen press <b>Claude</b>, then <b>Check for Updates</b>.' : 'Update the Claude app.'}</li><li>Open the studio in it again and press <b>Install</b>.</li></ol><p>If that does not help: in some companies somebody has to allow it first, in Claude under Organization settings, Artifacts.</p>`
      : `<p>Installed, the studio has a window and an icon of its own. A browser cannot install it, the Claude app can.</p><ol><li>Open the <b>Claude app</b> on this computer. If you do not have it yet, it is at <a href="https://claude.ai/download" target="_blank" rel="noopener">claude.ai/download</a>. Sign in with the same account as here.</li><li>In it, open <b>52songs studio</b>. It is under <b>Artifacts</b>, which some plans call <b>Your library</b>.</li><li>Press <b>Install</b> at the top, beside Export, and once more when Claude asks. Where the window is narrow, it is <b>Install as a program</b>, the last entry under Export.</li></ol><p>${mac ? 'Later, press Cmd and Space and type <b>52songs</b> to open it.' : 'Later it is among your programs.'} Songs that are saved with the page are there, too.</p>`;
    dialog('Install the studio', text, [{ label: 'Close', main: true }], { light: true });
  }
  /** once, on a computer, in a quiet moment, to somebody who has made something here */
  async hint() {
    const KEY = '52songs-studio/program-told', { app } = this; if (this.state === 'available') return; try { if (localStorage.getItem(KEY) || !localStorage.getItem('52songs-studio/seen')) return; } catch { return; } for (let calm = 0; calm < 8;) { await new Promise(r => setTimeout(r, 1000)); calm = app.booted && !document.hidden && !app.player.playing && !document.querySelector('dialog[open]') && !app.partner.last() && app.record?.rec.phase === 'idle' ? calm + 1 : 0; }
    const { item } = this; if (!item || this.state !== 'unavailable') return; try { localStorage.setItem(KEY, '1'); } catch { /* storage can be blocked */ } app.partner.say({ id: 'install', weight: 5, from: 'program', until: 14000, text: 'The studio can be a program of its own on your computer, with its own window', buttons: [{ label: 'Show me how', run: item.run }, { label: 'Not now', no: true }] });
  }
  async after(asked, open) { const { app } = this; let r; try { r = await asked; } catch (e) { console.warn(`install: ${e.message}`); r = 'failed'; } await this.fresh(); if (r === 'installed') app.say('Claude is installing the studio. In a moment it is among your programs, with a window of its own.', this.api.install.open && { label: 'Open it', run: () => this.after(this.api.install.open(), true) }, 30000); else if (r === 'failed' || r === 'unavailable') app.say(open ? 'The program did not open. Open it from your programs.' : 'It could not be installed. "Install as app" in the menu Claude has for this page does the same.', null, 9000); }
  /** once, to somebody who has been here before: that this can stand among one's programs is found by nobody who does not look for it */
  offer() {
    const { app } = this, KEY = '52songs-studio/program-offered'; if (this.state !== 'available' || app.state.desk === 'start' || app.player.playing || app.takes?.open) return; try { if (localStorage.getItem(KEY)) return; localStorage.setItem(KEY, '1'); } catch { return; }
    app.partner.say({ id: 'install', weight: 5, from: 'program', until: 15000, text: 'The studio can be a program of its own on this computer', buttons: [{ label: 'Install', run: () => this.item?.run() }, { label: 'Not now', no: true }] });
  }
  works() { return bring('program/works.js').then(m => m.works(this.app, this.where)).catch(sorry); }

  menus() {
    const { app } = this, act = app.do.song; if (!app.project) return []; return [
      ['File', [{ label: 'New song', accelerator: 'Cmd+N', run: () => app.songs.begin() }, { label: 'Choose a song', run: () => document.querySelector('#pick').click() }, '-', ...app.menus.export().map(i => i?.label === 'Open a project file' ? { ...i, accelerator: 'Cmd+O' } : i)]],
      ...(this.typing ? [] : [['Edit', this.edits]]),
      ['Song', [...app.menus.more().filter(i => i?.label !== 'New song' && i?.label !== 'Redo' && i?.label !== 'Help')]],
      ['Play', [{ label: 'Play or pause', run: () => act.play() }, { label: 'Back to the start', run: () => act.toStart() }, { label: 'Repeat the marked part', on: Boolean(app.state.looping), run: () => act.repeat() }]],
      ['Help', [{ label: 'How the studio works', run: () => app.help() }, { label: 'What works here', run: () => this.works() }]]];
  }
  /** a pick may come when the menus have changed since: it is looked up in those of this moment */
  pick([name, ...way]) {
    if (document.querySelector('dialog[open]')) return;   // as with the keys: what lies behind an open window does not change unseen
    const items = this.menus().find(m => m[0] === name)?.[1], i = items && entry(items, way); if (!i) return; const f = navigator.userActivation; if (FILES.test(i.label) && f && !f.isActive) return void dialog(i.label, '<p>Choose it here.</p>', [{ label: 'Choose a file', main: true, run: i.run }], { light: true }); i.run();   // the page may open a file window only after a press inside the page
  }
  bar() {
    let t; try { t = this.menus().map(([label, items]) => ({ label, submenu: template(items, way => this.pick(way), [label]) })); } catch (e) { return console.error(`menu: ${e.stack || e}`); } if (!t.length) return; this.typed = this.typing; if (this.typed) t.splice(1, 0, { role: 'editMenu' }); const now = shape(t); if (now === this.last) return; this.last = now; this.api.Menu.setApplicationMenu(t).catch(e => { this.last = ''; console.warn(`menu: ${e.message}`); });
  }
}
export function install(app) {
  const program = app.program = new Program(app); const ours = () => program.item ? [program.item] : []; app.adds.more.push(ours); app.adds.export.push(() => matchMedia('(min-width: 700px)').matches && program.item ? ['-', program.item] : []);   // the menu with the dots is there on narrow windows only
  Promise.all([program.ready, app.tools]).then(() => setTimeout(() => program.offer(), 2500)); app.adds.find.push(() => [{ id: 'works', label: 'What works here', words: 'test check microphone midi latency delay storage video system browser support problem', run: () => program.works() }]);
  if (asked()) app.tools.then(() => program.works());
}
