import { $, CMD, esc, icon, say, unmenu } from './ui.js';
import { learnt, numbers, plain, rank } from './names.js';
import { trade } from './trade.js';
import { whereIs } from './where.js';

const KEEP = '52songs-studio/found', SHOWN = 60;
let used = {}; try { used = JSON.parse(localStorage.getItem(KEEP)) || {}; } catch { /* storage can be blocked */ }
const WORDS = {   // more names for what is found by its id
  chat: 'ask ai help change wish', sounds: 'presets samples sampler library 808 synth browser vst plugin instrument one shot kit wavetable oscillator soundfont', jam: 'band play improvise', record: 'microphone audio vocals import wav daw', split: 'split splitter stems acapella vocals remix separate instrumental karaoke isolate', arrange: 'structure intro outro build song build up breakdown', tune: 'autotune slides stutter tape stop scratch', doctor: 'check the mix master clash loudness mastering phone laptop car earphone headphones speaker elsewhere', takes: 'before after changes ab a b compare diff undo history', brain: 'key chords habits facts guide',
  words: 'lyrics text syllables sing song write karaoke rhyme verse line captions', notes: 'piano roll editor melody', rack: 'step sequencer grid drums beat pads', mixer: 'eq reverb effects compressor fader',
};
const flat = (items, kind, more = {}) => { let title = ''; return items.filter(i => i && i !== '-').flatMap(i => { if (i.title) { title = i.title; return []; } const label = more.of ? `${more.of}: ${i.label[0].toLowerCase()}${(kind === 'Section' ? i.label.slice(1).replace(/ it( |$)/, '$1') : i.label.slice(1))}` : i.label; return i.off || (!i.run && !i.sub) ? [] : [{ kind, hint: i.hint, key: i.key, on: i.on, ...more, id: `${kind}:${more.of ? `${more.of}:` : ''}${i.label}`, label, run: i.run, sub: i.sub }]; }); };

/** everything that can be done now. Mostly the entries of the menus, so that it is never behind them; tools add theirs with app.adds.find: functions that return [{id, label, words?, kind?, key?, hint?, run}] */
export function entries(app) {
  const { shell, menus, state: s, do: act, index: x, project: p } = app, list = [], put = (kind, id, label, run, o = {}) => list.push({ kind, id: `${kind}:${id}`, label, run, ...o }); if (!p) return flat(menus.songs(), 'Song');
  put('Command', 'play', app.player.playing ? 'Pause' : 'Play', act.song.play, { key: 'Space', words: 'pause start', icon: app.player.playing ? 'pause' : 'play' }); put('Command', 'stop', 'Stop', act.song.stop, { icon: 'stop' }); put('Command', 'repeat', s.looping ? 'Repeat: off' : 'Repeat this part', act.song.repeat, { key: 'L', words: 'cycle over loop', icon: 'loop' }); put('Command', 'home', 'Playhead to the start', act.song.toStart, { key: 'Home', words: 'beginning rewind', icon: 'follow' });
  if (app.model.canUndo) put('Command', 'undo', 'Undo', () => app.undo(), { key: 'Ctrl Z', icon: 'undo' }); if (app.model.canRedo) put('Command', 'redo', 'Redo', () => app.redo(), { key: 'Ctrl Shift Z', icon: 'redo' });
  for (const t of shell.railed) put('Tool', t.id, t.name, () => shell.show(t.id), { icon: t.icon || t.id, words: WORDS[t.id] }); put('Panel', 'song', 'Song timeline', () => app.set({ panel: 'song' }), { icon: 'arrange', words: 'playlist arrangement' }); for (const d of shell.sorted(shell.desks)) put('Panel', d.id, d.name, () => { shell.go(d.id); app.views[d.id]?.scroll?.focus?.({ preventScroll: true }); }, { icon: d.id === 'notes' ? 'note' : d.icon || d.id, words: WORDS[d.id] });
  if (s.sel.size) list.push(...flat(app.blockMenu(false), 'Selected block', { near: true, icon: 'one' })); if (s.pattern && !app.readOnly) list.push(...flat(app.noteMenu(false), s.notes.size ? 'Selected notes' : 'Open loop', { near: s.panel === 'notes', icon: 'note' }));
  p.sections.forEach((c, i) => { put('Section', `go ${i}`, c.name, () => act.song.to(c.t), { icon: 'section', hint: `bar ${Math.floor(c.t / p.bar + 1e-6) + 1}`, words: c.hook ? 'hook drop' : '' }); put('Section', `loop ${i}`, `Repeat ${c.name}`, () => act.sections.loop(i), { icon: 'loop', words: 'hear only over' }); list.push(...flat(app.views.song.sectionMenu(i).slice(3), 'Section', { of: c.name, icon: 'section' })); });
  for (const t of p.tracks) { put('Instrument', t.id, t.name, () => { act.blocks.track(t.id); const c = x.lanes.get(t.id)?.[0]; if (c) { app.views.song.revealRow?.(app.views.song.rowOfClip(c.id)); } }, { color: t.color, words: `${t.role} select` }); if (!app.readOnly) { put('Instrument', `mute ${t.id}`, `${t.mute ? 'Unmute' : 'Mute'} ${t.name}`, () => act.tracks.mute(t.id), { icon: 'mute' }); put('Instrument', `solo ${t.id}`, `${t.solo ? 'Solo off:' : 'Solo'} ${t.name}`, () => act.tracks.solo(t.id), { icon: 'sound', words: 'only alone' }); } list.push(...flat(app.extra('track', t.id), 'Instrument', { of: t.name, icon: 'more' })); }
  list.push(...flat(app.views.song.newMenu().slice(0, app.readOnly ? 0 : undefined), 'New loop', { of: 'New loop', words: 'empty block pattern', icon: 'plus' })); list.push(...flat(menus.songs(), 'Song', { icon: 'note' })); list.push(...flat(menus.export(), 'Files', { icon: 'file' })); list.push(...flat(menus.more(), 'Setting', { icon: 'set' })); list.push(...flat(menus.grid(), 'Setting', { icon: 'set', words: 'snap' }));
  for (const [k, label, key] of [['draw', 'Pencil: draw notes', 'P'], ['lock', 'Keep moved notes in the key'], ['ghosts', 'Show the other instruments behind']]) put('Setting', k, label, () => app.set({ [k]: !s[k] }), { icon: 'set', on: Boolean(s[k]), key });
  list.push(...trade(app));
  for (const e of (app.adds.find || []).flatMap(fn => fn() || [])) list.push({ kind: 'Command', ...e });
  const seen = new Set(); return list.filter(e => { const k = `${e.label}|${e.kind === 'Section' || e.kind === 'Instrument' || e.kind === 'New loop' ? e.id : ''}`; return !seen.has(k) && seen.add(k); });
}

/** what was typed, taken as it stands: a bar, a tempo, a sound to look for, a wish for Claude */
function free(app, typed, found) {
  const { bar, tempo } = numbers(typed), p = app.project, out = [], words = typed.trim(), last = p && Math.ceil(app.length / p.bar); if (!p || !words) return out;
  const answer_ = whereIs(p, words); if (answer_) return answer_.places.length ? answer_.places.slice(0, 40).map(({ bars: [a, b], at }) => ({ id: '', kind: answer_.title, label: a === b ? `Bar ${a}` : `Bars ${a} to ${b}`, hint: p.sections.findLast(s => s.t <= at + 1e-3)?.name.replace(/ \(.*\)$/, ''), icon: 'section', first: true, run: () => { app.do.song.to(at); app.set({ panel: 'song' }); app.views.song?.reveal?.(at, at + (b - a + 1) * p.bar); } })) : [{ id: '', kind: 'In no bar', label: answer_.title, icon: 'section', first: true, run: () => {} }];
  const style = app.feed?.reads(words); if (style) out.push({ id: '', kind: 'Styles', label: style, icon: 'loop', first: true, run: () => app.say(app.feed.meant(words) || 'That did not work') });
  if (bar && bar <= last) out.push({ id: '', kind: 'Playhead', label: `Go to bar ${bar}`, icon: 'section', first: true, run: () => app.do.song.to((bar - 1) * p.bar) }); if (tempo && !app.readOnly) out.push({ id: '', kind: 'Setting', label: `Tempo: ${tempo} BPM`, icon: 'set', first: true, run: () => app.do.song.tempo(tempo) });
  const tone = /\b(808|riser|impact|sub|cowbell|organ|choir|brass|flute|guitar|cymbal|shaker|rim|kick|snare|hat|clap|pad|lead|pluck|bell|strings|piano|keys|bass|sounds?|darker|brighter|warm|soft|punchy)\b/i.test(words); if (plain(words).length > 2 && !out.length) { if (app.shell.tools.has('sounds') && (tone || found < 2)) out.push({ id: '', kind: 'Sound Finder', label: `Look for sounds: ${words}`, icon: 'sounds', first: !found && tone, run: () => { app.shell.show('sounds'); const f = $('.tool.sounds input[type=search]'); if (f) { f.value = words; f.dispatchEvent(new Event('input', { bubbles: true })); f.focus(); } } }); if (app.shell.tools.has('chat')) out.push({ id: '', kind: 'Claude', label: `Ask Claude: ${words}`, icon: 'chat', run: () => { app.shell.show('chat'); const f = $('.tool.chat textarea'); if (f) { f.value = words; f.dispatchEvent(new Event('input', { bubbles: true })); f.focus(); } } }); }
  return out;
}

let box = null;
export function find(app) {
  if (box?.open || $('#dialog').open) return; unmenu(); box ||= build(app); box.show_();
}
function build(app) {
  const d = document.createElement('dialog'); d.id = 'find-box'; d.setAttribute('aria-label', 'Find anything'); d.innerHTML = `<div class="ask">${icon('find')}<input type="text" id="find-field" role="combobox" aria-expanded="true" aria-controls="find-list" aria-autocomplete="list" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" placeholder="Mute drums, Chorus 2, 140 BPM, MP3"><button type="button" class="ic" aria-label="Close">${icon('close')}</button></div><div id="find-list" role="listbox" aria-label="Found"></div><div class="sr" aria-live="polite"></div>`; document.body.append(d);
  const field = $('input', d), list = $('#find-list', d); let all = [], now = [], at = 0, level = null;
  let due = 0; const tell = text => { clearTimeout(due); due = setTimeout(() => { $('.sr', d).textContent = text; }, 250); };   // the page's own live region is out of reach while a dialog is open
  const light = (i, scroll = true) => { at = Math.min(Math.max(i, 0), now.length - 1); [...list.children].forEach((b, k) => b.setAttribute('aria-selected', String(k === at))); const b = list.children[at]; if (b) { field.setAttribute('aria-activedescendant', b.id); if (scroll) b.scrollIntoView({ block: 'nearest' }); } else field.removeAttribute('aria-activedescendant'); };
  const draw = () => {
    const typed = field.value, best = rank(level ? level.items : all, typed, used).slice(0, SHOWN), more = level ? [] : free(app, typed, best.length); now = [...more.filter(e => e.first), ...best, ...more.filter(e => !e.first)];
    list.replaceChildren(...now.map((e, i) => { const b = document.createElement('div'); b.id = `find-${i}`; b.setAttribute('role', 'option'); b.innerHTML = `<i${e.color ? ` style="background:${esc(e.color)}"` : ''}>${e.color ? '' : icon(e.icon || 'play')}</i><span></span><small></small>${e.key ? `<kbd>${esc(e.key.replace('Ctrl', CMD))}</kbd>` : ''}`; if (e.color) b.firstChild.className = 'chip'; b.children[1].textContent = e.label + (e.sub ? '…' : ''); b.children[2].textContent = [e.on ? 'on' : '', e.hint && e.hint !== e.label ? e.hint : '', e.kind].filter(Boolean).join(' · '); b.onclick = () => take(i); b.onpointermove = ev => { if (ev.pointerType === 'mouse' && i !== at) light(i, false); }; return b; }));
    if (!now.length) { const none = document.createElement('p'); none.textContent = 'Nothing has this name. Try another word for it.'; list.append(none); } light(0); list.scrollTop = 0; if (typed) tell(now.length ? `${now[0].label}, ${now.length} found` : 'Nothing found');
  };
  const take = i => {
    const e = now[i]; if (!e) return; if (e.id) { used = learnt(used, e.id, level ? level.typed : field.value); try { localStorage.setItem(KEEP, JSON.stringify(used)); } catch { /* storage can be blocked */ } }
    if (e.sub) { level = { typed: field.value, items: flat(e.sub(), e.label) }; field.value = ''; field.placeholder = e.label; draw(); field.focus(); return; } d.close(); try { Promise.resolve(e.run()).catch(() => {}); } catch (err) { console.error(err); say('That did not work here'); }
  };
  field.oninput = draw; field.onkeydown = e => { const go = { ArrowDown: at + 1, ArrowUp: at - 1, PageDown: at + 7, PageUp: at - 7 }[e.key]; e.stopPropagation(); if (go !== undefined) { e.preventDefault(); light(go < 0 && at === 0 ? now.length - 1 : go >= now.length && at === now.length - 1 ? 0 : go); } else if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); take(at); } else if (e.key === 'Backspace' && !field.value && level) { e.preventDefault(); up(); } };
  const up = () => { field.value = level?.typed || ''; level = null; field.placeholder = 'Mute drums, Chorus 2, 140 BPM, MP3'; draw(); };
  $('button', d).onclick = () => d.close(); d.onclick = e => { if (e.target === d) d.close(); }; d.addEventListener('cancel', e => { if (level) { e.preventDefault(); up(); } });
  d.show_ = () => { level = null; field.value = ''; up(); all = entries(app); d.showModal(); draw(); field.focus(); }; return d;
}
