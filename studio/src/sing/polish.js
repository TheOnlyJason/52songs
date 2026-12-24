import * as M from '../model.js';
import { store } from '../record/files.js';
import { el } from '../record/dom.js';
import { gridBeats } from '../theory.js';
import * as P from '../tune/plan.js';
import { IDS, along, beside, bareOf, beforehand, echoTime, ends, front, hooks, placed, press, put, second, voices } from './made.js';
import { bring } from '../arrive.js';

const WANT = 4, LATE = [0.019, 0.027], PARTS = { tune: 'In tune', time: 'In time', clean: 'Quiet between the words', front: 'Loud and close', double: 'Doubled in the hook', high: 'Harmonies in the last hook', echo: 'Echo behind the lines' };
/** One press: a voice that was sung becomes one that is produced. It is a change like any other (Take Diff): heard before and after, kept or taken back, and each part of it can be switched off */
export class Made {
  constructor(app) { Object.assign(this, { app, busy: null, was: null }); app.adds.block.unshift(() => { const c = app.index.clips.get(app.state.clip), t = c && M.trackOf(app.project, c.id); return t?.kind === 'audio' && t.role === 'vocal' && !Object.values(IDS).includes(t.id) ? [{ label: 'Make it a record', hint: '', run: () => this.run(c.id) }] : []; }); }
  /** the recording that is selected, wherever the song plays it; without one all of them */
  chosen(p, clip) { const all = voices(p), v = all.find(q => q.c.id === clip); return v ? all.filter(q => q.root === v.root) : all; }
  get voice() { return this.app.tune.voice; }
  tell(text, at) { this.busy = { text, at }; this.app.say(text, null, 0); this.voice.tell(); }

  async run(clip) {
    const { app, voice } = this; if (app.readOnly) return void app.edit(); if (this.busy) return; if (voice.waiting()) { this.tell('Singing it anew', 0); for (let k = 0; k < 1200 && voice.waiting(); k++) await new Promise(r => setTimeout(r, 25)); this.busy = null; app.say('', null, 1); } const p = app.project, all = this.chosen(p, clip), first = all.find(v => v.c.id === clip) || all[0]; if (!first) return void app.say('Sing or record something first'); if (app.player.playing) app.player.pause();
    this.tell('Finding the sung notes', 0); try {
      const show = await voice.open(first.c.id); if (!show) return; const w = { up: first.of?.up || 0, pcs: app.key.pcs, also: q => q }, r = await this.make(p, all, { clean: true }, w); if (!r) return; if (app.project !== p) return void app.say('The song has changed meanwhile. Press it once more.', null, 6000);
      this.was = { id: first.track, strip: p.tracks.find(t => t.id === first.track)?.strip, send: p.tracks.find(t => t.id === first.track)?.send }; const take = app.takes?.propose({ tool: 'sing', title: 'Your voice as a record', about: r.about, versions: [{ project: r.project }] }) || app.edit('make it a record', () => r.project); if (take) app.tune.show?.('voice'); else app.say('It is a record already'); return take;
    } catch (e) { console.error(e); if (e.message === 'missing') app.say('A recording of this voice is not on this device', null, 7000); else app.say('That did not work. Your song is as it was.', null, 7000); } finally { if (this.busy) { const { text } = this.busy; this.busy = null; if (document.querySelector('#say')?.textContent === text) app.say('', null, 1); voice.tell(); } }
  }

  /** Everything is sung before anything is shown. do_: tune, time and clean on or off; what is not named there stays as the person left it. Only the recordings in `all` are changed */
  async make(p, all, do_, w, rest = true) {
    const { app, voice } = this, spb = 60 / p.bpm, g = [gridBeats(p, '16'), gridBeats(p, '8')].find(b => b * spb > 0.11) || 1, H = hooks(p), everybody = voices(p), others = everybody.filter(v => !all.some(a => a.c.id === v.c.id)), last = H.findLast(h => everybody.some(v => v.c.t < h[1] && v.c.t + v.c.len > h[0])), roots = [...new Set(all.map(v => v.root))], did = { lead: 0, take: 0, made: 0, high: 0, echo: 0 }; const pressed = new Map(); const bare = rest ? bareOf(p, others.length ? all.map(v => v.c) : null) : p; let q = w.also(bare), done = 0, told = 0; const steps = roots.length * (rest ? 3 : 1) + (rest ? Math.min(all.length, 5) : 0), step = text => this.tell(text, done++ / steps);
    for (const root of roots) {
      const mine = all.filter(v => v.root === root), v = mine[0], s = await voice.prepare(root), sing = async (notes, clean) => { const { channels } = await voice.ask(s, 'sing', { notes, k: v.k, clean }), r = await store(channels, s.rate, { name: 'Recording', bits: s.bits, draft: true, week: app.state.week }); app.record.keep.slow.add(r.src); return { ...r, of: { src: root, dur: v.dur, notes: P.pack(notes), ...(v.k !== 1 ? { k: v.k } : {}), ...(clean ? { clean: 1 } : {}), ...(r.gain > 1.0001 ? { g: r4(r.gain) } : {}) } }; };
      try {
        const had = v.of ? P.unpack(v.of.notes) : s.notes, base = v.c.t - (v.c.off || 0), beat = t => base + t / spb, sec = b => (b - base) * spb, long = v.dur * v.k; if (!had.length) continue; for (const { track } of mine) if (!pressed.has(track)) pressed.set(track, press(s.tr)); step(roots.length > 1 ? `Your voice, part ${roots.indexOf(root) + 1} of ${roots.length}` : 'Your voice');
        const up = v.of?.up || 0, x = do_.tune === undefined ? v.of?.x : do_.tune ? v.of?.x ?? P.USUAL : undefined, pitched = do_.tune === undefined ? had : do_.tune ? P.fix(had, w.pcs, x, null, up) : had.map(n => { const { to: _, flat: __, vib: ___, ...o } = n; return up ? { ...o, to: n.n + up } : o; }), lead = do_.time === undefined ? pitched : do_.time ? P.inTime(pitched, beat, sec, g, long) : pitched.map(({ at: _, len: __, ...n }) => v.k === 1 ? n : { ...n, at: n.a * v.k, len: (n.b - n.a) * v.k }), one = await sing(lead, do_.clean); did.lead += lead.length; if (x !== undefined) told += lead.length;
        q = P.planned(q, v.name, { ...one.of, ...(x !== undefined ? { x } : {}), ...(up ? { up } : {}) }, { src: one.src, dur: one.dur }); if (!rest) continue; const blocks = mine.map(m => M.index(q).clips.get(m.c.id)), over = (b, l) => l.filter(h => b.t < h[1] && b.t + b.len > h[0]), key = { pcs: w.pcs };
        if (blocks.some(b => over(b, H).length)) {
          step('A second voice left and right'); const more = await this.others(v, root, s, lead, spb); for (const [i, id] of [IDS.left, IDS.right].entries()) { const o = more[i], t = o || { ...await sing(second(lead, 11 + i * 13, LATE[i]), 1), later: 0 }; did[o ? 'take' : 'made']++; for (const b of blocks) q = put(q, id, i ? 'Voice right' : 'Voice left', t, t.of, over(b, H), b, t.later / spb); }
          const top = last && blocks.find(b => over(b, [last]).length); if (top) { step('Harmonies for the last hook'); const at = n => beat(P.at(n)), plain = x === undefined ? P.fix(lead, w.pcs, P.USUAL) : lead; for (const [id, way, name] of [[IDS.high, 1, 'High harmony'], [IDS.low, -1, 'Low harmony']]) { const t = await sing(second(beside(q, plain, key, way, at, way + 7), way + 31, 0.008), 1); did.high++; q = put(q, id, name, t, t.of, [last], top); } }
        }
        const far = echoTime(p), tails = ends(lead, far * spb * 1.6); for (const b of blocks) { const spans = tails.map(e => [b.t - (b.off || 0) + e.a / spb, b.t - (b.off || 0) + e.b / spb]).filter(e => e[0] >= b.t - 0.01 && e[1] <= b.t + b.len + 0.05); did.echo += spans.length; q = put(q, IDS.echo, 'Voice echo', one, one.of, spans, b); }
      } finally { voice.quit(s); }
    }
    this.pressed = pressed; if (!did.lead) { app.say('No sung notes were found here. This works with a voice that sings.', null, 7000); return null; } if (!rest) return { project: q };
    const shared = new Set(others.map(v => v.track)), same = [...new Set(all.map(v => v.track))].filter(id => shared.has(id) && !M.index(p).tracks.get(id).strip?.comp);
    for (const id of new Set(all.map(v => v.track))) if (!shared.has(id) || same.includes(id)) q = placed(front(q, id, pressed.get(id)), id); else q = placed(q, id); q = beforehand(await this.level(q, all, H, step, shared), bare);
    const about = [told === did.lead ? 'in tune, as you chose' : told ? 'in tune where you chose it, else as you sang it' : 'pitch and time as you sang them', 'quiet between the words', 'loud and close', did.take || did.made ? `doubled in the hook${did.take ? ' from your other takes' : ''}` : '', did.high ? 'harmonies in the last hook' : '', did.echo ? `an echo behind ${did.echo} ${did.echo === 1 ? 'line' : 'lines'}` : ''].filter(Boolean); return { project: q, about: `${about.join(', ')}.${others.length ? ` Your other recordings keep their notes${same.length ? '; those on the same row get the same tone' : ''}.` : ''}`.replace(/^./, m => m.toUpperCase()), did };
  }
  /** in front of the band by the same distance wherever it was sung: each row by its first hook, the other parts by their own level, within reason. What sings along goes with its part */
  async level(q, all, H, step, shared) {
    const ours = Object.values(IDS), inHook = v => H.some(h => v.c.t < h[1] && v.c.t + v.c.len > h[0]), l = [...all].sort((a, b) => inHook(b) - inHook(a) || a.c.t - b.c.t).slice(0, 5), { seat } = await bring('tune/seat.js'); const rows = new Set();
    for (const [i, v] of l.entries()) {
      step(l.length > 1 ? `Its level in front of the band, part ${i + 1} of ${l.length}` : 'Its level in front of the band'); const alone = { ...q, tracks: q.tracks.map(t => ours.includes(t.id) ? { ...t, mute: true } : t) }, r = await seat(alone, v.c.id, WANT, 0.3).catch(e => { console.error(e); return null; }), c = M.index(q).clips.get(v.c.id); if (!r) continue; const k = r.g / (c.g ?? 1);
      if (!rows.has(v.track) && !shared.has(v.track)) { rows.add(v.track); q = placed(M.setTrack(q, v.track, { vol: r4(Math.min(Math.max((M.index(q).tracks.get(v.track).vol ?? 1) * k, 0.05), 6)) }), v.track); continue; } const [low, high] = rows.has(v.track) ? [0.6, 1.7] : [0.05, 6]; rows.add(v.track); const by = Math.min(Math.max(k, low), high), x = M.index(q), go = q.clips.filter(o => o.id === c.id || ours.includes(x.pats.get(o.p).track) && o.t >= c.t - 0.01 && o.t < c.t + c.len).map(o => o.id); if (Math.abs(by - 1) > 0.03) q = M.setClips(q, go, o => ({ ...o, g: r4((o.g ?? 1) * by) }));
    } return q;
  }
  /** other takes of the same words: further rounds in the same recording, or what was sung here before with "Again". Tuned to the first voice, at most two */
  async others(v, root, s, lead, spb) {
    const { app, voice } = this, out = [], { tk, off = 0 } = v.c, from = off * spb, long = v.c.len * spb, part = (notes, a) => notes.filter(n => n.a > a - 0.2 && n.b < a + long + 0.3), mine = lead.filter(n => P.at(n) > from - 0.2 && P.end(n) < from + long + 0.3), sing = async (s2, src, dur, notes, later) => { const { channels } = await voice.ask(s2, 'sing', { notes, k: 1, clean: 1 }), r = await store(channels, s2.rate, { name: 'Recording', bits: s2.bits, draft: true, week: app.state.week }); app.record.keep.slow.add(r.src); return { ...r, later, of: { src, dur, notes: P.pack(notes), clean: 1, ...(r.gain > 1.0001 ? { g: r4(r.gain) } : {}) } }; };
    if (v.k !== 1) return out; if (tk) for (const [k, a] of tk.at.entries()) { if (k === tk.k || out.length > 1) continue; const d = a * spb - from, l = along(mine, part(s.notes, a * spb), d, 3 + k); if (l) out.push(await sing(s, root, v.dur, l, d)); }
    if (out.length > 1) return out; const again = (await app.record.blobs.list()).filter(a => !a.draft && a.src !== root && a.spot?.week === app.state.week && Math.abs((a.spot.t ?? -9) - v.c.t) < 0.01 && Math.abs((a.spot.bpm || 0) - app.project.bpm) < 0.01).sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 3);
    for (const a of again) { if (out.length > 1) break; let t; try { t = await voice.prepare(a.src); const d = (a.spot.more?.off || 0) * spb - from, l = along(mine, t.notes, d, 17); if (l) out.push(await sing(t, a.src, a.seconds, l, d)); } catch (e) { console.warn(e); } finally { if (t) voice.quit(t); } } return out;
  }

  /** what of it is in the song now, and a switch for each. The song that is shown changes, so in a change that is still open Before stays Before */
  get state() { const p = this.app.project, x = p && M.index(p), v = p && this.chosen(p, this.app.state.clip); if (!v?.length || !Object.values(IDS).some(id => x.tracks.has(id)) && !v[0].of?.clean) return null; const t = x.tracks.get(v[0].track), on = (...ids) => { const l = ids.map(i => x.tracks.get(i)).filter(Boolean); return l.length ? l.some(k => !k.mute) : null; }; return { tune: v[0].of?.x !== undefined, time: Boolean(v[0].of?.notes.some(n => n[4] !== null && n[4] !== undefined)), clean: Boolean(v[0].of?.clean), front: Boolean(t.strip?.comp), double: on(IDS.left, IDS.right), high: on(IDS.high, IDS.low), echo: on(IDS.echo) }; }
  async turn(part) {
    const { app } = this, now = this.state; if (!now || this.busy || app.readOnly) return; const to = !now[part], name = `${PARTS[part].toLowerCase()} ${to ? 'on' : 'off'}`, mute = ids => app.edit(name, p => ({ ...p, tracks: p.tracks.map(t => ids.includes(t.id) ? { ...t, mute: !to } : t) }));
    if (part === 'double') return mute([IDS.left, IDS.right]); if (part === 'high') return mute([IDS.high, IDS.low]); if (part === 'echo') return mute([IDS.echo]); const lead = this.chosen(app.project, app.state.clip)[0].track;
    if (part === 'front') return app.edit(name, p => { if (to) return front(p, lead, this.pressed?.get(lead)); const { strip, send, ...t } = M.index(p).tracks.get(lead), old = this.was?.id === lead ? this.was : {}; return { ...p, tracks: p.tracks.map(k => k.id === lead ? { ...t, ...(old.strip ? { strip: old.strip } : {}), ...(old.send ? { send: old.send } : {}) } : k) }; });
    const p = app.project, all = this.chosen(p, app.state.clip), w = { up: all[0].of?.up || 0, pcs: app.key.pcs, also: q => q }; this.tell('Singing it anew', 0); try { const r = await this.make(p, all, { clean: now.clean, [part]: to }, w, false); if (r && app.project === p) app.edit(name, () => r.project); } finally { this.busy = null; app.say(to ? `${PARTS[part]}` : `${PARTS[part]}: off`, null, 1600); this.voice.tell(); }
  }
  /** for the panel: the button, and the switches when there is something to switch */
  card() {
    const { app } = this, now = this.state, off = app.readOnly || Boolean(this.busy), go = el('button', { className: `tn-wide${now ? '' : ' tn-main'}`, textContent: this.busy ? this.busy.text : now ? 'Make it a record again' : 'Make it a record', disabled: off, onclick: () => this.run(app.state.clip) });
    return [go, ...(now ? [el('div', { className: 'sg-parts' }, ...Object.entries(PARTS).filter(([k]) => now[k] !== null).map(([k, name]) => { const b = el('button', { textContent: name, disabled: off, onclick: () => this.turn(k) }); b.setAttribute('aria-pressed', String(Boolean(now[k]))); return b; })), ...(voices(app.project).length > this.chosen(app.project, app.state.clip).length ? [el('p', { className: 'tn-dim', textContent: 'In tune, in time and quiet are about the selected recording alone, the rest about its row.' })] : [])] : [el('p', { className: 'tn-dim', textContent: 'Quiet between the words, close, doubled in the hook, with harmonies in the last one. Your notes stay as you chose them: as sung, or in tune. One press takes it back.' })])];
  }
}
const r4 = x => Math.round(x * 1e4) / 1e4;
