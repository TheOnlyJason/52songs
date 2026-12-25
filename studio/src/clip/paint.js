import { SIZE, rowsOf } from './scene.js';
import { CREAM, hues } from './colors.js';
import { linePainter } from './line-look.js';
import { BLOCK, CHEST, HEAD } from './place.js';

const [W, H] = SIZE, SIDE = -40, FILM = 450, MID = 860, WIDE = 850, LEFT = 84, MARGIN = 60, DARK = '#0c0f15', EPS = 1e-6;   // SIDE: the buttons of the apps lie over the right edge, so what is read stands a little to the left
export const FONT = '"Barlow Condensed", "Arial Narrow", Impact, sans-serif';
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), css = (c, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`, clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b), fade = (age, t) => age < 0 ? 0 : Math.exp(-age / t);
/** more colour than on the studio's calm timeline: a phone in daylight, between other videos */
const vivid = c => { const m = c.reduce((a, b) => a + b) / 3, v = c.map(x => clamp(m + (x - m) * 1.45, 0, 255)), top = Math.max(...v, 1); return v.map(x => x * 250 / top); };
const tones = new Map(), tone = c => tones.get(c) || tones.set(c, vivid(hex(c))).get(c), hue = c => { const [r, g, b] = tone(c), m = Math.max(r, g, b), d = m - Math.min(r, g, b) || 1; return (m === r ? (g - b) / d + 6 : m === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 % 360; };
function palettes({ ink, colors, look }) {
  const far = c => { const d = Math.abs(hue(c) - hue(ink)); return Math.min(d, 360 - d); }, other = [...colors].sort((a, b) => far(b) - far(a))[0] || ink, calm = look === 'dots', film = look === 'film', A = tone(ink), B = tone(other), back = calm ? [13, 11, 30] : [9, 11, 16];
  const first = { ink: A, back, base: calm ? [24, 21, 50] : [20, 24, 32], word: '#0f1219', text: 'rgba(255,255,255,.95)' }; return [first, film ? first : { ink: A, back: mix(back, B, 0.2), base: mix(back, B, 0.42), word: '#f7f5ef', text: DARK }];
}
const posters = ({ ink, colors }) => { const l = [ink, ...colors.filter(c => c !== ink)].slice(0, 6); return l.map(c => mix(tone(c), [255, 255, 255], 0.12)); };

/** everything with letters, laid out and drawn once on the page, where the fonts are; the frames can then be drawn anywhere, in a worker too. k: size of the picture, 1 = 1080 wide */
const phaseAt = ({ flips, dark }, t) => (flips.filter(f => t >= f - EPS).length + (dark ? 0 : 1)) % 2;
export function sprites(scene, k = 1) {
  const { look, lines, tune, names, say, spb, title, flip, turnAt, bar, len } = scene, calm = look === 'dots', poster = look === 'poster', plain = look === 'line', filmed = look === 'film', strip = filmed && scene.film.words === 'strip', pals = palettes(scene), pair = plain ? hues(scene.main) : null, make = (w, h) => new OffscreenCanvas(Math.max(Math.ceil(w * k), 1), Math.max(Math.ceil(h * k), 1)), probe = make(8, 8).getContext('2d'); probe.font = `800 100px ${FONT}`; const known = new Map(), measure = w => known.get(w) ?? known.set(w, probe.measureText(w).width / 100).get(w), half = t => plain ? phaseAt(scene, t) : flip && t >= flip - EPS ? 1 : 0;
  const type = t => plain ? css(pair[half(t)].type) : poster ? DARK : css(CREAM), sung = t => plain || poster ? type(t) : filmed ? '#fff' : css(pals[half(t)].ink);
  // the words lie on the picture without boxes; where that is restless, a soft shadow keeps them readable
  const cut = new Map(), letters = (text, size, color) => { const key = `${text}|${size}|${color}`; return cut.get(key) || cut.set(key, lettering(text, size, color)).get(key); }, lettering = (text, size, color, shade = !plain && !poster && !filmed) => { const w = measure(text) * size, h = size * 1.3, c = make(w + MARGIN * 2, h + MARGIN * 2), g = c.getContext('2d'); g.scale(k, k); g.font = `800 ${size}px ${FONT}`; if (shade) { g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 30 * k; } if (filmed) { g.lineJoin = 'round'; g.lineWidth = size * 0.16; g.strokeStyle = '#0c0f15'; g.strokeText(text, MARGIN, MARGIN + size); } g.fillStyle = color; for (let i = 0; i < (shade ? 2 : 1); i++) g.fillText(text, MARGIN, MARGIN + size); return { img: c.transferToImageBitmap(), w: w + MARGIN * 2, h: h + MARGIN * 2, bw: w, bh: h, size }; };
  // a white shirt, a dark room: what is still to come has to be read as well, so it is no paler, only darker
  const label = (text, size, on) => { const pad = size * 0.13, w = measure(text) * size + pad * 2, h = size * 1.3, c = make(w + MARGIN * 2, h + MARGIN * 2), g = c.getContext('2d'); g.scale(k, k); g.fillStyle = on ? css(scene.main) : 'rgba(12,15,21,.82)'; g.fillRect(MARGIN, MARGIN + size * 0.16, w, size * 1.02); g.font = `800 ${size}px ${FONT}`; g.fillStyle = on ? DARK : '#b4bcc4'; g.fillText(text, MARGIN + pad, MARGIN + size); return { img: c.transferToImageBitmap(), w: w + MARGIN * 2, h: h + MARGIN * 2, bw: w, bh: h, size, pad }; };
  const block = (w, h, r, fill) => { const c = make(w + MARGIN * 2, h + MARGIN * 2), g = c.getContext('2d'); g.scale(k, k); g.fillStyle = fill; g.beginPath(); g.roundRect(MARGIN, MARGIN, w, h, r); g.fill(); return { img: c.transferToImageBitmap(), w: w + MARGIN * 2, h: h + MARGIN * 2 }; };
  const rows = (line, tall) => { const l = rowsOf(line, measure, { width: WIDE, gap: 0, high: 330, tall: tall * 1.27 }), base = Math.min(...l.map(r => r.size)), long = Math.max(...line.syl.map(s => s.l)); return l.map(r => ({ ...r, size: r.words.some(w => w.some(s => s.l === long)) ? Math.min(r.size, base * 1.75) : base })); };
  const set = (line, tall, mid, colors) => { const l = rows(line, tall), all = l.reduce((a, r) => a + r.size * 1.04, 0), out = []; let y = mid - all / 2; for (const r of l) { let x = LEFT; for (const w of r.words) { const text = w.map(s => s.w).join(''); let run = ''; const syl = w.map(s => { const a = measure(run) * r.size; run += s.w; return { t: s.t, l: s.l, a, b: measure(run) * r.size }; }), part = strip ? label(text, r.size, false) : letters(text, r.size, filmed ? '#9aa3ab' : colors[0]); if (strip) for (const s of syl) { s.a += part.pad; s.b += part.pad; } out.push({ t: w[0].t, x, y: y - r.size * 0.12, syl, dark: part, lit: strip ? label(text, r.size, true) : letters(text, r.size, colors[1]) }); x += part.bw + r.size * (strip ? 0.07 : 0.24); } if (filmed) { const own = out.slice(-r.words.length), late = (WIDE - (x - r.size * (strip ? 0.07 : 0.24) - LEFT)) / 2; for (const q of own) q.x += late; } y += r.size * 1.04; } return out; };
  const mid = look === 'film' ? MID : lines.length || look !== 'line' ? 700 : title || scene.me ? 510 : 470, card = (text, from, to, tall = filmed ? FILM : plain && !lines.length ? 480 : 760, m = mid) => { const syl = text.split(/\s+/).map(w => ({ t: from, l: 0.1, w })); return { from, to, on: from, off: to, all: true, out: set({ syl }, tall, m, [type(from), type(from)]) }; };
  const laid = lines.map((line, i) => ({ from: line.from, to: line.to, on: line.on, off: line.off, i, blank: line.blank, out: set(line, filmed ? FILM : plain ? 640 : 760, mid, [type(line.from), sung(line.from)]) }));
  const drawn = look === 'falls' || plain || filmed ? [] : tune.map((f, i) => {
    const pal = pals[half(f.from)], lo = Math.min(...f.notes.map(n => n.n)), hi = Math.max(...f.notes.map(n => n.n)), step = Math.min(760 / Math.max(hi - lo, 4), 130), h = clamp(step * 1.5, 92, 170), m = (lo + hi) / 2;
    return { from: f.from, to: f.to, on: f.from, off: f.to, i, notes: f.notes.map(n => { const bw = Math.max(n.l / (f.to - f.from) * WIDE - 8, h * 0.4), r = Math.min(h, bw) * (calm ? 0.5 : 0.26); return { t: n.t, l: n.l, x: (W - WIDE) / 2 + SIDE + (n.t - f.from) / (f.to - f.from) * WIDE, y: MID - (n.n - m) * step, bw, bh: h, dark: block(bw, h, r, poster ? 'rgba(12,15,21,.22)' : pal.word), lit: block(bw, h, r, poster ? DARK : css(pal.ink)) }; }) };
  });
  const pads = look !== 'falls' || lines.length ? [] : padsOf(scene).map(p => { const size = Math.min(46, (p.w - 24) / (measure(p.text) + 0.01)), one = fill => { const c = make(p.w + MARGIN * 2, p.h + MARGIN * 2), g = c.getContext('2d'); g.scale(k, k); g.fillStyle = fill; g.beginPath(); g.roundRect(MARGIN, MARGIN, p.w, p.h, 20); g.fill(); g.font = `800 ${size}px ${FONT}`; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText(p.text, MARGIN + (p.w - measure(p.text) * size) / 2, MARGIN + p.h / 2 + size * 0.29); return { img: c.transferToImageBitmap(), w: p.w + MARGIN * 2, h: p.h + MARGIN * 2 }; }; return { ...p, dark: one(css(mix([20, 24, 32], tone(p.color), 0.16))), lit: one(css(mix(tone(p.color), hex(DARK), 0.14))) }; });
  const small = (text, from, to, most = 62, strong = 1) => { if (filmed) most = most === 62 ? 92 : most; const size = Math.min(most, WIDE / (measure(text) + 0.01)); return size < 40 ? headline(text, measure).map((t, i) => ({ from, to, strong, y: 150 + i * 66, ...letters(t, Math.min(56, WIDE / measure(t)), type(from)) })) : [{ from, to, strong, y: 215, ...letters(text, size, type(from)) }]; };
  /** what makes people stop. On a film it may be larger: the words stand further down there */
  const first = (from, to) => { const own = scene.head, { size, rows: l } = fitted(say, measure, WIDE, (filmed ? 120 : 92) * (own?.z || 1), own ? 4 : 2), high = size * 1.02, wide = Math.max(...l.map(measure)) * size, tall = high * l.length, y = clamp((own || HEAD).y, 120 + tall / 2, 1720 - tall / 2), x = own ? clamp(own.x, 60 + wide / 2, 1020 - wide / 2) : LEFT + wide / 2; return l.map((t, i) => ({ from, to, strong: 1, head: { x, y, w: wide, h: tall }, x: own ? x - measure(t) * size / 2 : LEFT, y: y + high * (i + 1 - l.length / 2) - size * 0.14, ...letters(t, size, type(from)) })); };
  const across = (text, from, to, most, strong) => { const at = [from, ...(plain ? scene.flips : flip ? [flip] : []).filter(f => f > from + EPS && f < to - EPS), to]; return at.slice(1).flatMap((z, i) => small(text, at[i], z, most, strong)); }, s = x => x / spb, tops = [], cards = [], last = lines.at(-1), ends = last ? last.to + s(0.35) : len, worded = lines.length > 0, song = names.length ? names.at(-1).to : 0;
  const by = [title, scene.me].filter(Boolean).join(', '), chords = (from, to) => { if (plain && scene.sign) { const z = Math.min(from + s(3), to); if (title && z > from) cards.push(card(title, from, scene.flips.find(f => f > from + EPS && f < z - EPS) ?? z)); } else if (plain) scene.chords.forEach((c, i) => { const a = Math.max(c.t, from), z = Math.min(scene.chords[i + 1]?.t ?? len, to); if (z - a > s(0.25)) for (const [x, y] of [[a, z]].flatMap(([x, y]) => { const f = scene.flips.find(q => q > x + EPS && q < y - EPS); return f ? [[x, f], [f, y]] : [[x, y]]; })) cards.push(card(c.name, x, y, 330)); }); };
  const taste = scene.taste; if (say && worded && taste) tops.push(...first(0, taste)); else if (say && (worded && !names.length || turnAt)) tops.push(...first(0, Math.min(s(2.6), turnAt || len))); else if (say && !worded) { if (!names.length || taste) cards.push(card(say, 0, taste || s(2.4))); if (len > s(8)) cards.push(card(say, len - s(2), len)); chords(names.length ? song : s(2.4), len > s(8) ? len - s(2) : len); }
  if (by) { const from = taste || (say && !names.length ? s(2.6) : 0), to = turnAt ? turnAt - bar : worded && len - ends > s(0.8) ? ends : len; if (to > from) tops.push(...across(by, from, to, 54, 0.75)); if (worded && !turnAt && len - ends > s(0.8)) cards.push(card(title, ends, len)); }
  names.forEach((n, i) => { cards.push(card(n.text, n.from, Math.min(n.to, (plain ? scene.flips : [flip]).find(f => f > n.from + EPS) ?? len), 420)); });
  if (turnAt) { const n = Math.min(Math.round(bar), 4); for (let i = 0; i < n; i++) tops.push(...small(`your turn in ${n - i}`, turnAt - bar + i * bar / n, turnAt - bar + (i + 1) * bar / n, 84)); tops.push(...small('your turn', turnAt, turnAt + s(2.6), 130), ...small(scene.facts, turnAt + s(2.6), len, 56)); }
  return { laid, drawn, pads, tops, cards };
}
/** rows that are full, at this size or as large as fits into four of them */
export function fitted(text, measure, width, size, most = 4) {
  const words = text.split(/\s+/).filter(Boolean), at = z => { const l = []; for (const w of words) { const row = l.length ? `${l.at(-1)} ${w}` : w; if (l.length && measure(row) * z <= width) l[l.length - 1] = row; else l.push(w); } return l; }; size = Math.min(size, ...words.map(w => width / measure(w))); while (at(size).length > most) size *= 0.95;
  let rows = at(size); if (rows.length > 1) for (let w = width; ; w *= 0.97) { const l = []; for (const x of words) { const row = l.length ? `${l.at(-1)} ${x}` : x; if (l.length && measure(row) * size <= w) l[l.length - 1] = row; else l.push(x); } if (l.length > rows.length || l.some(r => measure(r) * size > w)) break; rows = l; } return { size, rows };
}
function headline(say, measure) { const words = say.split(/\s+/); let best = null; for (let k = 1; k < words.length; k++) { const two = [words.slice(0, k).join(' '), words.slice(k).join(' ')], wide = Math.max(...two.map(measure)); if (!best || wide < best.wide) best = { two, wide }; } return best?.two || [say]; }
const FALL = { left: 60, right: 940 }, lineIn = scene => scene.lines.length ? 1600 : 1190;   // words take the place of the pads
function padsOf({ wall }) {
  const all = [...wall.bands.keys()], less = all.length > 8 ? all.filter(b => !/^(perc|crash|tom|ride|ghost)$/.test(wall.bands[b].key)) : all, l = less.slice(0, 8), rows = l.length > 4 ? 2 : 1, per = Math.ceil(l.length / rows), w = (FALL.right - FALL.left - (per - 1) * 16) / per, h = rows > 1 ? 144 : 240; return l.map((b, i) => ({ band: b, text: wall.bands[b].name || wall.bands[b].key, color: wall.bands[b].color, x: FALL.left + i % per * (w + 16), y: 1258 + Math.floor(i / per) * (h + 16), w, h }));
}
/** to hand them to a worker without a copy */
export const imagesOf = art => [...new Set([...[...art.laid, ...art.cards].flatMap(l => l.out), ...art.drawn.flatMap(l => l.notes), ...art.pads].flatMap(q => [q.dark.img, q.lit.img]).concat(art.tops.map(t => t.img)))];

/** Only the scene decides what is seen, so the picture beside the timeline and the file are the same */
export function painter(scene, art, k = 1) {
  const { wall, spb, bar, look, flip, turnAt, len } = scene, pals = palettes(scene), hits = (...kinds) => wall.lights.filter(l => kinds.includes(l.kind)).map(l => l.t), kicks = hits('kick'), snares = hits('snare', 'clap'), crashes = hits('crash');
  const since = (list, beat) => { let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; if (list[m] <= beat + EPS) a = m + 1; else b = m; } return a ? (beat - list[a - 1]) * spb : Infinity; }, seat = { z: 1, x: 0, y: 0 }, at = (g, z, x, y) => g.setTransform(z * seat.z * k, 0, 0, z * seat.z * k, (x * seat.z + seat.x) * k, (y * seat.z + seat.y) * k), about = (g, z, x, y) => at(g, z, x * (1 - z), y * (1 - z)), image = (g, s, x, y, z = 1) => g.drawImage(s.img, x, y, s.w * z, s.h * z);
  const stage = { lights: wallPainter, dots: wallPainter, falls: fallPainter, poster: posterPainter, film: filmPainter, line: linePainter }[look]({ scene, art, pals, since, at, about, image });
  return function frame(g, beat, { still, shot } = {}) {
    const b = clamp(beat, 0, len - EPS), kick = fade(since(kicks, b), 0.1), second = flip && b >= flip - EPS ? 1 : 0, now = { beat: b, kick, second, pal: pals[second], ring: since(kicks, b), snare: fade(since(snares, b), 0.09), crash: fade(since(crashes, b), 0.3), turned: second ? fade((b - flip) * spb, 0.16) : 0 }; if (still) Object.assign(now, { snare: 0, crash: 0, turned: 0 }); now.shot = shot; now.phase = look === 'line' ? phaseAt(scene, b) : second; now.last = look === 'line' && now.phase && b >= (scene.flips.at(-1) ?? 0) - EPS; Object.assign(seat, { z: 1, x: 0, y: 0 });
    const card = art.cards.find(c => b >= c.from - EPS && b < c.to - EPS), line = !card && art.laid.find(l => b >= l.on - EPS && b < l.off - EPS), notes = !card && !line && art.drawn.find(f => b >= f.on - EPS && b < f.off); at(g, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; stage(g, now, line || card ? 1 : 0);
    if (now.turned > 0.02 && !scene.film && look !== 'line') { at(g, 1, 0, 0); g.fillStyle = `rgba(255,255,255,${now.turned * 0.7})`; g.fillRect(0, 0, W, H); }
    if (scene.film) { const z = BLOCK.w / WIDE, { x, y } = scene.film.place || CHEST; Object.assign(seat, { z, x: x - (LEFT + WIDE / 2) * z, y: y - MID * z }); }
    if (line || card) words(g, line || card, b, kick); if (notes) blocks(g, notes, b, kick); Object.assign(seat, { z: 1, x: 0, y: 0 }); for (const t of art.tops) if (b >= t.from - EPS && b < t.to - EPS) { at(g, 1, 0, 0); g.globalAlpha = t.strong; image(g, t, (t.x ?? LEFT) - MARGIN, t.y - MARGIN - t.size); g.globalAlpha = 1; }
  };
  function words(g, line, beat, kick) {
    const whole = line.all ? 1 : 0, out = line.i || whole && line.from > 0 ? clamp((beat - line.on) * spb / 0.12) : 1, z = 1 + 0.02 * kick, X = LEFT * (1 - z), Y = MID * (1 - z);
    for (const q of line.out) {
      const age = (beat - q.t) * spb, on = age >= -1e-4, come = whole ? (1 - out) ** 2 : on ? (1 - clamp(age / 0.12)) ** 2 : 0, y = q.y + come * 24 - MARGIN, x = q.x - MARGIN; at(g, z, X, Y); g.globalAlpha = (whole ? 1 : line.blank ? 0.5 : scene.film ? 1 : 0.35) * out; image(g, whole ? q.lit : q.dark, x, y); if (whole || !on) continue;
      let to = 0; for (const s of q.syl) { if (s.t > beat + EPS) break; const quick = s.l * spb < 0.3; to = s.a + (s.b - s.a) * (quick ? 1 : 0.35 + 0.65 * clamp((beat - s.t) * spb / Math.max(Math.min(s.l * spb * 0.8, 0.7), 0.01))); } const full = to >= q.syl.at(-1).b - 0.5, w = full ? q.lit.w : MARGIN + to; g.globalAlpha = 1; g.drawImage(q.lit.img, 0, 0, q.lit.img.width * w / q.lit.w, q.lit.img.height, x, y, w, q.lit.h);
    } g.globalAlpha = 1;
  }
  function blocks(g, f, beat, kick) {
    const z = 1 + 0.028 * kick; for (const q of f.notes) { const on = q.t <= beat + EPS, age = (beat - q.t) * spb, s = on ? 1 + 0.16 * fade(age, 0.09) : 1, cx = q.x + q.bw / 2; at(g, z * s, W / 2 * (1 - z) + z * cx * (1 - s), MID * (1 - z) + z * q.y * (1 - s)); const x = q.x - MARGIN, y = q.y - q.bh / 2 - MARGIN, k_ = on ? clamp((beat - q.t) / Math.max(q.l * 0.8, 0.01), q.l * spb < 0.3 ? 1 : 0.3) : 0; if (k_ < 1) image(g, q.dark, x, y); if (k_) { const w = k_ < 1 ? MARGIN + q.bw * k_ : q.lit.w; g.drawImage(q.lit.img, 0, 0, q.lit.img.width * w / q.lit.w, q.lit.img.height, x, y, w, q.lit.h); } }
  }
}

function wallPainter({ scene, pals, at, about }) {
  const { wall, spb, look } = scene, calm = look === 'dots', { cols, rows, per } = wall, cell = W / cols, span = cols / per, off = (H - rows * cell) / 2, own = wall.bands.map((b, i) => wall.lights.filter(l => l.band === i)), from = own.map(() => 0); let last = 0;
  return (g, { beat, kick, pal, ring, snare, crash }, reading) => {
    g.fillStyle = css(pal.back); g.fillRect(0, 0, W, H); const cells = new Array(cols * rows), ink = pal.ink; if (beat < last) from.fill(0); last = beat;
    const put = (c, r, k, color, hot = 0) => { c = (c % cols + cols) % cols; if (r < 0 || r >= rows || k < 0.01) return; const i = r * cols + c, was = cells[i]; if (!was) cells[i] = { k, color, hot }; else { if (was.k < k) { was.k = k; was.color = color; } was.hot = Math.max(was.hot, hot); } };
    own.forEach((list, i) => {
      const b = wall.bands[i]; let sound = 0; while (from[i] < list.length && list[from[i]].end < beat - span * 3) from[i]++;
      for (let j = from[i]; j < list.length; j++) {
        const h = list[j]; if (h.t > beat + EPS) break; const age = (beat - h.t) * spb, v = clamp(0.6 + h.v * 0.4, 0.4, 1), rest = h.drum ? fade(age, 0.22) : beat < h.end ? 1 - 0.35 * clamp(age / 0.8) : fade((beat - h.end) * spb, 0.14); sound = Math.max(sound, rest * v); if (beat - h.t > span + h.l) continue;
        const n = h.drum ? 1 : Math.min(Math.max(Math.ceil(h.l * per - 0.2), 1), cols * 2); for (let c = 0; c < n; c++) { const a = age - c / per * spb; if (a < -1e-3) break; if (beat - h.t - c / per > span * 0.98) continue; const x = v * Math.max(fade(a, 0.15), beat < h.end && !h.drum ? 0.62 : 0, 0.3 * clamp(1 - (beat - h.t) / span)); for (let r = 0; r < h.rows; r++) put(h.col + c, h.row + r, x, h.color, c ? 0 : fade(a, 0.08)); }
        if (h.alone && age < 0.7) for (let r = 0; r < rows; r++) for (const c of [0, 1]) put(h.col + c, r, v * fade(age, 0.2) * h.alone * (1 - Math.abs(r - h.row) / rows * 0.55), h.color, fade(age, 0.08) * 0.4 * h.alone);
      }
      if (sound > 0.03) for (let r = b.row; r < b.row + b.n; r++) for (let c = 0; c < cols; c++) put(c, r, sound * 0.34, b.color);
    });
    const m = cell * 0.045, rad = calm ? cell / 2 : cell * 0.15, s = cell - 2 * m, halo = [], draws = []; about(g, 1 + 0.02 * kick, W / 2, H * 0.62);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const l = cells[r * cols + c], x = c * cell, y = H - off - (r + 1) * cell, k = l?.k || 0, color = l ? tone(l.color) : ink; let col = l ? mix(pal.base, color, clamp(k)) : pal.base;
      const d = Math.hypot((c + 0.5 - cols / 2) * 1.15, r) * cell, wave = ring < 0.6 ? Math.exp(-(((d - ring * 4600) / 210) ** 2)) * (1 - ring / 0.6) : 0, side = snare * (c === 0 || c === cols - 1 ? 0.75 : c === 1 || c === cols - 2 ? 0.25 : 0), hot = (l?.hot || 0) * 0.5 * k + wave * (k ? 0.42 : 0.12) + side * (k ? 0.5 : 0.18) + crash * (k ? 0.3 : 0.08);
      if (hot > 0.01) col = mix(col, k ? mix(color, [255, 255, 255], 0.42) : ink, clamp(hot)); if (reading) col = mix(col, pal.back, 0.62 * clamp((1 - Math.abs(y + cell / 2 - 700) / 620) * 5)); const glow = k + hot * 0.6; if (glow > 0.42) halo.push([x + cell / 2, y + cell / 2, glow, color]); draws.push([col, x, y, k + hot]);
    }
    for (const [x, y, k, c] of halo) for (const [w, a] of calm ? [[1.7, 0.1], [1.32, 0.16]] : [[1.3, 0.14], [1.14, 0.3]]) { const q = cell * w; g.fillStyle = css(c, clamp((k - 0.35) * 1.6) * a); g.beginPath(); g.roundRect(x - q / 2, y - q / 2, q, q, calm ? q / 2 : q * 0.2); g.fill(); }
    for (const [col, x, y, lit] of draws) { const q = calm ? s * (0.3 + 0.7 * clamp(lit)) : s; g.fillStyle = css(col); g.beginPath(); g.roundRect(x + (cell - q) / 2, y + (cell - q) / 2, q, q, calm ? q / 2 : rad); g.fill(); }
  };
}

function fallPainter({ scene, art, at, about, image }) {
  const { wall, tune, spb, bar, len } = scene, { left, right } = FALL, line = lineIn(scene), again = l => [...l, ...l.filter(h => h.t < 3.4 / spb).map(h => ({ ...h, t: h.t + len, end: h.end + len }))], secs = clamp(bar * spb * 1.5, 1.7, 3.4), px = line / secs * spb, lead = again(tune.flatMap(f => f.notes.map(n => ({ ...n, blank: f.blank })))), ns = lead.map(n => n.n), lo = Math.min(...ns), hi = Math.max(...ns), wide = clamp((right - left) / (hi - lo + 1) * 1.5, 78, 150), place = n => left + (hi > lo ? (n - lo) / (hi - lo) : 0.5) * (right - left - wide);
  const back = again(wall.lights.filter(l => !l.drum && l.kind !== 'bass')), pitch = new Map(); for (const l of back) { const p = pitch.get(l.band) || [l.n, l.n]; pitch.set(l.band, [Math.min(p[0], l.n), Math.max(p[1], l.n)]); } const bass = wall.lights.filter(l => l.kind === 'bass'), of = art.pads.map(p => wall.lights.filter(l => l.band === p.band)), main = lead.length ? 0.34 : 0.85;
  return (g, { beat, kick, second, pal }, reading) => {
    g.fillStyle = css(pal.back); g.fillRect(0, 0, W, H); const ink = second ? [255, 250, 240] : pal.ink, y = t => line - (t - beat) * px, top = beat + line / px, low = bass.findLast(h => h.t <= beat + EPS), deep = low ? beat < low.end ? 1 - 0.4 * clamp((beat - low.t) * spb) : fade((beat - low.end) * spb, 0.12) : 0;
    for (let b = Math.ceil(beat / bar) * bar; b < top; b += bar) { g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(0, y(b) - 2, W, 4); }
    g.save(); g.beginPath(); g.rect(0, 0, W, line); g.clip();
    for (const h of back) { if (h.t > top) break; if (h.end < beat) continue; const [a, z] = pitch.get(h.band), x = 40 + (z > a ? (h.n - a) / (z - a) : 0.5) * (W - 140), high = Math.max((h.end - h.t) * px - 8, 26), on = h.t <= beat; g.fillStyle = css(tone(h.color), on ? Math.min(main * 2.1, 1) : main); g.beginPath(); g.roundRect(x, y(h.t) - high, 60, high, 12); g.fill(); }
    if (reading) { g.fillStyle = css(pal.back, 0.55); g.fillRect(0, 0, W, line); }
    for (const n of lead) {
      if (n.t > top) break; const end = n.t + n.l; if (end < beat - 0.6 / spb) continue; const on = n.t <= beat + EPS, x = place(n.n), high = Math.max(n.l * px - 12, 54), age = (beat - n.t) * spb;
      if (on) { const k = beat < end ? 0.5 : 0.5 * fade((beat - end) * spb, 0.1); for (const [w, a] of [[1.5, 0.12], [1, 0.22]]) { g.fillStyle = css(ink, k * a); g.fillRect(x + wide / 2 - wide * w / 2, 0, wide * w, line); } } if (end < beat) continue;
      g.fillStyle = css(on ? mix(ink, [255, 255, 255], 0.3 + 0.7 * fade(age, 0.12)) : ink, n.blank ? 0.25 : 1); g.beginPath(); g.roundRect(x, y(n.t) - high, wide, high, 24); g.fill(); if (n.blank) { g.strokeStyle = css(ink); g.lineWidth = 6; g.stroke(); }
    }
    g.restore(); const color = low ? tone(low.color) : ink; g.fillStyle = css(mix(mix(pal.back, color, 0.35), color, deep)); g.fillRect(0, line, W, 10 + 22 * deep);
    for (const n of lead) { const age = (beat - n.t) * spb; if (age < -1e-3) break; if (age > 0.5) continue; const x = place(n.n) + wide / 2, r = 40 + 420 * age; g.strokeStyle = css(mix(ink, [255, 255, 255], 0.5), (1 - age / 0.5) * 0.8); g.lineWidth = 12 * (1 - age / 0.5) + 1; g.beginPath(); g.ellipse(x, line + 5, r, r * 0.3, 0, 0, Math.PI * 2); g.stroke(); for (let i = 0; i < 7; i++) { const a = Math.PI * (0.15 + 0.7 * ((i * 0.618 + n.n * 0.37) % 1)), d = age * (520 + 90 * i), s = 16 * (1 - age / 0.5); g.fillStyle = css(ink, 1 - age / 0.5); g.fillRect(x + Math.cos(a) * d - s / 2, line - Math.sin(a) * d + 900 * age * age - s / 2, s, s); } }
    art.pads.forEach((p, i) => { const h = of[i].findLast(l => l.t <= beat + EPS), age = h ? (beat - h.t) * spb : 9, lit = !h ? 0 : h.drum ? fade(age, 0.13) : beat < h.end ? 0.75 + 0.25 * fade(age, 0.12) : fade((beat - h.end) * spb, 0.1), z = 1 + 0.07 * (h?.drum ? lit : fade(age, 0.1)); about(g, z, p.x + p.w / 2, p.y + p.h / 2); image(g, p.dark, p.x - MARGIN, p.y - MARGIN); if (lit > 0.02) { g.globalAlpha = lit; image(g, p.lit, p.x - MARGIN, p.y - MARGIN); g.globalAlpha = 1; } });
    at(g, 1, 0, 0); if (kick > 0.03) for (let i = 0; i < 9; i++) { g.fillStyle = css(tone(wall.bands[0].color), kick * 0.42 * (i / 8) ** 2); g.fillRect(0, H - 360 + i * 40, W, 40); }
  };
}

export function cover(w, h, x = 0.5, y = 0.5) { const z = Math.max(W / w, H / h); return [(W - w * z) * x, (H - h * z) * y, w * z, h * z]; }
function filmPainter({ scene }) { return (g, { shot }) => { g.fillStyle = '#090b10'; g.fillRect(0, 0, W, H); if (shot) shot.draw(g, ...cover(shot.w, shot.h, scene.film.x, scene.film.y)); }; }

function posterPainter({ scene, art, since }) {
  const { wall, spb, bar } = scene, sheets = posters(scene), cuts = art.laid.length ? art.laid.map(l => l.on) : Array.from({ length: Math.ceil(scene.len / bar / 2) }, (_, i) => i * bar * 2), held = wall.lights.filter(l => !l.drum && l.kind !== 'bass'), bass = wall.lights.filter(l => l.kind === 'bass'), hats = wall.lights.filter(l => /hat|open|perc/.test(l.kind)), lows = bass.map(l => l.n), lo = Math.min(...lows), hi = Math.max(...lows);
  return (g, { beat, ring, snare, crash }) => {
    const i = Math.max(cuts.findLastIndex(t => t <= beat + EPS), 0), color = sheets[i % sheets.length], was = sheets[(i - 1 + sheets.length) % sheets.length], age = (beat - cuts[i]) * spb, wipe = i ? 1 - (1 - clamp(age / 0.22)) ** 3 : 1, light = mix(color, [255, 255, 255], 0.3), deep = mix(color, hex(DARK), 0.14);
    g.fillStyle = css(was); g.fillRect(0, 0, W, H); g.fillStyle = css(color); g.fillRect(0, H * (1 - wipe), W, H * wipe);
    const on = held.filter(l => l.t <= beat + EPS && l.end > beat - 0.25 / spb), ns = [...new Set(on.map(l => l.n))].sort((a, b) => a - b).slice(0, 6); ns.forEach((n, j) => { const l = on.findLast(h => h.n === n), a = beat < l.end ? 1 : fade((beat - l.end) * spb, 0.08), w = W / ns.length; g.fillStyle = css(j % 2 ? light : deep, 0.55 * a); g.fillRect(j * w, 0, w * clamp((beat - l.t) * spb / 0.12, 0.2), H * wipe); });
    const low = bass.findLast(h => h.t <= beat + EPS); if (low) { const a = beat < low.end ? 1 : fade((beat - low.end) * spb, 0.12), h = (0.16 + 0.2 * (hi > lo ? (low.n - lo) / (hi - lo) : 0.5)) * H * a; g.fillStyle = css(mix(color, hex(DARK), 0.3)); g.fillRect(0, H - h, W, h); }
    if (ring < 0.5) { const r = 200 + 760 * (1 - Math.exp(-ring / 0.1)); g.fillStyle = css(light, 0.85 * (1 - ring / 0.5)); g.beginPath(); g.arc(W / 2, MID, r, 0, Math.PI * 2); g.fill(); }
    if (snare > 0.03) { g.fillStyle = DARK; const h = 90 * snare; g.fillRect(0, 0, W, h); g.fillRect(0, H - h, W, h); g.fillRect(0, 0, h * 0.6, H); g.fillRect(W - h * 0.6, 0, h * 0.6, H); }
    for (const h of hats) { if (h.t > beat + EPS) break; const a = (beat - h.t) * spb; if (a > 0.2) continue; const x = ((h.t / bar) % 1) * (W - 60), s = 60 * (1 - a / 0.2); g.fillStyle = css(hex(DARK), 0.8); g.fillRect(x, 1640 - s / 2, 60, s); }
    if (crash > 0.03) { g.fillStyle = `rgba(255,255,255,${crash * 0.35})`; g.fillRect(0, 0, W, H); }
  };
}
