// Claude in the panel: the person says what they want of the song, Claude reads it, changes it, answers. The thinking parts are in digest.js, prompt.js, turn.js and check.js (pure); this is the panel.
import { ask, claude } from '../ask.js';
import { announce, hush, icon } from '../ui.js';
import { changes } from '../model.js';
import { aim } from './digest.js';
import { parted, situation, standing, turnsOf } from './prompt.js';
import { Turn } from './turn.js';
import { STOPS } from '../engine.js';

const MIC = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11h2a4 4 0 0 0 8 0h2a6 6 0 0 1-5 5.900V20h3v2H8v-2h3v-3.100A6 6 0 0 1 6 11z"/></svg>';
const KEEP = 40, el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const button = (text, run, cls = '') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = run; return b; };
/** without the songs in it */
const slim = ({ before, after, all, ...c }) => ({ ...c, ...(all ? { all: all.map(({ project, ...v }) => v) } : {}) });
const store = { key: w => `52songs-studio/chat/w${w}`, get(w) { try { const l = JSON.parse(localStorage.getItem(this.key(w))); return Array.isArray(l) ? l.filter(m => m && typeof m.text === 'string' && (m.who === 'you' || m.who === 'claude')) : []; } catch { return []; } }, set(w, l) { try { if (l.length) localStorage.setItem(this.key(w), JSON.stringify(l.slice(-KEEP).map(({ live, node, ...m }) => m.change ? { ...m, change: slim(m.change) } : m))); else localStorage.removeItem(this.key(w)); } catch { /* it stays until the page is closed */ } } };
class Chat {
  constructor(app, can) { this.app = app; this.can = can; this.log = []; this.week = null; this.about = null; this.seen = ''; this.busy = null; app.on(what => this.told(what)); app.model.on(c => { if (c.kind === 'load') this.turnTo(); }); this.turnTo(); }
  // ---------------------------------------------------------------- which song, which place
  turnTo() { const w = this.app.state.week ?? this.app.model.project?.week ?? null; if (w === this.week) return; if (this.busy) { this.busy.ctl.abort(); this.busy = null; this.working(false); } this.week = w; this.log = w ? store.get(w) : []; for (const m of this.log) if (m.change) m.change.lost = true; this.about = null; this.draw(); }
  keep() { this.log = this.log.slice(-KEEP); if (this.week) store.set(this.week, this.log); }
  mark() { const s = this.app.state; return `${[...s.sel].join()}|${[...s.notes].join()}|${s.pattern}|${s.loop?.join()}`; }
  told(what) {
    if (what.has('week')) this.turnTo(); if (what.has('sel') || what.has('notes') || what.has('loop')) { const m = this.mark(); if (m !== this.seen) { this.seen = m; this.about = null; } }
    if (what.has('project') || what.has('side')) { for (const m of this.log) if (m.change?.after) this.fate(m); this.refresh(); } this.chip();
  }
  aim() {
    const { app } = this, s = app.state, p = app.project; if (!p) return null; let { about } = this; if (about?.name !== undefined) { const i = p.sections.findIndex(x => x.name === about.name && (x.k || 0) === about.k); about = i < 0 ? null : { section: i }; }
    return aim(p, { about, notes: [...s.notes], pattern: s.pattern, clip: s.clip, sel: [...s.sel], loop: s.loop, spot: s.mode === 'loop' ? app.spot : app.player.position });
  }
  /** from a menu: {section: number} | {track: id} | null (what is selected) */
  point(about) { const s = about?.section === undefined ? null : this.app.project.sections[about.section]; this.app.shell.show('chat'); this.seen = this.mark(); this.about = s ? { name: s.name, k: s.k || 0 } : about; this.chip(); this.draw(); this.field?.focus(); }
  // ---------------------------------------------------------------- the panel
  open(host) {
    this.host = host; this.list = el('div', 'talk'); this.list.role = 'log'; this.list.setAttribute('aria-live', 'off'); this.list.setAttribute('aria-label', 'Conversation with Claude'); this.list.tabIndex = 0;
    const form = el('form', 'say'); this.what = el('div', 'this'); this.name = el('span'); this.what.append(this.name, this.not = button('', () => { this.about = { song: true }; this.chip(); this.draw(); this.field.focus(); }, 'ic')); this.not.innerHTML = icon('close'); this.not.title = 'Ask about the whole song instead'; this.not.setAttribute('aria-label', this.not.title);
    this.field = el('textarea'); this.field.rows = 2; this.field.maxLength = 4000; this.field.placeholder = 'What should be different?'; this.field.setAttribute('aria-label', 'What do you want to say to Claude about the song?');
    this.go = button('Send', null, 'main'); this.go.type = 'submit'; this.halt = button('Stop', () => this.stop()); this.halt.hidden = true; const row = el('div', 'row'); this.clearer = button('New conversation', () => { this.log = []; this.keep(); this.draw(); this.field.focus(); }, 'plain'); this.mic = button('', () => this.speak(), 'ic'); this.mic.innerHTML = MIC; this.mic.title = 'Speak instead of typing'; this.mic.setAttribute('aria-label', this.mic.title); this.mic.setAttribute('aria-pressed', 'false'); this.mic.hidden = !this.ear; this.heard = el('p', 'heard dim'); this.heard.hidden = true;
    row.append(this.clearer, el('span', 'gap'), this.mic, this.halt, this.go);
    form.append(this.what, this.field, this.heard, row); form.onsubmit = e => { e.preventDefault(); this.typed = this.field.value; this.send(this.typed); }; const coarse = matchMedia('(pointer: coarse)');
    this.field.oninput = () => this.grow(); this.field.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !coarse.matches) { e.preventDefault(); form.requestSubmit(); } };
    host.append(this.list, form); this.draw(); return { shown: () => { this.chip(); this.tick = setInterval(() => { if (this.app.player.playing) this.chip(); }, 500); this.down(); }, hidden: () => clearInterval(this.tick) };
  }
  // ---------------------------------------------------------------- speaking
  listenWith(d) {
    this.ear = d; if (this.mic) this.mic.hidden = false; d.onPartial(({ text }) => { if (this.heard) { this.heard.textContent = text; this.heard.hidden = !text; } });
    d.onFinal(({ text }) => { const f = this.field; if (!f) return; f.value = (f.value + (f.value && !/\s$/.test(f.value) && !/^\s/.test(text) ? ' ' : '') + text).replace(/^\s+/, ''); this.grow(); });
    d.onState(({ state, reason }) => { if (!this.mic) return; const on = state !== 'idle'; this.mic.setAttribute('aria-pressed', String(on)); this.mic.title = on ? 'Stop listening' : 'Speak instead of typing'; this.mic.setAttribute('aria-label', this.mic.title); if (!on) { this.heard.hidden = true; if (reason === 'unavailable' || reason === 'not_granted') this.mic.hidden = true; } });
  }
  /** straight from the click: nothing may be awaited before start() */
  speak() { const d = this.ear; if (d.active()) { d.stop().catch(() => {}); return; } if (this.app.player.playing) this.app.player.stop(); d.start().catch(e => { if (e?.code === 'stopped' || e?.code === 'dismissed') return; if (e?.code === 'not_granted' || e?.code === 'unavailable') this.mic.hidden = true; this.app.say(e?.code === 'not_granted' ? 'This page may not use the microphone. Typing works as before.' : 'Listening does not work right now. Typing works as before.'); }); this.field.focus(); }
  grow() { const f = this.field; f.style.height = 'auto'; f.style.height = `${Math.min(f.scrollHeight + 2, 160)}px`; }
  chip() { if (!this.host) return; const a = this.aim(); this.what.hidden = !a; if (!a) return; const t = a.kind === 'here' || a.kind === 'song' ? a.label : `About: ${a.label}`; if (this.name.textContent !== t) this.name.textContent = t; this.not.hidden = a.kind === 'song'; }
  down() { if (this.list) this.list.scrollTop = this.list.scrollHeight; }
  near() { const l = this.list; return l.scrollHeight - l.scrollTop - l.clientHeight < 80; }
  draw() {
    if (!this.host) return; this.list.replaceChildren(); for (const m of this.log) this.list.append(this.bubble(m)); if (!this.log.length) { const hi = el('div', 'hello'); hi.append(el('p', '', 'Say what you want to change, or ask why something is not working. Claude reads the notes and the mixer. It cannot listen, but it can measure. You hear every change and can take it back.'), el('p', 'dim', 'Every question counts towards your Claude usage.')); this.list.append(hi); }
    this.offers(); this.clearer.hidden = !this.log.length; this.down();
  }
  /** things to say with one tap: what Claude suggested, or a start that fits this song */
  offers() {
    this.list.querySelector('.offers')?.remove(); if (this.busy || !this.app.project) return; const last = this.log.at(-1), l = last ? last.next || [] : this.starts(); if (!l.length) return;
    const box = el('div', 'offers'); box.append(...l.map(t => button(t, () => this.send(t)))); this.list.append(box);
  }
  starts() {
    const p = this.app.project, a = this.aim(), f = this.app.brain?.facts, name = n => n.replace(/ \(.*\)$/, ''); if (!p.tracks.length) return ['Start with a slow, dark beat', 'Write four sad chords'];
    if (a.kind === 'track') { const t = p.tracks.find(x => x.id === a.tracks[0]).name; return [`What does ${t} do for the song?`, `Make ${t} more interesting`]; } if (a.kind === 'notes' || a.kind === 'blocks') return ['Why is this not working?', 'Make this more interesting', 'Make this simpler'];
    const s = a.kind === 'song' ? null : p.sections.find(x => x.t <= a.spans[0][0] + 1e-3 && x.t + x.len > a.spans[0][0] + 1e-3); if (s) { const n = name(s.name); return [`What could be better in ${n}?`, `I don't like ${n}. Change it`, `Make ${n} less busy`]; }
    const hook = f?.sections.find(x => x.kind === 'hook' && x.i), verses = f?.sections.filter(x => x.kind === 'verse') || []; return ['What is the weakest part of this song?', hook && `Add a drum fill before ${name(hook.name)}`, verses[1] && `Make ${name(verses[1].name)} different from ${name(verses[0].name)}`].filter(Boolean);
  }
  bubble(m) {
    const box = el('div', `msg ${m.who}`); m.node = box; if (m.about) box.append(el('small', '', m.about)); const t = el('p', 'text', m.text); t.hidden = !m.text; box.append(t); if (m.live) { box.append(el('p', 'doing', m.live)); return box; }
    if (m.trouble) box.append(el('p', 'trouble', m.trouble)); if (m.change) box.append(this.card(m)); return box;
  }
  card(m) {
    const c = m.change, box = el('div', 'change'), many = c.lines.length > 5; box.classList.toggle('out', c.fate === 'out'); box.append(el('b', '', c.title)); const ul = el('ul'); for (const l of many ? c.lines.slice(0, 4) : c.lines) ul.append(el('li', '', l)); if (many) ul.append(el('li', '', `and ${c.lines.length - 4} more`)); box.append(ul);
    const now = this.app.model.project, whole = c.all && !c.lost && (now === c.before || c.all.some(v => v.project === now)); if (whole) { const two = el('div', 'row two'); two.role = 'group'; two.setAttribute('aria-label', 'Which version is in the song'); c.all.forEach((v, i) => { const b = button(`${i + 1}: ${v.title}`, () => this.pick(m, i)); b.setAttribute('aria-pressed', String(now === v.project)); two.append(b); }); box.insertBefore(two, ul); }
    const row = el('div', 'row'); if (c.from !== undefined && !this.app.readOnly) row.append(button('Hear it', () => { this.app.do.song.to(Math.min(c.from, Math.max(this.app.length - this.app.project.bar, 0)), true); }));
    if (!c.lost) { if (now === c.after) row.append(button('Take back', () => { if (this.app.model.project === c.after) this.app.undo(); })); else if (now === c.before) row.append(button('Put back', () => { if (this.app.model.project === c.before) this.app.edit(c.title, () => c.after); })); }
    if (c.fate === 'out') row.append(el('span', 'dim', 'Taken back')); if (row.children.length) box.append(row); return box;
  }
  /** the other version instead: still one step for Undo */
  pick(m, i) { const { app } = this, c = m.change, v = c.all[i], now = app.model.project; if (now === v.project || app.readOnly) return; if (now !== c.before) { if (!c.all.some(x => x.project === now)) return; app.undo(); if (app.model.project !== c.before) return; } Object.assign(c, { title: v.title, lines: v.lines, from: v.from, after: v.project }); app.edit(v.title, () => v.project, { quiet: true }); hush(); this.keep(); announce(`Now in the song: ${v.title}`); }
  /** is the change still in the song? */
  fate(m) { const c = m.change, now = this.app.model.project, was = c.fate, v = c.all?.find(x => x.project === now); if (v && now !== c.after) Object.assign(c, { title: v.title, lines: v.lines, from: v.from, after: now }); if (now === c.before) c.fate = 'out'; else if (now === c.after) c.fate = 'in'; if (c.fate !== was) this.keep(); }
  refresh() { if (this.host) for (const m of this.log) if (m.change && m.node?.isConnected) { const old = m.node, keep = this.list.scrollTop; old.replaceWith(this.bubble(m)); this.list.scrollTop = keep; } }
  say(m, live) { m.live = live; const n = m.node?.querySelector('.doing'); if (n) n.textContent = live; }
  // ---------------------------------------------------------------- asking
  stop() { this.busy?.ctl.abort(); }
  /** what the person did by hand since the last change (what became of the change itself: turnsOf) */
  since() { const m = this.log.findLast(x => x.change); if (!m?.change.after) return []; const { app } = this, c = m.change, now = app.model.project; if (now === c.before || now === c.after) return []; const l = changes(c.after, now); return l.length > 20 ? [] : l.length ? [`the person changed by hand: ${l.slice(0, 6).join('; ')}`] : []; }
  async send(words) {
    if (this.ear?.active()) { await this.ear.stop().catch(() => {}); if (words === this.typed) words = this.field.value; }
    words = String(words).trim(); const { app } = this; if (!words || this.busy || !app.project || this.dead) return; const p = app.project, a = this.aim(), week = this.week, locked = app.readOnly, ctl = new AbortController(), about = ['here', 'song'].includes(a.kind) ? '' : a.label;
    const { text } = situation(p, { words, aim: a, brain: app.brain, since: this.since(), locked: locked ? 'The person looks at the original version, which cannot be changed. For changes they have to switch to "My version" at the top.' : this.can.limits.tools ? '' : 'Here you cannot change the song, only talk about it. Say so if they want a change.' });
    const turns = [{ role: 'user', content: standing() }, ...turnsOf(this.log), { role: 'user', content: text }], mine = { who: 'you', text: words, at: Date.now(), ...(about ? { about } : {}) }, m = { who: 'claude', text: '', at: Date.now(), live: 'Thinking…' };
    let all = '', cut = 0; const turn = new Turn(p, { locked, render: STOPS ? (...a) => import('../render.js').then(m => m.renderParts(...a)) : null, sounds: app.sounds?.find, note: app.brain?.note ? s => s : null, on: (what, d = {}) => { cut = all.length; m.text = ''; const t = m.node?.querySelector('.text'); if (t) { t.textContent = ''; t.hidden = true; } this.say(m, what === 'look' ? `Reading ${d.tracks.length ? d.tracks.slice(0, 3).join(', ') : 'the notes'}, ${d.where}…` : what === 'change' ? `Working on it: ${d.title}…` : what === 'listen' ? `Measuring ${d.where}…` : what === 'sounds' ? `Looking for a sound: ${d.text}…` : 'Writing that down…'); } });
    const slow = setTimeout(() => { if (m.live === 'Thinking…') this.say(m, 'Still thinking. This can take a minute.'); }, 20000), busy = this.busy = { ctl, m };
    this.log.push(mine, m); this.field.value = ''; this.grow(); this.draw(); this.working(true); announce('Asked. Claude is thinking.');
    const show = s => { all = s; const was = this.near(); m.text = parted(s.slice(cut)).text; const t = m.node?.querySelector('.text'); if (t) { t.textContent = m.text; t.hidden = !m.text; } if (m.text) this.say(m, 'Writing…'); if (was) this.down(); };
    let failed = null; try { const r = await ask(turns, { tools: turn.tools(), signal: ctl.signal, onText: s => { if (!ctl.signal.aborted) show(s); } }); const end = parted(r.text.slice(cut) || r.text); m.text = end.text; m.next = end.next; if (r.cut) m.trouble = 'The answer was cut short.'; } catch (e) { failed = e; }
    clearTimeout(slow); delete m.live; const here = this.busy === busy, same = this.week === week;
    if (failed) { if (failed.stopped) { m.stopped = true; m.trouble = 'Stopped. Nothing was changed.'; m.text = ''; } else { console.warn('chat:', failed.code, failed.detail); m.trouble = failed.message || 'Claude did not answer properly. Try it again.'; if (failed.text) m.text = parted(failed.text.slice(cut)).text; else m.text = ''; if (failed.gone) this.dead = true; } }
    if (same && !failed?.stopped) this.take(m, turn, p); if (here) { this.busy = null; this.working(false); } if (!same) { const l = store.get(week); store.set(week, [...l, mine, { ...m, trouble: 'Stopped, because another song was opened.' }]); return; }
    if (failed && !m.change && !this.field.value) { this.field.value = words; this.grow(); } this.keep(); this.draw(); announce([m.text, m.trouble, m.change && `Changed: ${m.change.title}`].filter(Boolean).join(' '));
  }
  /** what Claude made goes into the song, as one step that can be heard before and after */
  take(m, turn, asked) {
    const { app } = this; for (const s of turn.kept || []) app.brain?.note?.(s, { by: 'claude', kind: 'wish' }); if (!turn.versions.size) return; const noted = app.model.project, l = turn.settle(turn.kept?.length && noted.tracks === asked.tracks && noted.clips === asked.clips ? asked : app.project);
    if (!l) { m.trouble = 'The song was changed in the meantime, so this change was left out. Ask again if you still want it.'; return; } if (!l.length) return; const [v] = l, before = app.model.project, brain = before.brain, versions = l.map(x => ({ title: x.title, project: brain === x.project.brain ? x.project : { ...x.project, brain } }));
    const take = app.takes?.propose({ tool: 'chat', title: v.title, versions }); if (!take) { m.trouble = 'The change could not be put into the song.'; return; } const after = app.model.project; m.change = { title: v.title, lines: v.lines, from: v.spans[0]?.from, before, after, fate: 'in', ...(l.length > 1 ? { all: l.map((x, i) => ({ title: x.title, lines: x.lines, from: x.spans[0]?.from, project: i ? versions[i].project : after })) } : {}) }; if (app.state.tool === 'chat') hush();   // the card says it, and the message would lie over the field
  }
  working(on) { if (!this.host) return; this.halt.hidden = !on; this.go.hidden = on; this.host.classList.toggle('busy', on); if (this.dead) { this.field.disabled = this.go.disabled = true; } if (on && document.activeElement === document.body) this.halt.focus({ preventScroll: true }); }
}

export function install(app) {
  claude().then(can => {   // the answer can take a minute; the page goes on without waiting
    if (!can) return; const chat = app.chat = new Chat(app, can); globalThis.window.claude.use('dictation').then(d => { if (d) chat.listenWith(d); }).catch(() => {}); const item = (label, about) => ({ label, run: () => chat.point(about) }), ask_ = 'Ask Claude about this';
    app.shell.side({ id: 'chat', name: 'Claude', short: 'Claude', icon: 'chat', order: 10, help: 'Say what you want to change or ask why something is not working. What is selected counts as "this". You hear every change and can take it back. Every question counts towards your Claude usage.', open: host => chat.open(host) });
    app.adds.section.push(i => [item(ask_, { section: i })]); app.adds.block.push(() => app.state.sel.size ? [item(ask_, null)] : []); app.adds.notes.push(() => app.state.notes.size ? [item(ask_, null)] : []); app.adds.track.push(id => [item(ask_, { track: id })]);
  });
}
