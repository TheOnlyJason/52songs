// One question to Claude: the tools it may use, and the versions of the song it makes with them. Nothing reaches the song itself before the end (settle). Without a page, so that trials run the same code.
import { apply, joined, places, tracksNamed, where } from '../ops.js';
import { toText, wordsOf } from '../score.js';
import { index } from '../model.js';
import { length, worries } from './check.js';
import { measure, told } from './listen.js';

const list = x => Array.isArray(x) ? x : typeof x === 'string' && /^\s*\[/.test(x) ? JSON.parse(x) : x === undefined || x === null || x === '' ? [] : [x], LOOK = 9000;
const ops = x => { let l; try { l = typeof x === 'string' ? JSON.parse(x) : x; } catch { throw new Error('"ops" could not be read. It is a list: [{"op": "level", "tracks": "Bass", "bars": "Chorus 1", "db": 2}]'); } l = Array.isArray(l) ? l : l && typeof l === 'object' ? [l] : []; if (!l.length) throw new Error('"ops" is empty: give the list of operations'); return l; };

/** sections and bars lie where they lay */
const fits = (a, b) => a.bar === b.bar && a.sections.length === b.sections.length && a.sections.every((s, i) => s.t === b.sections[i].t && s.len === b.sections[i].len);
/** sung lines that are in a and nowhere in b any more */
function gone(a, b) { const lines = p => { const x = index(p); return p.clips.filter(c => !c.mute).map(c => x.pats.get(c.p)).filter(q => q.notes.some(n => n.w)).map(q => wordsOf(q.notes)); }, all = lines(b).join(' '), l = [...new Set(lines(a))].filter(s => s && !all.includes(s)); return l.length > 6 ? `${l.length} lines` : l.map(s => `"${s.slice(0, 80)}"`).join(', '); }

export class Turn {
  /** project: the song when the question was asked. on(what, detail): progress. sounds: find(text, options) of the sound library, note(text): writes something down; both may be missing. render(project, {from, to, signal}): a stretch with every instrument apart (render.js), missing where the browser cannot. locked: only looking */
  constructor(project, { on = () => {}, sounds = null, note = null, render = null, locked = false } = {}) { this.render = render; this.base = project; this.versions = new Map(); this.on = on; this.sounds = sounds; this.note = note; this.locked = locked; this.used = 0; }
  /** the version that tools read: the last one that was changed, or the song */
  get now() { return this.last ? this.versions.get(this.last).project : this.base; }
  tools() {
    const wrap = fn => async (input, context) => { this.used++; if (context?.signal?.aborted) throw new Error('stopped'); return fn(input || {}, context); };
    return [
      { name: 'look', description: 'The exact notes of instruments in a stretch of the song, as they are now (after your changes, if you made some). Use it only for notes that you need and that are not in the conversation yet.', inputSchema: { type: 'object', properties: { bars: { type: 'string', description: '"52-67", a section, or "all"' }, tracks: { type: 'array', items: { type: 'string' }, description: 'instruments by name; all when left out' } }, required: ['bars'] }, execute: wrap(o => this.look(o)) },
      this.render && { name: 'listen', description: 'Measures up to 24 seconds of the song as it is now: how loud every instrument is against the whole, where its energy sits, whether the tune comes through the others. "against": a second place to compare with (a verse for a chorus). Takes 5 to 15 seconds. For questions of balance, loudness, muddiness, or why something does not work when the notes do not explain it; not for wishes about notes.', inputSchema: { type: 'object', properties: { bars: { type: 'string', description: '"35-50" or a section' }, against: { type: 'string', description: 'another place, to compare' } }, required: ['bars'] }, execute: wrap((o, c) => this.listen(o, c)) },
      !this.locked && { name: 'change', description: 'Changes the song with a list of operations (see the instructions). Returns what was done, what failed and why, and what might be wrong now. When something failed, the rest has been done: send only what is missing. The person gets the result to hear before and after, and can take it back.', inputSchema: { type: 'object', properties: { title: { type: 'string', description: 'what is different, for the person: up to 60 characters' }, ops: { type: 'array', items: { type: 'object', properties: { op: { type: 'string' } }, required: ['op'] } }, version: { type: 'integer', enum: [1, 2], description: '2: another version beside the first, also from the song as the person has it. Leave it out when there is only one' }, again: { type: 'boolean', description: 'true: forget what you changed in this version and begin from the song as the person has it' } }, required: ['title', 'ops'] }, execute: wrap(o => this.change(o)) },
      !this.locked && this.sounds && { name: 'find_sounds', description: 'Searches the sound library for the operations "sound" and "add_track". Returns ids with names and what they are like.', inputSchema: { type: 'object', properties: { text: { type: 'string', description: 'a kind and what it should be like: "dark 808", "soft pad"' } }, required: ['text'] }, execute: wrap(o => this.find(o)) },
      !this.locked && this.note && { name: 'remember', description: 'Writes down an aim or a lasting wish of the person for this song ("the hook should hit hardest"), so that it counts from now on. Only for what they said themselves and what goes beyond this one change.', inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] }, execute: wrap(o => { const s = String(o.text || '').trim(); if (!s) throw new Error('"text" is empty'); (this.kept ||= []).push(s.slice(0, 300)); this.on('remember'); return 'Written down.'; }) },
    ].filter(Boolean);
  }
  look(o) {
    const p = this.now, spans = places(p, o.bars), names = list(o.tracks ?? o.track), tracks = names.length ? tracksNamed(p, names) : p.tracks; this.on('look', { tracks: names.length ? tracks.map(t => t.name) : [], where: where(p, spans) }); let size = 0; const out = [], left = [];
    for (const t of tracks) { if (t.kind === 'audio') { out.push(`${t.name}: a recording, no notes`); continue; } const s = toText(p, t.id, spans.map(x => [x.from, x.to])).join('\n') || 'silent there'; if (size + s.length > LOOK) { left.push(t.name); continue; } size += s.length; out.push(`${t.name}\n${s}`); }
    if (!size && left.length) throw new Error('That is too much at once: ask for fewer bars or instruments'); return out.join('\n\n') + (left.length ? `\n\nToo much for one answer, left out: ${left.join(', ')}` : '');
  }
  change(o) {
    const l = ops(o.ops), key = Number(o.version) === 2 ? 2 : 1, had = !o.again && this.versions.get(key), from = had ? had.project : this.base, title = (typeof o.title === 'string' && o.title.trim() || had?.title || 'Change by Claude').slice(0, 80); this.on('change', { title });
    const r = apply(from, l), done = r.project !== from; if (done || o.again) { if (done) { const ran = r.done.map(d => l[d.n - 1]); this.versions.set(key, { title, project: r.project, ops: [...(had?.ops || []), ...ran], lines: [...(had?.lines || []), ...r.done.map(d => d.text)], spans: r.moved ? r.spans : joined([...(had?.spans || []), ...r.spans]), moved: Boolean(had?.moved || r.moved) }); this.last = key; } else { this.versions.delete(key); this.last = [...this.versions.keys()].pop() ?? null; } }
    const out = []; if (r.done.length) out.push('Done:', ...r.done.map(d => `${d.n}. ${d.text}`)); if (r.failed.length) out.push(`Not done${r.done.length ? ' (everything else is, do not send that again)' : ''}:`, ...r.failed.map(f => `${f.n}. ${f.op}: ${f.why}`));
    if (done) { const bad = worries(this.base, r.project, { moved: this.versions.get(key).moved }), len = length(this.base, r.project); if (len) out.push(`${len}.`); const lost = gone(this.base, r.project); if (lost) out.push(`No longer sung: ${lost}.`); if (r.moved) out.push(`Sections now: ${r.project.sections.map(s => `${s.name} ${Math.round(s.t / r.project.bar) + 1}-${Math.round((s.t + s.len) / r.project.bar)}`).join(', ')}.`); if (bad.length) out.push('Check these, unless you meant them:', ...bad.map(w => `- ${w}`)); } else if (r.done.length) out.push('The song is the same as before: nothing to hear.');
    return out.join('\n');
  }
  async listen(o, context) {
    const p = this.now, most = Math.max(Math.floor(24 * p.bpm / 60 / p.bar), 1) * p.bar, spots = [o.bars, o.against].filter(x => x !== undefined && x !== null && x !== '').map(x => { const [s] = places(p, x), to = Math.min(s.to, s.from + most); return { from: s.from, to, name: `${where(p, [s])}${to < s.to ? ` (its first ${Math.round(to / p.bar - s.from / p.bar)} bars)` : ''}` }; }), out = []; if (!spots.length) throw new Error('Which bars? Give "bars"');
    for (const s of spots) { this.on('listen', { where: s.name }); let parts; try { parts = await this.render(p, { from: s.from, to: s.to, signal: context?.signal }); } catch (e) { throw new Error(e?.name === 'NotSupportedError' ? 'This browser cannot measure. Go by the notes and settings' : 'Measuring did not work this time. Go by the notes and settings'); } out.push(await measure(p, parts)); }
    return told(p, out, spots.map(s => s.name));
  }
  find(o) { const text = String(o.text || ''); this.on('sounds', { text }); const l = this.sounds(text, { limit: 8, project: this.now }); return l.length ? l.map(({ sound, why }) => `${sound.id}: ${sound.name} (${sound.kind}${why ? `; ${why}` : ''})`).join('\n') : 'Nothing found. Try a kind: 808, bass, kick, snare, clap, hat, keys, piano, pad, strings, pluck, bell, lead.'; }
  /**
   * The versions, ready to be proposed, on top of what the song is by now: [{title, project, lines, spans}], or null when the person changed the song meanwhile in a way that does not go together.
   */
  settle(current = this.base) {
    const out = []; for (const v of [...this.versions].sort((a, b) => a[0] - b[0]).map(e => e[1])) { if (current === this.base) { out.push(v); continue; } if (v.moved || !fits(current, this.base)) return null; const r = apply(current, v.ops, { most: Infinity }); if (r.failed.length) return null; out.push({ ...v, project: r.project, lines: r.done.map(d => d.text) }); }
    return out.filter(v => v.project !== current);
  }
}
