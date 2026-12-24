import { hush, under } from '../ui.js';
import * as F from './effects.js';
import * as K from './knobs.js';
import * as L from './lines.js';

const clamp = (x, a, b) => Math.min(Math.max(x, a), b), MOST = 12, NEAR = 0.03, QUICK = 2;
/** the fewest points that stay within `eps` of what the hand did */
function fewer(l, eps) {
  if (l.length < 3) return l; const [a, x] = l[0], [b, y] = l.at(-1); let far = 0, at = 0; for (let i = 1; i < l.length - 1; i++) { const d = Math.abs(l[i][1] - (x + (y - x) * (l[i][0] - a) / Math.max(b - a, 1e-6))); if (d > far) { far = d; at = i; } } return far <= eps ? [l[0], l.at(-1)] : [...fewer(l.slice(0, at + 1), eps).slice(0, -1), ...fewer(l.slice(at), eps)];
}
export function path(l) { for (let eps = NEAR * 0.6; ; eps *= 1.3) { const s = fewer(l, eps); if (s.length <= MOST) return s; } }

const USUAL = new Set(['vol', 'pan']), reads = (o, key) => key === 'vol' ? o?.vol ?? 1 : key === 'pan' ? o?.pan || 0 : K.placeOf(o, key);
/** a song in which this knob stands where it stood, with a curve for what the hand did. From there on it stays where the hand left it, as the page says; only where a curve was drawn before, that one goes on */
function kept(p, { id, key, was, passes }) {
  const now = F.channelOf(p, id); if (!now || (!USUAL.has(key) && !(K.knobOf(now, key) && K.knobOf(was, key)))) return p; const rest = reads(was, key), all = passes.flat().map(q => q[1]), top = key === 'pan' ? 2 : 1; let q, told = x => x, old = v => v;
  if (key === 'vol') { const most = Math.max(...all), base = rest > 0.01 && most <= rest * L.MOST ? rest : Math.max(most, 0.01); q = F.setChannel(p, id, { vol: base === 1 ? undefined : base }); told = x => x / base; old = v => v * rest / base; }   // a curve only reaches from silence to one and a half times the fader
  else if (key === 'pan') { const base = all.every(x => Math.abs(x - rest) <= 1) ? rest : 0; q = F.setChannel(p, id, { pan: base || undefined }); told = x => 1 + x - base; old = v => v + rest - base; } else q = F.setChannel(p, id, K.restored(now, was, key));
  const had = L.lineOf(p, id, key), home = USUAL.has(key) ? old(1) : rest; let l = had.length ? had.map(([b, v]) => [b, old(v)]) : [[0, home]];
  for (const pass of passes) { const s = path(pass.map(([b, x]) => [b, told(x) / top])).map(([b, x]) => [b, x * top]), a = s[0][0], b = s.at(-1)[0]; l = [...l.filter(k => k[0] < a - 1e-4), ...(a > 0.01 ? [[a, L.lineAt(l, a, -1)]] : []), ...s, ...(b < p.length - 1e-4 && (had.length || l.some(k => k[0] > b + 1e-4)) ? [[b, L.lineAt(l, b)]] : []), ...l.filter(k => k[0] > b + 1e-4)]; } return L.setLine(q, id, l, key);
}

/** A knob that is put somewhere else in one go is no movement: asked about it each time, people wondered whether it falls back */
export function putOnce({ passes, was, key }, perSecond) {
  if (passes.length > 1) return false; const l = passes[0], end = l.at(-1)[1], from = reads(was, key), all = [from, ...l.map(q => q[1])], way = all.slice(1).reduce((s, x, i) => s + Math.abs(x - all[i]), 0), still = l.findIndex((_, i) => l.slice(i).every(q => Math.abs(q[1] - end) < 0.005)); return way <= 1.25 * Math.abs(end - from) && (l[still][0] - l[0][0]) / perSecond < QUICK;
}

/** What every knob of the mixer can do beside being turned: be drawn over the song, move by itself, follow a drum, stand elsewhere in the hook, and keep what the hand did while the song played */
export class Moving {
  constructor(m) {
    this.m = m; this.app = m.app; this.rows = new Map(); this.gesture = null; this.pulls = new Map(); this.always = false;
    // the moment of the hand counts, not the one when the change has been worked out: on a slow phone that is a tenth of a second later
    for (const ev of ['input', 'pointermove', 'keydown']) window.addEventListener(ev, e => { if (this.gesture) this.at = this.place - Math.min(Math.max(performance.now() - e.timeStamp, 0), 300) / 1000 * this.app.project.bpm / 60; }, true);
    this.app.player.on(what => { if (what === 'stop' || what === 'jump') this.done(); if (/^(stop|seek|play)$/.test(what) && this.m.shown) requestAnimationFrame(() => { if (this.m.shown && this.m.p) this.show(); }); });
  }
  /** row: a slider of the page; key(): what it turns now, say(value): how the page writes it, where that is not the usual way, id(): of which channel */
  add(row, key, say, id = () => this.m.id) {
    const input = row.querySelector('input'), name = row.querySelector('span'); this.rows.set(row, { key, id, input, say, out: row.querySelector('output') }); name.classList.add('knob'); name.title = 'Move it over the song, let it swing or follow the kick'; const show = e => { if (!K.knobOf(F.channelOf(this.m.p, id()), key())) return; e.preventDefault(); e.stopPropagation(); this.menu(row, name, e.type === 'contextmenu' && e.button !== 2); };
    row.addEventListener('contextmenu', show); name.addEventListener('click', show); const keys = /^(Arrow|Home|End|Page)/, grab = () => this.grab(id(), key()), ride = () => this.ride(id(), key()), rest = () => { this.hand = null; this.rest(id(), key()); };
    row.addEventListener('pointerdown', e => { if (e.target === input && !e.button) { this.hand = row; grab(); } }, true); row.addEventListener('keydown', e => { if (keys.test(e.key)) grab(); }, true); input.addEventListener('input', ride); input.addEventListener('keydown', e => { if (keys.test(e.key)) { ride(); rest(); } }); for (const ev of ['pointerup', 'pointercancel', 'change']) input.addEventListener(ev, rest); return row;
  }
  menu(row, at, byKey) { const { key, id } = this.rows.get(row); under(at, this.items(id(), key()), byKey); }
  put(id, key, m) { this.app.edit(m ? `move ${this.name(id, key)}` : `${this.name(id, key)} stands still`, p => { const { [key]: _, ...rest } = F.channelOf(p, id).moves || {}, moves = m ? { ...rest, [key]: m } : rest; return F.setChannel(p, id, { moves: Object.keys(moves).length ? moves : undefined }); }); }
  name(id, key) { return (key === 'vol' ? 'volume' : key === 'pan' ? 'balance' : K.knobOf(F.channelOf(this.m.p, id), key)?.name || 'knob').toLowerCase(); }
  items(id, key) {
    const { app } = this, p = this.m.p, o = F.channelOf(p, id), off = app.readOnly, usual = key === 'vol' || key === 'pan', now = o?.moves?.[key], drawn = o?.lines?.[key]?.length, title = key === 'vol' ? 'Volume' : key === 'pan' ? 'Balance' : K.knobOf(o, key).name, kits = p.tracks.filter(t => t.id !== id && t.kind !== 'audio'), kick = kits.flatMap(t => (t.rows || []).map((r, row) => ({ t, r, row }))).find(x => /kick|\bbd\b/i.test(x.r)), by = now?.by ?? 0.25, follow = (t, row) => ({ by: now?.of ? now.by : 0.4, of: t.id, ...(row === undefined ? {} : { row }), ms: 250 });
    return [{ title }, { label: 'Draw it over the song', hint: drawn ? 'Drawn' : undefined, off, run: () => app.curves.open(id, key) },
      ...usual ? [] : [{ label: 'Let it swing with the beat', off, sub: () => Object.entries(K.FORMS).map(([form, [label]]) => ({ label, on: Boolean(now?.every) && (now.form || 'wave') === form, sub: () => F.lengths(p).filter(([, b]) => b >= 0.24).map(([w, b]) => ({ label: `Once in ${w}`, on: now?.every === b && (now.form || 'wave') === form, run: () => this.put(id, key, { by: now?.every ? by : 0.25, every: Math.round(b * 1e4) / 1e4, ...(form === 'wave' ? {} : { form }) }) })) })) },
        kick && { label: 'Follow the kick', on: now?.of === kick.t.id && now.row === kick.row, off, run: () => this.put(id, key, follow(kick.t, kick.row)) },
        { label: 'Follow another sound', off: off || !kits.length, sub: () => kits.flatMap(t => t.rows?.length > 1 ? t.rows.map((r, row) => [t, r, row]) : [[t, t.name]]).filter(([t, , row]) => t !== kick?.t || row !== kick.row).map(([t, label, row]) => ({ label, on: now?.of === t.id && now.row === row, run: () => this.put(id, key, follow(t, row)) })) },
        now && { label: 'How far it moves', off, sub: () => [10, 25, 50, 75, 100].flatMap(n => [n]).map(n => ({ label: `${n} % of its way`, on: Math.abs(Math.abs(now.by) - n / 100) < 0.005, run: () => this.put(id, key, { ...now, by: Math.sign(now.by) * n / 100 }) })).concat([{ label: now.by > 0 ? 'The other way round' : 'Upwards again', run: () => this.put(id, key, { ...now, by: -now.by }) }]) }],
      { label: 'Different in the hook', off: off || !p.sections.some(s => s.hook), sub: () => (key === 'vol' ? [1.5, 1.25, 0.75, 0.5, 0.25, 0] : [1, 0.75, 0.5, 0.25, 0]).map(x => ({ label: this.words(id, key, key === 'pan' ? x * 2 : x), run: () => this.hook(id, key, key === 'pan' ? x * 2 : x) })) },
      ...(now || drawn) ? ['-', { label: 'Stand still again', off, run: () => app.edit(`${this.name(id, key)} stands still`, q => F.still(q, id, k => k === key)) }] : []].filter(Boolean);
  }
  words(id, key, x) { if (key === 'vol') return `${Math.round(x * 100)} % of the volume`; if (key === 'pan') return Math.abs(x - 1) < 0.01 ? 'Middle' : `${Math.round(Math.abs(x - 1) * 100)} % ${x < 1 ? 'left' : 'right'}`; const { n } = K.knobOf(F.channelOf(this.m.p, id), key); return n.unit ? F.reading(n, F.valueAt(n, x), this.m.p) : `${Math.round(x * 100)} %`; }
  hook(id, key, x) { this.app.edit(`${this.name(id, key)} in the hook`, p => { const usual = key === 'vol' || key === 'pan', rest = L.lineOf(p, id, key).length ? L.lineOf(p, id, key) : [[0, usual ? 1 : K.placeOf(F.channelOf(p, id), key)]]; let l = rest; for (const s of p.sections) if (s.hook) { const a = s.t, b = s.t + s.len; l = [...l.filter(q => q[0] < a - 1e-4), [a, L.lineAt(l, a, -1)], [a, x], [b, x], ...(b < p.length - 1e-4 ? [[b, L.lineAt(l, b)]] : []), ...l.filter(q => q[0] > b + 1e-4)]; } return L.setLine(p, id, l, key); }); }

  // ---- the hand while the song plays. One gesture can turn several knobs: a point of the equalizer, faders of several channels, two fingers
  /** the beat of the song that is heard now: while a clip or a loop alone plays, the player counts the beats of that. Where the open block does not play, it is the last beat that was */
  get place() { const { app } = this, b = app.spot; if (b !== null) this.last = b; return this.last ?? app.player.position; }
  // A knob with a curve stood at a number of its own, which nobody heard, and turning it changed nothing. Now it shows what the curve says at the playhead, and turning it takes the whole curve along. With the red dot on, the hand draws a new one
  drawn(id, key) { const { app } = this; return !USUAL.has(key) && L.lineOf(app.project, id, key).length > 0 && !(this.always && app.player.playing); }
  /** the place of a knob that moves, as it is heard now; undefined where only its own place counts */
  stands(id, key) {
    const pull = this.pulls.get(`${id}|${key}`), pl = this.app.player, l = L.lineOf(this.app.project, id, key), now = pull ? pull.now ?? pull.x : pl.playing ? pl.knobAt(id, key) : undefined; return now ?? (l.length && !USUAL.has(key) ? L.lineAt(l, this.place) : undefined);
  }
  /** the song q, in which a knob of this channel has just been turned, with its curve moved by as much; p: the song before */
  along(q, p, id) {
    const was = F.channelOf(p, id), now = F.channelOf(q, id); if (!was?.lines || now?.lines !== was.lines) return q; for (const key of Object.keys(was.lines)) {
      if (USUAL.has(key) || !K.knobOf(was, key) || !K.knobOf(now, key) || !this.drawn(id, key)) continue; const pull = this.pulls.get(`${id}|${key}`), x = K.placeOf(now, key); if (!pull && Math.abs(x - K.placeOf(was, key)) < 1e-6) continue;
      const from = pull?.x ?? this.stands(id, key), line = pull?.line || was.lines[key]; if (pull) pull.now = x; q = L.setLine(q, id, Math.abs(x - from) < 0.002 ? line : L.shifted(line, x - from), key);
    } return q;
  }
  tell(name) { clearTimeout(this.telling); this.telling = setTimeout(() => this.app.say(`The whole curve of ${name} moved along`, { label: 'Undo', now: true, run: () => this.app.undo() }), 400); }
  /** before a knob is turned. From here on "Keep it" knows which steps are the hand's own */
  grab(id, key) {
    const { app } = this; if (app.readOnly) return; if (this.drawn(id, key)) return void this.pulls.set(`${id}|${key}`, { line: L.lineOf(app.project, id, key), x: this.stands(id, key) }); if (!app.player.playing) return; clearTimeout(this.timer); this.at = null; const g = this.gesture ||= { start: app.project, steps: app.model.past.length, mine: new WeakSet(), week: app.state.week, sections: app.project.sections, knobs: new Map(), down: new Set() }, k = `${id}|${key}`; g.down.add(k); if (!g.knobs.has(k)) g.knobs.set(k, { id, key, was: F.channelOf(app.project, id), passes: [[]] });
  }
  /** after it was turned */
  ride(id, key) {
    const { app } = this, pl = app.player, g = this.gesture, t = g?.knobs.get(`${id}|${key}`); if (!t || !pl.playing) return; if (app.project.sections !== g.sections) return this.done(); g.mine.add(app.project); const x = reads(F.channelOf(app.project, id), key), b = this.at ?? this.place; let l = t.passes.at(-1); delete t.end; if (!g.moved) { g.moved = true; hush(); }
    if (l.length && b < l.at(-1)[0] - 0.05) t.passes.push(l = []); if (l.length && b - l.at(-1)[0] < 1e-3) l.pop(); else if (l.length && b - l.at(-1)[0] > 0.12) l.push([b - 0.02, l.at(-1)[1]]); l.push([b, x]); pl.hold(id, key, USUAL.has(key) ? 1 : x);   // fader and balance are heard by themselves: only their curve has to be out of the way
  }
  /** the hand lets go: what follows within half a second is the same movement */
  rest(id, key) { const g = this.gesture, k = `${id}|${key}`, pull = this.pulls.get(k); if (pull) { this.pulls.delete(k); if (pull.now !== undefined) this.tell(K.knobOf(F.channelOf(this.app.project, id), key)?.name || 'this knob'); return; } if (!g) return; const t = g.knobs.get(k); g.down.delete(k); if (t) t.end = this.place; if (g.down.size) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.done(), 500); }
  around(id, key, turn) { this.grab(id, key); turn(); this.ride(id, key); this.rest(id, key); }
  done() {
    clearTimeout(this.timer); const g = this.gesture, { app } = this; this.gesture = null; if (!g) return; for (const { id, key } of g.knobs.values()) app.player.release(id, key); if (app.state.week !== g.week || app.project.sections !== g.sections) return;
    const l = [...g.knobs.values()].flatMap(t => { const last = t.passes.at(-1), end = t.end ?? (app.player.playing ? this.place : 0); if (last.length && end > last.at(-1)[0]) last.push([end, last.at(-1)[1]]); const all = t.passes.flat().map(q => q[1]).concat(reads(t.was, t.key)), passes = t.passes.filter(q => q.length && q.at(-1)[0] - q[0][0] >= 0.3); return passes.length && Math.max(...all) - Math.min(...all) >= NEAR * (t.key === 'pan' ? 2 : 1) ? [{ ...t, passes }] : []; }); if (!l.length) return;
    const bar = q => Math.floor(q / app.project.bar + 1e-6) + 1, spots = l.flatMap(t => t.passes.flatMap(q => [q[0][0], q.at(-1)[0] - 1e-3])), a = bar(Math.min(...spots)), b = bar(Math.max(...spots)), where = a === b ? `bar ${a}` : `bars ${a} to ${b}`, what = l.length === 1 ? this.name(l[0].id, l[0].key) : `${l.length} knobs`, thing = l.every(t => t.key === 'vol') ? 'fader' : 'knob';
    // turning was a step of its own, or several: kept, all is one. Unless something else was done in between, which must not get lost
    const { model } = app, keep = () => { const own = model.past[g.steps]?.project === g.start && g.mine.has(app.project) && model.past.slice(g.steps + 1).every(e => g.mine.has(e.project)); if (own) while (model.past.length > g.steps) model.undo(); app.edit(`keep the movement of ${what}`, p => l.reduce(kept, p)); };
    if (this.always) { keep(); app.say(`Kept: ${where}`, { label: 'Undo', now: true, run: () => app.undo() }); } else if (l.length > 1 || !putOnce(l[0], app.project.bpm / 60)) app.say(l.length === 1 ? `The ${thing} stays where it is. Also keep the movement?` : `The ${thing}s stay where they are. Also keep the movement?`, { label: `Keep it, ${where}`, now: true, run: keep }, 15000);
  }
  /** the knobs and their numbers turn by themselves on the screen, too */
  show() {
    for (const [row, { key, id, input, say, out }] of this.rows) {
      if (!row.isConnected) { this.rows.delete(row); continue; } if (!row.offsetWidth) continue; const k = key(), o = F.channelOf(this.m.p, id()), goes = Boolean(o?.lines?.[k]?.length || o?.moves?.[k]); if (row.classList.contains('goes') !== goes) row.classList.toggle('goes', goes);
      const x = goes && (this.hand !== row || this.pulls.has(`${id()}|${k}`)) ? this.stands(id(), k) : undefined; if (x === undefined) { if (row.dataset.turned && this.hand !== row) { delete row.dataset.turned; this.m.detailed(); } continue; }
      const { n } = K.knobOf(o, k) || {}; if (!n) continue; const v = F.valueAt(n, x), words = say ? say(v) : F.reading(n, v, this.m.p); input.style.setProperty('--x', x); input.value = Math.round(x * 1000); if (out.textContent !== words) { out.textContent = words; input.setAttribute('aria-valuetext', words); } row.dataset.turned = '1';
    }
  }
}
