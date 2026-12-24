import { index } from './model.js';
import { $, icon, restand, say } from './ui.js';
import { bring } from './arrive.js';

/** an upright phone: held in one hand, used with one thumb. The same words stand in style.css */
export const HAND = '(max-width: 699px) and (min-height: 501px), (max-width: 760px) and (min-height: 501px) and (pointer: coarse)';
const upright = matchMedia(HAND), LEFT = '52songs-studio/left-hand', SOFT = 0.22;

/** the strip of tools as a sheet over the row at the bottom; a tool that has done its work slips down, so that one sees what it made */
class Sheet {
  constructor(app) {
    Object.assign(this, { app, pressed: -Infinity }); const { body } = document, tools = $('#tools'), tool = $('#tool'), head = $('header', tool);
    tools.innerHTML = `${icon('rack')}<span>Tools</span>`; tools.onclick = () => this.show(!body.classList.contains('tooling')); $('#rail').addEventListener('click', e => { if (e.target.closest('button')) this.show(false); });
    addEventListener('pointerdown', e => { if (body.classList.contains('tooling') && !e.target.closest('#rail, #tools')) this.show(false); }, true); addEventListener('keydown', e => { if (e.key === 'Escape' && body.classList.contains('tooling')) { this.show(false); e.stopPropagation(); } }, true);
    let from = null; head.addEventListener('pointerdown', e => { if (upright.matches && !e.target.closest('button')) { from = e.clientY; head.setPointerCapture(e.pointerId); } }); head.addEventListener('pointermove', e => { if (from !== null && !this.down) tool.style.transform = `translateY(${Math.max(e.clientY - from, 0)}px)`; });
    head.addEventListener('pointerup', e => { if (from === null) return; const by = e.clientY - from; from = null; tool.style.transform = ''; if (this.down ? by < -12 : by > 60) this.down ? this.raise() : this.slip(true); }); head.addEventListener('pointercancel', () => { from = null; tool.style.transform = ''; });
    head.addEventListener('click', e => { if (this.down && !e.target.closest('button')) this.raise(); });   // not when the finger lifts: the click that follows would press what has just come up under it
    $('#tool-body').addEventListener('click', e => { if (e.target.closest('.main, .use, [data-k=go]')) this.pressed = performance.now(); }, true);
    app.on(what => { if (what.has('tool')) this.slip(false); }); app.model.on(change => { if (change.kind === 'load') this.clear(); if (change.kind === 'edit' && upright.matches) { const { prev } = change, now = app.project; queueMicrotask(() => this.made(prev, now)); } });
    $('#tabs').addEventListener('click', e => { if (e.target.closest('button')) this.clear(); });
  }
  show(on) { document.body.classList.toggle('tooling', on); $('#tools').setAttribute('aria-expanded', String(on)); if (on) this.app.shell.edges(); restand(); }
  /** a page was asked for, or another song: what lies over it makes room */
  clear() { this.slip(upright.matches && Boolean(this.app.state.tool)); }
  raise() { this.pressed = -Infinity; this.known = this.app.takes?.open; this.slip(false); }
  slip(down) { this.down = down; document.body.classList.toggle('slipped', down); $('#tool-name').title = down ? 'Tap to open it again' : ''; requestAnimationFrame(() => { this.app.views[this.app.state.panel]?.fit?.(); restand(); }); }
  /** what a tool has just put into the song or changed there: its blocks, those near the playhead first */
  made(was, now) {
    const { app } = this, { state: S } = app; if (!S.tool && S.panel !== 'song' && was && !app.readOnly) { const x = index(now), had = new Set(was.clips.map(c => c.id)), sung = now.clips.find(c => !had.has(c.id) && x.tracks.get(x.pats.get(c.p).track).kind === 'audio'); if (sung) { app.set({ panel: 'song' }); requestAnimationFrame(() => { const v = app.views.song; v.fit(); v.show([sung.id]); }); return; } }
    if (!S.tool || this.down || !was || document.activeElement?.matches('#tool textarea') && document.activeElement.value || /count|on/.test(app.record?.rec?.phase || '')) return; const old = new Map(was.clips.map(c => [c.id, c])), x = index(now), fresh = now.clips.filter(c => !old.has(c.id) && x.pats.get(c.p).notes.length), asked = performance.now() - this.pressed < 2500, offered = app.takes?.open && app.takes.open !== this.known;   // a tool that was opened again stays open for the change one already knows
    let blocks = fresh; if (!blocks.length) { if (!asked && !offered) return; const t0 = new Map(was.tracks.map(t => [t.id, t])), p0 = new Map(was.patterns.map(q => [q.id, q])), other = c => { const q = x.pats.get(c.p), t = x.tracks.get(q.track); return old.get(c.id) !== c || p0.get(q.id) !== q || t0.get(t.id)?.voices !== t.voices; }; blocks = now.clips.filter(other); if (!blocks.length) return; } else if (!asked && !offered && !/record|play|split|jam/.test(S.tool)) return;
    this.slip(true); if (S.panel !== 'song') app.set({ panel: 'song' }); const at = app.player.position, near = [...blocks].sort((a, b) => Math.abs(a.t - at) - Math.abs(b.t - at))[0]; requestAnimationFrame(() => { const v = app.views.song; v.fit(); v.show([near.id]); });
  }
}

/** one tap, and what is said happens while the song goes on */
class Ear {
  constructor(app) {
    this.app = app; this.button = $('#hear-me'); this.button.innerHTML = icon('mic'); this.button.onclick = () => this.on ? this.end() : this.begin(); Promise.resolve(globalThis.claude?.use?.('dictation')).then(d => { if (!d) return; this.d = d; d.onFinal(({ text }) => { if (this.on) this.done(text); }); d.onPartial(({ text }) => { if (this.on && text) say(text, null, 0); }); d.onState?.(s => { if (this.on && /^(idle|stopped|off)$/.test(s?.state || s)) this.quiet(false); }); this.button.hidden = false; document.body.classList.add('hears'); }).catch(() => {});
  }
  begin() { this.quiet(true); say(this.app.state.sel.size ? 'Say what should be different here' : 'Say it: "bass louder in the chorus"', null, 0); Promise.resolve(this.d.start()).catch(e => { this.quiet(false); if (!/stopped|dismissed/.test(e?.code)) say(e?.code === 'not_granted' ? 'This page may not use the microphone' : 'Listening does not work right now'); }); }
  end() { Promise.resolve(this.d.stop()).catch(() => {}); }
  quiet(on) { const { player } = this.app; if (on === Boolean(this.on)) return; this.on = this.app.wishing = on; if (on) { this.loud = player.volume; player.setVolume(this.loud * SOFT); } else player.setVolume(this.loud); this.button.setAttribute('aria-pressed', String(on)); }
  async done(words) {
    this.quiet(false); this.end(); words = String(words || '').trim(); if (!words) return say('I did not hear anything'); const { app } = this, [{ atOnce, meantBy }] = await Promise.all([bring('chat/atonce.js')]), meant = meantBy(app, null), r = atOnce(app, words, meant), chat = app.chat;
    if (r) { chat?.record?.(words, r); const { changed } = r, undo = changed && { label: 'Undo', now: true, run: () => app.undo() }; say(r.said, undo || null, 6000); r.later?.then(text => { if (text) say(text, undo || null, 6000); }); return; }
    if (!chat || chat.dead) return say(`"${words}" is not one of the simple wishes, and Claude cannot be asked here`, null, 6000); app.shell.show('chat'); chat.point(null); chat.send(words, false, true);
  }
}

export function hand(app) {
  let left = false; try { left = localStorage.getItem(LEFT) === '1'; } catch { /* the usual hand */ } const { body } = document, turn = on => { left = on; body.classList.toggle('lefty', on); try { localStorage.setItem(LEFT, on ? '1' : '0'); } catch { /* for this visit */ } }; body.classList.toggle('lefty', left);
  app.sheet = new Sheet(app); app.ear = new Ear(app); app.adds.more.push(() => upright.matches ? [{ label: 'For the left hand', on: left, run: () => turn(!left) }] : []);
  const next = () => requestAnimationFrame(() => { if (upright.matches) $('#next')?.classList.toggle('open', /^o/.test(app.state.week) && !app.takes?.open); }); let open = null; app.model.on(change => { if (change.kind === 'load') next(); }); app.takes?.on(() => { if (Boolean(app.takes.open) === open) return; open = Boolean(app.takes.open); next(); });   // while a change waits for an answer the next step waits, too
}
