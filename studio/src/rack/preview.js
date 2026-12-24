import { STYLES, build, styleOf } from './styles.js';
import { KITS } from './kits.js';
import { SAMPLES, SCALE } from './voices.js';

const everySound = { scale: SCALE, samples: Object.fromEntries(Object.entries(SAMPLES).map(([name, [dur, player]]) => [name, { dur, players: [player] }])) };
// in the order of the styles in the dialog: the upper ones are clicked first
const library = () => { const all = STYLES.map(s => build({ style: s.id })).concat(Object.values(KITS)); return { scale: Object.assign({}, ...all.map(k => k.scale)), samples: Object.assign({}, ...all.map(k => k.samples)) }; };

export class Preview {
  constructor(app, changed = () => {}) { Object.assign(this, { app, changed, demo: null, style: null, back: null }); app.player.on(what => { if (this.demo && ['play', 'stop', 'status'].includes(what)) this.changed(); }); app.model.on(() => { if (this.style && app.player.project !== this.demo) app.player.update(this.demo); }); }
  get player() { return this.app.player; }
  get view() { return this.app.views.song?.scroll; }
  get state() { return !this.style ? 'off' : this.player.playing ? 'playing' : this.player.status === 'failed' ? 'off' : 'loading'; }

  // Called from the click that opens the dialog: browsers allow sound only there, and the first style is to sound at once.
  warm(options) {
    const { player } = this; this.app.clip?.panel?.live.end(); this.back = { playing: player.playing, songAt: player.songAt, rest: player.position, home: player.playing ? player.position : player.home, left: this.view?.scrollLeft }; this.demo = build(options); player.trying = true; player.load(this.demo);
    player.wake().then(() => player.engine.prepare(everySound)).then(() => player.engine.prepare(library())).catch(() => {});
  }
  hear(options) {
    const { player } = this; if (!this.back) return; const same = this.style === styleOf(options.style).id && this.turn === options.turn && player.playing; this.style = styleOf(options.style).id; this.turn = options.turn; this.demo = build(options);
    if (same) { player.update(this.demo); player.setLoop([0, this.demo.length]); return; }
    if (player.engine) player.engine.first = new Set(Object.keys(this.demo.samples)); player.load(this.demo); player.setLoop([0, this.demo.length]); player.play(0).catch(() => {}); this.changed();
  }
  quiet() { if (!this.style) return; this.style = null; this.player.stop(true); this.changed(); }
  /** the beat to go on from in the song that is made of it, or null when nothing plays */
  take() { const at = this.style && this.player.status !== 'failed' ? this.player.position : null; this.demo = this.style = this.back = null; return at; }
  end() {
    if (!this.back) return; this.player.trying = false; const { player, app: { state, project } } = this, { rest, home, left, songAt, playing } = this.back; this.demo = this.style = this.back = null; if (!project) return;
    player.load(project); player.setLoop(state.looping ? state.loop : null); player.setPattern(state.mode === 'loop' ? state.pattern : null, state.clip); player.songAt = songAt; player.rest = rest; player.home = home; player.tell('seek'); if (this.view) this.view.scrollLeft = left; if (playing) player.play(rest).then(() => { player.home = home; }).catch(() => {});
  }
}
