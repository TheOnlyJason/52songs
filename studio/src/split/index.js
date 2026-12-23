// Stem separation, the panel: choose a song, get its vocals, drums, bass and the rest as recordings in the timeline or as files. run.js does the work.
import { icon } from '../ui.js';
import { blobs } from '../blobs.js';
import { index } from '../model.js';
import { PARTS, placed } from './place.js';

const FOUR = ['vocals', 'drums', 'bass', 'other'], el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, about = s => s < 8 ? 'a few seconds' : s < 55 ? `about ${Math.ceil(s / 5) * 5} seconds` : s < 95 ? 'about a minute' : `about ${Math.round(s / 60)} minutes`;
const button = (label, run, props = {}) => { const { pic, ...more } = props, b = el('button', { type: 'button', onclick: run, ...more }); if (pic) b.innerHTML = icon(pic); b.append(label); return b; };

export function install(app) {
  let panel = null; const show = () => { app.shell.show('split'); return panel; };
  app.shell.side({ id: 'split', name: 'Stem separation', short: 'Split', icon: 'split', order: 70, open(host) { panel = new Panel(app, host); return { hidden: () => panel.quiet() }; } });
  /** the selected block, when it is a recording of the person's own */
  const recording = () => { const i = index(app.project), c = app.state.sel.size === 1 && i.clips.get([...app.state.sel][0]), t = c && i.tracks.get(i.pats.get(c.p).track); if (t?.kind !== 'audio') return null; const l = t.voices[i.pats.get(c.p).notes[0]?.x || 0]?.layers[0], s = l && app.project.samples[l.y.slice(1)]; return s?.src ? { src: s.src, name: i.pats.get(c.p).name, at: c.t - (c.off || 0) } : null; };
  app.adds.block.push(() => { const r = recording(); return r ? [{ label: 'Split into vocals, drums, bass and rest', run: async () => { const p = show(), bytes = await blobs.get(r.src); if (bytes) p.take(bytes.slice(0), r.name, r.at); else app.say('This recording is not on this device'); } }] : []; });
  app.split = { /** a File, or the bytes of one */ open: async (file, name = file.name) => show().take(file.arrayBuffer ? await file.arrayBuffer() : file, name) };
}

class Panel {
  constructor(app, host) { Object.assign(this, { app, host, want: 'four', song: null, result: null, job: null, asked: 0 }); host.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); e.stopPropagation(); host.classList.add('over'); } }); host.addEventListener('dragleave', e => { if (!host.contains(e.relatedTarget)) host.classList.remove('over'); }); host.addEventListener('drop', e => { host.classList.remove('over'); const f = e.dataTransfer.files[0]; if (!f) return; e.preventDefault(); e.stopPropagation(); if (this.job) return app.say('One song at a time. Press Stop to choose another one.'); this.file(f); }); this.start(); }
  draw(...kids) { this.quiet(); this.host.replaceChildren(...kids.flat().filter(Boolean)); }
  /** where the panel had the keyboard, it goes on having it */
  focus(e) { if (this.host.contains(document.activeElement) || document.activeElement === document.body) e?.focus({ preventScroll: true }); }

  start(trouble = '') {
    for (const u of Object.values(this.result?.urls || {})) URL.revokeObjectURL(u);
    this.song = this.result = null; this.heard = null; const file = this.input = el('input', { type: 'file', accept: 'audio/*,.mp3,.wav,.flac,.m4a,.ogg,.aac', hidden: true, onchange: () => { if (file.files[0]) this.file(file.files[0]); file.value = ''; } });
    this.draw(el('p', {}, 'Takes a finished song apart into vocals, drums, bass and the rest, so that you can remix or sample them.'), trouble && el('p', { className: 'trouble', role: 'alert' }, trouble),
      el('div', { className: 'drop' }, button('Choose a song', () => file.click(), { className: 'main', id: 'split-choose' }), el('small', {}, 'or drop a file here: MP3, WAV, FLAC, M4A'), file),
      el('p', { className: 'fine' }, 'It is done on this computer. Your song is not sent anywhere.'), this.rights(), this.expect());
  }
  rights() { return el('p', { className: 'fine' }, 'Songs of others belong to others: ask them before you publish what you make from theirs.'); }
  expect() {
    const d = el('details', {}, el('summary', {}, 'What to expect')); d.append(el('p', {}, 'A sung or rapped voice comes out best, then the bass. Drums and the rest keep traces of each other, and sound above 11 kHz (the air of cymbals) is shared out by estimate.'), el('p', {}, 'Good enough to sample, to practise with or to remix; alone and loud you will hear what is missing. A melody that is played, not sung, usually lands in the rest.'), el('p', {}, 'Songs up to 7 minutes; of longer ones the first 7.')); return d;
  }
  async file(f) { const mine = ++this.asked; this.draw(el('p', { role: 'status' }, 'Reading the file…')); let bytes; try { bytes = await f.arrayBuffer(); } catch { return this.start('This file could not be read.'); } if (mine === this.asked) this.take(bytes, f.name); }
  /** at: the beat where the recording lies already, when it comes from the timeline */
  async take(bytes, name, at = null) {
    if (this.job) return this.app.say('One song at a time. Press Stop to choose another one.'); const mine = ++this.asked, title = name.replace(/\.\w{1,5}$/, '').slice(0, 60) || 'Song'; this.draw(el('p', { role: 'status' }, 'Reading the file…'));
    try { const { decode } = await import('./run.js'), song = await decode(bytes); if (mine !== this.asked) return; if (song.seconds < 1) return this.start('This is shorter than a second: too short to split.'); this.song = { ...song, title, at }; this.ready(); } catch { if (mine === this.asked) this.start('This file is not a sound file that this browser can read. Try MP3 or WAV.'); }
  }
  async ready() {
    const { guess, MEGABYTES } = await import('./run.js'), { title, seconds, cut } = this.song, known = guess(seconds), go = button('Split it', () => this.work(), { className: 'main', id: 'split-go' });
    const pick = (value, text, note) => { const i = el('input', { type: 'radio', name: 'split-want', value, checked: this.want === value, onchange: () => { this.want = value; } }); return el('label', {}, i, el('span', {}, text, el('small', {}, note))); };
    this.draw(el('h3', {}, title), el('p', { className: 'fine' }, `${clock(seconds)} long.${cut ? ' Only the first 7 minutes are split.' : ''}`),
      el('fieldset', {}, el('legend', {}, 'What do you want?'), pick('four', 'Four parts', 'Vocals, drums, bass and the rest'), pick('two', 'Without vocals', 'The music alone; the vocals are there, too, if you want them')),
      el('p', { className: 'fine' }, known ? `Takes ${about(known)} on this computer.` : `The first time, ${MEGABYTES} MB are loaded. How long it takes shows after the first seconds.`), el('p', { className: 'row' }, go, button('Another song', () => this.start())), this.rights()); this.focus(go);
  }

  async work() {
    const { split } = await import('./run.js'), { title, seconds } = this.song, job = this.job = new AbortController(), bar = el('progress', { max: 1, value: 0 }), text = el('p', { className: 'fine' }), stage = el('p', { role: 'status' }, 'Getting ready…'), stop = button('Stop', () => job.abort(), { id: 'split-stop', pic: 'stop' });
    bar.setAttribute('aria-label', 'Progress'); this.draw(el('h3', {}, title), stage, bar, text, el('p', { className: 'row' }, stop), el('p', { className: 'fine' }, 'You can go on working on your song meanwhile.')); this.focus(stop); let now = '';
    const onProgress = ({ stage: s, done, left }) => { if (s !== now) { now = s; stage.textContent = { load: 'Loading the tool…', start: 'Getting ready…', split: 'Taking the song apart…' }[s]; } if (s === 'start') bar.removeAttribute('value'); else bar.value = done; text.textContent = s === 'split' ? left === null ? 'Working out how long it takes…' : `${Math.round(done * 100)} %, ${about(left)} to go` : s === 'load' ? `${Math.round(done * 100)} %` : ''; };
    try {
      const r = await split({ left: this.song.left.slice(), right: this.song.right.slice() }, { want: this.want === 'four' ? FOUR : ['backing', 'vocals'], onProgress, signal: job.signal }); this.result = { ...r, seconds, on: new Set(this.want === 'four' ? FOUR : ['backing']) }; this.job = null; this.done();
      if (this.app.state.tool !== 'split') this.app.say(`${title} is split`, { label: 'Show', run: () => this.app.shell.show('split') }); else this.app.say(`${title} is split`);
    } catch (e) { this.job = null; if (e.name === 'AbortError') return this.ready(); console.warn(`split: ${e.stack || e}`); this.start(e.message === 'silent' ? 'There is no sound in this file.' : /memory|allocat/i.test(e.message) ? 'This computer ran out of memory. Close other pages, or try a shorter piece.' : 'That did not work. Check the connection and try again.'); }
  }

  done() {
    const r = this.result, { title, at } = this.song, bar = Math.floor((at ?? this.app.player.position ?? 0) / this.app.project.bar + 1e-6) + 1; r.urls ||= Object.fromEntries(Object.entries(r.files).map(([k, b]) => [k, URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))]));
    const put = button('Put in the song', () => this.put(), { className: 'main', id: 'split-put' }), save = button('Save as files', () => this.save(), { id: 'split-save' }), none = () => { put.disabled = save.disabled = !r.on.size; };
    const rows = Object.keys(r.files).map(k => { const box = el('input', { type: 'checkbox', checked: r.on.has(k), onchange: () => { box.checked ? r.on.add(k) : r.on.delete(k); none(); } }), play = button('', () => this.listen(k), { className: 'ic', pic: 'play' }); play.dataset.part = k; play.setAttribute('aria-label', `Listen: ${PARTS[k].name}`); return el('li', {}, play, el('label', {}, box, el('span', {}, PARTS[k].name))); });
    this.where = el('input', { type: 'number', min: 1, max: 999, value: bar, id: 'split-bar', inputMode: 'numeric' });
    this.draw(el('h3', {}, title), el('p', { className: 'fine' }, `Split in ${about(r.took).replace('about ', '')}. Listen to the parts and choose which you want.`), el('ul', { className: 'parts' }, ...rows), at === null ? el('label', { className: 'where' }, 'From bar', this.where) : el('p', { className: 'fine' }, 'They go right under the recording they come from.'), el('p', { className: 'row' }, put, save), el('p', { className: 'row' }, button('Another song', () => this.start())), this.rights(), this.expect()); this.focus(put); none();
    if (!window.claude?.use) save.hidden = true;
  }
  /** plays one part; another one goes on at the same place */
  listen(k) {
    const was = this.heard, t = was?.a.currentTime || 0; if (was && !was.a.paused) { this.quiet(); if (was.k === k) return; } this.app.player.pause(); const a = was?.k === k ? was.a : new Audio(this.result.urls[k]), b = this.host.querySelector(`[data-part=${k}]`); if (a !== was?.a) a.currentTime = t; this.heard = { a, k };
    a.onended = () => { this.heard = null; this.mark(null); }; a.play().then(() => this.mark(k), () => this.app.say('This browser does not play it here. Put it in the song to hear it.')); b?.focus();
  }
  mark(k) { for (const b of this.host.querySelectorAll('[data-part]')) { const on = b.dataset.part === k; b.innerHTML = icon(on ? 'pause' : 'play'); b.setAttribute('aria-label', `${on ? 'Pause' : 'Listen'}: ${PARTS[b.dataset.part].name}`); } }
  quiet() { if (this.heard) { this.heard.a.pause(); this.mark(null); } }

  async put() {
    const { app } = this, r = this.result, title = this.song.title, chosen = Object.keys(r.files).filter(k => r.on.has(k)), b = this.host.querySelector('#split-put'); if (app.readOnly) return app.edit('', p => p);
    const { ROOM } = await import('./run.js'), held = Object.values(app.project.samples).reduce((n, x) => n + (x.src?.startsWith('own:') ? x.dur : 0), 0); if (held + r.seconds * chosen.length > ROOM) return app.say('That is more recorded sound than one song can hold. Choose fewer parts, or save them as files.', null, 9000); b.disabled = true;
    try {
      const parts = []; for (const k of chosen) parts.push({ part: k, src: await blobs.put(r.files[k], { name: `${PARTS[k].name}: ${title}`, seconds: r.seconds, rate: 44100, channels: 2, from: 'split' }) });
      const at = this.song.at ?? (Math.min(Math.max(Math.round(+this.where.value) || 1, 1), 999) - 1) * app.project.bar; let clips = [];
      app.edit(`split ${title}`, p => { const [q, c] = placed(p, { parts, dur: r.seconds, title, scale: r.scale, at }); clips = c; return q; }); if (!clips.length) return; app.select(clips); requestAnimationFrame(() => { const v = app.views.song; v?.show?.(clips); for (const c of [...clips].reverse()) v?.revealRow?.(v.rowOfClip(c)); }); app.say(`${parts.length === 1 ? 'The part is' : `${parts.length} parts are`} in the song from bar ${Math.floor(Math.max(at, 0) / app.project.bar + 1e-6) + 1}`, { label: 'Undo', now: true, run: () => app.undo() });
    } finally { b.disabled = false; }
  }
  async save() {
    const r = this.result, title = this.song.title, b = this.host.querySelector('#split-save'); b.disabled = true;
    try {
      const downloads = await window.claude?.use('downloads').catch(() => null); if (!downloads) return this.app.say('This page cannot save files here'); const { zip } = await import('../export/zip.js'), base = title.replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'Song', name = `${base} parts.zip`;
      await downloads.save({ filename: name, data: zip(Object.keys(r.files).filter(k => r.on.has(k)).map(k => ({ name: `${base} - ${PARTS[k].name}.wav`, data: new Uint8Array(r.files[k]) }))) }); this.app.say(`${name} saved`);
    } catch (e) { if (e?.code !== 'declined' && e?.name !== 'AbortError') this.app.say('The files were not saved'); } finally { b.disabled = false; }
  }
}
