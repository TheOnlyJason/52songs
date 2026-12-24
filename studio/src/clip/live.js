import { Player } from '../player.js';

/** The player plays the clip in place of the song, for as long as the panel shows it. The song itself is never touched, and any wish to hear a place in the song brings it back */
export class Live {
  constructor(app, tell) {
    Object.assign(this, { app, tell, clip: null }); const { player } = app;
    app.on(() => { if (this.clip && this.was !== this.state) this.end(); }); player.on(what => { if (!this.clip) return; if (player.project !== this.clip.p) { if (what === 'play') this.forget(); return; } if (['play', 'stop', 'status', 'seek'].includes(what)) this.tell(); });
  }
  // every edit tells of `mode`, changed or not: compared by value
  get state() { const { mode, loop, looping, week, side } = this.app.state; return JSON.stringify([mode, loop, looping, week, side]); }
  get playing() { return Boolean(this.clip) && this.app.player.playing && this.app.player.project === this.clip.p; }
  get beat() { return this.clip ? this.app.player.position : null; }
  // what plays now is another part's (before and after, a recording): it has to end itself first, or it would put the song back under the clip
  play(clip, at) {
    const { player } = this.app; if (!this.clip) { this.back = { rest: player.playing ? player.position : player.rest, home: player.home, pattern: player.pattern }; if (player.playing) player.pause(); if (this.app.state.mode === 'loop') this.app.set({ mode: 'song' }); this.was = this.state; this.guard(); }
    this.clip = clip; this.app.elsewhere = clip.where; player.pattern = null; player.loop = this.ring = [0, clip.len]; player.update(clip.p); return Player.prototype.play.call(player, at ?? 0).catch(() => {}).then(() => this.tell());
  }
  /** the same clip after an edit, or in other words: it goes on where it is */
  swap(clip) { if (!this.clip) return; const { player } = this.app; this.clip = clip; this.app.elsewhere = clip.where; player.loop = this.ring = [0, clip.len]; player.update(clip.p); if (player.rest >= clip.len) player.rest = 0; }
  seek(at) { const { player } = this.app; if (this.clip) Player.prototype.seek.call(player, at); }
  pause() { this.app.player.pause(); }
  // whoever sends the player to a beat means a beat of the song, and the clip has other beats: the song has to be back before the player goes there
  guard() { const { player } = this.app; player.seek = b => { this.end(); player.seek(b); }; player.play = (from, how) => { if (from !== undefined) this.end(); return Player.prototype.play.call(player, from, how); }; }
  // whoever has set a repeat of their own just before they play keeps it
  forget() { const { player } = this.app, ours = player.loop === this.ring; delete player.seek; delete player.play; this.clip = null; this.app.elsewhere = null; const { mode, pattern, looping, loop } = this.app.state; if (ours) { player.pattern = mode === 'loop' ? pattern : null; player.loop = looping ? loop : null; } this.tell(); }
  end() { if (!this.clip) return; const { player, project } = this.app, ours = player.project === this.clip.p; if (ours) player.playing ? player.pause() : player.turn++; this.forget(); if (!ours) return; player.update(project); player.rest = Math.min(this.back.rest, this.app.length); player.home = this.back.home; player.tell('seek'); }
}
