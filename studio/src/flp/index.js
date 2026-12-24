import * as M from '../model.js';
import { dialog } from '../ui.js';
import { isSound, levelled, roleOf, take } from '../record/files.js';
import { bring } from '../arrive.js';
import { sized } from '../sized.js';
import { MIX } from '../mixer/effects.js';

const isFlp = f => /\.(flp|fsc)$/i.test(f.name || ''), isZip = f => /\.zip$/i.test(f.name || '') || /zip/.test(f.type || ''), LARGE = 300e6, KEY = '52songs-studio/flp';
const GROUPS = [['same', 'Came over'], ['other', 'Became something else'], ['missing', 'Is missing'], ['fx', 'In the mixer of FL Studio there was']], el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const WAY_OUT = 'In FL Studio choose File, Export, MIDI file, and drop that file here: its notes come over for certain';
/** real files of versions 9, 11 and 20.8 were tried */
export const untried = version => { const [a, b = 0] = String(version || '').split('.').map(Number); return a > 0 && !(a === 9 || a === 11 || a === 20 && b >= 8) ? `FL Studio ${a === 20 ? `20.${b}` : a}` : ''; };
const plain = text => Object.assign(new Error(text), { plain: true }), base = path => path.replace(/\\/g, '/').split('/').pop().toLowerCase();

class Projects {
  constructor(app) {
    Object.assign(this, { app, busy: false }); const files = app.takeFiles; app.takeFiles = (list, where) => { const f = list.find(isFlp) || list.find(isZip); return f ? this.open(f, where) : files?.(list, where); }; this.files = files;
    const menu = app.songs.menu.bind(app.songs); app.songs.menu = () => { const [first, ...rest] = menu(), told = this.told(); return [first, { label: 'Open an FL Studio project', hint: '.flp or .zip', run: () => this.choose() }, ...(told ? [{ label: 'What came over from FL Studio', run: () => this.table(told) }] : []), ...rest]; };
  }
  told() { try { return JSON.parse(localStorage.getItem(KEY))?.[this.app.state.week] || null; } catch { return null; } }
  keep(report) { try { const all = JSON.parse(localStorage.getItem(KEY)) || {}; const l = Object.entries({ ...all, [this.app.state.week]: report }).slice(-20); localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(l))); } catch { /* the table is shown once, then */ } }
  choose() { const f = Object.assign(document.createElement('input'), { type: 'file', accept: '.flp,.fsc,.zip', hidden: true }); document.body.append(f); f.oncancel = () => f.remove(); f.onchange = () => { const [file] = f.files; f.remove(); if (file) this.open(file); }; f.click(); }

  async open(file, where) {
    const { app } = this; if (this.busy) return app.say('One moment: the project before this one is still being read'); this.busy = true; app.say(`Reading "${file.name}"`, null, 0);
    try {
      if (file.size > LARGE) throw plain(`"${file.name}" is larger than 300 MB`); const buffer = await file.arrayBuffer(), [{ readFlp }, { songOf, scoreOf }] = await Promise.all([bring('flp/read.js'), bring('flp/song.js')]); let bytes = buffer, name = file.name, beside = [];
      if (isZip(file)) { const { unzip } = await bring('flp/unzip.js'), all = unzip(buffer), project = all.filter(f => /\.flp$/i.test(f.name)).sort((a, b) => /backup|autosave|overwritten/i.test(a.name) - /backup|autosave|overwritten/i.test(b.name) || b.size - a.size)[0]; beside = all.filter(f => isSound({ name: f.name, type: '' })); if (!project) return beside.length && this.files ? await this.loose(beside, where) : app.say(`There is no FL Studio project in "${file.name}"`, null, 9000); bytes = await project.bytes(); name = project.name.split('/').pop(); }
      const flp = readFlp(bytes); if (flp.cut && !flp.patterns.some(q => q.notes.length)) throw plain(`"${name}" is damaged: it breaks off before its first notes. ${WAY_OUT}`); await app.sounds.ready; if (flp.score || /\.fsc$/i.test(name)) return this.score(scoreOf(flp), name); return await this.song(flp, name.replace(/\.\w+$/, ''), beside, songOf);
    } catch (e) { const known = e.plain || e.constructor.name === 'NoProject' || /^This (ZIP|FL)/.test(e.message); if (!known) console.error(e); app.say(known ? e.message : `"${file.name}" could not be opened. Not every version of FL Studio has been tried here. ${WAY_OUT}`, null, 15000); return null; } finally { this.busy = false; }
  }
  async loose(list, where) { const files = []; for (const f of list.slice(0, 40)) files.push(new File([await f.bytes()], f.name.split('/').pop())); return this.files(files, where); }

  /** a file of the project: out of its ZIP, or by its path in the person's sample folder. -> {file(), sound?} or null */
  source(path, beside) {
    const { folders } = this.app.sounds, f = path && beside.get(base(path)); if (f) return { file: async () => new File([await f.bytes()], f.name.split('/').pop()) }; const sound = path && folders?.find(path); return sound ? { sound, file: () => folders.file(sound) } : null;
  }
  async mine(path, from) { const { sounds } = this.app; if (from.sound) return sounds.folders.own(from.sound); const { added, failed } = await sounds.add([await from.file()], { name: path.replace(/\\/g, '/') }); if (!added[0]) throw plain(failed[0]?.why || 'it could not be read'); return added[0]; }
  async song(flp, title, list, songOf) {
    const { app } = this, beside = new Map(list.map(f => [base(f.name), f])), own = new Map(), used = new Set(flp.patterns.flatMap(q => q.notes.map(n => n.channel))), wanted = flp.channels.filter(c => used.has(c.id) && this.source(c.sample, beside)), made_ = new Map(); let closed = false;
    for (const [i, c] of wanted.entries()) { app.say(`Reading its samples, ${i + 1} of ${wanted.length}`, null, 0); try { if (!made_.has(c.sample)) made_.set(c.sample, await this.mine(c.sample, this.source(c.sample, beside))); own.set(c.id, made_.get(c.sample)); } catch (e) { closed ||= Boolean(e.closed); console.warn(c.sample, e); } }
    const week = await this.fresh(), made = songOf(flp, { find: (text, how) => app.sounds.find(text, { ...how, limit: 1 }), put: app.sounds.put, own, week, title: app.songs.free((flp.title || title).slice(0, 60)) }); let p = made.project; const rows = [...made.rows], places = a => a.at.length === 1 ? 'one place' : `${a.at.length} places`;
    for (const a of made.audio) { const from = this.source(a.path, beside), miss = text => rows.push({ state: 'missing', name: a.name, text, audio: a }); if (!from) { miss(`${a.file || 'A recording'}, ${places(a)} in the playlist`); continue; } app.say(`Reading "${a.name}"`, null, 0); try { p = placed(p, await take(await from.file()), a); rows.push({ state: 'same', name: a.name, text: `${a.file}, ${places(a)}` }); } catch (e) { miss(e.plain ? e.message : `${a.file} could not be read`); } }
    M.checked(M.pack(p)); await app.songs.start(p); app.whole({ quiet: true }); const report = { title: p.title, version: flp.version, rows, ...(list.length ? { zip: true } : {}) }; this.keep(report); app.say(closed ? 'The browser has to be shown your sample folder again: the table has a button for it' : `"${p.title}" is open: ${sized(app.project)}`, null, closed ? 9000 : 4000); this.table(report); return p;
  }
  /** samples that were not there when the project was opened, looked for in the person's folder */
  async search() {
    const { app } = this, { folders } = app.sounds, { week } = app.state, told = this.told(); if (!told) return; if (!folders.size || folders.closed.length) { if (await folders.choose() === null) return; } for (let i = 0; i < 1200 && folders.listing; i++) await new Promise(r => setTimeout(r, 250));
    let found = 0; for (const r of told.rows) { if (app.state.week !== week) return; const path = r.sample || r.audio?.path, from = path && this.source(path, new Map()); if (!from) continue; app.say(`Reading "${r.name}"`, null, 0); try {
      if (r.audio) { const s = await take(await from.file()); if (app.state.week !== week || !app.edit(`add "${r.name}"`, p => placed(p, s, r.audio))) return; delete r.audio; } else { const s = await this.mine(path, from), t = app.index.tracks.get(r.track); if (!t || app.state.week !== week) continue; if (!app.edit(`${r.name}: its own sample`, p => app.sounds.put(p, r.track, s.id, r.row === undefined ? {} : { row: r.row })[0])) return; delete r.sample; } r.state = 'same'; r.text = 'Plays with its own sample'; found++; } catch (e) { console.warn(path, e); } }
    this.keep(told); app.say(found ? `${found} of its own ${found === 1 ? 'sample' : 'samples'} found` : 'None of its samples are in this folder. FL Studio\'s own sounds are in the folder of FL Studio itself', null, 9000); this.table(told);
  }
  async fresh() { const { newId } = await bring('rack/songs.js'); return newId(); }

  score(s, name) {
    const { app } = this, q = app.index?.pats.get(app.state.pattern), t = q && app.index.tracks.get(q.track); if (!s?.notes.length) return app.say(`There are no notes in "${name}"`, null, 9000); if (!t || t.kind !== 'notes') return app.say('A score has notes for one instrument: choose a block of that instrument first', null, 9000);
    const bar = app.project.bar, at = Math.floor((app.spot ?? 0) / bar + 1e-6) * bar, shift = t.tr || 0, len = Math.ceil(Math.max(...s.notes.map(n => n.t + Math.min(n.l, 0.1))) / bar - 1e-3) * bar; let clip; if (!app.edit(`add "${name}"`, p => { let r, id; [r, id] = M.addPattern(p, t.id, Math.max(len, bar), name.replace(/\.\w+$/, '').slice(0, 60)); r = M.setNotes(r, id, s.notes.map(n => ({ ...n, n: n.n - shift }))); [r, clip] = M.addClip(r, id, at); return r; })) return null;
    app.select([clip], clip); app.say(`${s.notes.length} notes for ${t.name}`, { label: 'Undo', now: true, run: () => app.undo() }, 9000); return clip;
  }

  table(report) {
    const { app } = this, box = el('div', 'flp-table'); box.append(el('p', '', `From FL Studio${report.version ? ` ${report.version.split('.').slice(0, 2).join('.')}` : ''}. Plugins cannot play here: each channel has the nearest sound there is. Every line with a button can be changed with one press.`)); const strange = untried(report.version), few = !report.rows.some(r => r.channel !== undefined || r.audio) || report.rows.some(r => r.name === 'Not understood'); if (strange || few) box.append(el('p', 'flp-untried', `${strange ? `No project of ${strange} has been tried here yet, so something may be missing.` : 'Little was found in this project.'} ${WAY_OUT}.`)); if (report.zip) box.append(el('p', 'flp-untried', 'Projects out of a ZIP file have only been tried with made-up ones. If a sample is missing, unpack the ZIP and choose the folder.'));
    if (app.sounds.folders && report.rows.some(r => r.sample || r.audio?.path)) { const b = el('button', 'flp-find', 'Look for its samples in my sample folder'); b.onclick = () => { d.close(); this.search().catch(e => { console.error(e); app.say('The folder could not be read', null, 9000); }); }; box.append(b); }
    for (const [state, title] of GROUPS) { const l = report.rows.filter(r => r.state === state); if (!l.length) continue; box.append(el('h3', state, title)); const list = el('ul'); for (const r of l) { const li = el('li'), text = el('div'), act = this.act(r); text.append(el('b', '', r.name), el('span', '', r.text)); li.append(text); if (act) { const b = el('button', '', act.label); b.onclick = () => { d.close(); act.run(); }; li.append(b); } list.append(li); } box.append(list); }
    const d = dialog('What came over', box, [{ label: 'Go to the song', main: true }]); return d;
  }
  act(r) {
    const { app } = this, t = r.track && app.index.tracks.get(r.track); if (t && r.channel !== undefined && t.kind !== 'audio') return { label: 'Another sound', run: () => { app.shell.go('rack'); app.rack.swap({ track: r.track, row: r.row ?? null, name: r.name, kind: r.row === undefined ? 'notes' : 'drum' }); } };
    if (r.loops) return { label: 'Put it into the song', run: () => this.play(r) }; if (r.state === 'fx') { const id = r.track === 'mix' ? null : r.track; return id === undefined ? null : { label: 'Open its channel', run: () => { app.shell.go('mixer'); app.views.mixer?.choose(id && app.index.tracks.has(id) ? id : MIX, true); } }; }
    if (r.audio) return { label: 'Choose the file', run: () => this.find(r) }; if (r.muted) return { label: 'Turn them on', run: () => { if (app.edit('unmute blocks', p => ({ ...p, clips: p.clips.map(({ mute, ...c }) => c) }))) app.say('All blocks play now', { label: 'Undo', now: true, run: () => app.undo() }); } }; if (r.name === 'Volume and balance' || r.name === 'Automation') return { label: 'Open the mixer', run: () => app.shell.go('mixer') }; return null;
  }
  /** a pattern that was not in the playlist: at the end, as a part with its name */
  async play(r) {
    const { app } = this, { newSection } = await bring('rack/steps.js'), ids = r.loops.filter(id => app.index.pats.has(id)); if (!ids.length) return app.say(`"${r.name}" is no longer among the loops`); let at = 0;
    if (!app.edit(`add ${r.name}`, p => { at = p.length; let q = newSection(p, p.sections.length - 1, Math.max(...ids.map(id => M.index(p).pats.get(id).len)), r.name.slice(0, 60)); for (const id of ids) [q] = M.addClip(q, id, at); return q; })) return;
    app.do.song.once(); app.set({ panel: 'song' }); app.do.song.to(at); requestAnimationFrame(() => app.views.song.show?.(app.project.clips.filter(c => c.t >= at - 1e-3).map(c => c.id))); app.say(`"${r.name}" stands at the end now, from bar ${Math.round(at / app.project.bar) + 1}`, { label: 'Undo', now: true, run: () => app.undo() }, 9000);
  }
  find(r) { const { app } = this, f = Object.assign(document.createElement('input'), { type: 'file', accept: 'audio/*,.wav,.mp3,.flac,.m4a,.ogg', hidden: true }); document.body.append(f); f.oncancel = () => f.remove(); f.onchange = async () => { const [file] = f.files, { week } = app.state; f.remove(); if (!file) return; try { const s = await take(file); if (app.state.week !== week) return; if (app.edit(`add "${r.name}"`, p => placed(p, s, r.audio))) { const told = this.told(); if (told) { const i = told.rows.findIndex(x => x.audio?.channel === r.audio.channel); if (i >= 0) { told.rows[i] = { state: 'same', name: r.name, text: file.name }; this.keep(told); } } app.say(`"${r.name}" is at its ${r.audio.at.length === 1 ? 'place' : 'places'}`); } } catch (e) { app.say(e.plain ? e.message : 'This file could not be read', null, 9000); } }; f.click(); }
}
/** a recording at all places where the playlist had it */
function placed(p, s, a) {
  const beats = s.dur * p.bpm / 60, spots = a.at.filter(x => x.from < beats - 0.05); if (!spots.length) return p; const more = x => ({ len: M.round(Math.min(x.len, beats - x.from)), ...(x.from ? { off: M.round(x.from) } : {}), ...(x.mute ? { mute: true } : {}) }); let id, clip, q; [q, id, clip] = M.addAudio(p, { src: s.src, dur: s.dur, channels: s.channels, name: a.name.slice(0, 60), t: spots[0].t, role: roleOf(a.name), amp: levelled(s.wave.loud) * (s.gain || 1), more: more(spots[0]) }); const loop = q.clips.find(c => c.id === clip).p; for (const x of spots.slice(1)) [q] = M.addClip(q, loop, x.t, more(x)); return q;
}
export function install(app) { app.flp = new Projects(app); app.shell?.helps.set('FL Studio projects', 'Drop an .flp file anywhere, or choose "Open an FL Studio project" in the song menu: its notes, patterns, playlist, names and tempo become a song of your own. A project zipped with its samples brings them along. Plugins cannot play here: each gets the nearest sound, and a table says what came over. A score file (.fsc) gives its notes to the open instrument.'); }
