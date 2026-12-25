import * as M from '../model.js';
import { store } from '../record/files.js';
import { el } from '../record/dom.js';
import { gridBeats } from '../theory.js';
import * as P from '../tune/plan.js';
import { IDS, along, beside, bareOf, lay, echoTime, ends, front, hooks, placed, press, second, voices } from './made.js';
import { gathered, madeOf, older, stale, stampOf, withParts } from './one.js';
import { bring } from '../arrive.js';

const WANT = 4, LATE = [0.019, 0.027], PARTS = { tune: 'In tune', time: 'In time', clean: 'Quiet between the words', front: 'Loud and close', double: 'Doubled in the hook', high: 'Harmonies in the last hook', echo: 'Echo behind the lines' };
/** One press: a voice that was sung becomes one that is produced. It is a change like any other (Take Diff): heard before and after, kept or taken back, and each part of it can be switched off */
export class Made {
  constructor(app) { Object.assign(this, { app, busy: null, was: null, lost: new Set() }); app.on(what => { if (what.has('week')) this.lost = new Set(); if (what.has('project') || what.has('week')) this.later(); }); app.adds.block.unshift(() => { const c = app.index.clips.get(app.state.clip), t = c && M.trackOf(app.project, c.id); return t?.kind === 'audio' && t.role === 'vocal' && !Object.values(IDS).includes(t.id) ? [{ label: 'Make it a record', hint: '', run: () => this.run(c.id) }] : []; }); }
  /** the recording that is selected, wherever the song plays it; without one all of them */
  chosen(p, clip) { const all = voices(p), v = older(p) ? null : all.find(q => q.c.id === clip); return v ? all.filter(q => q.root === v.root) : all; }
  get voice() { return this.app.tune.voice; }
  tell(text, at) { this.busy = { text, at }; this.app.say(text, null, 0); this.voice.tell(); }

  async run(clip) {
    const { app, voice } = this; if (app.readOnly) return void app.edit(); if (this.busy) return; if (voice.waiting()) { this.tell('Singing it anew', 0); for (let k = 0; k < 1200 && voice.waiting(); k++) await new Promise(r => setTimeout(r, 25)); this.busy = null; app.say('', null, 1); } const p = app.project, all = this.chosen(p, clip), first = all.find(v => v.c.id === clip) || all[0]; if (!first) return void app.say('Sing or record something first'); if (app.player.playing) app.player.pause();
    this.tell('Finding the sung notes', 0); try {
      const show = await voice.open(first.c.id); if (!show) return; const w = { up: first.of?.up || 0, pcs: app.key.pcs, also: q => q }, r = await this.make(p, all, { clean: true }, w); if (!r) return; if (app.project !== p) return void app.say('The song has changed meanwhile. Press it once more.', null, 6000);
      this.was = { id: first.track, strip: p.tracks.find(t => t.id === first.track)?.strip, send: p.tracks.find(t => t.id === first.track)?.send }; const take = app.takes?.propose({ tool: 'sing', title: 'Your voice as a record', about: r.about, versions: [{ project: r.project }] }) || app.edit('make it a record', () => r.project); if (take) app.tune.show?.('voice'); else app.say('The voice sits in the song already'); return take;
    } catch (e) { console.error(e); if (e.message === 'missing') app.say('A recording of this voice is not on this device', null, 7000); else app.say('That did not work. Your song is as it was.', null, 7000); } finally { if (this.busy) { const { text } = this.busy; this.busy = null; if (document.querySelector('#say')?.textContent === text) app.say('', null, 1); voice.tell(); } }
  }

  /** everything is sung before anything is shown. What do_ does not name stays as the person left it */
  async make(p, all, do_, w, rest = true) {
    const { app, voice } = this, spb = 60 / p.bpm, g = [gridBeats(p, '16'), gridBeats(p, '8')].find(b => b * spb > 0.11) || 1, H = hooks(p), everybody = voices(p), others = everybody.filter(v => !all.some(a => a.c.id === v.c.id)), last = H.findLast(h => everybody.some(v => v.c.t < h[1] && v.c.t + v.c.len > h[0])), roots = [...new Set(all.map(v => v.root))], did = { lead: 0, take: 0, made: 0, high: 0, echo: 0 }; const pressed = new Map(); const bare = rest && older(p) ? bareOf(p) : p, fresh = new Set(); let q = w.also(bare), done = 0, told = 0; const steps = roots.length * (rest ? 3 : 1) + (rest ? Math.min(all.length, 5) : 0), step = text => this.tell(text, done++ / steps);
    for (const root of roots) {
      const mine = all.filter(v => v.root === root), v = mine[0], s = await voice.prepare(root), sing = (notes, clean) => this.sing(s, v, notes, clean);
      try {
        const had = v.of ? P.unpack(v.of.notes) : s.notes, base = v.c.t - (v.c.off || 0), beat = t => base + t / spb, sec = b => (b - base) * spb, long = v.dur * v.k; if (!had.length) continue; for (const { track } of mine) if (!pressed.has(track)) pressed.set(track, press(s.tr)); step(roots.length > 1 ? `Your voice, part ${roots.indexOf(root) + 1} of ${roots.length}` : 'Your voice');
        const up = v.of?.up || 0, x = do_.tune === undefined ? v.of?.x : do_.tune ? v.of?.x ?? P.USUAL : undefined, pitched = do_.tune === undefined ? had : do_.tune ? P.fix(had, w.pcs, x, null, up) : had.map(n => { const { to: _, flat: __, vib: ___, ...o } = n; return up ? { ...o, to: n.n + up } : o; }), lead = do_.time === undefined ? pitched : do_.time ? P.inTime(pitched, beat, sec, g, long) : pitched.map(({ at: _, len: __, ...n }) => v.k === 1 ? n : { ...n, at: n.a * v.k, len: (n.b - n.a) * v.k }), one = await sing(lead, do_.clean); did.lead += lead.length; if (x !== undefined) told += lead.length;
        q = P.planned(q, v.name, { ...one.of, ...(x !== undefined ? { x } : {}), ...(up ? { up } : {}) }, { src: one.src, dur: one.dur }); if (!rest) continue;
        const parts = await this.compose(q, voices(q).filter(o => o.root === root), s, lead, one, { tuned: x !== undefined, pcs: w.pcs, H, last, step }), key = stampOf(voices(q).find(o => o.root === root).of); for (const o of madeOf(q)) if (o.as.src === root && !parts.some(t => t.id === o.t.id)) q = withParts(q, o.name, { spans: [] });
        for (const t of parts) { did[t.what]++; if (t.id === IDS.echo) did.echo += t.spans.length - 1; q = lay(q, t.id, t.name, t.sound, { ...t.sound.of, as: { src: root, by: key, vol: 1, at: t.at, spans: t.spans, ...(t.last ? { last: 1 } : {}) } }, fresh); }
      } finally { voice.quit(s); }
    }
    this.pressed = pressed; if (!did.lead) { app.say('No sung notes were found here. This works with a voice that sings.', null, 7000); return null; } if (!rest) return { project: q };
    const shared = new Set(others.map(v => v.track)), same = [...new Set(all.map(v => v.track))].filter(id => shared.has(id) && !M.index(p).tracks.get(id).strip?.comp);
    const leads = [...new Set(all.map(v => v.track))]; for (const id of leads) if (!shared.has(id) || same.includes(id)) q = front(q, id, pressed.get(id)); q = await this.level(q, all, H, step, shared);
    for (const id of leads) q = placed(q, id, fresh); for (const o of madeOf(q)) if (fresh.has(o.t.id)) q = withParts(q, o.name, { vol: M.index(q).tracks.get(leads.at(-1)).vol ?? 1 }); q = gathered(q, leads);
    const about = [told === did.lead ? 'in tune, as you chose' : told ? 'in tune where you chose it, else as you sang it' : 'pitch and time as you sang them', 'quiet between the words', 'loud and close', did.take || did.made ? `doubled in the hook${did.take ? ' from your other takes' : ''}` : '', did.high ? 'harmonies in the last hook' : '', did.echo ? `an echo behind ${did.echo} ${did.echo === 1 ? 'line' : 'lines'}` : ''].filter(Boolean); return { project: q, about: `${about.join(', ')}.${others.length ? ` Your other recordings keep their notes${same.length ? '; those on the same row get the same tone' : ''}.` : ''}`.replace(/^./, m => m.toUpperCase()), did };
  }
  async sing(s, v, notes, clean) {
    const { channels } = await this.voice.ask(s, 'sing', { notes, k: v.k, clean }), r = await store(channels, s.rate, { name: 'Recording', bits: s.bits, draft: true, week: this.app.state.week }); this.app.record.keep.slow.add(r.src);
    return { ...r, of: { src: v.root, dur: v.dur, notes: P.pack(notes), ...(v.k !== 1 ? { k: v.k } : {}), ...(clean ? { clean: 1 } : {}), ...(r.gain > 1.0001 ? { g: r4(r.gain) } : {}) } };
  }
  /** What goes with one recording: [{id, name, sound, at, spans, last, what}]. spans: seconds of the sung sound, at: how much later the same place is in the other one */
  async compose(p, mine, s, lead, one, { tuned, pcs, H, last, step = () => {}, only = null }) {
    const [v] = mine, spb = 60 / p.bpm, wanted = id => !only || only.has(id), T = M.index(p).tracks, within = l => { const out = []; for (const { c, track } of mine) { const beat = spb * 2 ** (((c.tr || 0) + (T.get(track).tr || 0)) / 12); for (const [a, b] of l) { const lo = Math.max(a, c.t), hi = Math.min(b, c.t + c.len); if (hi - lo > 0.05) out.push([(lo - c.t + (c.off || 0)) * beat, (hi - c.t + (c.off || 0)) * beat]); } } out.sort((a, b) => a[0] - b[0]); const joined = []; for (const [a, b] of out) if (joined.length && a <= joined.at(-1)[1] + 0.01) joined.at(-1)[1] = Math.max(joined.at(-1)[1], b); else joined.push([a, b]); return joined.map(l => l.map(r4)); };
    const out = [], hook = within(H), end = last ? within([last]) : [];
    if (hook.length && (wanted(IDS.left) || wanted(IDS.right))) { step('A second voice left and right'); const more = await this.others(v, v.root, s, lead, spb); for (const [i, id] of [IDS.left, IDS.right].entries()) if (wanted(id)) { const o = more[i], t = o || await this.sing(s, v, second(lead, 11 + i * 13, LATE[i]), 1); out.push({ id, name: i ? 'Voice right' : 'Voice left', sound: t, at: r4(o?.later || 0), spans: hook, what: o ? 'take' : 'made' }); } }
    if (end.length && (wanted(IDS.high) || wanted(IDS.low))) {
      step('Harmonies for the last hook'); const top = mine.find(({ c }) => c.t < last[1] && c.t + c.len > last[0]).c, at = n => top.t - (top.off || 0) + P.at(n) / spb, plain = tuned ? lead : P.fix(lead, pcs, P.USUAL);
      for (const [id, way, name] of [[IDS.high, 1, 'High harmony'], [IDS.low, -1, 'Low harmony']]) if (wanted(id)) out.push({ id, name, sound: await this.sing(s, v, second(beside(p, plain, { pcs }, way, at, way + 7), way + 31, 0.008), 1), at: 0, spans: end, last: true, what: 'high' });
    }
    if (wanted(IDS.echo)) { const spans = ends(lead, echoTime(p) * spb * 1.6).map(e => [r4(Math.max(e.a, 0)), r4(e.b)]); if (spans.length) out.push({ id: IDS.echo, name: 'Voice echo', sound: one, at: 0, spans, what: 'echo' }); }
    return out;
  }
  later() { clearTimeout(this.timer); this.timer = setTimeout(() => this.renew(), 900); }
  /** The voice was tuned, timed or stretched since its doubles were made: they are silent at once (one.js), and are sung again here. No step of its own to undo */
  async renew() {
    const { app, voice } = this, p = app.model.project; if (!p || app.readOnly || this.busy || this.renewing || !voice) return; const old = stale(p).filter(m => !this.lost.has(`${m.name} ${m.as.src}`)); if (!old.length) return; if (voice.waiting()) return this.later();
    const { as: { src: root } } = old[0], mine = voices(p).filter(v => v.root === root); this.renewing = root; const failed = () => { for (const m of old) if (m.as.src === root) this.lost.add(`${m.name} ${root}`); }; voice.tell(); if (!mine.length) { failed(); this.renewing = null; return this.later(); }
    let s; try {
      s = await voice.prepare(root); const [v] = mine, lead = v.of ? P.unpack(v.of.notes) : s.notes, H = hooks(p), everybody = voices(p), last = H.findLast(h => everybody.some(o => o.c.t < h[1] && o.c.t + o.c.len > h[0])), only = new Set(old.filter(m => m.as.src === root).map(m => m.t.id)), { src, dur, of } = p.samples[v.name], parts = await this.compose(p, mine, s, lead, { src, dur, of: of || { src: root, dur, notes: P.pack(lead) } }, { tuned: v.of?.x !== undefined, pcs: app.key.pcs, H, last, only });
      const { model } = app; let q = model.project; const now = voices(q).find(o => o.root === root); if (!now || stampOf(now.of) !== stampOf(v.of) || q.week !== p.week) return; const by = stampOf(v.of);
      for (const m of stale(q)) { if (m.as.src !== root || !only.has(m.t.id)) continue; const t = parts.find(o => o.id === m.t.id), { x: _, up: __, as: ___, due: ____, ...made } = t?.sound.of || {}; q = t ? P.planned(q, m.name, { ...made, as: { ...m.as, by, at: t.at, spans: t.spans } }, { src: t.sound.src, dur: t.sound.dur }) : withParts(q, m.name, { by, spans: [] }); }
      if (q !== model.project) { model.swap({ ...model.line, project: q }); for (const t of parts) app.record.keep.fresh(t.sound.src); }
    } catch (e) { console.warn(e); failed(); } finally { if (s) voice.quit(s); this.renewing = null; voice.tell(); this.later(); }
  }
  /** in front of the band by the same distance wherever it was sung: each row by its first hook, the other parts by their own level, within reason. What sings along goes with its part */
  async level(q, all, H, step, shared) {
    const ours = Object.values(IDS), inHook = v => H.some(h => v.c.t < h[1] && v.c.t + v.c.len > h[0]), l = [...all].sort((a, b) => inHook(b) - inHook(a) || a.c.t - b.c.t).slice(0, 5), { seat } = await bring('tune/seat.js'); const rows = new Set();
    for (const [i, v] of l.entries()) {
      step(l.length > 1 ? `Its level in front of the band, part ${i + 1} of ${l.length}` : 'Its level in front of the band'); const alone = { ...q, tracks: q.tracks.map(t => ours.includes(t.id) ? { ...t, mute: true } : t) }, r = await seat(alone, v.c.id, WANT, 0.3).catch(e => { console.error(e); return null; }), c = M.index(q).clips.get(v.c.id); if (!r) continue; const k = r.g / (c.g ?? 1);
      if (!rows.has(v.track) && !shared.has(v.track)) { rows.add(v.track); q = M.setTrack(q, v.track, { vol: r4(Math.min(Math.max((M.index(q).tracks.get(v.track).vol ?? 1) * k, 0.05), 6)) }); continue; } const [low, high] = rows.has(v.track) ? [0.6, 1.7] : [0.05, 6]; rows.add(v.track); const by = Math.min(Math.max(k, low), high); if (Math.abs(by - 1) > 0.03) q = M.setClips(q, [c.id], o => ({ ...o, g: r4((o.g ?? 1) * by) }));
    } return q;
  }
  async others(v, root, s, lead, spb) {
    const { app, voice } = this, out = [], { tk, off = 0 } = v.c, from = off * spb, long = v.c.len * spb, part = (notes, a) => notes.filter(n => n.a > a - 0.2 && n.b < a + long + 0.3), mine = lead.filter(n => P.at(n) > from - 0.2 && P.end(n) < from + long + 0.3), sing = async (s2, src, dur, notes, later) => { const { channels } = await voice.ask(s2, 'sing', { notes, k: 1, clean: 1 }), r = await store(channels, s2.rate, { name: 'Recording', bits: s2.bits, draft: true, week: app.state.week }); app.record.keep.slow.add(r.src); return { ...r, later, of: { src, dur, notes: P.pack(notes), clean: 1, ...(r.gain > 1.0001 ? { g: r4(r.gain) } : {}) } }; };
    if (v.k !== 1) return out; if (tk) for (const [k, a] of tk.at.entries()) { if (k === tk.k || out.length > 1) continue; const d = a * spb - from, l = along(mine, part(s.notes, a * spb), d, 3 + k); if (l) out.push(await sing(s, root, v.dur, l, d)); }
    if (out.length > 1) return out; const again = (await app.record.blobs.list()).filter(a => !a.draft && a.src !== root && a.spot?.week === app.state.week && Math.abs((a.spot.t ?? -9) - v.c.t) < 0.01 && Math.abs((a.spot.bpm || 0) - app.project.bpm) < 0.01).sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 3);
    for (const a of again) { if (out.length > 1) break; let t; try { t = await voice.prepare(a.src); const d = (a.spot.more?.off || 0) * spb - from, l = along(mine, t.notes, d, 17); if (l) out.push(await sing(t, a.src, a.seconds, l, d)); } catch (e) { console.warn(e); } finally { if (t) voice.quit(t); } } return out;
  }

  /** a switch changes the song that is shown, so in a change that is still open Before stays Before */
  get state() { const p = this.app.project, x = p && M.index(p), v = p && this.chosen(p, this.app.state.clip); if (!v?.length || !Object.values(IDS).some(id => x.tracks.has(id)) && !v[0].of?.clean) return null; const t = x.tracks.get(v[0].track), on = (...ids) => { const l = madeOf(p).filter(m => ids.includes(m.t.id)); return l.length ? l.some(m => !m.t.mute && !m.as?.off) : null; }; return { tune: v[0].of?.x !== undefined, time: Boolean(v[0].of?.notes.some(n => n[4] !== null && n[4] !== undefined)), clean: Boolean(v[0].of?.clean), front: Boolean(t.strip?.comp), double: on(IDS.left, IDS.right), high: on(IDS.high, IDS.low), echo: on(IDS.echo) }; }
  async turn(part) {
    const { app } = this, now = this.state; if (!now || this.busy || app.readOnly) return; const to = !now[part], name = `${PARTS[part].toLowerCase()} ${to ? 'on' : 'off'}`, mute = ids => app.edit(name, p => madeOf(p).filter(m => ids.includes(m.t.id)).reduce((q, m) => m.as ? withParts(q, m.name, { off: to ? undefined : 1 }) : M.setTrack(q, m.t.id, { mute: !to }), { ...p, tracks: p.tracks.map(t => to && ids.includes(t.id) && t.mute ? { ...t, mute: false } : t) }));   // in the sound: Mute of the row is for the voice as a whole, and would switch them on again
    if (part === 'double') return mute([IDS.left, IDS.right]); if (part === 'high') return mute([IDS.high, IDS.low]); if (part === 'echo') return mute([IDS.echo]); const lead = this.chosen(app.project, app.state.clip)[0].track;
    if (part === 'front') return app.edit(name, p => { if (to) return front(p, lead, this.pressed?.get(lead)); const { strip, send, ...t } = M.index(p).tracks.get(lead), old = this.was?.id === lead ? this.was : {}; return { ...p, tracks: p.tracks.map(k => k.id === lead ? { ...t, ...(old.strip ? { strip: old.strip } : {}), ...(old.send ? { send: old.send } : {}) } : k) }; });
    const p = app.project, all = this.chosen(p, app.state.clip), w = { up: all[0].of?.up || 0, pcs: app.key.pcs, also: q => q }; this.tell('Singing it anew', 0); try { const r = await this.make(p, all, { clean: now.clean, [part]: to }, w, false); if (r && app.project === p) app.edit(name, () => r.project); } finally { this.busy = null; app.say(to ? `${PARTS[part]}` : `${PARTS[part]}: off`, null, 1600); this.voice.tell(); }
  }
  card() {
    const { app } = this, now = this.state, off = app.readOnly || Boolean(this.busy), go = el('button', { className: `tn-wide${now ? '' : ' tn-main'}`, textContent: this.busy ? this.busy.text : now ? 'Make it a record again' : 'Make it a record', disabled: off, onclick: () => this.run(app.state.clip) });
    const silent = stale(app.project).length, waits = silent && !stale(app.project).every(m => this.lost.has(`${m.name} ${m.as.src}`));
    return [go, ...(silent ? [el('p', { className: 'tn-dim', textContent: waits ? 'The voice has changed. What was made of it is being sung again and is silent until then.' : 'The voice has changed, and what was made of it could not be sung again: it is silent. Make it a record again.' })] : []), ...(now ? [el('div', { className: 'sg-parts' }, ...Object.entries(PARTS).filter(([k]) => now[k] !== null).map(([k, name]) => { const b = el('button', { textContent: name, disabled: off, onclick: () => this.turn(k) }); b.setAttribute('aria-pressed', String(Boolean(now[k]))); return b; })), ...(voices(app.project).length > this.chosen(app.project, app.state.clip).length ? [el('p', { className: 'tn-dim', textContent: 'In tune, in time and quiet are about the selected recording alone, the rest about its row.' })] : [])] : [el('p', { className: 'tn-dim', textContent: 'Quiet between the words, close, doubled in the hook, with harmonies in the last one. Your notes stay as you chose them: as sung, or in tune. One press takes it back.' })])];
  }
}
const r4 = x => Math.round(x * 1e4) / 1e4;
