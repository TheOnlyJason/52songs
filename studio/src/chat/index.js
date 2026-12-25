import { AskError, ask, claude } from '../ask.js';
import { announce, hush, icon } from '../ui.js';
import { changes, prepare, same } from '../model.js';
import { aim, meant as sectionsMeant } from './digest.js';
import { fresher, parted, situation, standing, turnsOf, wantsOf } from './prompt.js';
import { Turn } from './turn.js';
import { STOPS } from '../engine.js';
import { atOnce, meantBy, onlySounds } from './atonce.js';
import { install as installSpot } from './spot.js';
import { mentions } from './mention.js';
import { length, worries } from './check.js';
import { register } from '../ops.js';
import { changesSong, hindered, isTheirs, labelOf, press, risky, safe, standsNow } from './press.js';
import { bring } from '../arrive.js';

const MIC = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11h2a4 4 0 0 0 8 0h2a6 6 0 0 1-5 5.900V20h3v2H8v-2h3v-3.100A6 6 0 0 1 6 11z"/></svg>';
// The viewer may show its window for permission seconds after Send, and the page is not told.
const FIRST = 'Asking Claude. If a window asks for access, Claude waits for your choice there.';
const KEEP = 40, el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const button = (text, run, cls = '') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = run; return b; };
const slim = ({ before, after, all, ...c }) => ({ ...c, ...(all ? { all: all.map(({ project, ...v }) => v) } : {}) });
const texts = l => Array.isArray(l) && l.every(x => typeof x === 'string');
const sound = m => { if (!m || typeof m.text !== 'string' || (m.who !== 'you' && m.who !== 'claude')) return null; const { next, change: c, wrote, ...rest } = m, all = Array.isArray(c?.all) && c.all.every(v => typeof v?.title === 'string'); if (c && !all) delete c.all; return { ...rest, ...(texts(next) ? { next } : {}), ...(Array.isArray(m.buttons) && m.buttons.every(b => typeof b?.name === 'string') ? {} : { buttons: undefined }), ...(Array.isArray(wrote) && wrote.every(w => typeof w?.text === 'string') ? { wrote } : {}), ...(typeof c?.title === 'string' && texts(c.lines) ? { change: { ...c, said: texts(c.said) ? c.said : undefined } } : {}) }; };
const store = {
  key: w => `52songs-studio/chat/w${w}`, read(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, write(k, v) { try { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); } catch { /* it stays until the page is closed */ } },
  get(w) { const l = this.read(this.key(w)); return Array.isArray(l) ? l.map(sound).filter(Boolean) : []; },
  set(w, l) { this.write(this.key(w), l.length ? l.slice(-KEEP).map(({ live, node, changed, ...m }) => m.change ? { ...m, change: slim(m.change) } : m) : null); },
  // Undo is empty after a reload, so taking back needs both songs.
  back(w, v) { const k = `${this.key(w)}/back`; if (v === undefined) return this.read(k); this.write(k, v); },
};
// doubtful() is for what a listener could take for a mistake; keys and syllables are for Claude to mend.
// "Yes." alone says too little for a first sentence, and a question that is folded away gets no answer
export const folded = text => { const m = /^([^]{24,}?[.?!])["'”)]*\s+(?=\S)([^]{30,})$/.exec(text || ''); return m && !/[?？]/.test(m[2]) ? [m[1], m[2]] : [text, '']; };
// measuring takes much memory for a moment; a phone closes a page over that
const small = () => matchMedia('(pointer: coarse) and (hover: none)').matches;
const doubtful = (a, b, moved) => worries(a, b, { moved, most: 12 }).filter(t => /\brubs\b|semitone apart|at once|hard to sing/.test(t)).slice(0, 2);
const DULL = /^(?:(?:this|it|that|the|my)\s+)?(?:.{0,24}?)\s*(?:is|are|sounds?|feels?|gets?)\s+(?:(?:a|bit|little|so|too|really|pretty|very|kinda|kind|of|just|somehow|still)\s+)*(?:boring|dull|bland|lame|monotonous|repetitive|tired|meh)[.! ]*$|^i (?:do not|don['’]?t) (?:really )?like (?:this|it|the .{3,20}|(?:verse|chorus|bridge|hook|intro|outro).{0,4})(?: (?:section|part|bit))?[.! ]*$/i;
const TOOK = '52songs-studio/chat/took', usually = () => { const l = store.read(TOOK); if (!Array.isArray(l) || l.length < 3 || !l.every(Number.isFinite)) return ''; const s = [...l].sort((a, b) => a - b)[l.length >> 1] / 1000; return s < 8 ? 'a few seconds' : `about ${s < 90 ? `${Math.round(s / 5) * 5} seconds` : `${Math.round(s / 60)} minutes`}`; };
const grid = p => p.sections.map(x => `${x.t}+${x.len}`).join();
class Chat {
  constructor(app, can) { this.weighs = Boolean(STOPS) && !small(); this.app = app; this.can = can; this.log = []; this.queue = []; this.week = null; this.about = null; this.seen = ''; this.busy = null; app.on(what => this.told(what)); app.model.on(c => { if (c.kind === 'load') this.turnTo(); if (c.kind === 'load' || c.kind === 'replace') this.revive(); if (c.kind === 'swap') this.renewed(c.prev, app.model.project); }); app.takes?.on?.(() => { this.fates(); this.refresh(); }); this.turnTo(); }
  turnTo() { const w = this.app.state.week ?? this.app.model.project?.week ?? null; if (w === this.week) return; if (this.busy) { this.busy.ctl.abort(); this.busy = null; this.working(false); } this.deafen(true); if (this.queue.length) { store.set(this.week, [...store.get(this.week), ...this.queue.flatMap((q, i) => [{ who: 'you', text: q.words, at: Date.now() + i * 2 }, { who: 'claude', text: '', trouble: 'Not sent, because another song was opened.', at: Date.now() + i * 2 + 1 }])]); this.queue = []; this.lineUp(); } this.was = this.week; this.week = w; this.log = w ? store.get(w) : []; for (const m of this.log) if (m.change) m.change.lost = true; this.about = null;
    const [q, m] = this.log.slice(-2); if (m?.who === 'claude' && !m.text && !m.trouble && !m.change) { m.trouble = 'The page was closed before the answer was there. Nothing was changed.'; if (q?.who === 'you' && q.text.length <= 200) m.next = [q.text]; } this.revive(); this.draw(); }
  revive() {
    const m = this.log.findLast(x => x.change), p = this.app.model.project; if (!m?.change.lost || !p || p.week !== this.week) return; const b = store.back(this.week); if (!b || b.at !== m.at) return;
    try { const before = prepare(b.before), after = prepare(b.after), c = m.change, now = same(after, p) ? 'after' : same(before, p) ? 'before' : ''; if (!now) return; delete c.all; Object.assign(c, { before, after, [now]: p, fate: now === 'after' ? 'in' : 'out', lost: false }); this.refresh(); } catch (e) { console.warn('chat:', e); }
  }
  /** The page works a dropped loop or a tuned voice out anew after a change of tempo or key and puts the finished sound in: another song object, but nobody's change. */
  renewed(prev, now) {
    if (!onlySounds(prev, now)) return; const put = (o, k) => { if (o?.[k] === prev) o[k] = now; };
    for (const m of this.log) { put(m, 'changed'); const c = m.change; if (!c) continue; put(c, 'before'); put(c, 'after'); for (const v of c.all || []) put(v, 'project'); } if (this.busy?.turn) { put(this.busy.turn, 'base'); put(this.busy.turn, 'before'); put(this.busy, 'asked'); } this.refresh();
  }
  /** a recording, or a screen that plays a song of its own: a change or a press would end it */
  held() { const { app } = this; return app.recording ? 'the recording' : app.tunes?.stage || app.feed?.stage || document.querySelector('dialog.stage[open], #singing') ? 'this screen' : ''; }
  keep() { this.log = this.log.slice(-KEEP); if (this.week) store.set(this.week, this.log); }
  mark() { const s = this.app.state; return `${[...s.sel].join()}|${[...s.notes].join()}|${s.pattern}|${s.loop?.join()}`; }
  told(what) {
    if (what.has('week')) this.turnTo(); if (what.has('sel') || what.has('notes') || what.has('loop')) { const m = this.mark(); if (m !== this.seen) { this.seen = m; this.about = null; } }
    if (what.has('project') || what.has('side')) { this.fates(); this.refresh(); } this.chip();
  }
  place() { const { about } = this, p = this.app.project; if (about?.name === undefined) return about; const i = p.sections.findIndex(x => x.name === about.name && (x.k || 0) === about.k); return i < 0 ? null : { section: i }; }
  aim() {
    const { app } = this, s = app.state, p = app.project; if (!p) return null;
    return aim(p, { about: this.place(), notes: [...s.notes], pattern: s.pattern, clip: s.clip, sel: [...s.sel], loop: s.loop?.[2] ? null : s.loop, spot: s.mode === 'loop' ? app.spot : app.player.position });
  }
  point(about) { const s = about?.section === undefined ? null : this.app.project.sections[about.section]; this.app.shell.show('chat'); this.seen = this.mark(); this.about = s ? { name: s.name, k: s.k || 0 } : about; this.chip(); if (this.host) this.offers(); this.field?.focus(); }
  open(host) {
    this.host = host; this.list = el('div', 'talk'); this.list.role = 'log'; this.list.setAttribute('aria-live', 'off'); this.list.setAttribute('aria-label', 'Conversation with Claude'); this.list.tabIndex = 0;
    const form = el('form', 'say'); this.what = el('div', 'this'); this.name = el('span'); this.what.append(this.name, this.not = button('', () => { this.about = { song: true }; this.chip(); this.offers(); this.field.focus(); }, 'ic')); this.not.innerHTML = icon('close'); this.not.title = 'Ask about the whole song instead'; this.not.setAttribute('aria-label', this.not.title);
    this.field = el('textarea'); this.field.rows = 2; this.field.maxLength = 4000; this.field.placeholder = 'What should be different?'; this.field.setAttribute('aria-label', 'What do you want to say to Claude about the song?');
    this.go = button('Send', null, 'main'); this.go.type = 'submit'; this.halt = button('Stop', () => this.stop()); this.halt.hidden = true; const row = el('div', 'row'); this.clearer = button('New conversation', () => { this.log = []; this.keep(); store.back(this.week, null); this.draw(); this.field.focus(); }, 'plain'); this.mic = button('', () => this.speak(), 'ic'); this.mic.innerHTML = MIC; this.mic.title = 'Speak instead of typing'; this.mic.setAttribute('aria-label', this.mic.title); this.mic.setAttribute('aria-pressed', 'false'); this.mic.hidden = !this.ear; this.heard = el('p', 'heard dim'); this.heard.hidden = true;
    row.append(this.clearer, el('span', 'gap'), this.mic, this.halt, this.go);
    this.line = el('ul', 'queue'); this.line.setAttribute('aria-label', 'Goes to Claude next'); this.line.hidden = true; form.append(this.line, this.what, mentions(this.field, () => this.app.project), this.field, this.heard, row); this.lineUp(); form.onsubmit = e => { e.preventDefault(); this.send(this.field.value, true); }; const coarse = matchMedia('(pointer: coarse)');
    host.addEventListener('click', e => { if (e.target.closest('button, a, input, textarea, select, summary, label, li, [tabindex]:not(.talk)') || String(getSelection()).trim() || (coarse.matches && !e.target.closest('form'))) return; this.field.focus({ preventScroll: true }); });   // whoever presses beside the field means the field
    this.field.onfocus = hush; this.field.oninput = () => this.grow(); this.field.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && this.app.takes?.open) { e.preventDefault(); e.stopPropagation(); this.app.takes.keep(); return; } if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !coarse.matches) { e.preventDefault(); form.requestSubmit(); } };
    host.append(this.list, form); this.draw(); return { shown: () => { this.chip(); this.tick = setInterval(() => { if (this.app.player.playing) this.chip(); }, 500); this.follow(this.log.at(-1), true); }, hidden: () => { clearInterval(this.tick); this.deafen(); } };
  }
  listenWith(d) {
    this.ear = d; if (this.mic) this.mic.hidden = false; d.onPartial(({ text }) => { if (this.heard) { this.heard.textContent = text; this.heard.hidden = !text; } });
    d.onFinal(({ text }) => { const f = this.field; if (!f || this.deaf || this.app.wishing) return; f.value = (f.value + (f.value && !/\s$/.test(f.value) && !/^\s/.test(text) ? ' ' : '') + text).replace(/^\s+/, ''); this.grow(); });
    d.onState(({ state, reason }) => { if (!this.mic) return; const on = state !== 'idle'; if (!on) this.deaf = false; this.mic.setAttribute('aria-pressed', String(on)); this.mic.title = on ? 'Stop listening' : 'Speak instead of typing'; this.mic.setAttribute('aria-label', this.mic.title); if (!on) { this.heard.hidden = true; if (reason === 'unavailable' || reason === 'not_granted') this.mic.hidden = true; } });
  }
  // With the panel closed nobody can see that the microphone is open; and the last words must not land in another song.
  deafen(drop = false) { if (!this.ear?.active()) return; this.deaf = drop; this.ear.stop().catch(() => {}); if (this.heard) this.heard.hidden = true; }
  // The browser only lets dictation begin inside the click: nothing may be awaited before start().
  speak() { const d = this.ear; if (d.active()) { d.stop().catch(() => {}); return; } if (this.app.player.playing) this.app.player.stop(); d.start().catch(e => { if (e?.code === 'stopped' || e?.code === 'dismissed') return; if (e?.code === 'not_granted' || e?.code === 'unavailable') this.mic.hidden = true; this.app.say(e?.code === 'not_granted' ? 'This page may not use the microphone. Typing works as before.' : 'Listening does not work right now. Typing works as before.'); }); this.field.focus(); }
  grow() { const f = this.field; this.go.hidden = Boolean(this.busy) && !f.value.trim(); f.style.height = 'auto'; f.style.height = `${Math.min(f.scrollHeight + 2, 160)}px`; }
  chip() { if (!this.host) return; const a = this.aim(); this.what.hidden = !a; if (!a) return; const t = a.kind === 'here' || a.kind === 'song' ? a.label : `About: ${a.label}`; if (this.name.textContent !== t) this.name.textContent = t; this.not.hidden = a.kind === 'song'; }
  // Stops at the beginning of the answer, so that it can be read from there; and leaves the view alone once the person has scrolled.
  follow(m, anew) { const l = this.list; if (!l || (!anew && Math.abs(l.scrollTop - this.put) > 4)) return; const top = m?.node?.isConnected ? m.node.getBoundingClientRect().top - l.getBoundingClientRect().top + l.scrollTop - 6 : Infinity; l.scrollTop = Math.min(l.scrollHeight - l.clientHeight, top); this.put = l.scrollTop; }
  draw() {
    if (!this.host) return; this.list.replaceChildren(); for (const m of this.log) this.list.append(this.bubble(m)); if (!this.log.length) { const hi = el('div', 'hello'); hi.append(el('p', '', 'Say what you want to change, or ask why something is not working. Claude reads the notes and the mixer. It cannot listen, but it can measure. You hear every change and can take it back.')); this.list.append(hi); }
    this.offers(); this.clearer.hidden = !this.log.length || Boolean(this.busy);
  }
  offers() {
    this.list.querySelector('.offers')?.remove(); if (this.busy || this.dead || !this.app.project) return; const last = this.log.at(-1), l = last ? last.next || [] : this.starts(); if (!l.length) return;
    const box = el('div', 'offers'); box.append(...l.map(t => button(t, () => this.send(t)))); this.list.append(box);
  }
  starts() {
    const p = this.app.project, a = this.aim(), f = this.app.brain?.facts, name = n => n.replace(/ \(.*\)$/, ''); if (!p.tracks.length) return ['Start with a slow, dark beat', 'Write four sad chords'];
    if (a.kind === 'track') { const t = p.tracks.find(x => x.id === a.tracks[0]).name; return [`What does ${t} do for the song?`, `Make ${t} more interesting`]; } if (a.kind === 'notes' || a.kind === 'blocks') return ['Why is this not working?', 'Make this more interesting', 'Make this simpler'];
    const s = a.kind === 'song' ? null : p.sections.find(x => x.t <= a.spans[0][0] + 1e-3 && x.t + x.len > a.spans[0][0] + 1e-3); if (s) { const n = name(s.name); return [`What could be better in ${n}?`, `I don't like ${n}. Change it`, `Make ${n} less busy`]; }
    const hook = f?.sections.find(x => x.kind === 'hook' && x.i), verses = f?.sections.filter(x => x.kind === 'verse') || []; return ['What is the weakest part of this song?', hook && `Add a drum fill before ${name(hook.name)}`, verses[1] && `Make ${name(verses[1].name)} different from ${name(verses[0].name)}`].filter(Boolean);
  }
  bubble(m) {
    const box = el('div', `msg ${m.who}`); m.node = box; if (m.about) box.append(el('small', '', m.about)); const [head, rest] = m.live ? [m.text, ''] : folded(m.text), t = el('p', 'text', head); t.hidden = !m.text; box.append(t); if (rest) { const d = el('details', 'rest'); d.append(el('summary', '', 'More'), el('p', 'text', rest)); box.append(d); } if (m.live) { box.append(el('p', 'doing', m.live)); for (const t of m.pressed || []) box.append(el('p', 'dim', t)); if (m.change) box.append(this.card(m)); return box; }
    if (m.page && m === this.log.at(-1) && !this.dead && (!m.did || (m.changed && this.app.model.project === m.changed))) { const row = el('div', 'row'); row.append(button('Ask Claude instead', () => { if (this.busy) { this.app.say('Claude is still working on your last wish.'); return; } if (m.changed && this.app.model.project === m.changed) this.app.back('undo'); m.changed = null; m.did = false; this.send(m.page, false, true); })); if (m.changed && this.app.model.project === m.changed) row.prepend(button('Undo', () => { if (this.app.model.project === m.changed) this.app.back('undo'); m.changed = null; m.did = false; m.text = `${m.text} (undone)`; this.keep(); this.draw(); this.follow(m, true); })); box.append(row); }
    for (const t of m.pressed || []) box.append(el('p', 'dim', t)); const theirs = (m.buttons || []).filter(o => !this.app.readOnly || safe(o)); if (theirs.length) { const row = el('div', 'row pressing'); for (const o of theirs) row.append(button(labelOf(o), () => this.pressing(m, o))); box.append(row); }
    if (m.trouble) box.append(el('p', 'trouble', m.trouble)); if (m.change) box.append(this.card(m));
    for (const w of m.wrote || []) { const note = el('p', 'dim', `Written down for this song: ${w.text}`), there = this.app.brain?.notes?.some(x => x.i === w.i && x.text === w.text); if (there && !this.app.readOnly) note.append(' ', button('Forget', () => this.app.brain.unnote(w.i))); else if (!there) note.append(' (no longer)'); box.append(note); } return box;
  }
  card(m) {
    const c = m.change, box = el('div', 'change'); box.classList.toggle('out', c.fate === 'out'); box.append(el('b', '', c.title)); const open_ = c.take !== undefined && this.app.takes?.open?.id === c.take && this.app.takes.open, weighed_ = l => { if (texts(l) && l.length && !c.right?.length && c.fate !== 'out') box.append(el('p', 'dim', l.join(' '))); }, ul = el('div', 'lists'), put = (lines, most) => { const l = el('ul'), all = lines.length > most + 1; for (const x of all ? lines.slice(0, most) : lines) l.append(el('li', '', x)); ul.append(l); if (all) { const d = el('details'), rest = el('ul'); d.append(el('summary', '', `and ${lines.length - most} more`), rest); for (const x of lines.slice(most)) rest.append(el('li', '', x)); ul.append(d); } };
    const what = el('details', 'what'), many = c.all?.length > 1 && c.all.every(v => Array.isArray(v.lines)), here = v => open_ ? open_.shown === c.all.indexOf(v) : this.app.model.project === v.project; if (many) c.all.forEach((v, i) => { ul.append(el('p', 'dim', `Different in ${i + 1}${here(v) ? ', which you hear now' : ''}:`)); put(v.said || v.lines, 6); }); else put(c.said || c.lines, 8); what.append(el('summary', '', 'What changed'), ul); box.append(what); weighed_(many ? (c.all.find(here) || c.all[0]).heard : c.heard); if (c.right?.length && c.fate !== 'out') box.append(el('p', 'dim', `Put right by the page: ${c.right.join('; ')}.`)); if (c.doubts?.length && c.fate !== 'out') box.append(el('p', 'doubt', `Listen closely: ${c.doubts.join('; ')}.`));
    const now = this.app.model.project, open = this.app.takes?.open?.id === c.take && c.take !== undefined && this.app.takes.open, whole = c.all && (open ? c.all.length === open.versions.filter(v => !v.mix).length : !c.lost && (now === c.before || c.all.some(v => v.project === now))); if (whole) { const two = el('div', 'row two'); two.role = 'group'; two.setAttribute('aria-label', 'Which version is in the song'); c.all.forEach((v, i) => { const b = button(`${i + 1}: ${v.title}`, () => open ? this.app.takes.press(i) : this.pick(m, i)); b.setAttribute('aria-pressed', String(open ? open.shown === i : now === v.project)); two.append(b); }); box.firstChild.hidden = true; box.insertBefore(two, what); }
    if (open) { box.append(el('p', 'dim', 'Compare it, keep it or take it back in the green bar.')); return box; } const row = el('div', 'row'); if (c.from !== undefined && !this.app.readOnly && now && (!c.grids || c.grids.includes(grid(now)))) row.append(button('Hear it', () => { this.app.do.song.to(Math.min(c.from, Math.max(this.app.length - this.app.project.bar, 0)), true); }));
    if (!c.lost) { if (now === c.after) row.append(button('Take back', () => { if (this.app.model.project !== c.after) return; if (this.app.model.past.at(-1)?.project === c.before) this.app.undo(); else this.app.edit(`Without: ${c.title}`, () => c.before, { quiet: true, back: true }); hush(); })); else if (now === c.before) row.append(button('Put back', () => { if (this.app.model.project === c.before) { const t = this.taken(c); if (t?.state === 'back' && this.app.takes.reopen) this.app.takes.reopen(t); else this.app.edit(c.title, () => c.after, { back: true }); } })); }
    if (c.fate === 'out') row.append(el('span', 'dim', c.replaced ? 'Replaced by the next one' : 'Taken back')); if (m === this.log.findLast(x => x.change) && !c.lost && now !== c.after && now !== c.before && !c.all?.some(v => v.project === now)) row.append(el('span', 'dim', 'Changed further since. Undo goes back step by step.')); if (row.children.length) box.append(row); return box;
  }
  pick(m, i) { const { app } = this, c = m.change, v = c.all[i], now = app.model.project; if (now === v.project || app.readOnly) return; if (now !== c.before) { if (!c.all.some(x => x.project === now)) return; app.undo(); if (app.model.project !== c.before) return; } Object.assign(c, { title: v.title, lines: v.lines, said: v.said, heard: v.heard, from: v.from, after: v.project }); this.hold(m); app.edit(v.title, () => v.project, { quiet: true, back: true }); hush(); this.keep(); announce(`Now in the song: ${v.title}`); }
  taken(c) { return (c.take !== undefined && this.app.takes?.list?.find?.(t => t.id === c.take)) || null; }
  fates() { for (const m of this.log) if (m.change?.after || (m.change && this.taken(m.change))) { this.fate(m); this.became(m.change); } }
  /** Claude has to learn with the next question what takes/ear.js did with its change */
  became(c) {
    const t = this.taken(c), e = t?.ears?.[t.last], ear = this.app.takes?.ear; if (!e || !ear?.report) return; const state = `${t.last} ${[...e.off].sort()} ${Boolean(e.offer?.taken)}`; if (c.told === state) return; c.told = state;
    ear.report(t).then(text => { c.page = String(text || '').replace(/\s*\n\s*/g, ' ').slice(0, 900) || undefined; this.keep(); }, () => { /* without it Claude knows the titles of the repairs, c.right */ });
  }
  /** What the page has measured and put right after it was proposed (takes/ear.js) belongs to the change: the song did not change by anybody's hand. */
  righted(c, t, now) {
    const k = t?.last, ear = t?.state === 'open' && t.shown === k && t.ears?.[k]; if (!ear || now === c.after || (now !== ear.steps.at(-1) && now !== this.app.takes.clean?.(t, k))) return; const v = c.all?.[k]; if (c.all && !v) return;
    if (v) v.project = now; c.after = now; c.right = ear.done.filter((_, j) => !ear.off.has(j)); const m = this.log.find(x => x.change === c); if (m) this.hold(m); this.keep();
  }
  fate(m) {
    const c = m.change, now = this.app.model.project, was = c.fate, t = this.taken(c); this.righted(c, t, now); if (t && c.all?.length === t.versions.filter(v => !v.mix).length && c.all[t.last] && c.all[t.last].title !== c.title) { const v = c.all[t.last]; Object.assign(c, { title: v.title, lines: v.lines, said: v.said, heard: v.heard, from: v.from, after: v.project }); if (c.before && c.after) this.hold(m); this.keep(); }
    if (t?.state === 'open' || t?.state === 'back') { c.fate = t.state === 'open' ? 'in' : 'out'; if (now === c.after && t.state === 'back') c.fate = 'in'; if (c.fate !== was) this.keep(); return; }
    const v = c.all?.find(x => x.project === now); if (v && now !== c.after) Object.assign(c, { title: v.title, lines: v.lines, said: v.said, heard: v.heard, from: v.from, after: now }); if (now === c.before) c.fate = 'out'; else if (now === c.after) c.fate = 'in'; if (c.fate !== was) this.keep();
  }
  refresh() { if (this.host) for (const m of this.log) if ((m.change || m.wrote || m.page) && m.node?.isConnected) { const old = m.node, keep = this.list.scrollTop; old.replaceWith(this.bubble(m)); this.list.scrollTop = keep; } }
  say(m, live) { m.live = live; const n = m.node?.querySelector('.doing'); if (n) n.textContent = live; }
  stop() { this.busy?.ctl.abort(); }
  since() { const m = this.log.findLast(x => x.change); if (!m?.change.after) return []; const { app } = this, c = m.change, now = app.model.project; if (now === c.before || now === c.after) return []; const l = changes(c.after, now); return l.length > 20 ? [] : l.length ? [`the person changed by hand: ${l.slice(0, 6).join('; ')}`] : []; }
  // A suggestion must not wipe what is being written in the field.
  async send(words, typed = false, asked = false, meant = null) {
    if (this.ear?.active()) { await this.ear.stop().catch(() => {}); if (typed) words = this.field.value; }
    words = String(words).trim(); const { app } = this; if (!words || !app.project || this.dead) return; if (!asked && this.atOnce(words, typed)) return;
    if (this.busy) { this.queue.push({ words, aim: this.aim(), about: this.about, grid: grid(app.project) }); if (typed) { this.field.value = ''; this.grow(); } this.lineUp(); announce('Claude is still working. This goes next.'); return; } const p = app.project, mark = `${this.mark()}|${JSON.stringify(this.about)}`, before_ = this.log.findLast(x => x.change)?.change, a = fresher(p, words, meant || this.aim(), { stale: mark === this.asked, spans: before_?.spans, title: before_?.title }), week = this.week, locked = app.readOnly, ctl = new AbortController(), about = ['here', 'song'].includes(a.kind) ? '' : a.label;
    this.asked = mark; const wants = wantsOf(p, words, a), within = wants.earlier && !locked ? (app.takes?.reach?.() || []).slice(0, 12) : [], { text } = situation(p, { words, wants, within, aim: a, brain: app.brain, now: standsNow(app), since: this.since(), locked: locked ? 'The person looks at the original version, which cannot be changed. For changes they have to switch to "My version" at the top.' : this.can.limits.tools ? '' : 'Here you cannot change the song, only talk about it. Say so if they want a change.' });
    const whole = !locked && this.log.findLast(x => x.change && !x.change.lost && x.change.after === p)?.change || null, long = usually(), THINK = long ? `Thinking, usually ${long}…` : 'Thinking…', turns = [{ role: 'user', content: standing({ full: wants.full, corrects: Boolean(whole), versions: within.length > 0, program: wants.program }) }, ...turnsOf(this.log), { role: 'user', content: text }], mine = { who: 'you', text: words, at: Date.now(), ...(about ? { about } : {}) }, m = { who: 'claude', text: '', asked: words, at: Date.now(), live: this.met ? THINK : FIRST }, began = Date.now();
    let all = '', cut = 0, finished; const enough = new AbortController(), said = new Promise(done => { finished = text => done({ text, whole: true }); });
    ctl.signal.addEventListener('abort', () => enough.abort()); const turn = new Turn(p, { locked, full: wants.full, mends: wants.wrong, may: this.leave(words, a, whole), program: wants.program, before: whole?.before, within, render: STOPS ? (...a) => bring('render.js').then(m => m.renderParts(...a)) : null, weighs: () => this.weighs && !this.held(), ear: app.brain?.weighed ? (before, after, signal) => app.brain.weighed(before, after, { wish: words, signal }) : null, sounds: app.sounds?.find, note: app.brain?.note ? s => s : null, press: (o, t) => this.may(o, t), current: () => this.week === week && !locked ? app.model.project : null, on: (what, d = {}) => { if (ctl.signal.aborted) return; if (what === 'finished') { finished(d.text); return true; } if (what === 'ready') { if (this.week === week && !this.held()) this.arrive(m, turn, busy.asked); return; } if (what === 'weighed') { if (m.change) { this.weighed(m, turn); this.refresh(); } return; } this.met = true; cut = all.length; m.text = ''; const t = m.node?.querySelector('.text'); if (t) { t.textContent = ''; t.hidden = true; } this.say(m, what === 'look' ? `Reading ${d.tracks.length ? d.tracks.slice(0, 3).join(', ') : 'the notes'}, ${d.where}…` : what === 'change' ? `Working on it: ${d.title}…` : what === 'listen' ? `Measuring ${d.where}…` : what === 'sounds' ? `Looking for a sound: ${d.text}…` : what === 'press' ? 'Working on it…' : 'Writing that down…'); } });
    const slow = setTimeout(() => { if (m.live === FIRST) this.say(m, 'No answer yet. If a window asks for access, Claude waits for your choice there. Otherwise it can take a minute.'); else if (m.live === THINK && !long) this.say(m, 'Still thinking. This can take a minute.'); }, 20000), busy = this.busy = { ctl, m, turn, asked: p, asks: words };
    this.log.push(mine, m); this.keep(); if (typed) { this.field.value = ''; this.grow(); } if (!locked) app.takes?.ahead?.wish(sectionsMeant(p, words), about ? a.spans : null); this.draw(); this.follow(mine, true); this.working(true); announce('Asked. Claude is thinking.'); if (!locked && DULL.test(words)) this.meanwhile(m, a);
    const show = s => { this.met = true; all = s; m.text = parted(s.slice(cut)).text; const t = m.node?.querySelector('.text'); if (t) { t.textContent = m.text; t.hidden = !m.text; } if (m.text) this.say(m, 'Writing…'); this.follow(m); };
    // Stop frees the panel whether or not the service lets go at once.
    let failed = null; try { const halted = new Promise((_, no) => ctl.signal.addEventListener('abort', () => no(new AskError({ code: 'cancelled' })))), asking = ask(turns, { tools: turn.tools(), signal: enough.signal, onText: s => { if (!enough.signal.aborted) show(s); }, tier: wants.light && this.can.limits.modelTiers?.includes('quick') ? 'quick' : undefined }); asking.catch(() => {}); const r = await Promise.race([asking, halted, said]); if (r.whole) { cut = 0; enough.abort(); } this.met = true; const end = parted(r.text.slice(cut) || r.text); m.text = end.text; m.next = end.next; if (r.cut) m.trouble = 'The answer was cut short.'; else if (!m.text && !turn.versions.size && !turn.presses.length) m.trouble = 'Claude had no answer. Try saying it differently.'; } catch (e) { failed = e; }
    clearTimeout(slow); for (let what; !failed && this.week === week && (turn.versions.size || turn.presses.length) && (what = this.held()) && !ctl.signal.aborted;) { this.say(m, `Ready. It goes into the song when ${what} is over.`); await new Promise(ok => setTimeout(ok, 250)); } if (!failed && ctl.signal.aborted) failed = new AskError({ code: 'cancelled' });
    if (!failed && !turn.came && this.week === week) await turn.hearAgain(app.model.project, ctl.signal).catch(e => console.warn('chat:', e)); if (!failed && ctl.signal.aborted) failed = new AskError({ code: 'cancelled' });
    delete m.live; m.ended = Date.now(); if (!failed) { const l = store.read(TOOK); store.write(TOOK, [...(Array.isArray(l) ? l : []), Date.now() - began].slice(-10)); } const here = this.busy === busy, same = this.week === week;
    if (failed) { if (failed.stopped) { m.stopped = !m.change; m.trouble = m.change ? 'Stopped. What was ready is here, and you can take it back.' : 'Stopped. Nothing was changed.'; m.text = ''; } else { console.warn('chat:', failed.code, failed.detail); m.trouble = failed.message || 'Claude did not answer properly. Try it again.'; if (failed.text) m.text = parted(failed.text.slice(cut)).text; else m.text = ''; if (failed.gone) this.dead = true; } }
    if (same && !failed?.stopped) { this.arrive(m, turn, busy.asked, true); if (turn.warned && m.change?.doubts?.length && !failed && /on purpose|meant|deliberate|intend|clash|\brub(?:s|bing)?\b|tension|dissonan|friction|semitone|close notes/i.test(m.text)) m.change.doubts = m.change.doubts.filter(x => !/\brubs\b|semitone apart/.test(x));   // the answer speaks of it already
      if (!failed) this.afterwards(m, turn, busy.asked); } if (here) { this.busy = null; this.working(false); } if (!same) { const l = store.get(week).filter(x => x.at !== mine.at && x.at !== m.at); store.set(week, [...l, mine, { ...m, trouble: 'Stopped, because another song was opened. Nothing was changed.' }]); return; }
    if ((failed || m.left) && !m.change && !this.field.value) { this.field.value = words; this.grow(); } const keep = this.list?.scrollTop, still = this.list && Math.abs(keep - this.put) <= 4; this.keep(); this.draw(); if (still) this.follow(m, true); else if (this.list) this.list.scrollTop = keep;
    if (app.state.tool !== 'chat' && !m.change && !failed?.stopped) app.say(m.trouble ? 'Claude could not finish. The Claude panel says why.' : 'Claude has answered in the Claude panel.', { label: 'Read it', run: () => app.shell.show('chat') }); else announce([m.text, m.trouble, m.change && `Changed: ${m.change.title}`].filter(Boolean).join(' '));
    this.goOn(!failed && !m.left && !m.stopped);
  }
  /** The page's own other takes of the section are there at once; Claude's idea joins them when it is ready. */
  meanwhile(m, a) {
    const { app } = this, p = app.project, named = sectionsMeant(p, m.asked), at = a.spans[0]?.[0], s = named.length ? p.sections[named[0]] : p.sections.find(x => at !== undefined && x.t <= at + 1e-3 && x.t + x.len > at + 1e-3); if (!s || named.length > 1 || app.takes?.open || !app.arranger?.otherTakes || !['here', 'section', 'song'].includes(a.kind) && !named.length) return;
    try { app.arranger.otherTakes(s); } catch (e) { console.warn('chat:', e); return; } const t = app.takes.open; if (t?.tool !== 'arrange') return; this.quick = { m, t }; m.pressed = [`While you wait: three other ways to play ${s.name.replace(/ \(.*\)$/, '')}, made by the page, are in the green bar.`]; hush(); this.refresh();
  }
  /** once the person has chosen among the page's takes or changed one, they stay as they are */
  beside(m) {
    const { app } = this, q = this.quick; if (q?.m !== m) return []; this.quick = null; m.pressed = []; const { t } = q, now = app.model.project; if (app.takes.open !== t || !(t.lines.some(l => l.project === now) || t.ears?.some(e => e?.steps.at(-1) === now))) return [];
    const l = t.versions.map((v, i) => ({ title: v.title, project: t.lines[i + 1].project, ops: [], lines: ['Made by the page from what is there'], spans: [] })); app.takes.settle('back', { quiet: true }); app.takes.unlist?.(t); return l;
  }
  /** What Claude has made can be heard as soon as it is made, not only after its last sentence. When more comes, it takes the place of what came before, unless the person has decided about that already: then only the rest is added. */
  arrive(m, turn, asked, end = false) {
    const { app } = this, count = new Map([...turn.versions.values()].map(v => [v, v.ops.length])), mark = [...turn.versions].map(([k, v]) => `${k} ${v.title} ${v.ops.length}`).join('|'), had = turn.came;
    if (!had || m.left) { m.left = false; if (!end) m.trouble = ''; if (turn.versions.size) turn.more = this.beside(m); this.take(m, turn, asked); if (m.left && !end) { m.left = false; m.trouble = ''; } else if (m.change) { turn.came = { mark, lists: [...turn.versions.values()].map(v => v.ops), at: m.change.after }; this.refresh(); } return; }
    const noted = turn.kept?.length && !m.wrote; if (m.left || (had.mark === mark && !(end && noted))) return;
    const c = m.change, t = this.taken(c), open = t?.state === 'open' && app.takes.open === t, plain = open && (app.model.project === c.after || app.model.project === c.before || c.all?.some(v => v.project === app.model.project));
    // what is written down belongs under the change, or taking the change back would forget it
    if (plain) { app.takes.settle('back', { quiet: true }); app.takes.unlist?.(t); if (app.model.project !== c.before) app.edit('without the last change', () => c.before, { quiet: true, back: true }); delete m.change; this.take(m, turn, asked, turn.settle(app.model.project)); }
    else if (had.mark === mark) { this.written(m, turn); return; }
    else { const l = [...turn.versions.values()], v = l[0], old = had.lists[0], grows = l.length === 1 && old.every((o, i) => v.ops[i] === o); if (!grows) { m.trouble = `Claude went on after you had decided about this change. What came later was left out.`; turn.came.mark = mark; return; } this.take(m, turn, asked, turn.settle(app.model.project, new Map([[v, old.length]]))); }
    if (m.change) turn.came = { mark, lists: [...count.keys()].map(v => v.ops), at: m.change.after }; if (end) this.written(m, turn); this.refresh();
  }
  /** the measurement comes seconds after the change itself */
  weighed(m, turn) { const c = m.change, of = title => [...turn.versions.values()].find(v => v.title === title)?.heard; if (!c.all) c.heard = [...turn.versions.values()][0]?.heard; else for (const v of c.all) v.heard = of(v.title); }
  written(m, turn) { const { app } = this; if (turn.kept && app.brain?.note && !m.wrote) m.wrote = turn.kept.map(text => ({ text, i: app.brain.note(text, { by: 'claude', kind: 'wish' }) })); }
  take(m, turn, asked, ready) {
    const { app } = this, fresh = !turn.instead || app.model.project === asked, l = ready !== undefined ? ready : !turn.versions.size ? [] : fresh ? (turn.instead && this.replace(turn.before), turn.settle(app.model.project)) : null;   // on top of the song as it is now, whatever was done by hand meanwhile
    if ((l?.length || turn.kept?.length) && app.state.side === 'original') app.set({ side: 'mine' });   // asked about "My version": the person only looked at the original while waiting
    if (!l) { m.left = true; m.text = ''; m.next = []; m.trouble = `The song was changed while Claude was working, so that the place of “${[...turn.versions.values()][0].title}” is gone, and it was left out. Send your words again if you still want it.`; return; } this.written(m, turn); if (!l.length) return; if (turn.more?.length && app.model.project === asked) l.push(...turn.more);
    const [v] = l, before = app.model.project, { brain } = before, versions = l.map(x => ({ title: x.title, project: brain === x.project.brain ? x.project : { ...x.project, brain }, ...(x.ops?.length ? { ops: x.ops } : {}) })), grids = [...new Set([before, ...versions.map(x => x.project)].map(grid))];
    const take = app.takes?.propose({ tool: 'chat', title: v.title, versions, ...(m.asked ? { wish: m.asked } : {}) }); if (!take) { m.left = true; m.text = ''; m.trouble = 'The song is like that already, so nothing was changed.'; return; } const after = app.model.project; if (take.lines?.length === versions.length + 1) versions.forEach((x, i) => { x.project = take.lines[i + 1].project; });
    const long = length(before, after); if (long) l.forEach((x, i) => { x = l[i] = { ...x }; const n = length(before, versions[i].project); if (n) x.lines = [...x.lines, n]; }); const said = p => app.takes.words?.(before, p); m.change = { title: v.title, lines: l[0].lines, said: said(after), from: v.spans[0]?.from, spans: v.spans.slice(0, 8).map(s => [s.from, s.to]), ...(v.asked && Object.keys(v.asked).length ? { asked: v.asked } : {}), grids, doubts: doubtful(before, after, v.moved), ...(take.id !== undefined ? { take: take.id } : {}), before, after, fate: 'in', ...(l.length > 1 ? { all: l.map((x, i) => ({ title: x.title, lines: x.lines, said: said(i ? versions[i].project : after), from: x.spans[0]?.from, project: i ? versions[i].project : after })) } : {}) }; this.weighed(m, turn); this.hold(m); this.free(); if (app.state.tool === 'chat') hush();   // the card says it, and the message would lie over the field
  }
  may(o, turn) {
    const { app } = this, no = hindered(app, o); if (no) return { no }; if (/^(?:undo|redo)$/.test(o.name) && turn.versions.size) return { no: 'You have changed the song in this answer already. Undo would take that back. If the last step should go, use "change" with instead, or press undo in an answer of its own' }; if ((isTheirs(o) && !(/^(?:record|hum)$/.test(o.name) && /\b(?:sing|hum|record)\b/i.test(this.busy?.asks || ''))) || risky(app, o)) return { button: true, label: labelOf(o), why: 'Only the person may do that' };
    if (changesSong(o) && (turn.versions.size || turn.presses.some(changesSong))) return { button: true, label: labelOf(o), why: 'It works on the song with your other change in it, so the person starts it after hearing that' }; return {};
  }
  afterwards(m, turn, asked) {
    // "The last step" is the one that Claude was told about. When the person has done something since, only they know which one they mean.
    const moved = this.app.model.project !== asked, mine = turn.presses.filter(o => !o.button && !(changesSong(o) && m.change) && !(moved && /^(?:undo|redo)$/.test(o.name))), theirs = turn.presses.filter(o => !mine.includes(o)); if (theirs.length) m.buttons = theirs.map(({ button: _, ...o }) => o); for (const o of mine) this.pressing(m, o);
  }
  pressing(m, o) {
    const { app } = this, r = press(app, o), put = text => { if (!text || !this.log.includes(m)) return; m.pressed = [...(m.pressed || []).filter(t => t !== r.said), text]; this.keep(); const old = m.node; if (this.host && old?.isConnected) { const keep = this.list.scrollTop; old.replaceWith(this.bubble(m)); this.list.scrollTop = keep; } if (app.state.tool !== 'chat') app.say(text); else announce(text); };
    if (m.buttons) m.buttons = m.buttons.filter(x => x !== o || isTheirs(x)); put(r.said); r.later?.then(text => { if (this.log.includes(m)) put(text); else this.elsewhere(m); }, e => { console.warn('press:', e); put('That did not work. Try it again in its own panel.'); });
  }
  /** a correction takes the place of the change it corrects */
  /** What gives leave to touch a tune of theirs: what they had chosen, and what they have written since the change began that is on the screen. A correction ("nice, but calmer") does not ask for the new tune once more */
  leave(words, aim, whole) {
    const said = [words], given = {}, l = this.log; let c = whole; for (let k = l.length - 1; k >= 0 && c; k--) if (l[k].change === c) { if (l[k].asked) said.push(l[k].asked); Object.assign(given, c.asked); c = l.findLast((x, i) => i < k && x.change?.replaced && x.change.before === c.before)?.change; }
    return { said, given, selected: new Set(['notes', 'blocks', 'track'].includes(aim.kind) ? aim.tracks : []) };
  }
  /** a correction begins from the song before the last change; nobody has taken that one back */
  replace(before) { const c = this.log.findLast(x => x.change?.before === before)?.change; this.back(before); if (c) c.replaced = true; }
  back(before) { const { app } = this, open = app.takes?.open; if (open && this.log.some(x => x.change?.take === open.id)) app.takes.settle('back', { quiet: true }); else if (app.model.past.at(-1)?.project === before) app.back('undo'); if (app.model.project !== before) app.edit('without the last change', () => before, { quiet: true, back: true }); }
  // free(): in the field, B, Space and Ctrl Enter would be typed or sent instead of comparing, playing and keeping the change that has just arrived.
  lineUp() {
    if (!this.line) return; this.line.hidden = !this.queue.length; this.line.replaceChildren(...this.queue.map(q => { const li = el('li'), off = button('', () => { this.queue = this.queue.filter(x => x !== q); this.lineUp(); this.field.focus(); }, 'ic'); off.innerHTML = icon('close'); off.setAttribute('aria-label', `Do not send: ${q.words}`); li.append(el('b', '', 'Next'), el('span', '', q.words), off); return li; }));
  }
  // Only after an answer that worked: when Claude could not answer or was stopped, the next question would cost usage that nobody meant to spend.
  goOn(well) {
    if (!this.queue.length || this.busy) return; if (!well || this.dead) { const l = this.queue.map(q => q.words); this.queue = []; this.lineUp(); if (this.field) { this.field.value = [this.field.value, ...l].filter(Boolean).join('\n'); this.grow(); } return; }
    const q = this.queue.shift(), { app } = this; this.lineUp(); this.about = q.about; this.send(q.words, false, true, grid(app.project) === q.grid ? q.aim : null);
  }
  /** a section whose name was clicked is what "this" means, until something else is selected */
  mean(i) { const s = this.app.project?.sections[i]; if (!s) return; this.seen = this.mark(); this.about = { name: s.name, k: s.k || 0, clicked: true }; this.chip(); if (this.host) this.offers(); }
  unmean() { if (!this.about?.clicked) return; this.about = null; this.chip(); if (this.host) this.offers(); }
  free() { if (this.field && !this.field.value && document.activeElement === this.field) this.field.blur(); }
  hold(m) { const { before, after } = m.change; store.back(this.week, { at: m.at, before, after }); }
  atOnce(words, typed) {
    const said = typed && this.app.partner?.shown?.entry, last = this.log.findLast(x => x.who === 'claude'); if (said && said.at > (last?.ended || last?.at || 0)) { if (this.app.partner.answer(words)) { this.record(words, { said: `${said.pressed || 'Done'}.` }); this.field.value = ''; this.grow(); return true; } }
    const { app } = this, done = atOnce(app, words, meantBy(app, this.place())); if (!done) return false; this.record(words, done); if (typed) { this.field.value = ''; this.grow(); } if (app.state.tool === 'chat') { hush(); announce(done.said); } else app.say(done.said, null, 6000); return true;
  }
  /** what the page did itself is part of the conversation, also when it was said in the field at the selection */
  record(words, done) {
    const m = { who: 'claude', page: words, text: done.said, at: Date.now(), ...(done.changed ? { changed: done.changed, did: true } : {}), ...(done.buttons ? { buttons: done.buttons } : {}) }; done.later?.then(text => { if (!this.log.includes(m)) return this.elsewhere(m); if (!text) return; m.text = text; this.keep(); this.draw(); if (this.host) this.follow(m, true); if (this.app.state.tool !== 'chat') this.app.say(text, null, 8000); }).catch(e => { console.warn('press:', e); m.text = 'That did not work. Try it again in its own panel.'; this.keep(); this.draw(); });
    this.log.push({ who: 'you', text: words, at: Date.now() - 1 }, m); this.keep(); this.draw(); if (this.host) this.follow(m, true);
  }
  /** another song was opened before this was done: its own conversation must not wait for ever */
  elsewhere(m) { for (const w of [this.was, this.week]) { const l = store.get(w), k = l.find(x => x.who === 'claude' && x.at === m.at); if (!k) continue; const text = 'Not finished, because another song was opened.'; if (k.page) k.text = text; else k.pressed = [text]; store.set(w, l); } }
  working(on) { if (!this.host) return; if (!on && !this.ear?.active()) this.heard.hidden = true; this.halt.hidden = !on; this.host.classList.toggle('busy', on); this.grow(); this.clearer.hidden = on || !this.log.length; if (this.dead) { this.field.disabled = this.go.disabled = true; } if (on && document.activeElement === document.body) this.halt.focus({ preventScroll: true }); }
}

export function install(app) {
  register('take_over', (p, o, { tracksNamed, places, bars, say, all }) => {
    if (!app.takes?.blend) say('Other versions cannot be read here'); const names = o.tracks ?? o.track, there = app.takes.reach().find(v => v.id === o.version)?.project, ids = names === undefined ? null : [names].flat().flatMap(n => { try { return tracksNamed(p, n).map(t => t.id); } catch (e) { if (!there) throw e; return tracksNamed(there, n).map(t => t.id); } }), at = bars(o), r = app.takes.blend({ from: o.version, tracks: ids, bars: at === undefined ? null : places(p, at).map(s => [s.from, s.to]) }, p);
    if (!r?.project) say(r?.error || 'That version is no longer there'); return { p: r.project, text: r.text, spans: at === undefined ? all(p) : places(p, at) };
  }, 'take_over {version: number in VERSIONS, tracks?, bars?}: these instruments as they are in that version, notes and sound. Never write notes again that a version has.');
  installSpot(app, () => app.chat || null);
  claude().then(can => {   // the answer can take a minute; the page goes on without waiting
    if (!can) return; const chat = app.chat = new Chat(app, can); globalThis.window.claude.use('dictation').then(d => { if (d) chat.listenWith(d); }).catch(() => {}); const item = (label, about) => ({ label, run: () => chat.point(about) }), ask_ = 'Ask Claude about this', on = fn => x => chat.dead ? [] : fn(x);
    app.shell.side({ id: 'chat', name: 'Claude', short: 'Claude', icon: 'chat', order: 10, help: 'Say what you want to change or ask why something is not working. What is selected counts as "this". You hear every change and can take it back. Every question counts towards your Claude usage.', open: host => chat.open(host) });
    app.adds.section.push(on(i => [item(ask_, { section: i })])); app.adds.block.push(on(() => app.state.sel.size ? [item(ask_, null)] : [])); app.adds.notes.push(on(() => app.state.notes.size ? [item(ask_, null)] : [])); app.adds.track.push(on(id => [item(ask_, { track: id })]));
  });
}
