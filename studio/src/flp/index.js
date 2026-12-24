import * as M from '../model.js';
import { dialog } from '../ui.js';
import { isSound, levelled, roleOf, take } from '../record/files.js';

const isFlp = f => /\.(flp|fsc)$/i.test(f.name || ''), isZip = f => /\.zip$/i.test(f.name || '') || /zip/.test(f.type || ''), LARGE = 300e6, KEY = '52songs-studio/flp';
const GROUPS = [['same', 'Came over'], ['other', 'Became something else'], ['missing', 'Is missing']], el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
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
      if (file.size > LARGE) throw plain(`"${file.name}" is larger than 300 MB`); const buffer = await file.arrayBuffer(), [{ readFlp }, { songOf, scoreOf }] = await Promise.all([import('./read.js'), import('./song.js')]); let bytes = buffer, name = file.name, beside = [];
      if (isZip(file)) { const { unzip } = await import('./unzip.js'), all = unzip(buffer), project = all.filter(f => /\.flp$/i.test(f.name)).sort((a, b) => /backup|autosave|overwritten/i.test(a.name) - /backup|autosave|overwritten/i.test(b.name) || b.size - a.size)[0]; beside = all.filter(f => isSound({ name: f.name, type: '' })); if (!project) return beside.length && this.files ? await this.loose(beside, where) : app.say(`There is no FL Studio project in "${file.name}"`, null, 9000); bytes = await project.bytes(); name = project.name.split('/').pop(); }
      const flp = readFlp(bytes); await app.sounds.ready; if (flp.score || /\.fsc$/i.test(name)) return this.score(scoreOf(flp), name); return await this.song(flp, name.replace(/\.\w+$/, ''), beside, songOf);
    } catch (e) { const known = e.plain || e.constructor.name === 'NoProject' || /^This (ZIP|FL)/.test(e.message); if (!known) console.error(e); app.say(known ? e.message : `"${file.name}" could not be read`, null, 9000); return null; } finally { this.busy = false; }
  }
  async loose(list, where) { const files = []; for (const f of list.slice(0, 40)) files.push(new File([await f.bytes()], f.name.split('/').pop())); return this.files(files, where); }

  async song(flp, title, beside, songOf) {
    const { app } = this, had = new Map(beside.map(f => [base(f.name), f])), file = async f => new File([await f.bytes()], f.name.split('/').pop()), own = new Map(), used = new Set(flp.patterns.flatMap(q => q.notes.map(n => n.channel))), wanted = [...new Set(flp.channels.filter(c => used.has(c.id) && c.sample && had.has(base(c.sample))).map(c => base(c.sample)))];
    if (wanted.length) { const { addFiles } = await import('../sounds/own.js'); for (const [i, n] of wanted.entries()) { app.say(`Reading its samples, ${i + 1} of ${wanted.length}`, null, 0); try { const { added } = await addFiles([await file(had.get(n))]); if (added[0]) own.set(n, added[0]); } catch (e) { console.warn(n, e); } } }
    const week = await this.fresh(), made = songOf(flp, { find: text => app.sounds.find(text, { limit: 1 }), put: app.sounds.put, own, week, title: app.songs.free((flp.title || title).slice(0, 60)) }); let p = made.project; const rows = [...made.rows];
    for (const a of made.audio) { const f = had.get(a.file.toLowerCase()); if (!f) { rows.push({ state: 'missing', name: a.name, text: `${a.file || 'A recording'}, ${a.at.length === 1 ? 'one place' : `${a.at.length} places`} in the playlist`, audio: a }); continue; } app.say(`Reading "${a.name}"`, null, 0); try { p = placed(p, await take(await file(f)), a); rows.push({ state: 'same', name: a.name, text: `${a.file}, ${a.at.length === 1 ? 'one place' : `${a.at.length} places`}` }); } catch (e) { rows.push({ state: 'missing', name: a.name, text: e.plain ? e.message : `${a.file} could not be read`, audio: a }); } }
    M.checked(M.pack(p)); await app.songs.start(p); const report = { title: p.title, version: flp.version, rows }; this.keep(report); app.say(`"${p.title}" is open`, null, 4000); this.table(report); return p;
  }
  async fresh() { const { newId } = await import('../rack/songs.js'); return newId(); }

  score(s, name) {
    const { app } = this, q = app.index?.pats.get(app.state.pattern), t = q && app.index.tracks.get(q.track); if (!s?.notes.length) return app.say(`There are no notes in "${name}"`, null, 9000); if (!t || t.kind !== 'notes') return app.say('A score has notes for one instrument: choose a block of that instrument first', null, 9000);
    const bar = app.project.bar, at = Math.floor((app.spot ?? 0) / bar + 1e-6) * bar, shift = t.tr || 0, len = Math.ceil(Math.max(...s.notes.map(n => n.t + Math.min(n.l, 0.1))) / bar - 1e-3) * bar; let clip; if (!app.edit(`add "${name}"`, p => { let r, id; [r, id] = M.addPattern(p, t.id, Math.max(len, bar), name.replace(/\.\w+$/, '').slice(0, 60)); r = M.setNotes(r, id, s.notes.map(n => ({ ...n, n: n.n - shift }))); [r, clip] = M.addClip(r, id, at); return r; })) return null;
    app.select([clip], clip); app.say(`${s.notes.length} notes for ${t.name}`, { label: 'Undo', now: true, run: () => app.undo() }, 9000); return clip;
  }

  table(report) {
    const { app } = this, box = el('div', 'flp-table'); box.append(el('p', '', `From FL Studio${report.version ? ` ${report.version.split('.').slice(0, 2).join('.')}` : ''}. Plugins cannot play here: each channel has the nearest sound there is. Every line with a button can be changed with one press.`));
    for (const [state, title] of GROUPS) { const l = report.rows.filter(r => r.state === state); if (!l.length) continue; box.append(el('h3', state, title)); const list = el('ul'); for (const r of l) { const li = el('li'), text = el('div'), act = this.act(r); text.append(el('b', '', r.name), el('span', '', r.text)); li.append(text); if (act) { const b = el('button', '', act.label); b.onclick = () => { d.close(); act.run(); }; li.append(b); } list.append(li); } box.append(list); }
    const d = dialog('What came over', box, [{ label: 'Go to the song', main: true }]); return d;
  }
  act(r) {
    const { app } = this, t = r.track && app.index.tracks.get(r.track); if (t && r.channel !== undefined && t.kind !== 'audio') return { label: 'Another sound', run: () => { app.shell.go('rack'); app.rack.swap({ track: r.track, row: r.row ?? null, name: r.name, kind: r.row === undefined ? 'notes' : 'drum' }); } };
    if (r.audio) return { label: 'Choose the file', run: () => this.find(r) }; if (r.name === 'Volume and balance' || r.name === 'Automation') return { label: 'Open the mixer', run: () => app.shell.go('mixer') }; return null;
  }
  find(r) { const { app } = this, f = Object.assign(document.createElement('input'), { type: 'file', accept: 'audio/*,.wav,.mp3,.flac,.m4a,.ogg', hidden: true }); document.body.append(f); f.oncancel = () => f.remove(); f.onchange = async () => { const [file] = f.files, { week } = app.state; f.remove(); if (!file) return; try { const s = await take(file); if (app.state.week !== week) return; if (app.edit(`add "${r.name}"`, p => placed(p, s, r.audio))) { const told = this.told(); if (told) { const i = told.rows.findIndex(x => x.audio?.channel === r.audio.channel); if (i >= 0) { told.rows[i] = { state: 'same', name: r.name, text: file.name }; this.keep(told); } } app.say(`"${r.name}" is at its ${r.audio.at.length === 1 ? 'place' : 'places'}`); } } catch (e) { app.say(e.plain ? e.message : 'This file could not be read', null, 9000); } }; f.click(); }
}
/** a recording at all places where the playlist had it */
function placed(p, s, a) {
  const beats = s.dur * p.bpm / 60, spots = a.at.filter(x => x.from < beats - 0.05); if (!spots.length) return p; const more = x => ({ len: M.round(Math.min(x.len, beats - x.from)), ...(x.from ? { off: M.round(x.from) } : {}), ...(x.mute ? { mute: true } : {}) }); let id, clip, q; [q, id, clip] = M.addAudio(p, { src: s.src, dur: s.dur, channels: s.channels, name: a.name.slice(0, 60), t: spots[0].t, role: roleOf(a.name), amp: levelled(s.wave.loud) * (s.gain || 1), more: more(spots[0]) }); const loop = q.clips.find(c => c.id === clip).p; for (const x of spots.slice(1)) [q] = M.addClip(q, loop, x.t, more(x)); return q;
}
export function install(app) { app.flp = new Projects(app); app.shell?.helps.set('FL Studio projects', 'Drop an .flp file anywhere, or choose "Open an FL Studio project" in the song menu: its notes, patterns, playlist, names and tempo become a song of your own. A project zipped with its samples brings them along. Plugins cannot play here: each gets the nearest sound, and a table says what came over. A score file (.fsc) gives its notes to the open instrument.'); }
