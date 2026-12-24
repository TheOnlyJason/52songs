import { linesOf } from '../score.js';
import { ask } from '../ask.js';
import { nameOf } from '../naming.js';
import { entitle, lay } from './fit.js';
import { whereNow } from './keep.js';
import * as S from './song.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; }, button = (text, run, cls = '') => { const b = el('button', cls, text); b.onclick = e => { e.stopPropagation(); run(e); }; return b; };
const NAMES = { HOOK: 'the hook', PRE: 'the pre-chorus', BRIDGE: 'the bridge', 'LAST HOOK': 'the last hook', TAG: 'the last words' }, called = id => NAMES[id] || id.toLowerCase().replace(/^pre (\d)/, 'pre-chorus $1');

/** how the last try went, for "What works here": times in seconds and counts, no word of the song. In the browser as well as in the song, because a try that failed changes no song */
export const TRIED = { key: '52songs-studio/words-tried', keep(how) { try { localStorage.setItem(this.key, JSON.stringify(how)); } catch { /* storage can be blocked */ } }, get(p) { let own = null; try { own = JSON.parse(localStorage.getItem(this.key)); } catch { /* storage can be blocked */ } const song = p?.brain?.words?.how; return own && (!song || own.at >= song.at) ? own : song || null; } };
/** what it says there: {is, text, code}; null: never tried */
export function tried(how) {
  if (!how) return null; const { first, hook, whole, parts: [got, of] = [0, 0], short = 0, end, read } = how, s = x => x === undefined ? 'never' : `after ${Math.round(x)} s`, bad = of - got + short; if (!got) return { is: 'no', text: end === 'cancelled' ? `Stopped ${s(whole)}, before the first part had come.` : `Nothing came back (${s(whole)}).`, code: end || 'empty' };
  return { is: bad || end ? 'part' : 'yes', text: `First words ${s(first)}, the hook in the song ${s(hook)}, all of it ${s(whole)}. ${bad ? `${bad} of ${of} parts ${bad === 1 ? 'was' : 'were'} missing or had lines missing.` : `All ${of} parts were whole.`}${read ? ` The second reading took ${Math.round(read.took)} s and changed ${read.lines} ${read.lines === 1 ? 'line' : 'lines'}.` : ''}`, code: [`at ${how.at}`, end, `${short} short`].filter(Boolean).join(', ') };
}
/** the words of a whole song from one sentence. `now`: what was written last and can still be chosen part by part: {week, track, base, about, title, story, slots, parts: Map id -> {ways: [lines], at, on}, merge} */
/** its section is still in the song */
const now_ = (w, s) => Boolean(whereNow(w.now.first, w.app.project, s.section));
export class Whole {
  constructor(sheet) { this.sheet = sheet; this.app = sheet.app; this.now = null; this.open = false; this.about = ''; this.wait = null; this.serial = 0; }
  forget() { this.wait?.stop.abort(); this.now = null; this.open = false; this.about = ''; this.wait = null; }
  /** nothing else has changed the song since: the parts can be put together anew from the song before */
  get fresh() { return this.now && this.app.model.last?.merge === this.now.merge; }
  begin() { this.open = true; this.sheet.draw(); this.field?.focus({ preventScroll: true }); this.sheet.page.scrollTop = 0; }

  /** the song with all parts that are chosen, over the song as it was */
  built() {
    const { now } = this; let q = now.base; const find = (q, from) => linesOf(q, 0, Infinity, { track: now.track, tune: true }).find(l => Math.abs(l.from - from) < 0.02), said = new Map();
    for (const s of now.slots) { const part = now.parts.get(s.id), text = part?.on && part.ways[part.at]; if (!text) continue; said.set(s.id, text); if (now.laid.has(s.id)) continue; for (const i of [s.section, ...s.also]) { const at = now.moved.get(i), lines = i === s.section ? s.lines.map(l => l.line) : now.tune[i]; if (at) s.lines.forEach((l, k) => { if (!text[k] || l.fixed || !lines[k] || lines[k].text) return; const line = find(q, lines[k].from + at.by); if (line && (!line.text || now.over.has(s.id))) q = lay(q, line, text[k], { where: 'here' }).project; }); if (at && text.some(Boolean) && i !== s.section) for (const [k, l] of lines.slice(s.lines.length).entries()) { const line = !l.text && find(q, l.from + at.by); if (line && (!line.text || now.over.has(s.id))) q = lay(q, line, S.onward(text, k, l.syl.length, now.title), { where: 'here' }).project; } } }
    const hook = now.slots.find(s => s.role === 'hook'), row = hook && now.title ? S.titleRow(said.get(hook.id) || [], now.title) : -1, spot = row >= 0 && now.moved.get(hook.section), title = spot && find(q, hook.lines[row].line.from + spot.by); if (title?.text) q = entitle(q, title);
    const words = { ...(q.brain?.words?.rest ? { rest: q.brain.words.rest } : {}), about: now.about, ...(now.title ? { title: now.title } : {}), ...(now.story ? { story: now.story } : {}), ...(now.how ? { how: now.how } : {}) }; return said.size ? { ...q, brain: { ...q.brain, words } } : q;
  }
  /**
   * The person has changed something else since. What is in the song stays there as it is, and what still comes is laid onto the song as it is now, found by its sections.
   * `again`: a part that is written anew, over its words of before
   */
  rebase(again = null) {
    const { now, app } = this, p = app.model.project; now.base = p; for (const [id, x] of now.parts) if (x.on && id !== again) now.laid.add(id); if (again) { now.laid.delete(again); now.over.add(again); } now.moved = new Map(now.first.sections.map((_, i) => [i, whereNow(now.first, p, i)])); now.merge = `whole ${++this.serial} ${Date.now()}`;
  }
  put(label = 'words of the song') { const { now, app, sheet } = this; if (app.readOnly) app.set({ side: 'mine' }); sheet.quiet = true; try { app.edit(label, () => this.built(), { merge: now.merge, long: true, quiet: true }); } finally { sheet.quiet = false; } sheet.told = null; sheet.draw(); }

  async write(sentence) {
    const { app, sheet } = this, p = app.project, singer = sheet.singer; sentence = sentence.trim().replace(/\s+/g, ' '); if (!sentence || this.wait || app.readOnly) return app.readOnly ? app.edit() : undefined; if (!singer) return app.say('There is no tune yet to put words on. Write a line below, a tune comes with it.');
    const slots = S.planOf(p, singer.id).filter(s => s.lines.some(l => !l.fixed)); if (!slots.length) return app.say('Every line has words already. “Another way” in the menu of a section writes it anew.'); sheet.leave(); this.about = sentence;
    const all = linesOf(p, 0, Infinity, { track: singer.id, tune: true }), tune = p.sections.map((_, i) => all.filter(l => sheet.sectionOf(p, l) === i && (l.syl.length > 1 || l.text))), given = this.styled(p.title) ? '' : nameOf(p);
    this.now = { week: app.state.week, track: singer.id, base: p, first: p, laid: new Set(), over: new Set(), moved: new Map(p.sections.map((_, i) => [i, { i, by: 0 }])), about: sentence, title: given, story: '', slots, tune, parts: new Map(), merge: `whole ${++this.serial} ${Date.now()}` }; const { now } = this, stop = new AbortController(), t0 = performance.now(), secs = () => Math.round((performance.now() - t0) / 100) / 10, how = now.how = { at: new Date().toISOString().slice(0, 16), parts: [0, slots.length], short: 0 }, end = why => { how.whole = secs(); how.parts[0] = now.parts.size; how.short = slots.filter(s => now.parts.has(s.id) && now.parts.get(s.id).ways[0].filter(Boolean).length < s.lines.length).length; if (why) how.end = why; TRIED.keep(how); }; this.wait = { stop, id: null }; sheet.follows = false; this.tell('Claude thinks about the story. The hook comes first, in one or two minutes.'); sheet.page.scrollTop = 0;
    const take = (text, last = false) => { if (text) how.first ??= secs(); if (this.now !== now || stop.signal.aborted) return; const r = S.readSong(text, slots, last); if (now.parts.size ? !this.fresh : app.model.project !== now.base) this.rebase(); if (r.title && !given) now.title = r.title; if (r.story) now.story = r.story; let more = false; for (const id of r.done) { const l = r.texts.get(id); if (!l?.some(Boolean) || now.parts.has(id)) continue; now.parts.set(id, { ways: [l], at: 0, on: true }); more = true; } const next = [...r.texts.keys()].find(id => !r.done.has(id)); if (more) { how.hook ??= secs(); if (!last) this.put(); } if (more || next !== this.wait?.id) { if (this.wait) this.wait.id = next; this.tell(next ? `Now ${called(next)}…` : 'Almost there…'); } };
    try { const a = await ask([{ role: 'user', content: S.question(p, slots, sentence, { title: given, notes: (p.brain?.notes || []).map(n => n.text).filter(Boolean).slice(0, 6) }) }], { signal: stop.signal, tier: 'complex', onText: take }); take(a.text, true); this.wait = null; end(a.cut ? 'cut' : ''); if (this.now !== now) return; if (now.parts.size) this.put(); if (!now.parts.size) { this.now = null; this.tell(''); app.say('Claude sent no words back. Say the sentence differently, or try it again.'); return; } this.done(); }
    catch (e) { this.wait = null; end(e.code || 'error'); if (this.now !== now) return; if (e.gone) sheet.claude = false; if (!e.stopped) app.say(now.parts.size ? `${e.message} The parts that had come are in the song.` : e.message); if (!now.parts.size) this.now = null; else this.check(); sheet.draw(); }
  }
  styled(title) { return this.app.songs?.styled?.(title) || /^(trap|pop|lo-?fi|house|r&b|boom ?bap|drill|afro|reggaeton|pop punk|ballad|synthwave|drum (?:and|&) bass|disco|amapiano|folk)( \d+)?$/i.test(title); }
  done() { this.check(); this.open = true; this.sheet.draw(); const { now, app } = this, n = now.parts.size; const said = `The words of ${n} ${n === 1 ? 'part' : 'parts'} are in the song`, { page } = this.sheet; if (page.scrollTop > 40) app.say(said, { label: 'What it became', now: true, run: () => { app.shell.go('words'); page.scrollTop = 0; } }); else app.announce(said); const h = now.slots.find(s => s.role === 'hook') || now.slots[0]; if (!app.player.playing) app.do.song.later(h.lines[0].line.from + (now.moved.get(h.section)?.by || 0)); }
  texts(all = false) { const m = new Map(); for (const [id, x] of this.now.parts) if (all || x.on) m.set(id, x.ways[x.at]); return m; }
  check() { const { now } = this; now.bad = S.faults(now.base, now.slots, this.texts(), { sentence: now.about, title: now.title }); }

  // ---------------------------------------------------------------- part by part
  slotOf(section) { const { now, app } = this; return now && now.week === app.state.week ? now.slots.find(s => now.parts.has(s.id) && whereNow(now.first, app.project, s.section)?.i === section) || null : null; }
  toggle(slot) { const x = this.now.parts.get(slot.id); x.on = !x.on; this.check(); this.put(x.on ? 'words of a part' : 'words of a part away'); }
  turn(slot, d) { const x = this.now.parts.get(slot.id); x.at = (x.at + d + x.ways.length) % x.ways.length; x.on = true; this.check(); this.put(); }
  async another(slot) {
    const { app, now } = this; if (this.wait) return; const x = now.parts.get(slot.id), stop = new AbortController(); this.wait = { stop, id: slot.id, one: true }; this.tell(`Claude writes ${called(slot.id)} another way…`);
    try { const a = await ask([{ role: 'user', content: S.again(now.base, slot, now.slots, this.texts(true), { sentence: now.about, story: now.story, title: slot.role === 'hook' ? '' : now.title, tried: x.ways }) }], { signal: stop.signal, tier: 'complex' }); this.wait = null; if (this.now !== now) return; const l = S.readLines(a.text, slot); if (!l.some(Boolean)) return void app.say('Claude sent no words back. Try it again.'); if (!this.fresh || now.laid.has(slot.id)) this.rebase(slot.id); x.ways.push(l); x.at = x.ways.length - 1; x.on = true; if (slot.role === 'hook' && now.title && S.titleRow(l, now.title) < 0) now.title = l.find(Boolean).replace(/[,.;:!?]+$/, ''); this.check(); this.put(); }
    catch (e) { this.wait = null; if (!e.stopped) app.say(e.message); } finally { this.sheet.draw(); }
  }
  async mend() {
    const { app, now } = this; if (this.wait) return; const bad = (now.bad || []).slice(0, 16), stop = new AbortController(), count = l => l.reduce((n, f) => n + f.why.length, 0); this.wait = { stop, id: null, one: true }; const t0 = performance.now(); this.tell('Claude reads the song once more, as somebody who hears it for the first time…');
    try {
      const a = await ask([{ role: 'user', content: S.mending(now.base, now.slots, this.texts(), bad, { sentence: now.about, story: now.story, title: now.title }) }], { signal: stop.signal, tier: 'complex' }); this.wait = null; if (this.now !== now) return; const next = new Map(), of = id => next.get(id) || now.parts.get(id)?.ways[now.parts.get(id).at]; let n = 0; for (const m of S.readMended(a.text, now.slots).slice(0, 12)) { const l = of(m.id), was = l?.[m.row]; if (!was || !now.parts.get(m.id).on || was === m.text) continue; const with_ = t => { const all = this.texts(); for (const [k, v] of next) all.set(k, v); all.set(m.id, l.map((x, i) => i === m.row ? t : x)); return all; }; if (count(S.faults(now.base, now.slots, with_(m.text), { sentence: now.about, title: now.title })) > count(S.faults(now.base, now.slots, with_(was), { sentence: now.about, title: now.title })) + 1) continue; next.set(m.id, l.map((x, i) => i === m.row ? m.text : x)); n++; }
      if (!this.fresh) this.rebase(); for (const id of next.keys()) if (now.laid.delete(id)) now.over.add(id); for (const [id, l] of next) { const x = now.parts.get(id); x.ways.push(l); x.at = x.ways.length - 1; } now.read = true; if (now.how) { now.how = { ...now.how, read: { took: Math.round((performance.now() - t0) / 100) / 10, lines: n } }; TRIED.keep(now.how); } this.check(); this.put(); app.say(n ? `${n} ${n === 1 ? 'line is' : 'lines are'} new. The earlier ones are under “2 of 2”` : 'Nothing better came back. The lines stay as they are.');
    } catch (e) { this.wait = null; if (!e.stopped) app.say(e.message); } finally { this.sheet.draw(); }
  }

  // ---------------------------------------------------------------- what the page shows of it
  tell(text) { this.saying = text; const s = this.box?.querySelector('.saying'); if (s && this.wait) { s.textContent = text; this.app.announce(text); } else this.sheet.draw(); }
  /** the card above the sheet */
  card() {
    const { now, wait, app, sheet } = this, box = this.box = el('section', 'whole'); if (wait) { const row = el('div', 'acts'); box.classList.add('waiting'); box.append(el('p', 'saying', this.saying)); row.append(button('Stop', () => wait.stop.abort())); box.append(row); return box; }
    if (now?.parts.size && this.open) {
      const l = now.bad || [], row = el('div', 'acts'), named = now.title && app.project.title !== now.title; box.append(el('b', 'title', now.title || 'The words of your song')); if (now.story) box.append(el('p', 'story', now.story)); if (l.length) box.append(el('p', 'saying off', `${l.length} ${l.length === 1 ? 'line does' : 'lines do'} not sing well yet, marked below`)); if (l.length || !now.read) { const b = button('Read it once more and mend it', () => this.mend(), 'main'); b.title = 'Claude reads the words like somebody who hears them for the first time, and gives new words to the lines that trip'; row.append(b); }
      if (named) row.append(button(`Call the song “${now.title}”`, () => { const title = now.title.slice(0, 60); if (app.edit('rename the song', p => ({ ...p, title }))) app.say(`The song is called ${title} now`); })); row.append(button('Another story', () => { this.open = true; this.about = now.about; this.now = null; sheet.draw(); this.field?.focus(); }), button('Close', () => { this.open = false; sheet.draw(); })); box.append(row); return box;
    }
    const f = this.field = el('textarea', 'about'); Object.assign(f, { rows: 2, value: this.about || app.project.brain?.words?.about || '', maxLength: 600, placeholder: 'I moved out and kept the wrong keys', spellcheck: false }); f.oninput = () => { this.about = f.value; }; f.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); this.write(f.value); } else if (e.key === 'Escape') { this.open = false; sheet.draw(); sheet.page.focus(); } };
    const lab = el('label', '', 'What is your song about? One sentence is enough.'), row = el('div', 'acts'); lab.append(f); row.append(button('Write the words of the whole song', () => this.write(f.value), 'main'), button('Close', () => { this.open = false; this.shut = true; sheet.draw(); })); box.append(lab, el('small', '', `Claude writes them onto the tunes that are there, the hook first.${linesOf(app.project).length ? ' Your own lines stay.' : ''}`), row); return box;
  }
  /** what can be done with the words of one section, beside its name */
  tools(section) {
    const s = this.slotOf(section); if (!s || !now_(this, s)) return []; const x = this.now.parts.get(s.id), out = [], n = x.ways.length, off = Boolean(this.wait), add = b => { b.disabled = off; out.push(b); return b; }; if (this.fresh && !this.now.laid.has(s.id)) { const keep = add(button(x.on ? 'In the song' : 'Left out', () => this.toggle(s), 'keep')); keep.setAttribute('aria-pressed', String(x.on)); keep.title = x.on ? 'Take these words out again' : 'Put these words in again'; }
    if (n > 1 && this.fresh && !this.now.laid.has(s.id)) { const b = add(button('', () => this.turn(s, 1), 'which')); b.textContent = `${x.at + 1} of ${n}`; b.title = 'The other words for this part'; b.setAttribute('aria-label', `Words ${x.at + 1} of ${n}, show the others`); } if (this.sheet.claude) add(button('Another way', () => this.another(s))); return out;
  }
  /** why a line does not sing well, or '' */
  fault(line) { if (!this.now?.bad?.length) return ''; for (const b of this.now.bad) { const s = this.now.slots.find(x => x.id === b.id), at = whereNow(this.now.first, this.app.project, s.section); if (at && line.text === b.text && Math.abs(s.lines[b.row].line.from + at.by - line.from) < 0.02 && s.lines[b.row].line.track === line.track) { const w = b.why.join(', '); return w[0].toUpperCase() + w.slice(1); } } return ''; }
}
