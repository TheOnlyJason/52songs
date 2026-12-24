import { SIZE, rowsOf } from './scene.js';

const [W, H] = SIZE, SIDE = -40, MID = 860, WIDE = 860, GAP = 20, PAD = 26, MARGIN = 60, DARK = '#0c0f15', EPS = 1e-6;   // SIDE: the buttons of the apps lie over the right edge, so what is read stands a little to the left
export const FONT = '"Barlow Condensed", "Arial Narrow", Impact, sans-serif';
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), css = (c, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`, clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b), fade = (age, t) => age < 0 ? 0 : Math.exp(-age / t);
/** more colour than on the studio's calm timeline: a phone in daylight, between other videos */
const vivid = c => { const m = c.reduce((a, b) => a + b) / 3, v = c.map(x => clamp(m + (x - m) * 1.45, 0, 255)), top = Math.max(...v, 1); return v.map(x => x * 250 / top); };
const tones = new Map(), tone = c => tones.get(c) || tones.set(c, vivid(hex(c))).get(c), hue = c => { const [r, g, b] = tone(c), m = Math.max(r, g, b), d = m - Math.min(r, g, b) || 1; return (m === r ? (g - b) / d + 6 : m === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 % 360; };
/** the colours of the first and the second half: the second takes the instrument that is furthest from the tune's */
function palettes({ ink, colors, look }) {
  const far = c => { const d = Math.abs(hue(c) - hue(ink)); return Math.min(d, 360 - d); }, other = [...colors].sort((a, b) => far(b) - far(a))[0] || ink, calm = look === 'dots', film = look === 'film', A = tone(ink), B = tone(other), back = calm ? [13, 11, 30] : [9, 11, 16];
  const first = { ink: A, back, base: calm ? [24, 21, 50] : [20, 24, 32], word: '#0f1219', text: 'rgba(255,255,255,.95)' }; return [first, film ? first : { ink: A, back: mix(back, B, 0.2), base: mix(back, B, 0.42), word: '#f7f5ef', text: DARK }];
}
const posters = ({ ink, colors }) => { const l = [ink, ...colors.filter(c => c !== ink)].slice(0, 6); return l.map(c => mix(tone(c), [255, 255, 255], 0.12)); };

/** everything with letters, laid out and drawn once on the page, where the fonts are; the frames can then be drawn anywhere, in a worker too. k: size of the picture, 1 = 1080 wide */
export function sprites(scene, k = 1) {
  const { look, lines, tune, names, say, spb, title, flip, turnAt, bar } = scene, calm = look === 'dots', poster = look === 'poster', pals = palettes(scene), make = (w, h) => new OffscreenCanvas(Math.max(Math.ceil(w * k), 1), Math.max(Math.ceil(h * k), 1)), probe = make(8, 8).getContext('2d'); probe.font = `800 100px ${FONT}`; const known = new Map(), measure = w => known.get(w) ?? known.set(w, probe.measureText(w).width / 100).get(w);
  const block = (w, h, r, fill, text, size, color, tx = PAD, shadow = true) => {
    const c = make(w + MARGIN * 2, h + MARGIN * 2), g = c.getContext('2d'); g.scale(k, k); if (shadow) { g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 38 * k; g.shadowOffsetY = 10 * k; } g.fillStyle = fill; g.beginPath(); g.roundRect(MARGIN, MARGIN, w, h, r); g.fill(); g.shadowColor = 'transparent';
    if (text) { g.font = `800 ${size}px ${FONT}`; g.fillStyle = color; g.fillText(text, MARGIN + tx, MARGIN + h / 2 + size * 0.29); } return { img: c.transferToImageBitmap(), w: w + MARGIN * 2, h: h + MARGIN * 2 };
  };
  const chip = (text, most, fill, color, r = 0.16) => { const size = Math.min(most, 780 / (measure(text) + 0.01)), w = measure(text) * size + size * 0.8, h = size * 1.36; return { ...block(w, h, size * r, fill, text, size, color, size * 0.4), bw: w, bh: h }; }, half = t => scene.flip && t >= scene.flip - EPS ? 1 : 0;
  const laid = lines.map((line, at) => {
    const base = pals[half(line.from)], pal = line.color ? { ...base, ink: tone(line.color) } : base, rows = rowsOf(line, measure, { width: WIDE, gap: PAD, high: 380, tall: 880 }), ns = line.syl.map(s => s.n), mean = (Math.min(...ns) + Math.max(...ns)) / 2, reach = Math.max(Math.max(...ns) - Math.min(...ns), 5), all = rows.reduce((a, r) => a + r.size * 1.32, 0), out = []; let y = MID - all / 2;
    for (const r of rows) {
      const parts = r.words.map(w => w.map(s => ({ s, w: measure(s.w) * r.size }))), side = (w, i) => [i ? PAD * 0.12 : PAD, i < w.length - 1 ? PAD * 0.12 : PAD], wide = parts.reduce((a, w) => a + w.reduce((b, q, i) => b + q.w + side(w, i)[0] + side(w, i)[1], 0), 0) + (parts.length - 1) * GAP; let x = (W - wide) / 2 + SIDE;
      for (const w of parts) {
        w.forEach((q, i) => {
          const [pl, pr] = side(w, i), bw = q.w + pl + pr, bh = r.size * 1.06, edge = calm ? bh * 0.42 : r.size * 0.13, last = i === w.length - 1, round = [i ? 0 : edge, last ? edge : 0, last ? edge : 0, i ? 0 : edge], text = q.s.w, cy = y + r.size * 0.66 - (q.s.n - mean) / reach * r.size * 0.24;
          const [dark, lit] = poster ? [block(bw, bh, round, 'rgba(0,0,0,0)', text, r.size, 'rgba(12,15,21,.42)', pl, false), block(bw, bh, round, DARK, text, r.size, '#fff', pl, false)] : [block(bw, bh, round, line.blank ? css(mix(hex('#0f1219'), pal.ink, 0.22)) : pal.word, text, r.size, line.blank ? css(mix(pal.ink, [255, 255, 255], 0.35)) : pal.text, pl), block(bw, bh, round, css(pal.ink), text, r.size, DARK, pl)];
          out.push({ t: q.s.t, l: q.s.l, x, y: cy, bw, bh, dark, lit }); x += bw;
        }); x += GAP;
      } y += r.size * 1.32;
    }
    const after = lines[at + 1], soon = after && look !== 'film' && line.blank === after.blank && after.from - line.from < 8 / spb && after.syl.map(s => s.w + (s.join ? '' : ' ')).join('').trim(); return { from: line.from, to: line.to, on: line.on, off: line.off, i: at, out, next: soon ? { ...chip(soon, 64, 'rgba(0,0,0,0)', poster ? 'rgba(12,15,21,.6)' : 'rgba(255,255,255,.72)'), y: Math.min(Math.max(...out.map(q => q.y + q.bh / 2)) + 92, 1490) } : null };
  });
  const drawn = look === 'falls' ? [] : tune.map((f, i) => {
    const pal = pals[half(f.from)], lo = Math.min(...f.notes.map(n => n.n)), hi = Math.max(...f.notes.map(n => n.n)), step = Math.min(760 / Math.max(hi - lo, 4), 130), h = clamp(step * 1.5, 92, 170), mid = (lo + hi) / 2;
    return { from: f.from, to: f.to, on: f.from, off: f.to, i, out: f.notes.map(n => { const bw = Math.max(n.l / (f.to - f.from) * WIDE - 8, h * 0.4), r = Math.min(h, bw) * (calm ? 0.5 : 0.26); return { t: n.t, l: n.l, x: (W - WIDE) / 2 + SIDE + (n.t - f.from) / (f.to - f.from) * WIDE, y: MID - (n.n - mid) * step, bw, bh: h, dark: block(bw, h, r, poster ? 'rgba(12,15,21,.22)' : pal.word, '', 0, '', 0, !poster), lit: block(bw, h, r, poster ? DARK : css(pal.ink), '', 0, '', 0, !poster) }; }) };
  });
  const pads = look !== 'falls' || lines.length ? [] : padsOf(scene).map(p => { const size = Math.min(46, (p.w - 24) / (measure(p.text) + 0.01)), at = (p.w - measure(p.text) * size) / 2; return { ...p, dark: block(p.w, p.h, 20, css(mix([20, 24, 32], tone(p.color), 0.16)), p.text, size, 'rgba(255,255,255,.72)', at, false), lit: block(p.w, p.h, 20, css(mix(tone(p.color), hex(DARK), 0.14)), p.text, size, '#fff', at, false) }; });
  const tags = names.map(n => ({ from: n.from, to: n.to, ...chip(n.text, 300, poster ? DARK : css(tone(n.color)), poster ? '#fff' : DARK) })), sign = (s, most, fill, color) => s ? headline(s, measure).map(t => chip(t, most, fill, color, 0.24)) : [], head = sign(say, 72, '#fff', DARK), credit = flip && !turnAt && !say.toLowerCase().includes(title.toLowerCase()) ? sign(title, 72, css(pals[0].ink), DARK) : [];
  const count = turnAt ? Array.from({ length: Math.min(Math.round(bar), 4) }, (_, i, l) => i).map(i => chip(`your turn in ${Math.min(Math.round(bar), 4) - i}`, 84, css(pals[0].ink), DARK, 0.24)) : [], turn = turnAt ? [chip('your turn', 130, css(pals[0].ink), DARK), chip(scene.facts, 60, '#fff', DARK, 0.24)] : []; return { laid, drawn, tags, pads, head, credit, count, turn };
}
/** a long line on top becomes two */
function headline(say, measure) {
  if (780 / measure(say) >= 54) return [say]; const words = say.split(/\s+/); let best = null; for (let k = 1; k < words.length; k++) { const two = [words.slice(0, k).join(' '), words.slice(k).join(' ')], wide = Math.max(...two.map(measure)); if (!best || wide < best.wide) best = { two, wide }; } return best?.two || [say];
}
const FALL = { left: 60, right: 940 }, lineIn = scene => scene.lines.length ? 1600 : 1190;   // words take the place of the pads
function padsOf({ wall }) {
  const all = [...wall.bands.keys()], less = all.length > 8 ? all.filter(b => !/^(perc|crash|tom|ride|ghost)$/.test(wall.bands[b].key)) : all, l = less.slice(0, 8), rows = l.length > 4 ? 2 : 1, per = Math.ceil(l.length / rows), w = (FALL.right - FALL.left - (per - 1) * 16) / per, h = rows > 1 ? 144 : 240; return l.map((b, i) => ({ band: b, text: wall.bands[b].name || wall.bands[b].key, color: wall.bands[b].color, x: FALL.left + i % per * (w + 16), y: 1258 + Math.floor(i / per) * (h + 16), w, h }));
}
/** the pictures in what sprites() gives, to hand them to a worker without a copy */
export const imagesOf = art => { const out = []; for (const l of [...art.laid, ...art.drawn]) { for (const q of l.out) out.push(q.dark.img, q.lit.img); if (l.next) out.push(l.next.img); } for (const p of art.pads) out.push(p.dark.img, p.lit.img); for (const c of [...art.tags, ...art.head, ...art.credit, ...art.count, ...art.turn]) out.push(c.img); return [...new Set(out)]; };

/** -> frame(g, beat): one picture of the clip on any 2D canvas. Only the scene decides what is seen, so the picture beside the timeline and the file are the same */
export function painter(scene, art, k = 1) {
  const { wall, spb, bar, look, flip, turnAt, len } = scene, pals = palettes(scene), hits = (...kinds) => wall.lights.filter(l => kinds.includes(l.kind)).map(l => l.t), kicks = hits('kick'), snares = hits('snare', 'clap'), crashes = hits('crash');
  const since = (list, beat) => { let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; if (list[m] <= beat + EPS) a = m + 1; else b = m; } return a ? (beat - list[a - 1]) * spb : Infinity; }, seat = { z: 1, x: 0, y: 0 }, at = (g, z, x, y) => g.setTransform(z * seat.z * k, 0, 0, z * seat.z * k, (x * seat.z + seat.x) * k, (y * seat.z + seat.y) * k), about = (g, z, x, y) => at(g, z, x * (1 - z), y * (1 - z)), image = (g, s, x, y, z = 1) => g.drawImage(s.img, x, y, s.w * z, s.h * z);
  const stage = { lights: wallPainter, dots: wallPainter, falls: fallPainter, poster: posterPainter, film: filmPainter }[look]({ scene, art, pals, since, at, about, image });
  return function frame(g, beat, { still, shot } = {}) {
    const b = clamp(beat, 0, len - EPS), kick = fade(since(kicks, b), 0.1), second = flip && b >= flip - EPS ? 1 : 0, now = { beat: b, kick, second, pal: pals[second], ring: since(kicks, b), snare: fade(since(snares, b), 0.09), crash: fade(since(crashes, b), 0.3), turned: second ? fade((b - flip) * spb, 0.16) : 0 }; if (still) Object.assign(now, { snare: 0, crash: 0, turned: 0 }); now.shot = shot; Object.assign(seat, { z: 1, x: 0, y: 0 });
    const name = art.tags.findIndex(n => b >= n.from - EPS && b < n.to), line = name < 0 && (art.laid.find(l => b >= l.on - EPS && b < l.off) || art.drawn.find(f => b >= f.on - EPS && b < f.off)); at(g, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; stage(g, now, line || name >= 0 ? 1 : 0);
    if (now.turned > 0.02 && !scene.film) { at(g, 1, 0, 0); g.fillStyle = `rgba(255,255,255,${now.turned * 0.7})`; g.fillRect(0, 0, W, H); }
    if (scene.film) { const z = 0.62, y = scene.film.high ? 600 : 1275; Object.assign(seat, { z, x: (W / 2 + SIDE) * (1 - z), y: y - MID * z }); }   // a face stands in the middle
    if (line) words(g, line, b, kick); if (name >= 0) stack(g, name, b, kick); Object.assign(seat, { z: 1, x: 0, y: 0 }); top(g, b, kick, second);
  };
  function top(g, b, kick, second) {
    const show = (l, y, z = 1) => { for (const c of l) { about(g, z, W / 2 + SIDE, y + c.bh / 2); image(g, c, W / 2 + SIDE - c.bw / 2 - MARGIN, y - MARGIN); y += c.bh + 8; } };
    if (turnAt && b >= turnAt - EPS) return show(art.turn, 130, 1 + 0.03 * kick + 0.3 * fade((b - turnAt) * spb, 0.1)); const n = art.count.length, left = turnAt ? (turnAt - b) / (bar / n) : 99; if (left <= n + EPS) { const i = clamp(Math.floor(n - left + EPS), 0, n - 1); return show([art.count[i]], 200, 1 + 0.14 * fade((n - left - i) * bar / n * spb, 0.09)); }
    const l = second && art.credit.length ? art.credit : art.head; if (l.length) show(l, l.length > 1 ? 135 : 215, second && art.credit.length ? 1 + 0.2 * fade((b - flip) * spb, 0.1) : 1);
  }
  function stack(g, i, b, kick) {
    const n = art.tags[i], x = W / 2 + SIDE, age = (b - n.from) * spb; let y = MID - n.bh / 2 - 26; for (let j = i - 1; j >= Math.max(i - 3, 0); j--) { const c = art.tags[j], z = Math.min(92 / c.bh, 1), h = c.bh * z; y -= h; at(g, 1, 0, 0); g.globalAlpha = 0.92; image(g, c, x - c.bw * z / 2 - MARGIN * z, y - MARGIN * z, z); y -= 12; } g.globalAlpha = 1;
    about(g, 1 + 0.25 * fade(age, 0.08) + 0.03 * kick, x, MID); image(g, n, x - n.bw / 2 - MARGIN, MID - n.bh / 2 - MARGIN);
  }
  function words(g, line, beat, kick) {
    const come = line.i ? clamp((beat - line.on) * spb / 0.16) : 1, ease = 1 - (1 - come) ** 3, z = (0.92 + 0.08 * ease) * (1 + 0.028 * kick), X = W / 2 * (1 - z), Y = MID * (1 - z) + (1 - ease) * 90; g.globalAlpha = ease;
    if (line.next) { at(g, z, X, Y); image(g, line.next, W / 2 + SIDE - line.next.bw / 2 - MARGIN, line.next.y - line.next.bh / 2 - MARGIN); }
    const put = (q, lit) => {
      const age = (beat - q.t) * spb, s = lit ? 1 + 0.16 * fade(age, 0.09) : 1, cx = q.x + q.bw / 2; at(g, z * s, X + z * cx * (1 - s), Y + z * q.y * (1 - s)); const x = q.x - MARGIN, y = q.y - q.bh / 2 - MARGIN; if (!lit) return image(g, q.dark, x, y);
      const quick = q.l * spb < 0.3, over = quick || beat > q.t + q.l * 0.8, w = over ? q.lit.w : MARGIN + q.bw * (0.3 + 0.7 * clamp((beat - q.t) / Math.max(q.l * 0.8, 0.01))); if (!over) image(g, q.dark, x, y); const cut = q.lit.img.width * w / q.lit.w; g.drawImage(q.lit.img, 0, 0, cut, q.lit.img.height, x, y, w, q.lit.h);
    };
    for (const q of line.out) if (q.t > beat + EPS) put(q, false); for (const q of line.out) if (q.t <= beat + EPS) put(q, true); g.globalAlpha = 1;
  }
}

/** bands of lights, one for each instrument */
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
      // the kick runs up the wall as a ring, the snare lights both edges, a crash brightens everything that is lit
      const d = Math.hypot((c + 0.5 - cols / 2) * 1.15, r) * cell, wave = ring < 0.6 ? Math.exp(-(((d - ring * 4600) / 210) ** 2)) * (1 - ring / 0.6) : 0, side = snare * (c === 0 || c === cols - 1 ? 0.75 : c === 1 || c === cols - 2 ? 0.25 : 0), hot = (l?.hot || 0) * 0.5 * k + wave * (k ? 0.42 : 0.12) + side * (k ? 0.5 : 0.18) + crash * (k ? 0.3 : 0.08);
      if (hot > 0.01) col = mix(col, k ? mix(color, [255, 255, 255], 0.42) : ink, clamp(hot)); if (reading) col = mix(col, pal.back, 0.42 * clamp((1 - Math.abs(y + cell / 2 - MID) / 660) * 5)); const glow = k + hot * 0.6; if (glow > 0.42) halo.push([x + cell / 2, y + cell / 2, glow, color]); draws.push([col, x, y, k + hot]);
    }
    for (const [x, y, k, c] of halo) for (const [w, a] of calm ? [[1.7, 0.1], [1.32, 0.16]] : [[1.3, 0.14], [1.14, 0.3]]) { const q = cell * w; g.fillStyle = css(c, clamp((k - 0.35) * 1.6) * a); g.beginPath(); g.roundRect(x - q / 2, y - q / 2, q, q, calm ? q / 2 : q * 0.2); g.fill(); }
    for (const [col, x, y, lit] of draws) { const q = calm ? s * (0.3 + 0.7 * clamp(lit)) : s; g.fillStyle = css(col); g.beginPath(); g.roundRect(x + (cell - q) / 2, y + (cell - q) / 2, q, q, calm ? q / 2 : rad); g.fill(); }
  };
}

/** the notes fall onto a line in the moment they sound; below it a pad for every drum and instrument */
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

/** where a picture of w by h lies so that it fills the clip: x and y, 0 to 1, say which part of it is seen */
export function cover(w, h, x = 0.5, y = 0.5) { const z = Math.max(W / w, H / h); return [(W - w * z) * x, (H - h * z) * y, w * z, h * z]; }
/** a film of the person's own; the lights are its frame */
function filmPainter({ scene }) {
  const { wall, spb } = scene, own = wall.bands.map((b, i) => wall.lights.filter(l => l.band === i)), high = H / Math.max(own.length, 1);
  return (g, { beat, kick, shot }) => {
    g.fillStyle = '#090b10'; g.fillRect(0, 0, W, H); if (shot) shot.draw(g, ...cover(shot.w, shot.h, scene.film.x, scene.film.y));
    own.forEach((list, i) => { const h = list.findLast(l => l.t <= beat + EPS); if (!h) return; const k = h.drum ? fade((beat - h.t) * spb, 0.16) : beat < h.end ? 0.8 : 0.8 * fade((beat - h.end) * spb, 0.12); if (k < 0.03) return; const w = 14 + 16 * k + (h.kind === 'kick' ? 14 * kick : 0), y = H - (i + 1) * high; g.fillStyle = css(tone(h.color), k); for (const x of [0, W - w]) g.fillRect(x, y + 3, w, high - 6); });
  };
}

/** flat colour that changes with every line, and the band as plain shapes behind the words */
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
