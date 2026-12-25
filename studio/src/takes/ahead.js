const QUIET = 1800, QUICK = 2500, BARS = 4, MAKERS = new Set(['arrange', 'sounds', 'ghost', 'feed', 'brain', 'chat', 'jam']);   // ms, ms
/**
 * The ear (ear.js) has to hear the song before a change as well as the change. This hears the first half in advance, for every tool that ends in `propose`: when the song has not changed for a moment and one of those tools is open, or the menu of a section.
 * It costs what listening costs (ear.js, `small`), so it never runs just because the page is open; and beside playing only where the last time without playing was quick
 */
export class Ahead {
  constructor(app, takes, small) {
    Object.assign(this, { app, takes, small, job: null, done: null, took: Infinity }); app.model.on(() => { if (!takes.hold) this.stop(); this.later(); }); app.on(what => { if (what.has('tool')) this.later(); }); app.player.on(what => { if (what === 'stop' || what === 'play' || what === 'pause') this.playing(); });
    app.adds.section.push(i => { const s = app.project.sections[i]; if (s && !app.readOnly) this.hear({ from: s.t, to: s.t + s.len }); return null; });
  }
  stop() { clearTimeout(this.wait); const { job } = this; this.job = null; job?.quit.abort(); }
  playing() { if (!this.app.player.playing) this.later(); else if (this.took > QUICK) this.stop(); }
  later() { clearTimeout(this.wait); if (MAKERS.has(this.app.state.tool)) this.wait = setTimeout(() => { const p = this.app.model.project; if (this.done?.p !== p && this.job?.p !== p) this.hear(this.place()); }, QUIET); }
  /** a wish has been sent: the part that it names, or what is selected, else the hook */
  wish(sections, spans) { const p = this.app.model.project, s = p.sections[sections[0]]; return this.hear(s ? { from: s.t, to: s.t + s.len } : spans?.length ? { from: spans[0][0], to: spans.at(-1)[1] } : undefined); }
  /** Ghostwriter works on the open loop, the others mostly on the whole song, and there the hook is what is compared */
  place() { const { app } = this, c = app.state.tool === 'ghost' && app.index?.clips.get(app.state.clip); return c ? { from: c.t, to: c.t + Math.min(c.len, app.project.bar * BARS) } : undefined; }
  async hear(about) {
    const { app, takes } = this, p = app.model.project, key = about ? `${about.from}` : ''; clearTimeout(this.wait); if (!p || this.small() || document.hidden || app.readOnly || app.engaged || !app.brain?.prime || (this.done?.p === p && this.done.key === key) || (this.job?.p === p && this.job.key === key)) return; if (takes.ear.busy || app.player.playing && this.took > QUICK) return this.later();
    this.stop(); const j = this.job = { p, key, quit: new AbortController() }, t = performance.now(), alone = !app.player.playing, ok = await app.brain.prime(about, j.quit.signal); if (this.job !== j) return; this.job = null; if (ok === false) return; this.done = { p, key }; if (alone) this.took = performance.now() - t;
  }
}
