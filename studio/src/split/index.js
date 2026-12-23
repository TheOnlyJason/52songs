// Stem separation, the panel: choose a song, get its vocals, drums, bass and the rest as recordings in the timeline or as files. run.js does the work.
import { icon } from '../ui.js';
import { blobs } from '../blobs.js';
import { index, setSong } from '../model.js';
import { PARTS, noted, onGrid, placed, recorded } from './place.js';

const VOICES = { bass: { text: 'Turn the bass into notes', name: 'Bass notes', sound: 'bass-rubber' }, melody: { text: 'Turn the melody into notes', name: 'Melody notes', sound: 'lead-voice' } };

const FOUR = ['vocals', 'drums', 'bass', 'other'], el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, about = s => s < 8 ? 'a few seconds' : s < 55 ? `about ${Math.ceil(s / 5) * 5} seconds` : s < 95 ? 'about a minute' : `about ${Math.round(s / 60)} minutes`;
const button = (label, run, props = {}) => { const { pic, ...more } = props, b = el('button', { type: 'button', onclick: run, ...more }); if (pic) b.innerHTML = icon(pic); b.append(label); return b; };

export function install(app) {
  let panel = null; const show = () => { app.shell.show('split'); return panel; };
  app.shell.side({ id: 'split', name: 'Stem separation', short: 'Split', icon: 'split', order: 70, open(host) { panel = new Panel(app, host, hear); return { hidden: () => panel.quiet() }; } });
  /** the selected block, when it is a recording of the person's own */
  const recording = () => { const i = index(app.project), c = app.state.sel.size === 1 && i.clips.get([...app.state.sel][0]), t = c && i.tracks.get(i.pats.get(c.p).track); if (t?.kind !== 'audio') return null; const l = t.voices[i.pats.get(c.p).notes[0]?.x || 0]?.layers[0], s = l && app.project.samples[l.y.slice(1)]; return s?.src ? { src: s.src, name: i.pats.get(c.p).name, under: { week: app.state.week, id: c.id }, range: t.role === 'bass' ? 'bass' : t.role === 'perc' || t.role === 'drums' ? null : 'melody' } : null; };
  app.adds.block.push(() => { const r = recording(); return r ? [{ label: 'Split into vocals, drums, bass and rest', run: async () => { const p = show(), bytes = await blobs.get(r.src); if (bytes) p.take(bytes.slice(0), r.name, r.under); else app.say('This recording is not on this device'); } }, ...(r.range ? [{ label: VOICES[r.range].text, run: async () => { const bytes = await blobs.get(r.src); if (bytes) hear(bytes, r.range, r.name, p => { const c = r.under.week === app.state.week && index(p).clips.get(r.under.id); return c && { at: c.t - (c.off || 0), from: c.t, to: c.t + c.len }; }); else app.say('This recording is not on this device'); } }] : [])] : []; });
  /** one voice of a recording as notes, in a new instrument. where(project) -> {at, from, to: beats, bpm?}, or null when its place is gone */
  let hearing = false; const hear = async (bytes, range, title, where) => {
    if (app.readOnly) return app.edit('', p => p); if (hearing) return app.say('Still listening to the last one'); hearing = true; const v = VOICES[range], week = app.state.week; app.say('Listening for notes…', null, 60000);
    try {
      const { decode } = await import('./run.js'), { left, right, cut } = await decode(bytes.slice(0)); await app.sounds.ready;
      const r = await new Promise((ok, no) => { const w = new Worker(new URL('./notes-worker.js', import.meta.url), { type: 'module' }), end = f => x => { w.terminate(); f(x); }; w.onmessage = ({ data }) => data.error ? end(no)(new Error(data.error)) : end(ok)(data); w.onerror = e => end(no)(new Error(e.message || 'worker')); w.postMessage({ left, right, range }, [left.buffer, right.buffer]); });
      if (app.state.week !== week) return app.say('Another song is open now, so no notes were added', null, 9000); let clip = null, n = 0; const spot = where(app.project); if (!spot) return app.say('The recording is not in the song any more, so no notes were added', null, 9000);
      if (r.notes.length) app.edit(`notes from ${title}`, p => { const { bpm, ...at } = spot, [q, c, k] = noted(bpm ? setSong(p, { bpm }) : p, { heard: r.notes, name: `${v.name}: ${title.replace(/^(Bass|Vocals): /, '')}`.slice(0, 80), ...at, sound: x => app.sounds.put(x, null, v.sound, { name: v.name }) }); clip = c; n = k; return k ? q : p; });
      if (!n) return app.say(`No clear ${range} was heard in this recording`, null, 9000); app.select([clip]); requestAnimationFrame(() => { const s = app.views.song; s?.show?.([clip]); s?.revealRow?.(s.rowOfClip(clip)); }); app.say(`${n} ${n === 1 ? 'note' : 'notes'} in a new instrument${cut ? ', from the first 7 minutes' : ''}. Mute the recording to hear them alone.`, { label: 'Undo', now: true, run: () => app.undo() });
    } catch (e) { console.warn(`split: ${e.stack || e}`); app.say('That did not work. Try again, or load the page again.', null, 9000); } finally { hearing = false; }
  };
  app.split = { /** a File, or the bytes of one */ open: async (file, name = file.name) => show().take(file.arrayBuffer ? await file.arrayBuffer() : file, name) };
}

class Panel {
  constructor(app, host, hear) { Object.assign(this, { app, host, hear, want: 'four', song: null, result: null, job: null, asked: 0 }); host.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); e.stopPropagation(); host.classList.add('over'); } }); host.addEventListener('dragleave', e => { if (!host.contains(e.relatedTarget)) host.classList.remove('over'); }); app.player.on(() => { if (app.player.playing) this.quiet(); }); host.addEventListener('drop', e => { host.classList.remove('over'); const all = e.dataTransfer.files, f = all[0]; if (!f) return; if (all.length > 1) app.say('One song at a time: the first of these files is taken'); e.preventDefault(); e.stopPropagation(); if (this.job) return app.say('One song at a time. Press Stop to choose another one.'); this.file(f); }); this.start('', true); }
  draw(...kids) { this.quiet(); this.host.replaceChildren(...kids.flat().filter(Boolean)); }
  /** where the panel had the keyboard, it goes on having it */
  focus(e) { if (this.host.contains(document.activeElement) || document.activeElement === document.body) e?.focus({ preventScroll: true }); }

  /** forget the song before: its sound stops, its files go */
  clear() { this.quiet(); this.heard = null; for (const u of Object.values(this.result?.urls || {})) URL.revokeObjectURL(u); this.song = this.result = null; }
  start(trouble = '', first = false) {
    const had = this.host.contains(document.activeElement); this.asked++; this.clear(); const file = this.input = el('input', { type: 'file', accept: 'audio/*,.mp3,.wav,.flac,.m4a,.ogg,.aac', hidden: true, onchange: () => { if (file.files[0]) this.file(file.files[0]); file.value = ''; } });
    this.draw(el('p', {}, 'Takes a finished song apart into vocals, drums, bass and the rest, so that you can remix or sample them.'), trouble && el('p', { className: 'trouble', role: 'alert' }, trouble),
      el('div', { className: 'drop' }, button('Choose a song', () => file.click(), { className: 'main', id: 'split-choose' }), el('small', {}, 'or drop a file here: MP3, WAV, FLAC, M4A'), file),
      el('p', { className: 'fine' }, 'It is done on this device. Your song is not sent anywhere.'), this.rights(), this.expect()); if (!first && (had || document.activeElement === document.body)) this.host.querySelector('#split-choose').focus({ preventScroll: true });
  }
  rights() { return el('p', { className: 'fine' }, 'Songs of others belong to others: ask them before you publish what you make from theirs.'); }
  expect() {
    const d = el('details', {}, el('summary', {}, 'What to expect')); d.append(el('p', {}, 'A sung or rapped voice comes out best, then the bass. Drums and the rest keep traces of each other, and sound above 11 kHz (the air of cymbals) is shared out by estimate.'), el('p', {}, 'Good enough to sample, to practise with or to remix; alone and loud you will hear what is missing. A melody that is played, not sung, usually lands in the rest.'), el('p', {}, 'Notes are taken from one voice at a time: a bass line, a sung or whistled melody. Expect some wrong or missing ones, more where other instruments are loud.'), el('p', {}, 'Songs up to 7 minutes; of longer ones the first 7.')); return d;
  }
  async file(f) { const mine = ++this.asked; this.draw(el('p', { role: 'status' }, 'Reading the file…')); let bytes; try { bytes = await f.arrayBuffer(); } catch { if (mine === this.asked) this.start('This file could not be read.'); return; } if (mine === this.asked) this.take(bytes, f.name.replace(/\.\w{1,5}$/, '')); }
  /** under: the block of the timeline that this recording comes from, {week, id} */
  async take(bytes, name, under = null) {
    if (this.job) return this.app.say('One song at a time. Press Stop to choose another one.'); const title = name.slice(0, 60) || 'Song'; this.clear(); const mine = ++this.asked; this.draw(el('p', { role: 'status', tabIndex: -1 }, 'Reading the file…')); this.focus(this.host.firstChild);
    try {
      const { decode } = await import('./run.js'), song = await decode(bytes); if (mine !== this.asked) return; if (song.seconds < 1) return this.start('This is shorter than a second: too short to split.'); if (!song.left.some(v => Math.abs(v) > 1e-4) && !song.right.some(v => Math.abs(v) > 1e-4)) return this.start('There is no sound in this file.');
      this.song = { ...song, title, under }; this.ready();
    } catch (e) { if (mine !== this.asked) return; console.warn(`split: ${e.stack || e}`); this.start(e.name === 'EncodingError' ? 'This browser cannot read this file as sound. Try MP3 or WAV.' : 'That did not work. Try again, or load the page again.'); }
  }
  async ready() {
    const { guess, MEGABYTES } = await import('./run.js'), { title, seconds, cut } = this.song, known = guess(seconds), go = button('Split it', () => this.work(), { className: 'main', id: 'split-go' });
    const pick = (value, text, note) => { const i = el('input', { type: 'radio', name: 'split-want', value, checked: this.want === value, onchange: () => { this.want = value; } }); return el('label', {}, i, el('span', {}, text, el('small', {}, note))); };
    this.draw(el('h3', {}, title), el('p', { className: 'fine' }, `${clock(seconds)} long.${cut ? ' Only the first 7 minutes are split.' : ''}`),
      el('fieldset', {}, el('legend', {}, 'What do you want?'), pick('four', 'Four parts', 'Vocals, drums, bass and the rest'), pick('two', 'Without vocals', 'The music alone. You also get the vocals, not ticked')),
      el('p', { className: 'fine' }, known ? `Takes ${about(known)} on this device.` : `The first time, ${MEGABYTES} MB are loaded. How long it takes shows after the first seconds.`), el('p', { className: 'row' }, go, button('Another song', () => this.start())), this.rights()); this.focus(go);
  }

  async work() {
    const { split } = await import('./run.js'), { title, seconds } = this.song, job = this.job = new AbortController(), bar = el('progress', { max: 1, value: 0 }), text = el('p', { className: 'fine' }), stage = el('p', { role: 'status' }, 'Getting ready…'), stop = button('Stop', () => job.abort(), { id: 'split-stop', pic: 'stop' });
    bar.setAttribute('aria-label', 'Progress'); this.draw(el('h3', {}, title), stage, bar, text, el('p', { className: 'row' }, stop), el('p', { className: 'fine' }, 'You can go on working on your song meanwhile.')); this.focus(stop); let now = '';
    const onProgress = ({ stage: s, done, left }) => { if (s !== now) { now = s; stage.textContent = { load: 'Loading the tool…', start: 'Getting ready…', split: 'Taking the song apart…', listen: 'Listening for tempo and key…' }[s]; } if (s === 'start') bar.removeAttribute('value'); else bar.value = done; text.textContent = s === 'split' ? left === null ? 'Working out how long it takes…' : `${Math.round(done * 100)} %, ${about(left)} to go` : s === 'load' ? `${Math.round(done * 100)} %` : ''; };
    try {
      const r = await split({ left: this.song.left.slice(), right: this.song.right.slice() }, { want: this.want === 'four' ? FOUR : ['backing', 'vocals'], onProgress, signal: job.signal, per: this.per(), like: this.app.project.bpm }); this.how = null; this.where = null; this.result = { ...r, seconds, on: new Set(this.want === 'four' ? FOUR : ['backing']) }; this.job = null; this.done();
      if (this.app.state.tool !== 'split') this.app.say(`${title} is split`, { label: 'Show', run: () => this.app.shell.show('split') }); else this.app.announce(`${title} is split`);
    } catch (e) { this.job = null; if (e.name === 'AbortError') return this.ready(); console.warn(`split: ${e.stack || e}`); this.start(e.message === 'silent' ? 'There is no sound in this file.' : /did not arrive|fetch|network|load failed/i.test(e.message) ? 'Part of the tool did not arrive. Check the connection and try again.' : /memory|allocat/i.test(e.message) ? 'This device ran out of memory. Close other pages, or try a shorter piece.' : 'That did not work. Try again, or load the page again.'); }
  }

  /** beats of a bar of the open song */
  per() { return Math.max(Math.round(this.app.project.bar), 1); }
  /** the block this recording comes from, when it is still in the open song */
  source() { const u = this.song.under, { app } = this; return u && u.week === app.state.week && app.index.clips.get(u.id) || null; }

  done() {
    const r = this.result, { title } = this.song, { app } = this, f = r.found; r.urls ||= Object.fromEntries(Object.entries(r.files).map(([k, b]) => [k, URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))]));
    const put = button('Put in the song', () => this.put(), { className: 'main', id: 'split-put' }), save = button('Save as files', () => this.save(), { id: 'split-save' }), none = () => { put.disabled = save.disabled = !r.on.size; };
    const rows = Object.keys(r.files).map(k => { const box = el('input', { type: 'checkbox', checked: r.on.has(k), onchange: () => { box.checked ? r.on.add(k) : r.on.delete(k); none(); } }), play = button('', () => this.listen(k), { className: 'ic', pic: 'play' }); play.dataset.part = k; play.setAttribute('aria-label', `Listen: ${PARTS[k].name}`); return el('li', {}, play, el('label', {}, box, el('span', {}, PARTS[k].name))); });
    this.draw(el('h3', {}, title), el('p', { className: 'fine' }, `Split in ${about(r.took).replace('about ', '')}. Listen to the parts and choose which you want.`), el('ul', { className: 'parts' }, ...rows), this.facts(), this.source() ? el('p', { className: 'fine' }, 'They go right under the recording they come from, and that one is muted.') : this.grid(), el('p', { className: 'row' }, put, save), el('p', { className: 'row' }, ...[['bass', 'bass'], ['vocals', 'melody']].filter(([k]) => r.files[k]).map(([k, v]) => { const b = button(VOICES[v].text, async () => { b.disabled = true; try { await this.notes(k); } finally { b.disabled = false; } }); b.dataset.notes = k; return b; })), el('p', { className: 'row' }, button('Another song', () => this.start())), this.rights(), this.expect()); this.focus(put); none();
    if (!window.claude?.use) save.hidden = true;
  }
  /** tempo and key, as far as they are clear */
  facts() {
    const f = this.result.found, t = f?.tempo, said = []; if (t) said.push(`${t.bpm} BPM${t.sure < 0.35 ? ' (not sure)' : ''}`); if (f?.key) said.push(`${f.key.key}${f.key.sure < 0.25 ? ` or ${f.key.others[0]}` : ''}`); if (!said.length) return el('p', { className: 'fine' }, 'No steady beat and no clear key were found.');
    return el('p', { className: 'tells' }, `Found: ${said.join(', ')}.`, t && t.steady < 0.5 ? el('small', {}, ' Its tempo moves, so not every bar will lie on the grid.') : '');
  }
  /** where the parts go: from which bar, at whose tempo, and which beat of the recording is the first of a bar */
  grid() {
    const r = this.result, { app } = this, t = r.found?.tempo, now = app.project.bpm, bar = Math.floor((app.player.position ?? 0) / app.project.bar + 1e-6) + 1; this.where = el('input', { type: 'number', min: 1, max: 999, value: bar, id: 'split-bar', inputMode: 'numeric' });
    const where = el('label', { className: 'where' }, t ? 'First bar at bar' : 'From bar', this.where); if (!t) { this.how = null; return where; }
    const near = [t.bpm, ...t.others].find(b => Math.abs(b / now - 1) < 0.004); const clockwise = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`, how = this.how ||= { first: r.found.bar, set: false, bpm: near || t.bpm }, list = [t.bpm, ...t.others].sort((a, b) => a - b), pick = el('select', { id: 'split-bpm', onchange: () => { how.bpm = +pick.value; how.set = true; radio.set.checked = true; } }, ...list.map(b => el('option', { value: b, selected: b === how.bpm }, String(b)))); pick.setAttribute('aria-label', 'Tempo');
    const one = (v, ...text) => { const i = radio[v] = el('input', { type: 'radio', name: 'split-tempo', value: v, checked: how.set === (v === 'set'), onchange: () => { how.set = v === 'set'; } }); return el('label', {}, i, el('span', {}, ...text)); }, radio = {}, same = Boolean(near);
    const at = el('output', {}, clockwise(how.first)), move = d => { const n = how.first + d * 60 / how.bpm; if (n >= -0.03 && n < this.song.seconds) { how.first = Math.max(n, 0); at.textContent = clockwise(how.first); } }, step = (d, pic, label) => { const b = button('', () => move(d), { className: 'ic', pic }); b.setAttribute('aria-label', label); return b; };
    return el('div', { className: 'grid' }, same ? el('p', { className: 'fine' }, 'That fits the tempo of your song.') : el('fieldset', {}, el('legend', {}, 'Tempo'), one('keep', `Keep the song at ${now} BPM`, el('small', {}, 'The recording runs at its own speed, beside the grid')), one('set', 'Set the song to ', pick, ' BPM', el('small', {}, 'The parts lie on the grid; the notes you have play at that tempo, too'))),
      el('div', { className: 'where' }, el('span', {}, 'First bar begins'), step(-1, 'minus', 'A beat earlier'), at, step(1, 'plus', 'A beat later')), where);
  }
  /** plays one part; another one goes on at the same place */
  listen(k) {
    const was = this.heard, t = was?.a.currentTime || 0; if (was && !was.a.paused) { this.quiet(); if (was.k === k) return; } this.app.player.pause(); const a = was?.k === k ? was.a : new Audio(this.result.urls[k]), b = this.host.querySelector(`[data-part=${k}]`); if (a !== was?.a) a.currentTime = t; this.heard = { a, k };
    a.onended = () => { this.heard = null; this.mark(null); }; a.play().then(() => this.mark(k), () => this.app.say('This browser does not play it here. Put it in the song to hear it.')); b?.focus();
  }
  mark(k) { for (const b of this.host.querySelectorAll('[data-part]')) { const on = b.dataset.part === k; b.innerHTML = icon(on ? 'pause' : 'play'); b.setAttribute('aria-label', `${on ? 'Pause' : 'Listen'}: ${PARTS[b.dataset.part].name}`); } }
  quiet() { if (this.heard) { this.heard.a.pause(); this.mark(null); } }

  /** where the recording begins in the song: {at: beat, bpm} */
  spot(under) { const { app, how } = this, bpm = !under && how?.set ? how.bpm : app.project.bpm, bar = under ? 1 : Math.min(Math.max(Math.round(+this.where.value) || 1, 1), 999); return { bpm, at: under ? under.t : onGrid({ bar, bpm, per: app.project.bar, first: how?.first || 0, start: this.result.found?.start || 0 }) }; }
  /** the bass, or what is sung, as notes, where its recording is or would be */
  notes(part) {
    const under = this.source(); if (this.song.under && !under && !this.where) return this.done(); const { at, bpm } = this.spot(under), set = !under && this.how?.set;
    return this.hear(this.result.files[part], part === 'bass' ? 'bass' : 'melody', this.song.title, () => under ? { at: under.t - (under.off || 0), from: under.t, to: under.t + under.len } : { at, ...(set ? { bpm } : {}) });
  }
  async put() {
    const { app } = this, r = this.result, title = this.song.title, chosen = Object.keys(r.files).filter(k => r.on.has(k)), b = this.host.querySelector('#split-put'); if (app.readOnly) return app.edit('', p => p);
    const { ROOM } = await import('./run.js'), week = app.state.week, under = this.source(); if (this.song.under && !under && !this.where) { app.say('The recording these parts come from is not in this song. Choose a bar.', null, 9000); return this.done(); }
    if (recorded(app.project) + r.seconds * chosen.length > ROOM) return app.say('That is more recorded sound than one song can hold. Choose fewer parts, or save them as files.', null, 9000); b.disabled = true;
    try {
      const parts = []; for (const k of chosen) parts.push({ part: k, src: await blobs.put(r.files[k], { name: `${PARTS[k].name}: ${title}`, seconds: r.seconds, rate: 44100, channels: 2, from: 'split', ...(r.found?.tempo ? { bpm: r.found.tempo.bpm, first: r.found.bar } : {}), ...(r.found?.key ? { key: r.found.key.key } : {}) }) });
      if (app.state.week !== week) return app.say('Another song is open now. Press the button again to put the parts there.', null, 9000);
      const how = under ? null : this.how, { at, bpm } = this.spot(under); let clips = [];
      app.edit(`split ${title}`, p => { const [q, c] = placed(how?.set ? setSong(p, { bpm }) : p, { parts, dur: r.seconds, title, scale: r.scale, at, under: under?.id }); clips = c; return q; }); if (!clips.length) return;
      app.select(clips); requestAnimationFrame(() => { const v = app.views.song; v?.show?.(clips); for (const c of [...clips].reverse()) v?.revealRow?.(v.rowOfClip(c)); });
      const first = Math.floor(Math.max(under ? at : at + (how?.first || 0) * bpm / 60, 0) / app.project.bar + 1e-3) + 1; app.say(`${parts.length === 1 ? 'The part is' : `${parts.length} parts are`} in the song from bar ${first}`, { label: 'Undo', now: true, run: () => app.undo() });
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
