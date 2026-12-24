// Draws one frame of a clip on any 2D canvas (page, worker, file): frame(ctx, beat). Only the scene decides what is seen, so preview and file are the same picture.
const W = 1080, H = 1920, hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), css = (c, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`, clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);
export const FONT = '"Barlow Condensed", "Arial Narrow", Impact, sans-serif';
const DRUM = /^(kick|snare|clap|hat|open|perc|crash|tom|ghost|ride|shaker)$/, DARK = '#0c0f15', SIDE = -40, WIDE = 860, MID = 860, GAP = 20, PAD = 26;
/** more colour than on the studio's calm timeline: a phone in daylight, between other videos */
const vivid = c => { const m = c.reduce((a, b) => a + b) / 3, v = c.map(x => clamp(m + (x - m) * 1.45, 0, 255)), top = Math.max(...v); return v.map(x => x * 250 / top); };
const make = (w, h) => new OffscreenCanvas(w, h), tones = new Map(), tone = c => tones.get(c) || tones.set(c, vivid(hex(c))).get(c), MARGIN = 60;
/** everything with letters, laid out and drawn once on the page, where the fonts are; the frames can then be drawn anywhere, in a worker too */
export function sprites({ lines, ink = '#f2b134', rowsOf, say = '', names = [], tune = [], look = 'grid' }) {
  const calm = look === 'soft', INK = vivid(hex(ink)), probe = make(8, 8).getContext('2d'); probe.font = `800 100px ${FONT}`; const measure = w => probe.measureText(w).width / 100;
  // a block with its word, dark and lit, drawn once: shadows are the slowest thing on a canvas
  const block = (w, h, r, fill, text, size, color, tx) => { const c = make(Math.ceil(w + MARGIN * 2), Math.ceil(h + MARGIN * 2)), g = c.getContext('2d'); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 38; g.shadowOffsetY = 10; g.fillStyle = fill; g.beginPath(); g.roundRect(MARGIN, MARGIN, w, h, r); g.fill(); g.shadowColor = 'transparent'; if (text) { g.font = `800 ${size}px ${FONT}`; g.fillStyle = color; g.fillText(text, MARGIN + tx, MARGIN + h / 2 + size * 0.29); } return c.transferToImageBitmap(); };
  const laid = lines.map(line => {
    const rows = rowsOf(line, measure, { width: WIDE, gap: PAD, most: 3 }), ns = line.syl.map(s => s.n), mean = (Math.min(...ns) + Math.max(...ns)) / 2, reach = Math.max(Math.max(...ns) - Math.min(...ns), 5), all = rows.reduce((a, r) => a + r.size * 1.32, 0); let y = MID - all / 2, out = [];
    for (const r of rows) { const parts = r.words.map(w => w.map(s => ({ s, w: measure(s.w) * r.size }))), side = (w, i) => [i ? PAD * 0.12 : PAD, i < w.length - 1 ? PAD * 0.12 : PAD], wide = parts.reduce((a, w) => a + w.reduce((b, q, i) => b + q.w + side(w, i)[0] + side(w, i)[1], 0), 0) + (parts.length - 1) * GAP; let x = (W - wide) / 2 + SIDE;
      for (const w of parts) { w.forEach((q, i) => { const [pl, pr] = side(w, i), bw = q.w + pl + pr, bh = r.size * 1.06, k = r.size * 0.13, last = i === w.length - 1, edge = calm ? bh * 0.42 : k, round = [i ? 0 : edge, last ? edge : 0, last ? edge : 0, i ? 0 : edge]; out.push({ ...q.s, x, y: y + r.size * 0.66 - (q.s.n - mean) / reach * r.size * 0.24, bw, bh, dark: block(bw, bh, round, '#0f1219', q.s.w, r.size, 'rgba(255,255,255,.94)', pl), lit: block(bw, bh, round, css(INK), q.s.w, r.size, DARK, pl) }); x += bw; }); x += GAP; } y += r.size * 1.32; }
    return { ...line, out };
  });
  // a hook without words: its tune, two bars at a time, as the blocks it is made of
  const drawn = tune.map(f => { const lo = Math.min(...f.notes.map(n => n.n)), hi = Math.max(...f.notes.map(n => n.n)), step = Math.min(620 / Math.max(hi - lo, 4), 90), h = clamp(step * 1.5, 56, 104), mid = (lo + hi) / 2; return { ...f, out: f.notes.map(n => { const bw = Math.max(n.l / (f.to - f.from) * WIDE - 8, h * 0.55), r = h * 0.26; return { ...n, x: (W - WIDE) / 2 + SIDE + (n.t - f.from) / (f.to - f.from) * WIDE, y: MID - (n.n - mid) * step, bw, bh: h, dark: block(bw, h, r, '#0f1219'), lit: block(bw, h, r, css(INK)) }; }) }; });
  const tags = names.map(n => { const size = Math.min(300, WIDE / (measure(n.text) + 0.25)), w = measure(n.text) * size + PAD * 2, h = size * 1.06; return { ...n, w, h, c: block(w, h, size * 0.13, css(tone(n.color)), n.text, size, DARK, PAD) }; }), top = say && (() => { const size = Math.min(66, 780 / (measure(say) + 0.01)), w = measure(say) * size + 52, h = size * 1.38; return { w, h, c: block(w, h, 16, '#fff', say, size, DARK, 26) }; })();
  return { laid, drawn, tags, top };
}
export function painter({ wall, spb, ink = '#f2b134', look = 'grid' }, { laid, drawn, tags, top }) {
  const calm = look === 'soft', INK = vivid(hex(ink));
  const cell = W / wall.cols, back = look === 'soft' ? [13, 11, 30] : [9, 11, 16], base = look === 'soft' ? [24, 21, 50] : [20, 24, 32];
  const per = wall.per, bar = wall.cols / per, times = k => wall.lights.filter(l => l.kind === k).map(l => l.t), kicks = times('kick'), snares = [...times('snare'), ...times('clap')].sort((a, b) => a - b), crashes = times('crash'), off = (H - wall.rows * cell) / 2; 
  const since = (list, beat) => { let t = -Infinity; for (const x of list) { if (x > beat + 1e-6) break; t = x; } return (beat - t) * spb; }, own = new Map(wall.bands.map(b => [b, wall.lights.filter(l => l.band === b)]));
  return function frame(g, beat, level = 1) {
    const kick = Math.exp(-since(kicks, beat) / 0.1), snare = Math.exp(-since(snares, beat) / 0.09), crash = Math.exp(-since(crashes, beat) / 0.3), cells = new Array(wall.cols * wall.rows), ring = since(kicks, beat);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = css(back); g.fillRect(0, 0, W, H);
    const put = (c, r, k, color, hot = 0) => { c = (c % wall.cols + wall.cols) % wall.cols; if (r < 0 || r >= wall.rows || k < 0.01) return; const i = r * wall.cols + c, was = cells[i]; if (!was) cells[i] = { k, color, hot }; else { if (was.k < k) { was.k = k; was.color = color; } was.hot = Math.max(was.hot, hot); } };
    for (const [b, list] of own) {
      let sound = 0; for (const h of list) { if (h.t > beat + 1e-6) break; const age = (beat - h.t) * spb, drum = DRUM.test(h.kind), v = clamp(0.6 + h.v * 0.4, 0.4, 1), rest = drum ? Math.exp(-age / 0.22) : beat < h.end ? 1 - 0.35 * clamp(age / 0.8) : Math.exp(-(beat - h.end) * spb / 0.14); sound = Math.max(sound, rest * v); if (beat - h.t > bar + h.l) continue; const n = drum ? 1 : Math.max(Math.ceil(h.l * per - 0.2), 1);
        for (let j = 0; j < n; j++) { const a = age - j / per * spb; if (a < -1e-3) break; if (beat - h.t - j / per > bar * 0.98) continue; const k = v * Math.max(Math.exp(-a / 0.15), beat < h.end && !drum ? 0.62 : 0, 0.3 * clamp(1 - (beat - h.t) / bar)), hot = j ? 0 : Math.exp(-a / 0.08); for (let r = 0; r < h.rows; r++) put(h.col + j, h.row + r, k, h.color, hot); }
        if (h.alone && age < 0.7) for (let r = 0; r < wall.rows; r++) for (const d of [0, 1]) put(h.col + d, r, v * Math.exp(-age / 0.2) * h.alone * (1 - Math.abs(r - h.row) / wall.rows * 0.55), h.color, Math.exp(-age / 0.08) * 0.4 * h.alone); }
      if (sound > 0.03) for (let r = b.row; r < b.row + b.n; r++) for (let c = 0; c < wall.cols; c++) put(c, r, sound * 0.34, b.color); }
    const name = tags.find(n => beat >= n.from - 1e-6 && beat < n.to), line = !name && (laid.find(l => beat >= l.on - 1e-6 && beat < l.off) || drawn.find(f => beat >= f.from - 1e-6 && beat < f.to));
    const z = 1 + 0.02 * kick * level, m = cell * 0.045, rad = calm ? cell * 0.5 : cell * 0.15, s = cell - 2 * m, halo = [], draws = []; g.setTransform(z, 0, 0, z, W / 2 * (1 - z), H * 0.62 * (1 - z));
    for (let r = 0; r < wall.rows; r++) for (let c = 0; c < wall.cols; c++) {
      const l = cells[r * wall.cols + c], x = c * cell, y = H - off - (r + 1) * cell; let col = base, k = 0; if (l) { k = l.k; col = mix(base, tone(l.color), clamp(k)); }
      // the kick runs up the wall as a ring, the snare lights both edges, a crash brightens everything that is lit
      const d = Math.hypot((c + 0.5 - wall.cols / 2) * 1.15, r) * cell, wave = ring < 0.6 ? Math.exp(-(((d - ring * 4600) / 210) ** 2)) * (1 - ring / 0.6) : 0, edge = snare * (c === 0 || c === wall.cols - 1 ? 0.75 : c === 1 || c === wall.cols - 2 ? 0.25 : 0), hot = (l?.hot || 0) * 0.5 * k + wave * (k ? 0.42 : 0.12) + edge * (k ? 0.5 : 0.18) + crash * (k ? 0.3 : 0.08);
      if (hot > 0.01) col = mix(col, k ? mix(tone(l.color), [255, 255, 255], 0.42) : INK, clamp(hot)); if (line || name) col = mix(col, back, 0.42 * clamp((1 - Math.abs(y + cell / 2 - MID) / 660) * 5)); const glow = k + hot * 0.6; if (glow > 0.42) halo.push([x + cell / 2, y + cell / 2, glow, tone(l?.color || ink)]); draws.push([col, x, y, k + hot]); }
    for (const [x, y, k, c] of halo) for (const [w, a] of calm ? [[1.7, 0.1], [1.32, 0.16]] : [[1.3, 0.14], [1.14, 0.3]]) { const q = cell * w; g.fillStyle = css(c, clamp((k - 0.35) * 1.6) * a); g.beginPath(); g.roundRect(x - q / 2, y - q / 2, q, q, calm ? q / 2 : q * 0.2); g.fill(); }
    for (const [col, x, y, lit] of draws) { g.fillStyle = css(col); g.beginPath(); if (calm) { const q = s * (0.3 + 0.7 * clamp(lit)); g.roundRect(x + cell / 2 - q / 2, y + cell / 2 - q / 2, q, q, q / 2); } else g.roundRect(x + m, y + m, s, s, rad); g.fill(); }

    if (line) { words(g, line, beat, kick * level); }
    if (name) { const age = (beat - name.from) * spb, k = 1 + 0.25 * Math.exp(-age / 0.08) + 0.03 * kick, x = W / 2 + SIDE; g.setTransform(k, 0, 0, k, x * (1 - k), MID * (1 - k)); g.drawImage(name.c, x - name.w / 2 - MARGIN, MID - name.h / 2 - MARGIN); }
    g.setTransform(1, 0, 0, 1, 0, 0); if (top) g.drawImage(top.c, W / 2 + SIDE - top.w / 2 - MARGIN, 265 - top.h / 2 - MARGIN);
  };
  function words(g, line, beat, kick) {
    const on = line.on ?? line.from, come = clamp((beat - on) * spb / 0.16), ease = 1 - (1 - come) ** 3, z = (0.92 + 0.08 * ease) * (1 + 0.028 * kick), A = [z, W / 2 * (1 - z), MID * (1 - z) + (1 - ease) * (line.i ? 90 : 0)]; g.globalAlpha = line.i ? ease : 1;
    const draw = (q, lit) => {
      const age = (beat - q.t) * spb, s = lit ? 1 + 0.16 * Math.exp(-age / 0.09) : 1, cx = q.x + q.bw / 2, k = A[0] * s; g.setTransform(k, 0, 0, k, A[1] + A[0] * cx * (1 - s), A[2] + A[0] * q.y * (1 - s)); const x = q.x - MARGIN, y = q.y - q.bh / 2 - MARGIN;
      if (!lit) return g.drawImage(q.dark, x, y); const w = q.bw * (q.l * spb < 0.3 ? 1 : 0.3 + 0.7 * clamp((beat - q.t) / Math.max(q.l * 0.8, 0.01))) + (q.l * spb < 0.3 || beat > q.t + q.l * 0.8 ? MARGIN : 0) + MARGIN; if (w < q.lit.width) g.drawImage(q.dark, x, y); g.drawImage(q.lit, 0, 0, Math.min(w, q.lit.width), q.lit.height, x, y, Math.min(w, q.lit.width), q.lit.height);
      const flash = 0.6 * Math.exp(-age / 0.12); if (flash > 0.04) { g.globalCompositeOperation = 'overlay'; g.globalAlpha = flash; g.fillStyle = '#fff'; g.fillRect(q.x, q.y - q.bh / 2, Math.min(w - MARGIN, q.bw), q.bh); g.globalCompositeOperation = 'source-over'; g.globalAlpha = line.i ? ease : 1; } };
    for (const q of line.out) if (q.t > beat + 1e-6) draw(q, false); for (const q of line.out) if (q.t <= beat + 1e-6) draw(q, true); g.globalAlpha = 1;
  }
}
