import { looping } from '../loop/follow.js';
import { STOPS } from '../engine.js';
import { arranged } from '../arrange/again.js';
import { courses, shapeOf } from '../arrange/shape.js';
import { index, lengthOf, round } from '../model.js';
import { nameOf } from '../naming.js';
import { at as startOf, len as lasts, pitch, unpack } from '../tune/plan.js';
import { $, announce, icon } from '../ui.js';
import { Follow } from './follow.js';
import { nextSteps, unworded, wholeSong } from './next.js';
import { preview } from './preview.js';

const KEEP = '52songs-studio/next', TIRED = 3, CONTROL = 'button, input, select, textarea, [role=slider]', PAUSE = 8000, make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const saved = () => { try { const o = JSON.parse(localStorage.getItem(`${KEEP}/learned`) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } };
const gone = (what = 'away') => { try { const l = JSON.parse(localStorage.getItem(`${KEEP}/${what}`) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } };
const kindOf = id => id.split(':')[0];

export class Next {
  constructor(app, ghost) {
    Object.assign(this, { app, ghost, step: null, skipped: new Set(), refused: new Set(), heard: null, near: false, until: 0, held: false, due: false, away: new Set(gone()), heardTunes: new Set(gone('tunes')), voices: new Map(), learned: saved(), on: true }); try { this.on = localStorage.getItem(KEEP) !== 'off'; } catch { /* storage can be blocked */ }
    this.build(); this.follow = new Follow(app, this); preview(app, () => this.heard?.whole ? this.heard.made.project : null); app.views.song.host.addEventListener('pointerdown', e => { if (this.heard?.whole) { e.stopPropagation(); this.unhear(true); } }, true); app.keys.push(e => this.key(e));
    app.on(what => { if (what.has('week')) { this.skipped = new Set(); this.refused = new Set(); this.keyed = false; } if (this.heard && (app.project !== this.heard.base || ['mode', 'loop', 'looping', 'side'].some(k => what.has(k)))) this.unhear(true); if (['project', 'week', 'side', 'desk', 'panel'].some(k => what.has(k))) this.later(); if (['tool', 'project', 'panel'].some(k => what.has(k))) requestAnimationFrame(() => this.place()); }); new ResizeObserver(() => this.place()).observe(document.body); app.takes?.on(() => requestAnimationFrame(() => this.place()));
    app.player.on(what => { if (what === 'stop' && this.heard) this.unhear(); if (what === 'status') this.dress(); });
    // Tab is taken only from somebody who works in the panels: with the keyboard anywhere else it has to go on to the next button
    addEventListener('pointerdown', e => { const at = e.target.closest ? e.target : null; if (!at?.closest('#menu, #say')) this.near = Boolean(at?.closest('.ghost, #next') || at?.closest('main') && (!at.closest(CONTROL) || at.closest('#song, #notes'))); this.held = true; }, true);
    for (const up of ['pointerup', 'pointercancel']) addEventListener(up, () => { this.held = false; if (this.due) this.later(60); }, true); this.later();
  }
  /** the courses of the songs before this one. Project Brain knows more songs than this browser has seen */
  before(p) { return this.app.brain?.courses?.(p.week) || courses.before(p.week); }
  // the line takes height from the panels: in a finished song, where it is rarely there, it must not push them about under somebody's hands
  later(ms = this.follow?.live ? 60 : this.box.hidden && !/^o/.test(this.app.project?.week || '') ? PAUSE : 300) { clearTimeout(this.soon); this.soon = setTimeout(() => this.now(), ms); }
  get idle() { const { app } = this; return Boolean(app.project) && !app.readOnly && this.on && !this.away.has(app.project.week) && !Object.values(app.views).some(v => v.drag); }
  get offers() {
    const { app } = this, p = app.project, tired = s => { const l = this.learned[kindOf(s.id)]; return l && l[1] >= TIRED && l[1] > l[0] * 3 ? 1 : 0; }, l = nextSteps(p, { aims: app.brain?.aims || [], outstanding: arranged(p) ? app.brain?.outstanding || [] : [], was: /^o/.test(p.week) ? null : app.model.original, sung: this.sung(p), keyed: this.keyed, words: Boolean(app.words?.begin), tunes: !this.heardTunes.has(p.week), recent: this.before(p) }).map(s => s.id === 'words' ? { ...s, run: () => app.words.begin() } : s.id === 'key' ? { ...s, run: () => { this.keyed = true; app.shell.show('brain'); } } : s.id === 'tunes' ? { ...s, run: () => app.tunes.open() } : s); if (!arranged(p) && ['finish', 'melody'].some(k => this.refused?.has(k))) l.unshift({ id: 'tunes', text: 'Not that tune? Hear five others over your loop', button: 'Show', run: () => app.tunes.open() });
    const own = arranged(p) && app.record?.own?.(p); if (own) l.unshift({ id: 'mine', text: `Hear your own humming in ${own.name.replace(/\s*\(.*\)$/, '')}?`, button: 'Hear it', run: () => app.record.mine() });
    const hum = (!own || this.skipped.has('mine')) && arranged(p) && app.record?.toHum?.(p, k => this.skipped.has(`hum:${k}`)); if (hum) l.unshift({ id: `hum:${hum.kind}`, text: `${hum.says} has a tune by ${hum.by === 'claude' ? 'Claude' : 'the studio'}. Hum your own?`, button: 'Hum it', run: () => app.record.humIn(hum) });
    return [...l.filter(s => !tired(s)), ...this.mix(p), ...l.filter(tired)].filter(s => !this.skipped.has(s.id) && !(kindOf(s.id) === 'song' && app.state.tool === 'arrange'));   // the Arranger is open: that is the same, begun
  }
  sung(p) {
    if (!/^o/.test(p.week) || arranged(p)) return null; const { tracks, pats } = index(p), c = p.clips.find(k => !k.mute && (t => t?.kind === 'audio' && !t.mute && !looping(p, t) && !['drums', 'perc', 'fx'].includes(t.role))(tracks.get(pats.get(k.p).track))); if (!c) return null; const q = pats.get(c.p), n = q.notes[0], s = n && p.samples[tracks.get(q.track).voices[n.x || 0]?.layers[0].y.slice(1)], root = s && (s.of?.src || s.src), { voice } = this.app.tune || {}; if (!root || !voice?.prepare) return null;
    if (!s.of && !this.voices.has(root)) { this.voices.set(root, 'busy'); voice.prepare(root).then(r => { this.voices.set(root, r.notes); voice.quit(r); }, () => this.voices.set(root, [])).then(() => this.later(60)); }
    if (s.of && !s.of.notes) return null; const l = s.of ? unpack(s.of.notes) : this.voices.get(root), beat = p.bpm / 60, k = s.of?.k ?? 1; if (l === 'busy') return l; return l.map(m => ({ t: round(c.t - (c.off || 0) + startOf(m) * k * beat), l: round(Math.max(lasts(m) * k * beat, 0.1)), n: Math.round(pitch(m)) })).filter(m => m.t >= c.t - 0.05 && m.t < c.t + c.len).map(m => ({ ...m, t: Math.max(m.t, 0) }));
  }
  // The mix is worth a look once the song has its shape: before that every new part changes it again.
  mix(p) {
    const d = this.app.doctor, own = /^o/.test(p.week); if (!arranged(p) || !own && !this.remixed(p)) return []; const last = own ? this.closing(p) : []; if (!d || !STOPS) return last;
    if (['busy', 'fixing', 'mending', 'mixing'].includes(d.state)) return [{ id: 'wait', text: d.state === 'mixing' ? 'The song is being mixed' : d.state === 'busy' ? `Mix Doctor is listening${d.at ? `: ${Math.round(d.at * 100)} %` : ''}` : 'Mix Doctor is trying out fixes', wait: true }]; const r = d.result, open = r ? this.unsolved(d) : []; if (r && !d.now) return [...(open.length ? [{ id: `mix:${r.at}`, text: `The song has changed since the check, and ${open.length === 1 ? `one thing was still open: ${open[0].title}` : `${open.length} things were still open`}`, button: 'Check again', run: () => { d.listen(); this.watch(); } }] : []), ...last]; if (!r) return [...(this.listened === p.week || p.brain?.finish ? [] : [{ id: 'mix', text: 'Mix it: every instrument at the right level, and as loud as other songs', button: 'Mix it', run: () => { this.listened = p.week; d.mix(); this.watch(); } }]), ...last];
    const fixes = open.map(x => { if (!d.fix(x)) return { id: `look:${x.id}`, text: x.title, button: 'Look at it', run: () => this.app.shell.show('doctor') }; const steps = () => [...d.steps, { id: x.id, title: x.fix.title, ops: x.fix.ops }]; return { id: `fix:${x.id}`, text: `${x.title}. ${x.fix.title}`, make: () => { const q = d.build(steps()), s = r.stretches.find(k => k.key === x.key) || r.stretches[0]; return q && { project: q, title: x.fix.title, note: x.title, from: s.from, to: Math.min(s.to, s.from + 8 * p.bar) }; }, take: () => d.put(x.fix.title, steps(), x.title) }; }); return [...fixes, ...last];
  }
  unsolved(d) { const after = (d.now || d.last)?.after; return (after ? after.found : d.result.found).filter(x => !d.fixed(x) && !d.agreed(x) && !this.skipped.has(`fix:${x.id}`) && !this.skipped.has(`look:${x.id}`)); }
  remixed(p) { const was = this.app.first.tracks; return p.tracks.some(t => { const o = was.get(t.id); return o !== t && (!o || ['voices', 'vol', 'fx', 'rack', 'strip'].some(k => JSON.stringify(o[k]) !== JSON.stringify(t[k]))); }); }
  closing(p) {
    const { app } = this, s = Math.round(lengthOf(p) * 60 / p.bpm), long = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    const open = app.words?.show && app.state.panel !== 'words' && !this.skipped.has('open') ? unworded(p) : [], many = open.length, count = ['', 'One part', 'Two parts', 'Three parts', 'Four parts', 'Five parts', 'Six parts'][many] || `${many} parts`;
    const wordless = many ? [{ id: 'open', text: `${count} ${many === 1 ? `has a line` : 'have lines'} without words${many < 3 ? ` (${open.map(o => o.name).join(', ')})` : ''}. Write them, or leave them to the band?`, button: 'Write', leave: 'Leave them', stays: true, run: () => app.words.show({ line: { track: open[0].line.track, from: open[0].line.from }, write: !matchMedia('(pointer: coarse)').matches }) }] : [];
    return [...wordless, { id: 'play', text: `Your song is ready, ${long}. Hear it from the start`, button: 'Play', run: () => { app.set({ mode: 'song', looping: false }); app.player.play(0).catch(() => {}); } }, ...(!nameOf(p) && app.songs ? [{ id: 'name', text: 'Give your song a name', button: 'Name it', run: () => app.songs.rename() }] : []), { id: 'save', text: `${nameOf(p) ? `"${nameOf(p)}"` : 'Your song'} is saved. Get it as an MP3`, button: 'Get MP3', stays: true, run: () => { const done = () => { this.skipped.add('save'); this.now(); }; if (!app.mp3?.(done)) { $('#export').click(); done(); } } }, ...(app.clip ? [{ id: 'clip', text: 'Your hook as a video to post, with the picture made of the song', button: 'Make a clip', run: () => app.clip.show() }] : []), ...(app.songs ? [{ id: 'new', text: 'That was a whole song. Begin another one', button: 'New song', run: () => app.songs.begin() }] : [])];
  }
  watch() { clearInterval(this.watching); this.watching = setInterval(() => { this.now(); if (!['busy', 'fixing', 'mending', 'mixing'].includes(this.app.doctor.state)) clearInterval(this.watching); }, 400); }
  now() {
    // showing or hiding the line moves the panels: under a pressed button that would turn a click into a drag
    clearTimeout(this.soon); this.due = this.held; if (this.held) return; if (Object.values(this.app.views).some(v => v.drag)) return this.later(); const after = this.idle ? this.follow.steps : [], l = after.length ? after : this.idle && !this.ghosts ? this.offers : [], was = this.step, step = l[0] || null; this.many = l.length; this.step = step; this.of = this.app.project; if (this.of && this.of !== this.noted && /^o/.test(this.of.week) && !this.app.readOnly && !this.app.takes?.open && arranged(this.of)) { this.noted = this.of; courses.add(this.of.week, shapeOf(this.of)); } if (this.heard && was?.id !== step?.id) this.unhear(true);
    this.dress();
  }
  // one offer at a time: where ghost notes stand, Tab means them
  get ghosts() { const { ghost, app } = this; return Boolean(ghost.idea && ghost.seen && app.state.panel === 'notes'); }

  made(way = 0, s = this.step) { const p = this.app.project; if (!s?.make) return null; if (this.cache?.p !== p || this.cache.id !== s.id) this.cache = { p, id: s.id, ways: new Map() }; const { ways } = this.cache; if (!ways.has(way)) { let r = null; try { r = s.make(way); } catch (e) { console.warn(`next: ${e.stack || e}`); } ways.set(way, r); } return ways.get(way); }
  // a press can come right after an edit, before the offer was renewed: made from the song before it, the step would throw that edit away
  current() { const asked = this.step; if (!asked || this.of === this.app.project) return asked; this.now(); return this.step?.id === asked.id ? this.step : null; }
  take() {
    const s = this.current(), { app } = this; if (!s || s.wait) return; const { player } = app, went = this.heard ? 'heard' : player.playing && 'playing'; this.box.classList.remove('open'); if (s.ripple) { const r = this.made(); if (this.heard) this.unhear(true); if (r) this.follow.take(s, r.project); else this.follow.refuse(s); return this.onward(); } this.rest(); if (this.heard) this.unhear(true); if (s.run) { this.tell(s, true); if (!s.stays) this.skipped.add(s.id); s.run(); return this.later(60); } const kept = app.takes?.open; if (kindOf(s.id) === 'song' && !this.ready(s)) return void this.building(s); const first = this.made(); if (!first) { this.skipped.add(s.id); if (kindOf(s.id) === 'rub') app.say('No single note solves this one. It may be meant like that.'); return this.now(); }
    this.put(s, first, went, kept);
  }
  put(s, first, went, kept) {
    const { app } = this, { player } = app, before = new Set(app.project.patterns.map(q => q.id)), all = [first, ...Array.from({ length: (s.ways || 1) - 1 }, (_, i) => this.made(i + 1, s)).filter(Boolean)]; this.tell(s, true); if (kindOf(s.id) === 'rub') this.skipped.add(s.id); const take = s.take ? s.take() : app.takes?.propose({ tool: 'ghost', title: first.title, about: all.length > 1 ? '' : first.note, versions: all.map(r => ({ title: r.name || '', note: r.note || '', project: r.project })) }); if (!take) { this.skipped.add(s.id); this.now(); return false; }
    for (const q of app.project.patterns) if (!before.has(q.id)) this.ghost.look(q).away = true; if (kindOf(s.id) === 'song') this.land(); this.now();
    if (kindOf(s.id) === 'song' ? went : went === 'heard') player.play(kindOf(s.id) === 'song' ? 0 : first.from).catch(() => {});
    if (kept && !this.said) { this.said = true; app.say('Kept. Each next step keeps the one before; Undo leads back.'); } return true;
  }
  ready(s) { return this.cache?.p === this.app.project && this.cache.id === s.id && this.cache.ways.size >= (s.ways || 1); }
  // three whole songs in one go would hold a slow phone up for two seconds, before it even says that it has begun
  async building(s) {
    const { app } = this, p = app.project; if (this.busy) return; let anew = null; this.busy = true; this.until = Infinity; this.words.textContent = 'Building your song'; announce('Building your song');
    try { for (let way = 0; way < (s.ways || 1); way++) { await new Promise(go => requestAnimationFrame(() => setTimeout(go, 0))); if (app.project !== p) { this.now(); if (app.project.week === p.week && this.step?.id === s.id) anew = this.step; return; } if (this.step?.id !== s.id) return this.now(); this.made(way); } await new Promise(go => setTimeout(go, 0)); if (app.project === p && this.step?.id === s.id) this.take(); } finally { this.busy = false; if (this.until === Infinity) this.rest(0); if (anew) this.building(anew); }   // who goes on playing notes has still pressed Build
  }
  /** as the button Build does, but also where the line would offer something else first or is switched off */
  async whole() {
    const { app } = this, { week } = app.project; if (this.busy || app.readOnly) return false; this.busy = true; this.until = Infinity; this.words.textContent = 'Building your song'; announce('Building your song'); if (this.heard) this.unhear(true);
    try {
      for (;;) { const p = app.project, s = p.week === week ? wholeSong(p, this.before(p)) : null; if (!s) return false; for (let way = 0; way < s.ways && app.project === p; way++) { await new Promise(go => setTimeout(go, 0)); if (app.project === p) this.made(way, s); } await new Promise(go => setTimeout(go, 0)); if (app.project !== p) continue; const first = this.made(0, s); return Boolean(first) && this.put(s, first, app.player.playing && 'playing', app.takes?.open); }
    } finally { this.busy = false; this.rest(0); this.now(); }
  }
  // after a whole song was built, its hook is what the person wants to see and hear first
  land() {
    const { app } = this, p = app.project, hook = p.sections.find(s => s.hook) || p.sections[0], x = app.index; this.ghost.show(null); const clip = ['vocal', 'lead'].flatMap(r => p.tracks.filter(t => t.role === r)).concat(p.tracks).flatMap(t => x.lanes.get(t.id)).find(c => c.t >= hook.t - 0.01 && c.t < hook.t + hook.len); if (clip) app.select([], clip.id);   // its notes are open, but nobody has selected it: Claude takes what is selected for what is meant
    if (!app.player.playing) app.player.seek(hook.t); app.views.song?.zoomTo?.(0, lengthOf(p));
  }
  onward() { this.rest(200); this.now(); this.follow.show(this.step); for (const v of [this.app.views.song, this.app.views.notes]) v.redraw?.(); announce(this.step?.ripple ? `Next: ${this.step.text}` : 'Nothing else follows from this edit'); }
  all() { if (this.heard) this.unhear(true); const n = this.follow.all(); this.onward(); if (n) this.app.say(`Done in ${n} place${n > 1 ? 's' : ''}`, { label: 'Undo', run: () => this.app.undo() }); }
  other() { const s = this.current(); if (!s || s.wait) return; if (this.heard) this.unhear(true); if (s.ripple) { this.follow.refuse(s); return this.onward(); } this.tell(s, false); if (s.id === 'tunes') this.tunesHeard(); this.skipped.add(s.id); this.refused.add(s.id); this.now(); announce(this.step ? `Next: ${this.step.text}` : 'No more ideas for now'); }
  hide() { if (this.heard) this.unhear(true); this.away.add(this.app.project.week); this.remember(); this.now(); }
  // offered once in a song: whoever looked at them, or did not want to, knows where they are
  tunesHeard() { this.heardTunes.add(this.app.project.week); try { localStorage.setItem(`${KEEP}/tunes`, JSON.stringify([...this.heardTunes].slice(-40))); } catch { /* storage can be blocked */ } }
  remember() { try { localStorage.setItem(`${KEEP}/away`, JSON.stringify([...this.away].slice(-40))); } catch { /* storage can be blocked */ } }
  toggle(on = !this.on) { this.on = on; if (on) { this.follow.quiet = false; this.follow.refusals = 0; this.skipped = new Set(); this.away.delete(this.app.project?.week); this.remember(); } try { localStorage.setItem(KEEP, on ? 'on' : 'off'); } catch { /* storage can be blocked */ } this.now(); this.app.say(on ? 'The next step for your song stands below the panels' : 'No next steps are shown'); }
  tell(s, kept) { const k = kindOf(s.id), l = this.learned[k] || [0, 0]; this.learned[k] = kept ? [l[0] + 1, 0] : [l[0], l[1] + 1]; try { localStorage.setItem(`${KEEP}/learned`, JSON.stringify(this.learned)); } catch { /* storage can be blocked */ } this.app.brain?.learn?.('next', { step: k, kept }); }
  // presses that come faster than the next step can be read are meant for the step before
  get calm() { return performance.now() < this.until; }
  rest(ms = 600) { this.until = performance.now() + ms; }
  // in a finished song the line lies over the page: above the bar of an open change, and beside a panel that is open at the side
  place() {
    const el = this.box; if (!el.classList.contains('lies')) { el.style.right = el.style.bottom = el.style.visibility = ''; return; } const of = s => { const e = $(s), r = e && !e.hidden && e.getBoundingClientRect(); return r?.width ? r : null; }, side = of('#tool'), bar = of('#take'), right = side && side.right > innerWidth / 2 ? innerWidth - side.left + 8 : 12, bottom = bar && bar.top > innerHeight / 2 ? innerHeight - bar.top + 8 : 12;
    el.style.right = `${right}px`; el.style.bottom = `${bottom}px`; el.style.visibility = side && side.left < 340 ? 'hidden' : '';
  }
  // the keys belong to what can be seen: something may lie over the line, or the style of a small screen may hide it
  get seen() { const r = this.go.getBoundingClientRect(); return r.width > 0 && getComputedStyle(this.box).visibility !== 'hidden' && this.box.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }
  key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey && !(e.key === 'Tab' && this.step?.ripple) || !/^(Tab|Escape|h|H)$/.test(e.key) || this.ghosts && !this.step?.ripple) return false; const el = document.activeElement, { app } = this, S = app.state, inside = el && Object.values(app.views).some(v => v.scroll?.contains?.(el) || v.host === el); if (inside && el.closest(CONTROL) || !inside && !((!el || el === document.body) && this.near)) return false; if (this.calm && e.key === 'Tab') return true; if (!this.step) return false; this.place(); if (!this.step.wait && !this.seen) return false;
    if (Object.values(app.views).some(v => v.drag)) return false; if (e.key === 'Escape' && (S.panel === 'song' ? S.sel.size > 0 || S.times?.length > 0 : !this.step.ripple || S.draw || S.slide || app.tune?.voice?.sel?.size > 0)) return false; if (e.repeat || this.step.wait) return e.key === 'Tab'; if (e.key === 'Tab' && e.shiftKey) this.all(); else if (e.key === 'Tab') this.take(); else if (e.key === 'Escape') this.other(); else this.hear(); document.body.classList.remove('bykey'); return true;
  }

  hear() {
    if (this.heard) return this.unhear(true); if (!this.current()) return; const r = this.made(), { app } = this, { player } = app; if (!r) return; if (this.ghost.heard) this.ghost.unhear(true); const rest = player.playing ? player.position : player.rest, { home } = player; if (player.playing) player.pause(); this.heard = { base: app.project, rest, home, made: r, whole: kindOf(this.step.id) === 'song' }; player.pattern = null; player.loop = [r.from, Math.max(r.to, r.from + app.project.bar)]; player.update(r.project); this.dress(); app.views.song.heads.classList.toggle('ghost-away', this.heard.whole); player.play(r.from).catch(() => this.unhear());
  }
  unhear(stop) {
    const { app, heard } = this, { player } = app; if (!heard) return; this.heard = null; app.views.song.heads.classList.remove('ghost-away');
    // a start that still waits for its sounds is not playing yet, so pause() would miss it
    if (stop) { if (player.playing) player.pause(); else player.turn++; }
    player.pattern = app.state.mode === 'loop' ? app.state.pattern : null; player.loop = app.state.looping ? app.state.loop : null; player.update(app.project); if (!player.playing) { player.rest = Math.min(heard.rest, lengthOf(app.project)); player.home = heard.home; player.tell('seek'); } this.dress(); if (heard.whole) app.views.song.redraw();
  }

  build() {
    const el = this.box = make('div', 'next'), button = (cls, text, title, run) => { const b = make('button', cls, text); b.type = 'button'; b.title = title; b.onclick = run; return b; }; el.id = 'next'; el.hidden = true; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Next step');
    this.words = make('span', 'next-text'); this.play = button('ic', '', 'Hear it first (H)', () => this.hear()); this.go = button('main', 'Add', '', () => this.calm || this.take()); this.tab = make('kbd', '', 'Tab'); this.not = button('', 'Other', 'Another step', () => this.calm || this.other()); this.shut = button('ic next-shut', '', 'Not in this song', () => this.hide()); this.shut.innerHTML = icon('close'); this.shut.setAttribute('aria-label', 'Not in this song'); const name = button('next-name', 'Next', '', () => { if (el.classList.contains('open')) this.calm || this.take(); else el.classList.add('open'); }); name.tabIndex = -1; el.append(name, this.words, this.play, this.go, this.tab, this.not, this.shut); $('#room').after(el);
  }
  // A line that has room keeps it: were it to lie over the panel all at once, the panel would move away under the hand that has just changed something
  dress() {
    const s = this.step, el = this.box, waits = !s && this.idle && this.ghosts && /^o/.test(this.app.project.week); el.classList.toggle('waits', waits); const gone = !s && !waits, lies = Boolean(s?.ripple) && !/^o/.test(this.app.project.week) && !document.body.classList.contains('nexted'), room = !gone && !lies; el.classList.toggle('lies', lies); if (el.hidden !== gone || document.body.classList.contains('nexted') !== room) { el.hidden = gone; document.body.classList.toggle('nexted', room); requestAnimationFrame(() => { for (const v of Object.values(this.app.views)) v.fit?.(); }); } this.place(); if (!s) return; const wait = Boolean(s.wait), on = Boolean(this.heard), r = on && this.heard.made, text = !on ? s.text : kindOf(s.id) === 'song' ? `Hearing bars ${Math.round(r.from / this.app.project.bar) + 1} to ${Math.round(r.to / this.app.project.bar)} of the new song. It becomes yours when you press Build` : `Hearing it, not in your song yet: ${s.text}`; if (this.words.textContent !== text) { this.words.textContent = text; this.words.title = text; } this.play.hidden = !s.make; this.go.hidden = this.not.hidden = this.tab.hidden = wait; this.go.textContent = s.button || (/^(fix|rub)$/.test(kindOf(s.id)) ? 'Fix' : kindOf(s.id) === 'look' ? 'Do it' : kindOf(s.id) === 'song' ? 'Build' : 'Add'); this.not.textContent = s.leave || 'Other'; this.not.title = s.leave ? 'The band plays there, nobody sings' : 'Another step'; this.not.disabled = this.many < 2;
    if (this.play.dataset.on !== String(on)) { this.play.dataset.on = String(on); this.play.innerHTML = icon(on ? 'stop' : 'play'); this.play.setAttribute('aria-label', on ? 'Stop' : 'Hear it first'); this.play.setAttribute('aria-pressed', String(on)); }
  }
}
