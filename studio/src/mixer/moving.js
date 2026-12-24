import { hush, under } from '../ui.js';
import * as F from './effects.js';
import * as K from './knobs.js';
import * as L from './lines.js';

const clamp = (x, a, b) => Math.min(Math.max(x, a), b), MOST = 12, NEAR = 0.03;
/** the fewest points that stay within `eps` of what the hand did */
function fewer(l, eps) {
  if (l.length < 3) return l; const [a, x] = l[0], [b, y] = l.at(-1); let far = 0, at = 0; for (let i = 1; i < l.length - 1; i++) { const d = Math.abs(l[i][1] - (x + (y - x) * (l[i][0] - a) / Math.max(b - a, 1e-6))); if (d > far) { far = d; at = i; } } return far <= eps ? [l[0], l.at(-1)] : [...fewer(l.slice(0, at + 1), eps).slice(0, -1), ...fewer(l.slice(at), eps)];
}
export function path(l) { for (let eps = NEAR * 0.6; ; eps *= 1.3) { const s = fewer(l, eps); if (s.length <= MOST) return s; } }

/** What every knob of the mixer can do beside being turned: be drawn over the song, move by itself, follow a drum, stand elsewhere in the hook, and keep what the hand did while the song played */
export class Moving {
  constructor(m) {
    this.m = m; this.app = m.app; this.rows = new Map(); this.trace = null; this.always = false;
    this.app.player.on(what => { if (what === 'stop' || what === 'jump') this.done(); });
  }
  /** row: a slider of the page; key(): what it turns now, id(): of which channel */
  add(row, key, id = () => this.m.id) {
    const input = row.querySelector('input'), name = row.querySelector('span'); this.rows.set(row, { key, id, input }); name.classList.add('knob'); name.title = 'Move it over the song, let it swing or follow the kick'; const show = e => { if (!K.knobOf(F.channelOf(this.m.p, id()), key())) return; e.preventDefault(); e.stopPropagation(); this.menu(row, name, e.type === 'contextmenu' && e.button !== 2); };
    row.addEventListener('contextmenu', show); name.addEventListener('click', show); input.addEventListener('pointerdown', () => { this.hand = row; }); input.addEventListener('input', () => { if (this.hand === row) this.ride(id(), key(), input.value / 1000); }); for (const ev of ['pointerup', 'pointercancel', 'change']) input.addEventListener(ev, () => { this.hand = null; this.rest(); }); return row;
  }
  menu(row, at, byKey) { const { key, id } = this.rows.get(row); under(at, this.items(id(), key()), byKey); }
  put(id, key, m) { this.app.edit(m ? `move ${this.name(id, key)}` : `${this.name(id, key)} stands still`, p => { const { [key]: _, ...rest } = F.channelOf(p, id).moves || {}, moves = m ? { ...rest, [key]: m } : rest; return F.setChannel(p, id, { moves: Object.keys(moves).length ? moves : undefined }); }); }
  name(id, key) { return (key === 'vol' ? 'volume' : key === 'pan' ? 'balance' : K.knobOf(F.channelOf(this.m.p, id), key)?.name || 'knob').toLowerCase(); }
  items(id, key) {
    const { app } = this, p = this.m.p, o = F.channelOf(p, id), off = app.readOnly, usual = key === 'vol' || key === 'pan', now = o?.moves?.[key], drawn = o?.lines?.[key]?.length, title = key === 'vol' ? 'Volume' : key === 'pan' ? 'Balance' : K.knobOf(o, key).name, kits = p.tracks.filter(t => t.id !== id && t.kind !== 'audio'), kick = kits.flatMap(t => (t.rows || []).map((r, row) => ({ t, r, row }))).find(x => /kick|\bbd\b/i.test(x.r)), by = now?.by ?? 0.25, follow = (t, row) => ({ by: now?.of ? now.by : 0.4, of: t.id, ...(row === undefined ? {} : { row }), ms: 250 });
    return [{ title }, { label: 'Draw it over the song', hint: drawn ? 'Drawn' : undefined, off, run: () => app.curves.open(id, key) },
      ...usual ? [] : [{ label: 'Let it swing with the beat', off, sub: () => Object.entries(K.FORMS).map(([form, [label]]) => ({ label, on: Boolean(now?.every) && (now.form || 'wave') === form, sub: () => F.lengths(p).filter(([, b]) => b >= 0.24).map(([w, b]) => ({ label: `Once in ${w}`, on: now?.every === b && (now.form || 'wave') === form, run: () => this.put(id, key, { by: now?.every ? by : 0.25, every: Math.round(b * 1e4) / 1e4, ...(form === 'wave' ? {} : { form }) }) })) })) },
        { label: kick ? 'Follow the kick' : 'Follow another instrument', off: off || !kits.length, sub: () => [...kits.flatMap(t => t.rows?.length > 1 ? t.rows.map((r, row) => [t, r, row]) : [[t, t.name]])].sort((a, b) => (b[0] === kick?.t && b[2] === kick.row) - (a[0] === kick?.t && a[2] === kick.row)).map(([t, label, row]) => ({ label, on: now?.of === t.id && now.row === row, run: () => this.put(id, key, follow(t, row)) })) },
        now && { label: 'How far it moves', off, sub: () => [10, 25, 50, 75, 100].flatMap(n => [n]).map(n => ({ label: `${n} % of its way`, on: Math.abs(Math.abs(now.by) - n / 100) < 0.005, run: () => this.put(id, key, { ...now, by: Math.sign(now.by) * n / 100 }) })).concat([{ label: now.by > 0 ? 'The other way round' : 'Upwards again', run: () => this.put(id, key, { ...now, by: -now.by }) }]) }],
      { label: 'Different in the hook', off: off || !p.sections.some(s => s.hook), sub: () => (key === 'vol' ? [1.5, 1.25, 0.75, 0.5, 0.25, 0] : [1, 0.75, 0.5, 0.25, 0]).map(x => ({ label: this.words(id, key, key === 'pan' ? x * 2 : x), run: () => this.hook(id, key, key === 'pan' ? x * 2 : x) })) },
      ...(now || drawn) ? ['-', { label: 'Stand still again', off, run: () => app.edit(`${this.name(id, key)} stands still`, q => F.still(q, id, k => k === key)) }] : []].filter(Boolean);
  }
  words(id, key, x) { if (key === 'vol') return `${Math.round(x * 100)} % of the volume`; if (key === 'pan') return Math.abs(x - 1) < 0.01 ? 'Middle' : `${Math.round(Math.abs(x - 1) * 100)} % ${x < 1 ? 'left' : 'right'}`; const { n } = K.knobOf(F.channelOf(this.m.p, id), key); return n.unit ? F.reading(n, F.valueAt(n, x), this.m.p) : `${Math.round(x * 100)} %`; }
  hook(id, key, x) { this.app.edit(`${this.name(id, key)} in the hook`, p => { const usual = key === 'vol' || key === 'pan', rest = L.lineOf(p, id, key).length ? L.lineOf(p, id, key) : [[0, usual ? 1 : K.placeOf(F.channelOf(p, id), key)]]; let l = rest; for (const s of p.sections) if (s.hook) { const a = s.t, b = s.t + s.len; l = [...l.filter(q => q[0] < a - 1e-4), [a, L.lineAt(l, a, -1)], [a, x], [b, x], ...(b < p.length - 1e-4 ? [[b, L.lineAt(l, b)]] : []), ...l.filter(q => q[0] > b + 1e-4)]; } return L.setLine(p, id, l, key); }); }

  // ---- the hand while the song plays
  /** x: the place of the knob, for a fader and the balance what it reads */
  ride(id, key, x) {
    const pl = this.app.player; if (!pl.playing || this.app.readOnly || !K.knobOf(F.channelOf(this.m.p, id), key) && key !== 'vol' && key !== 'pan') return; clearTimeout(this.timer); const b = pl.position; let t = this.trace;
    if (!t || t.id !== id || t.key !== key || b < t.l.at(-1)[0] - 0.05 || this.m.p.sections !== t.sections) { this.done(); const o = F.channelOf(this.app.model.past.at(-1)?.project || this.m.p, id) || F.channelOf(this.m.p, id); t = this.trace = { id, key, sections: this.m.p.sections, week: this.app.state.week, rest: key === 'vol' ? o.vol ?? 1 : key === 'pan' ? o.pan || 0 : K.placeOf(o, key), l: [], steps: Math.max(this.app.model.past.length - 1, 0) }; hush(); }
    if (t.l.length && b - t.l.at(-1)[0] < 1e-3) t.l.pop(); else if (t.l.length && b - t.l.at(-1)[0] > 0.12) t.l.push([b - 0.02, t.l.at(-1)[1]]); t.l.push([b, x]); pl.hold(id, key, this.told(t, x));
  }
  told(t, x) { return t.key === 'vol' ? clamp(x / Math.max(t.rest, 0.01), 0, L.MOST) : t.key === 'pan' ? clamp(1 + x - t.rest, 0, 2) : x; }
  rest() { clearTimeout(this.timer); if (this.trace) this.timer = setTimeout(() => this.done(), 500); }
  done() {
    clearTimeout(this.timer); const t = this.trace; this.trace = null; if (!t) return; const { app } = this, pl = app.player, end = pl.playing ? pl.position : t.l.at(-1)[0]; pl.release(t.id, t.key); if (app.state.week !== t.week || this.m.p.sections !== t.sections) return; const l = t.l.map(([b, x]) => [b, this.told(t, x)]), top = t.key === 'vol' ? L.MOST : t.key === 'pan' ? 2 : 1, wide = Math.max(...l.map(q => q[1])) - Math.min(...l.map(q => q[1]));
    if (l.at(-1)[0] - l[0][0] < 0.3 || wide < NEAR * top) return; const s = path(l.map(([b, x]) => [b, x / top])).map(([b, x]) => [b, x * top]), a = s[0][0], b = s.at(-1)[0], bar = q => Math.floor(q / this.m.p.bar + 1e-6) + 1, where = bar(a) === bar(b) ? `bar ${bar(a)}` : `bars ${bar(a)} to ${bar(b)}`;
    // turning the knob was a step of its own: kept, both are one
    const { project } = app, keep = () => { if (app.project === project) for (let i = 0; i < 40 && app.model.past.length > t.steps; i++) app.model.undo(); return write(); }, write = () => app.edit(`keep the movement of ${this.name(t.id, t.key)}`, p => { const o = F.channelOf(p, t.id); if (!o) return p; const back = t.key === 'vol' ? F.setChannel(p, t.id, { vol: t.rest === 1 ? undefined : t.rest }) : t.key === 'pan' ? F.setChannel(p, t.id, { pan: t.rest || undefined }) : F.setChannel(p, t.id, K.turned(o, t.key, t.rest)), old = L.lineOf(back, t.id, t.key), home = t.key === 'vol' || t.key === 'pan' ? 1 : t.rest, at = (q, side) => old.length ? L.lineAt(old, q, side) : home; return L.setLine(back, t.id, [...(old.length ? old.filter(q => q[0] < a - 1e-4) : a > 0.01 ? [[0, home]] : []), [a, at(a, -1)], ...s, [b, at(b)], ...old.filter(q => q[0] > b + 1e-4)], t.key); });
    if (this.always) { keep(); app.say(`Kept: ${where}`, { label: 'Undo', now: true, run: () => app.undo() }); } else app.say(`${this.name(t.id, t.key).replace(/^./, c => c.toUpperCase())} was moved while the song played`, { label: `Keep the movement, ${where}`, now: true, run: keep }, 15000);
  }
  /** the knobs turn by themselves on the screen, too */
  show() {
    const pl = this.app.player; for (const [row, { key, id, input }] of this.rows) { if (!row.isConnected) { this.rows.delete(row); continue; } if (!row.offsetWidth) continue; const k = key(), o = F.channelOf(this.m.p, id()), goes = Boolean(o?.lines?.[k]?.length || o?.moves?.[k]); if (row.classList.contains('goes') !== goes) row.classList.toggle('goes', goes); const x = goes && this.hand !== row && pl.playing ? pl.knobAt(id(), k) : undefined; if (x !== undefined) { input.style.setProperty('--x', x); input.value = Math.round(x * 1000); row.dataset.turned = '1'; } else if (row.dataset.turned && this.hand !== row) { delete row.dataset.turned; this.m.detailed(); } }
  }
}
