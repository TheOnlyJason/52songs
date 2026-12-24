import { apply, joined, places, tracksNamed, where } from '../ops.js';
import { toText, wordsOf } from '../score.js';
import { index } from '../model.js';
import { length, worries } from './check.js';
import { blockLevels } from './digest.js';
import { measure, told } from './listen.js';
import { HELP } from '../ops.js';
import { cut } from './need.js';
import { NAMES } from './named.js';
import { carriedOver } from './carry.js';
import { hearFirst } from '../mixer/names.js';
import { settingsIn } from '../mixer/op.js';

const list = x => Array.isArray(x) ? x : typeof x === 'string' && /^\s*\[/.test(x) ? JSON.parse(x) : x === undefined || x === null || x === '' ? [] : [x], LOOK = 9000;
const ops = x => { let l; try { l = typeof x === 'string' ? JSON.parse(x) : x; } catch { throw new Error('"ops" could not be read. It is a list: [{"op": "level", "tracks": "Bass", "bars": "Chorus 1", "db": 2}]'); } l = Array.isArray(l) ? l : l && typeof l === 'object' ? [l] : []; if (!l.length) throw new Error('"ops" is empty: give the list of operations'); return l; };

const fits = (a, b) => a.bar === b.bar && a.sections.length === b.sections.length && a.sections.every((s, i) => s.t === b.sections[i].t && s.len === b.sections[i].len && s.name === b.sections[i].name);
function gone(a, b) { const lines = p => { const x = index(p); return p.clips.filter(c => !c.mute).map(c => x.pats.get(c.p)).filter(q => q.notes.some(n => n.w)).map(q => wordsOf(q.notes)); }, all = lines(b).join(' '), l = [...new Set(lines(a))].filter(s => s && !all.includes(s)); return l.length > 6 ? `${l.length} lines` : l.map(s => `"${s.slice(0, 80)}"`).join(', '); }

export class Turn {
  constructor(project, { on = () => {}, sounds = null, note = null, render = null, press = null, current = () => null, full = null, program = true, locked = false, before = null, within = [] } = {}) { this.before = before; this.within = within; this.render = render; this.press = press; this.current = current; this.full = full; this.program = program; this.presses = []; this.base = project; this.versions = new Map(); this.on = on; this.sounds = sounds; this.note = note; this.locked = locked; this.used = 0; this.running = 0; this.quiet = 0; this.trouble = false; }
  get now() { return this.last ? this.versions.get(this.last).project : this.base; }
  tools() {
    const wrap = fn => async (input, context) => { this.used++; if (context?.signal?.aborted) throw new Error('stopped'); if (!this.running && Date.now() - this.quiet > 250) this.trouble = false; this.running++; try { return await fn(input || {}, context); } catch (e) { this.trouble = true; throw e; } finally { this.running--; this.quiet = Date.now(); } };   // the calls of one round come at once; the next round is seconds away
    return [
      { name: 'look', description: 'The exact notes of instruments in a stretch of the song, as they are now (after your changes, if you made some). Use it only for notes that you need and that are not in the conversation yet.', inputSchema: { type: 'object', properties: { bars: { type: 'string', description: '"52-67", a section, or "all"' }, tracks: { type: 'array', items: { type: 'string' }, description: 'instruments by name; all when left out' }, ...(this.within.length ? { version: { type: 'integer', description: 'the number of one of the VERSIONS, to read that instead' } } : {}) }, required: ['bars'] }, execute: wrap(o => this.look(o)) },
      this.render && { name: 'listen', description: 'Measures up to 24 seconds of the song as it is now: how loud every instrument is against the whole, where its energy sits, whether the tune comes through the others. "against": a second place to compare with (a verse for a chorus). Takes 5 to 15 seconds. For questions of balance, loudness, muddiness, or why something does not work when the notes do not explain it; not for wishes about notes.', inputSchema: { type: 'object', properties: { bars: { type: 'string', description: '"35-50" or a section' }, against: { type: 'string', description: 'another place, to compare' } }, required: ['bars'] }, execute: wrap((o, c) => this.listen(o, c)) },
      !this.locked && { name: 'change', description: 'Changes the song with a list of operations (see the instructions). Returns what was done, what failed and why, and what might be wrong now. When something failed, the rest has been done: send only what is missing. ', inputSchema: { type: 'object', properties: { title: { type: 'string', description: 'what is different, for the person: up to 60 characters' }, ops: { type: 'array', items: { type: 'object', properties: { op: { type: 'string' } }, required: ['op'] } }, version: { type: 'integer', enum: [1, 2], description: '2: another version beside the first, also from the song as the person has it. Leave it out when there is only one' }, ...(this.before ? { instead: { type: 'boolean', description: 'true: in place of your last change, which was not right; begins from the song before it' } } : {}), again: { type: 'boolean', description: 'true: forget what you changed in this version and begin from the song as the person has it' }, answer: { type: 'string', description: 'your whole answer to the person, with the "Next:" line. Give it with the last tool you use: when that works, you are finished. Leave it out only when you have to see the result first' } }, required: ['title', 'ops'] }, execute: wrap(async (o, context) => { await this.listenFirst(o, context?.signal); return this.change(o); }) },
      !this.locked && this.sounds && { name: 'find_sounds', description: 'Searches the sound library for the operations "sound" and "add_track". Returns ids with names and what they are like.', inputSchema: { type: 'object', properties: { text: { type: 'string', description: 'a kind and what it should be like: "dark 808", "soft pad"' } }, required: ['text'] }, execute: wrap(o => this.find(o)) },
      this.press && { name: 'press', description: `Uses the studio itself, as the person would with the mouse. It happens when your answer is there. What only the person may do (recording, files, other songs) becomes a button in your answer: say that it is there. ${this.program ? 'The names, and what goes with them, are in the instructions under THE STUDIO\'S OWN TOOLS.' : `Names: ${Object.keys(NAMES).join(', ')}. "open" with to: Mixer, Notes, Sound Finder, Arranger, Mix Doctor, Recording, Changes ... A wrong use explains itself.`}`, inputSchema: { type: 'object', properties: { name: { type: 'string' }, to: { type: 'string' }, bars: { type: 'string', description: 'bars or a section' }, track: { type: 'string', description: 'for "open" and "fix voice": which instrument or recording' }, answer: { type: 'string', description: 'your whole answer to the person, with the "Next:" line. Give it with the last tool you use: when that works, you are finished. Leave it out only when you have to see the result first' } }, required: ['name'] }, execute: wrap(o => this.use(o)) },
      !this.locked && this.note && { name: 'remember', description: 'Writes down an aim or a lasting wish of the person for this song ("the hook should hit hardest"), so that it counts from now on. Only for what they said themselves and what goes beyond this one change.', inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] }, execute: wrap(o => { const s = String(o.text || '').trim(); if (!s) throw new Error('"text" is empty'); (this.kept ||= []).push(s.slice(0, 300)); this.on('remember'); return 'Written down.'; }) },
    ].filter(Boolean);
  }
  /** Every round reads everything again. When the answer came with a tool that worked, the page ends the question there, unless another tool of the same round failed: the answer was written before anybody knew. */
  async end(o, result) {
    const text = typeof o.answer === 'string' ? o.answer.trim() : ''; if (!text) return result; this.said = text; this.ending = (this.ending || 0) + 1; await new Promise(ok => setTimeout(ok, 60)); while (this.running > this.ending && !this.trouble) await new Promise(ok => setTimeout(ok, 30));
    if (this.trouble || !this.on('finished', { text: this.said })) { this.ending--; return result; } return new Promise(() => {});
  }
  use(o) {
    const it = { name: String(o.name || ''), ...(o.to === undefined || o.to === null ? {} : { to: String(o.to).toLowerCase().replace(/\s*\([^)]*\)/g, '').trim() }), ...(o.bars ?? o.section ? { bars: String(o.bars ?? o.section) } : {}), ...(o.track ? { track: String(o.track) } : {}), loose: true }, how = this.press(it, this); if (how.no) throw new Error(how.no); if (this.presses.length >= 4) throw new Error('Four at a time are the most'); this.on('press', it);
    this.presses.push({ ...it, button: how.button }); return this.end(o, how.button ? `It is a button in your answer now: "${how.label}". ${how.why}` : 'It will be done when your answer is there, and the page tells the person what came of it. You will not see the result in this answer, so promise none.');
  }
  older(n) { const v = this.within[Number(n) - 1]; if (!v) throw new Error(this.within.length ? `There is no version ${n}: they go from 1 to ${this.within.length}` : 'There is no other version of the song now'); return v; }
  look(o) {
    const p = o.version ? this.older(o.version).project : this.now, spans = places(p, o.bars), names = list(o.tracks ?? o.track), tracks = names.length ? tracksNamed(p, names) : p.tracks; this.on('look', { tracks: names.length ? tracks.map(t => t.name) : [], where: where(p, spans) }); let size = 0; const out = [], left = [];
    for (const t of tracks) { if (t.kind === 'audio') { out.push(`${t.name}: a recording, no notes`); continue; } const at = spans.map(x => [x.from, x.to]), s = [blockLevels(p, t.id, at), ...toText(p, t.id, at)].filter(Boolean).join('\n') || 'silent there'; if (size + s.length > LOOK) { left.push(t.name); continue; } size += s.length; out.push(`${t.name}\n${s}`); }
    if (!size && left.length) throw new Error('That is too much at once: ask for fewer bars or instruments'); return out.join('\n\n') + (left.length ? `\n\nToo much for one answer, left out: ${left.join(', ')}` : '');
  }
  change(o) {
    if (this.presses.some(p => /^(?:undo|redo)$/.test(p.name))) throw new Error('You pressed undo or redo in this answer. That is done first, when the answer is there, and this change would be made from the song before it. Change the song in your next answer');
    if (o.instead && this.before && !this.instead && !this.versions.size) { this.instead = true; this.base = this.before; }
    const l = this.list(o), key = Number(o.version) === 2 ? 2 : 1, had = !o.again && this.versions.get(key), from = had ? had.project : this.base, title = (typeof o.title === 'string' && o.title.trim() || had?.title || 'Change by Claude').slice(0, 80); this.on('change', { title });
    const r = apply(from, l), done = r.project !== from; if (done || o.again) { if (done) { const ran = r.done.map(d => l[d.n - 1]); this.versions.set(key, { title, project: r.project, ops: [...(had?.ops || []), ...ran], lines: [...(had?.lines || []), ...r.done.map(d => d.text)], spans: r.moved ? r.spans : joined([...(had?.spans || []), ...r.spans]), moved: Boolean(had?.moved || r.moved) }); this.last = key; } else { this.versions.delete(key); this.last = [...this.versions.keys()].pop() ?? null; } }
    const out = []; if (r.done.length) out.push('Done:', ...r.done.map(d => `${d.n}. ${d.text}`)); if (r.failed.length) out.push(`Not done${r.done.length ? ' (everything else is, do not send that again)' : ''}:`, ...r.failed.map(f => `${f.n}. ${f.op}: ${f.why}`)); for (const name of new Set(r.failed.map(f => f.op))) if (cut(name, this.full)) { out.push(`In full: ${HELP[name]}`); this.full.add(name); }
    this.bad = false; if (done) { const bad = worries(this.base, r.project, { moved: this.versions.get(key).moved }), len = length(this.base, r.project); if (len) out.push(`${len}.`); const lost = gone(this.base, r.project); if (lost) out.push(`No longer sung: ${lost}.`); if (r.moved) out.push(`Sections now: ${r.project.sections.map(s => `${s.name} ${Math.round(s.t / r.project.bar) + 1}-${Math.round((s.t + s.len) / r.project.bar)}`).join(', ')}.`); this.bad = bad.length > 0; if (bad.length) out.push('Check these, unless you meant them:', ...bad.map(w => `- ${w}`)); } else if (r.done.length) out.push('The song is the same as before: nothing to hear.');
    if (done) this.on('ready'); const text = out.join('\n'); if (!done || r.failed.length || this.bad) { this.trouble = true; return text; } return this.end(o, text);
  }
  /** ready settings of the mixer go by how an instrument sounds, and the operations cannot wait for that */
  list(o) { return ops(o.ops).map(x => x?.op === 'take_over' ? { ...x, version: this.older(x.version).id } : x); }
  /** the song that a change starts from, as change() will take it */
  from(o) { const fresh = o.instead && this.before && !this.instead && !this.versions.size, had = !o.again && this.versions.get(Number(o.version) === 2 ? 2 : 1); return { had, song: had ? had.project : fresh ? this.before : this.base }; }
  /** Ready settings are fitted to what is heard, and apply() cannot wait. So every one of them is measured where the list has got to: the instrument may only come with the operations before it. */
  async hear(song, list, signal) {
    if (!this.render || !list.some(o => o?.op === 'effect' && o.named !== undefined)) return; let p = song, done = 0; const missed = [];
    for (const [k, o] of list.entries()) { if (o?.op !== 'effect' || o.named === undefined) continue; p = apply(p, list.slice(done, k), { most: Infinity }).project; done = k; const l = settingsIn(p, [o], tracksNamed); if (!l.length) continue; missed.push(...l); await hearFirst(p, l, this.render, signal); if (signal?.aborted) return; }
    await hearFirst(apply(p, list.slice(done), { most: Infinity }).project, missed, this.render, signal);   // the notes can come after the setting
  }
  async listenFirst(o, signal) {
    let list; try { list = this.list(o); } catch { return; } const { had, song } = this.from(o); await this.hear(song, list, signal); await this.hearAgain(this.current(), signal, [...(had?.ops || []), ...list]);
  }
  /** what the person has changed meanwhile can be the sound that a setting was fitted to */
  async hearAgain(now, signal, list = null) {
    if (!now || now === this.base) return; for (const l of list ? [list] : [...this.versions.values()].map(v => v.ops)) { const there = fits(now, this.base) ? l : carriedOver(l, this.base, now)?.ops; if (there) await this.hear(now, there, signal); }
  }
  async listen(o, context) {
    const p = this.now, most = Math.max(Math.floor(24 * p.bpm / 60 / p.bar), 1) * p.bar, spots = [o.bars, o.against].filter(x => x !== undefined && x !== null && x !== '').map(x => { const [s] = places(p, x), to = Math.min(s.to, s.from + most); return { from: s.from, to, name: `${where(p, [s])}${to < s.to ? ` (its first ${Math.round(to / p.bar - s.from / p.bar)} bars)` : ''}` }; }), out = []; if (!spots.length) throw new Error('Which bars? Give "bars"');
    for (const s of spots) { this.on('listen', { where: s.name }); let parts; try { parts = await this.render(p, { from: s.from, to: s.to, signal: context?.signal }); } catch (e) { throw new Error(e?.name === 'NotSupportedError' ? 'This browser cannot measure. Go by the notes and settings' : 'Measuring did not work this time. Go by the notes and settings'); } out.push(await measure(p, parts)); }
    return told(p, out, spots.map(s => s.name));
  }
  find(o) { const text = String(o.text || ''); this.on('sounds', { text }); const l = this.sounds(text, { limit: 8, project: this.now }); return l.length ? l.map(({ sound, why }) => `${sound.id}: ${sound.name} (${sound.kind}${why ? `; ${why}` : ''})`).join('\n') : 'Nothing found. Try a kind: 808, bass, kick, snare, clap, hat, keys, piano, pad, strings, pluck, bell, lead.'; }
  /** the versions on top of the song as it is by now. from: how many operations of each version are in it already */
  settle(current = this.base, from = null) {
    const out = []; for (const v of [...this.versions].sort((a, b) => a[0] - b[0]).map(e => e[1])) { if (current === this.base) { out.push(v); continue; } let ops = from ? v.ops.slice(from.get(v) ?? 0) : v.ops, gone = []; if (!ops.length) continue; if (!fits(current, this.base)) { if (from) return null; const c = carriedOver(ops, this.base, current); if (!c) return null; ({ ops, gone } = c); }
      const r = apply(current, ops, { most: Infinity }); if (r.failed.length) return null; out.push({ ...v, project: r.project, lines: [...r.done.map(d => d.text), ...(gone.length ? [`${gone.length} ${gone.length === 1 ? 'bar that is' : 'bars that are'} no longer in the song left out`] : [])], spans: r.spans, moved: v.moved || r.moved }); }
    return out.filter(v => v.project !== current);
  }
}
