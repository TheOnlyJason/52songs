import * as M from '../model.js';
import { toNotes, onGrid, fit } from '../split/to-notes.js';
import { settings } from './mic.js';
import { keyIsOpen, keyOfTune } from '../brain/voices.js';
import { parseKey } from '../theory.js';

const TUNEFUL = ['lead', 'keys', 'pad'], DRUMS = { kick: [/kick/i, /bass|808|boom|thump/i], snare: [/snare/i, /clap|rim|stick/i], hat: [/closed hat/i, /hat/i, /tick|shaker|air/i] }, ORDER = ['kick', 'snare', 'hat'], EARLY = 0.35, CRUMB = 0.08, BEHIND = 0.05, RING = 0.2;   // beats; seconds: nobody repeats a note that short, that close; so long a beatboxed sound rings

export function rowsFor(names) {
  const rows = {}; for (const d of ORDER) for (const like of DRUMS[d]) { const at = names.findIndex(n => like.test(n)); if (at >= 0) { rows[d] = at; break; } }
  for (const [i, d] of ORDER.entries()) if (rows[d] === undefined) { const free = names.findIndex((_, at) => !Object.values(rows).includes(at)); rows[d] = free < 0 ? Math.min(i, names.length - 1) : free; } return rows;
}
/** People hum where their voice lies, not where the instrument plays: whole octaves, so that the tune keeps its notes */
export function octaves(notes, middle) { if (!notes.length) return 0; const l = notes.map(o => o.n).sort((a, b) => a - b); return Math.round((middle - l[l.length >> 1]) / 12) * 12; }
/** A mouth makes one sound at a time: the hiss inside a snare is no hat of its own */
export function oneMouth(hits) { const out = []; for (const h of [...hits].sort((a, b) => a.at - b.at)) { const was = out.at(-1); if (!was || h.at - was.at > 0.045) out.push(h); else if (was.drum === 'hat' && h.drum !== 'hat' || (was.drum === 'hat') === (h.drum === 'hat') && h.v > was.v) out[out.length - 1] = { ...h, at: was.at }; } return out; }
/** The start or the end of a sung note is sometimes found as a note of its own */
export function whole(notes) { const out = []; for (const n of notes) { const was = out.at(-1); if (was && was.n === n.n && n.at - was.at - was.len < BEHIND && Math.min(was.len, n.len) < CRUMB) out[out.length - 1] = { ...was, len: Math.max(n.at + n.len - was.at, was.len), v: Math.max(was.v, n.v) }; else out.push(n); } return out; }
/** What the computer lost is silence in the sound: [from, to] in seconds. A note goes on behind it, and what still rings there is no new hit */
export function mend(result, holes) {
  if (!holes?.length) return result; const notes = [], hits = [];
  for (const n of result.notes || []) { const was = notes.at(-1), end = was && was.at + was.len; if (was && was.n === n.n && holes.some(([a, b]) => a < n.at + BEHIND && b > end - BEHIND && a - end < BEHIND && n.at - b < BEHIND)) notes[notes.length - 1] = { ...was, len: n.at + n.len - was.at, v: Math.max(was.v, n.v) }; else notes.push(n); }
  for (const h of result.hits || []) { const was = hits.at(-1); if (!(was && holes.some(([a, b]) => a > was.at && a - was.at < RING && h.at > a - 0.01 && h.at - b < BEHIND))) hits.push(h); }
  return { ...result, notes, hits };
}
/** By how much all of them are late together. The finest lines lie so close that a voice may be nearer to the next one; when nearly all of it goes with whole or half beats, those tell. Sound takes its time through a device and never comes too soon, so late may be more than early */
export function lateness(times, grid, k) { for (const step of [1, 0.5]) { const { close, lag } = fit(times, step); if (step > grid && times.length > 3 && close > 0.85 && lag > -0.2 && lag < (step === 1 ? Math.max(0.2, Math.min(0.35, 0.16 * k)) : 0.2)) return lag; } const { close, lag } = fit(times, grid); return close > 0.5 && Math.abs(lag) < 0.4 * grid ? lag : 0; }
/** the notes stay where they were sung, except for what all of them are late together */
export function placed(result, { bpm, pre, part, step, key, drums, names, middle }) {
  const k = bpm / 60, raw = o => (o.at - pre) * k, times = (drums ? result.hits : result.notes).map(raw).filter(t => t > -EARLY), grid = step || 0.25, late = lateness(times.map(t => t + part[0]), grid, k), long = part[1] - part[0], inside = o => o.raw > part[0] - EARLY && o.raw < part[1] - 0.02;
  if (drums) { const rows = rowsFor(names); return oneMouth(result.hits).map(h => ({ raw: raw(h) - late + part[0], len: 0.25, part, once: true, what: { row: rows[h.drum] }, v: M.round(0.55 + 0.5 * h.v) })).filter(inside); }
  const pitch = n => key ? onGrid({ notes: [n], hits: [] }, { bpm, step: grid, key }).notes[0].n : n.n, line = whole(result.notes.map(n => ({ ...n, n: pitch(n) }))), up = octaves(line, middle), all = line.map(n => ({ raw: raw(n) - late + part[0], len: n.len * k, part, once: true, n: n.n + up, v: M.round(0.6 + 0.45 * n.v) })).filter(inside);
  // the breath and the consonant between two sung notes are no rests
  return all.map((o, i) => { const gap = (all[i + 1]?.raw ?? part[0] + long) - o.raw; return { ...o, len: o.len > gap - Math.max(0.6 * grid, 0.12 * k) ? gap : o.len }; });
}

/** An empty song has no key of its own yet: there the tune decides, and one that fits several stays as it was sung */
export function keyFor(p, notes, key) {
  if (!keyIsOpen(p)) return { key }; const name = keyOfTune(notes.map(o => ({ a: o.at, b: o.at + o.len, n: o.p ?? o.n }))); if (!name) return { key: null }; const own = parseKey(name); return { key: own, said: [...own.pcs].every(x => key.pcs.has(x)) ? undefined : name };
}

const WISH = '52songs-studio/hum-it';
export class Hum {
  /** claude.ai loads the page anew when it has asked for the microphone: this is what was wanted then */
  static wished() { try { const w = JSON.parse(sessionStorage.getItem(WISH)); sessionStorage.removeItem(WISH); return w; } catch { return null; } }
  constructor(app, hands, rec, mic) { Object.assign(this, { app, hands, rec, mic, on: false, phones: false, ...settings.get().hum }); }
  set(patch) { Object.assign(this, patch); settings.set({ hum: { phones: this.phones } }); this.hands.tell(); }
  middle(t) { const l = this.app.project.patterns.filter(q => q.track === t.id).flatMap(q => q.notes.map(n => n.n + (t.tr || 0))).sort((a, b) => a - b); return l.length ? l[l.length >> 1] : /bass|sub/.test(t.role) ? 40 : 66; }
  get live() { return this.on && /count|on/.test(this.rec.phase); }
  get hearing() { return this.on && !this.live && this.rec.phase === 'saving'; }
  async go() {
    const { app, hands, rec, mic } = this; if (this.on) return this.live ? rec.stop() : this.hearing ? undefined : this.cancel(); if (hands.phase !== 'idle' || !hands.inst) return; if (rec.phase !== 'idle') return app.say('The microphone is in use: stop that first'); if (app.readOnly) return app.edit();
    const turn = this.turn = (this.turn || 0) + 1, over = () => this.turn !== turn; this.on = true; hands.goal = hands.before = null; hands.tell(); try {
      if (mic.state !== 'on') { try { sessionStorage.setItem(WISH, JSON.stringify({ week: app.state.week, track: hands.inst.id })); } catch { /* the page forgets it, then */ } const open = await mic.open({ device: rec.opts.device, echo: rec.opts.echo }); Hum.wished(); if (over()) return; if (!open) return mic.words && app.say(mic.words, null, 9000); } const { player } = app; if (player.playing) player.pause(); const inst = hands.inst, goal = hands.ground('hum'); if (!goal) return;
      const beats = goal.part[1] - goal.part[0], ended = new Promise(done => { this.over = done; }); await rec.start({ hum: { beats, count: hands.opts.count, click: this.phones && hands.opts.click, alone: !this.phones, none: () => { if (!over()) this.over(); }, done: async d => { if (!over()) await this.done(d, goal, inst, over); } } });
      if (over()) return rec.cancel(); if (rec.phase !== 'idle') await ended;
    } finally { if (!over()) this.end(); }
  }
  end() { this.on = false; this.hands.restore(); this.over?.(); this.over = null; this.hands.tell(); }
  tune() {
    const { app, hands } = this; if (app.readOnly) return app.edit(); if (this.on) return; const fits = app.project.tracks.filter(t => t.kind === 'notes' && !/bass|sub/.test(t.role)), to = hands.inst; let id = fits.some(t => t.id === to?.id) ? to.id : TUNEFUL.map(r => fits.find(t => t.role === r)).find(Boolean)?.id || fits[0]?.id;
    if (!id && !app.edit('add a piano', p => { const [q, made] = app.sounds.put(p, null, 'real-grand', { name: 'Piano' }); id = made; return q; })) return; hands.choose(id); if (hands.opts.bars < 4) hands.set({ bars: 4 }); app.shell.show('play');
  }
  beat() { const { app, hands } = this; if (app.readOnly) return app.edit(); if (this.on) return; const t = app.project.tracks.find(t => t.kind === 'drums'); if (!t) return; hands.choose(t.id); app.shell.show('play'); }
  /** at once, whatever it is waiting for: a question about the microphone may never be answered */
  cancel() { if (!this.on) return; const { live, rec } = this; this.turn++; if (live) rec.cancel(); this.end(); }
  /** the panel is closed: what was hummed so far still counts */
  leave() { if (this.live) this.rec.stop(); else if (!this.hearing) this.cancel(); }
  async done({ sound: { ch, rate, pre, over, holes }, found }, goal, inst, gone) {
    const { app, hands } = this;
      const drums = inst.kind === 'drums', p = app.project, c = app.index.clips.get(goal.c), heard = mend(await toNotes({ left: ch[0], right: ch[1], rate }, { kind: drums ? 'drums' : 'tune' }), holes); if (gone()) return; const keep = { label: 'Keep the sound', run: () => { this.rec.from = goal.t; this.rec.keep(); } }, shift = (c?.tr || 0) + (inst.tr || 0);
      const { key, said } = drums ? {} : keyFor(p, heard.notes, app.key), list = placed(heard, { bpm: p.bpm, pre, part: goal.part, step: hands.opts.grid, key, drums, names: inst.rows?.length ? inst.rows : [...new Set(inst.voices.map(v => v.row ?? 0))].map(String), middle: this.middle(inst) }).map(o => drums ? o : { ...o, what: { n: o.n - shift } }), leak = found && found.share > 0.12 ? ' The song was in the microphone, too: with headphones, or with "I wear headphones" off, it hears you better.' : '';
      if (!list.length) return app.say(`${drums ? 'No beat' : 'No tune'} was heard.${over ? ' It was too loud: step back a little.' : leak || ' Come closer to the microphone, or be a little louder.'}`, keep, 12000);
      if (!hands.enter(list, 'hum')) return app.say('The loop is not there any more', keep, 12000); if (said) app.edit('hum', q => M.setSong(q, { key: said }), { merge: `hands${hands.turn}`, long: true }); const n = list.length; app.say(`${n} ${drums ? n > 1 ? 'hits' : 'hit' : n > 1 ? 'notes' : 'note'} from what you ${drums ? 'beat' : 'hummed'}.${said ? ` The song is in ${said} now, as you hummed it.` : ''}${this.rec.why ? ` ${this.rec.why}, so it ends there.` : ''}${leak}`, { label: 'Undo', now: true, run: () => app.undo() }, 12000);
  }
}
