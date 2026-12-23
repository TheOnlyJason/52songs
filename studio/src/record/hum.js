import * as M from '../model.js';
import { toNotes, onGrid, fit } from '../split/to-notes.js';
import { settings } from './mic.js';

const DRUMS = { kick: /kick|bass|808|boom|thump/i, snare: /snare|clap|rim|stick|noise/i, hat: /closed hat|hat|tick|shaker|cymbal|air/i }, ORDER = ['kick', 'snare', 'hat'], EARLY = 0.35;

export function rowsFor(names) { const last = names.length - 1; return Object.fromEntries(ORDER.map((d, i) => { const at = names.findIndex(n => DRUMS[d].test(n)); return [d, at < 0 ? Math.min(i, last) : at]; })); }
/** People hum where their voice lies, not where the instrument plays: whole octaves, so that the tune keeps its notes */
export function octaves(notes, middle) { if (!notes.length) return 0; const l = notes.map(o => o.n).sort((a, b) => a - b); return Math.round((middle - l[l.length >> 1]) / 12) * 12; }
/** A mouth makes one sound at a time: the hiss inside a snare is no hat of its own */
export function oneMouth(hits) { const out = []; for (const h of [...hits].sort((a, b) => a.at - b.at)) { const was = out.at(-1); if (!was || h.at - was.at > 0.045) out.push(h); else if (was.drum === 'hat' && h.drum !== 'hat' || (was.drum === 'hat') === (h.drum === 'hat') && h.v > was.v) out[out.length - 1] = { ...h, at: was.at }; } return out; }
/** What was heard -> notes for Hands.lay(). at: seconds before the first beat; the notes stay where they were sung, except for what all of them are late together */
export function placed(result, { bpm, pre, part, step, key, drums, names, middle }) {
  const k = bpm / 60, raw = o => (o.at - pre) * k, times = (drums ? result.hits : result.notes).map(raw).filter(t => t > -EARLY), grid = step || 0.25, { close, lag } = fit(times, grid), late = close > 0.5 && Math.abs(lag) < 0.4 * grid ? lag : 0, long = part[1] - part[0], inside = o => o.raw > part[0] - EARLY && o.raw < part[1] - 0.02;
  if (drums) { const rows = rowsFor(names); return oneMouth(result.hits).map(h => ({ raw: raw(h) - late + part[0], len: 0.25, part, what: { row: rows[h.drum] }, v: M.round(0.55 + 0.5 * h.v) })).filter(inside); }
  const pitch = n => key ? onGrid({ notes: [n], hits: [] }, { bpm, step: grid, key }).notes[0].n : n.n, line = result.notes.map(n => ({ ...n, n: pitch(n) })), up = octaves(line, middle), all = line.map(n => ({ raw: raw(n) - late + part[0], len: n.len * k, part, n: n.n + up, v: M.round(0.6 + 0.45 * n.v) })).filter(inside);
  // the breath and the consonant between two sung notes are no rests
  return all.map((o, i) => { const gap = (all[i + 1]?.raw ?? part[0] + long) - o.raw; return { ...o, len: o.len > gap - Math.max(0.6 * grid, 0.12 * k) ? gap : o.len }; });
}

export class Hum {
  constructor(app, hands, rec, mic) { Object.assign(this, { app, hands, rec, mic, on: false, phones: false, ...settings.get().hum }); }
  set(patch) { Object.assign(this, patch); settings.set({ hum: { phones: this.phones } }); this.hands.tell(); }
  middle(t) { const l = this.app.project.patterns.filter(q => q.track === t.id).flatMap(q => q.notes.map(n => n.n + (t.tr || 0))).sort((a, b) => a - b); return l.length ? l[l.length >> 1] : /bass|sub/.test(t.role) ? 40 : 66; }
  async go() {
    const { app, hands, rec, mic } = this; if (/count|on/.test(rec.phase)) return rec.stop(); if (this.on || rec.phase !== 'idle' || hands.phase !== 'idle' || !hands.inst) return; if (app.readOnly) return app.edit();
    this.on = true; hands.tell(); try {
      if (mic.state !== 'on' && !await mic.open({ device: rec.opts.device, echo: rec.opts.echo })) return app.say(mic.words, null, 9000); const { player } = app; if (player.playing) player.pause(); const inst = hands.inst, goal = hands.ground(); if (!goal) return;
      const beats = goal.part[1] - goal.part[0], ended = new Promise(done => { this.over = done; }); await rec.start({ hum: { beats, count: hands.opts.count, click: this.phones && hands.opts.click, alone: !this.phones, none: () => this.none(), done: d => this.done(d, goal, inst) } });
      if (rec.phase === 'idle') this.none('It could not start. Try it once more.'); else await ended;
    } finally { this.on = false; this.over = null; if (hands.before && app.state.week) app.set(hands.before); hands.before = null; hands.clear(); hands.tell(); }
  }
  none(words) { if (words) this.app.say(words); this.over?.(); }
  async done({ sound: { ch, rate, pre, secs, over }, found }, goal, inst) {
    const { app, hands } = this; try {
      const drums = inst.kind === 'drums', p = app.project, c = app.index.clips.get(goal.c), heard = await toNotes({ left: ch[0], right: ch[1], rate }, { kind: drums ? 'drums' : 'tune' }), shift = (c?.tr || 0) + (inst.tr || 0);
      const list = placed(heard, { bpm: p.bpm, pre, part: goal.part, step: hands.opts.grid, key: app.key, drums, names: inst.rows || [...new Set(inst.voices.map(v => v.row ?? 0))].map(String), middle: this.middle(inst) }).map(o => drums ? o : { ...o, what: { n: o.n - shift } }), leak = found && found.share > 0.12 ? ' The song was in the microphone, too: with headphones, or with "I wear headphones" off, it hears you better.' : '';
      if (!list.length) return app.say(`${drums ? 'No beat' : 'No tune'} was heard.${over ? ' It was too loud: step back a little.' : leak || ' Come closer to the microphone, or be a little louder.'}`, { label: 'Keep the sound', run: () => { this.rec.from = c ? c.t : this.rec.from; this.rec.keep(); } }, 12000);
      if (!hands.enter(list, 'hum')) return app.say('The loop is not there any more', { label: 'Keep the sound', run: () => this.rec.keep() }, 12000); const n = list.length; app.say(`${n} ${drums ? n > 1 ? 'hits' : 'hit' : n > 1 ? 'notes' : 'note'} from what you ${drums ? 'beat' : 'hummed'}.${leak}`, { label: 'Undo', now: true, run: () => app.undo() }, 12000);
    } finally { this.over?.(); }
  }
}
