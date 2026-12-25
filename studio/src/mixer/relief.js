import { MIX, effectOf, slotsOf } from './effects.js';

// How much of a processor each takes, measured beside each other. What would make the song another one when it is missing is not here: auto-tune, distortion, filters, everything that moves in time with the song, a limiter
const GIVES = { chorus: 0.51, reverb: 0.37, shape: 0.31, phaser: 0.26, flanger: 0.25, delay: 0.25 };
const DROPS = 3, WINDOW = 5000, CALM = 2500, BACK = 20000, SOON = 10000;
/** the effects that can rest, the dearest first: [{key: 'bass/2', id, name}] */
export function able(p) { return [MIX, ...(p.groups || []).map(g => g.id), ...p.tracks.filter(t => !t.mute).map(t => t.id)].flatMap(id => slotsOf(p, id).filter(u => !u.off).map(u => ({ key: `${id}/${u.i}`, id, e: effectOf(u) })).filter(x => x.e && GIVES[x.e.id]).map(x => ({ key: x.key, id: x.id, name: x.e.name, cost: GIVES[x.e.id] }))).sort((a, b) => b.cost - a.cost); }

/**
 * A device that cannot compute the song in time drops pieces of sound. Then the dearest effects rest, half of them first, then all: only while one listens, never in a file. After a while they come back, and stay away longer each time that fails.
 * Only Chrome and its relatives count what was dropped (AudioContext.playbackStats); elsewhere nothing happens here.
 */
export class Relief {
  constructor(app, now = () => performance.now()) {
    this.app = app; this.now = now; this.drops = []; this.had = null; this.level = 0; this.wait = BACK; this.quietUntil = 0; this.since = 0; this.told = false; const { player } = app;
    player.on(what => { if (what === 'play' || what === 'jump') { this.calm(); this.timer ||= setInterval(() => this.look(), 1000); } else if (what === 'stop') { clearInterval(this.timer); this.timer = null; } });
    globalThis.addEventListener?.('studio:crowded', () => { if (this.crowded === app.state.week) return; this.crowded = app.state.week; app.say('This is too much sound at once: parts of the song are missing, in a file too. Take away some reverbs, long delays and other effects', null, 12000); });
    app.on(what => { if (what.has('week')) { this.level = 0; this.wait = BACK; this.told = this.empty = false; player.relieve([]); } if (what.has('project')) this.calm(); });
  }
  calm() { this.quietUntil = this.now() + CALM; this.drops = []; this.had = null; }
  look() {
    const s = this.app.player.ctx?.playbackStats, now = this.now(); if (!s || document.hidden || !this.app.player.playing) { this.had = null; return; } const n = s.underrunEvents ?? s.fallbackFramesEvents ?? 0, more = this.had === null ? 0 : n - this.had; this.had = n; if (now < this.quietUntil) return;
    for (let i = 0; i < Math.min(more, 20); i++) this.drops.push(now); this.drops = this.drops.filter(t => now - t < WINDOW);
    // several in one second are one slip
    if (this.drops.length >= DROPS && new Set(this.drops).size > 1) return this.less(now); if (this.level && !more && now - this.since > this.wait) this.back(now);
  }
  less(now) {
    const { app } = this, l = able(app.project), tried = this.tried && now - this.since < SOON; if (tried) this.wait *= 3; const before = this.level; this.level = tried ? this.tried : Math.min(this.level + 1, 2); this.tried = 0; const rest = l.slice(0, this.level === 1 ? Math.ceil(l.length / 2) : l.length); this.since = now; this.calm();
    if (!rest.length || before === 2) { if (!this.empty) { this.empty = true; app.say('This device cannot keep up with the song. Mute some instruments while you listen: a file has everything', null, 9000); } return; }
    app.player.relieve(rest.map(x => x.key)); if (this.told) return; this.told = true; const x = rest[0], where = x.id === MIX ? 'the whole mix' : [...app.project.tracks, ...app.project.groups || []].find(t => t.id === x.id)?.name; app.say(`This device cannot keep up, so ${x.name.toLowerCase()} on ${where}${rest.length > 1 ? ` and ${rest.length - 1} more` : ''} ${rest.length > 1 ? 'rest' : 'rests'} for now. Files have everything`, null, 9000);
  }
  back(now) { this.tried = this.level; this.level = 0; this.since = now; this.calm(); this.app.player.relieve([]); }
}
