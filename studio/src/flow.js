const GAP = 0.35, SETTLED = 90;
/**
 * Does the sound go on? While headphones connect or the lid is closed the sound clock stands still and the computer's does not. What is sent to the engine meanwhile would all sound at once afterwards.
 * look(ctx, now), every few hundredths of a second while something plays: null as long as all is well, {held: true, lost} while the sound stands still, {back: seconds} once when it runs again.
 * Up to GAP seconds are a dropout, which the engine's own clock makes up for (Engine.keepTime).
 */
export class Flow {
  /** how far the sound clock is behind, the least of the last second: it moves in steps. Lost for good when the device stops for a moment */
  get far() { return Math.min(...(this.seen || []).map(s => s[1])); }
  reset() { this.ctx = null; this.out = false; }
  look(ctx, now) {
    const t = performance.now(), far = now - ctx.currentTime; if (ctx !== this.ctx) { Object.assign(this, { ctx, seen: [], out: false, runs: null, at: ctx.currentTime }); }
    this.seen = this.out ? this.seen : this.seen.filter((s, i, l) => t - s[0] < 1000 || i === l.length - 1); const base = Math.min(...this.seen.map(s => s[1])), lost = far - base, at = ctx.currentTime, moves = at > this.at; this.at = at;
    if (!(lost > GAP)) { this.out = false; this.runs = null; this.seen.push([t, far]); return null; }
    this.out = true; this.lost = lost; if (moves) this.runs ??= { t, at };
    // the sound clock itself has to go on, in steps of one buffer: the distance to the computer's grows by no more than the timer's 40 ms from look to look, which says nothing
    const { runs } = this, ms = runs && t - runs.t; if (!runs || ms < SETTLED || at - runs.at < ms / 2000) { if (ms > 1000) this.runs = null; return { held: true, lost }; }
    this.ctx = null; this.out = false; return { back: lost };
  }
}
