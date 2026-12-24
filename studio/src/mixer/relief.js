import { MIX, effectOf, slotsOf } from './effects.js';
import { SHARED } from '../session.js';

// How much of a processor each takes, measured beside each other. What would make the song another one when it is missing is not here: auto-tune, distortion, filters, everything that moves in time with the song, a limiter
const GIVES = { chorus: 0.51, reverb: 0.37, shape: 0.31, phaser: 0.26, flanger: 0.25, delay: 0.25 };
const DROPS = 3, WINDOW = 5000, CALM = 2500, SETTLED = 1000, BACK = 20000, SOON = 10000, HANDS = 60000, BRINK = 0.85;
/**
 * How much of the sound thread's time may be needed (Engine.load) before something rests that nobody hears. It breaks at 0.9 with the usual blocks; with short ones, for playing by hand, single gaps come from 0.45 or 0.35 on, by how short they are (README).
 * What is heard rests only at the BRINK, or when sound was dropped
 */
export const edgeOf = base => !(base > 0) || base > 0.015 ? 0.75 : base > 0.008 ? 0.45 : 0.35;
const silent = p => { const solo = p.tracks.some(t => t.solo); return p.tracks.filter(t => t.mute || (solo && !t.solo)); };
/** the effects that can rest, the dearest first: [{key: 'bass/2', id, name}] */
export function able(p) { return [MIX, ...(p.groups || []).map(g => g.id), ...p.tracks.filter(t => !t.mute).map(t => t.id)].flatMap(id => slotsOf(p, id).filter(u => !u.off).map(u => ({ key: `${id}/${u.i}`, id, e: effectOf(u) })).filter(x => x.e && GIVES[x.e.id]).map(x => ({ key: x.key, id: x.id, name: x.e.name, cost: GIVES[x.e.id] }))).sort((a, b) => b.cost - a.cost); }
/** effects of instruments that are not heard: they can rest without a word */
const unheard = p => silent(p).flatMap(t => slotsOf(p, t.id).filter(u => !u.off).map(u => `${t.id}/${u.i}`));
const roomed = p => p.tracks.some(t => t.send > 0 && !t.mute);

/**
 * A device that cannot compute the song in time drops pieces of sound: it crackles. How near it is to that says the gauge in the sound thread, before anything is heard. Then things rest, one step after the other, until it is enough:
 * first what nobody hears (the notes and effects of muted instruments), then the dearest effects, half of them, then all, and the shared reverb last. Only while one listens, never in a file. After a while they come back, and stay away longer each time that fails.
 * Where there is no gauge, what was dropped has to tell it (AudioContext.playbackStats, only Chrome and its relatives).
 */
export class Relief {
  constructor(app, now = () => performance.now()) {
    this.app = app; this.now = now; this.drops = []; this.had = null; this.level = 0; this.wait = BACK; this.quietUntil = 0; this.since = 0; this.told = false; this.loads = []; this.hard = false; const { player } = app;
    player.on(what => { if (what === 'play' || what === 'jump') { this.calm(); clearTimeout(this.later); this.timer ||= setInterval(() => this.look(), 1000); } else if (what === 'stop') { clearInterval(this.timer); this.timer = null; this.ease(); } });
    globalThis.addEventListener?.('studio:crowded', () => { if (this.crowded === app.state.week) return; this.crowded = app.state.week; app.say('The sound engine is full, so parts of the song are missing, in a file too. Take away some effects, reverbs and long delays first', null, 12000); });
    app.on(what => { if (what.has('week')) { this.level = 0; this.wait = BACK; this.told = this.empty = this.hard = false; this.rest(); } if (what.has('project')) { this.calm(); if (this.level) this.rest(); } });
  }
  calm() { this.begun = this.now(); this.quietUntil = this.begun + CALM; this.drops = []; this.loads = []; this.had = null; }
  get edge() { return edgeOf(this.app.player.ctx?.baseLatency); }
  /** what the last two looks had in common */
  get tight() { return this.loads.length > 1 ? Math.min(...this.loads) : 0; }
  look() {
    const { player } = this.app, s = player.ctx?.playbackStats, now = this.now(), load = player.engine?.load; if (document.hidden || !player.playing) { this.had = null; this.loads = []; return; }
    let more = 0; if (s) { const n = s.underrunEvents ?? s.fallbackFramesEvents ?? 0; more = this.had === null ? 0 : n - this.had; this.had = n; } if (more) this.hard = true;
    if (load !== undefined && now - this.begun >= SETTLED) { this.loads = [...this.loads, load].slice(-2); if (this.tight > this.edge) this.hard = true; if (this.tight > (this.steps()[this.tried || this.level]?.quiet ? this.edge : BRINK)) return this.less(now, more); }
    if (now < this.quietUntil) return;
    for (let i = 0; i < Math.min(more, 20); i++) this.drops.push(now); this.drops = this.drops.filter(t => now - t < WINDOW);
    // several in one second are one slip
    if (this.drops.length >= (this.tight > this.edge ? 2 : DROPS) && new Set(this.drops).size > 1) return this.less(now); if (this.level && !more && (load === undefined || load < this.edge * 0.6) && now - this.since > this.wait) this.back(now);
  }
  /** the steps this song has: [{keys, spares, says}] */
  steps() {
    const { project: p } = this.app, still = unheard(p), l = able(p), half = l.slice(0, Math.ceil(l.length / 2)), out = []; if (silent(p).length) out.push({ keys: still, quiet: true }); if (half.length) out.push({ keys: [...still, ...half.map(x => x.key)], said: half }); if (l.length > half.length) out.push({ keys: [...still, ...l.map(x => x.key)], said: l }); if (roomed(p)) out.push({ keys: [...still, ...l.map(x => x.key), SHARED], said: [...l, { id: SHARED, name: 'the shared reverb' }] }); return out;
  }
  rest() { const { player } = this.app, step = this.level ? this.steps()[Math.min(this.level, this.steps().length) - 1] : null; player.spares?.(Boolean(step)); player.relieve(step?.keys || []); return step; }
  less(now, more = 0) {
    const { app } = this, all = this.steps().length, tried = this.tried && now - this.since < SOON, heard = more > 1 || this.drops.length > 0; if (tried) this.wait *= 3; const before = this.level; this.level = tried ? this.tried : Math.min(this.level + 1, all); this.tried = 0; this.since = now; this.calm();
    if (!all || before >= all) { if (!this.empty && heard) { this.empty = true; app.say('This device cannot keep up with the song. Mute some instruments while you listen: a file has everything', null, 9000); } return; }
    const { said } = this.rest(); if (this.told || !said) return; this.told = true; const [x] = said, where = x.id === MIX ? ' on the whole mix' : x.id === SHARED ? '' : ` on ${[...app.project.tracks, ...app.project.groups || []].find(t => t.id === x.id)?.name}`; app.say(`This device cannot keep up, so ${x.id === SHARED ? x.name : x.name.toLowerCase()}${where}${said.length > 1 ? ` and ${said.length - 1} more` : ''} ${said.length > 1 ? 'rest' : 'rests'} for now. Files have everything`, null, 9000);
  }
  back(now) { this.tried = this.level; this.level = 0; this.since = now; this.calm(); this.rest(); }
  /** Who has played keys keeps the short blocks they need. Where those were hard for the device, the long ones come back when the hands have been away for a minute */
  ease() {
    const { app } = this, { player } = app; clearTimeout(this.later); if (!this.hard || player.hint !== 'interactive') return; const away = HANDS - (performance.now() - (player.touched ?? -Infinity));
    this.later = setTimeout(() => { if (player.playing || player.sounding || app.state.tool === 'play' || (app.record?.rec && app.record.rec.phase !== 'idle') || app.record?.mic?.state === 'on') return; if (performance.now() - (player.touched ?? -Infinity) < HANDS) return this.ease(); this.hard = false; player.relax().catch(() => {}); }, Math.max(away, 1500));
  }
}
