// While it records: the recording grows on the timeline, where it will be.
const RED = '#e2574c';
export const growing = (app, rec) => ({ front(g, v) {
  if (!/count|on/.test(rec.phase) || !app.project) return; const { from, region, spb, wave } = rec, t = rec.phase === 'on' ? Math.max(rec.time / spb, 0) : 0, long = region ? region[1] - region[0] : Infinity, round = Math.floor(t / long), at = t - (region ? round * long : 0);
  const i = app.project.tracks.findIndex(q => q.id === rec.track), y = Math.max(Math.min(i < 0 ? v.y(app.project.tracks.length) : v.y(i), v.H - v.rowH), v.top), h = v.rowH - 2, X = b => v.x(b), l = Math.max(X(from), v.gutter), r = Math.min(X(from + at), v.W); g.save(); g.beginPath(); g.rect(v.gutter, v.top, v.W - v.gutter, v.H - v.top); g.clip();
  if (region) { g.fillStyle = `${RED}30`; g.fillRect(l, y + 1, Math.min(X(region[1]), v.W) - l, h); } g.fillStyle = `${RED}cc`; if (r > l) g.fillRect(l, y + 1, r - l, h);
  // the newest sample was sung a moment ago
  if (wave?.hi.length) { const n = wave.hi.length, now = rec.time - rec.delay.s + app.player.latency; g.fillStyle = '#ffffffb0'; for (let k = n - 1; k >= 0; k--) { const s = (now - (n - 1 - k) * 0.04) / spb - round * (region ? long : 0); if (s < 0) break; const x = X(from + s), a = Math.min(wave.hi[k] ** 0.7, 1) * (h / 2 - 2); if (x < l) break; if (x < r) g.fillRect(x, y + 1 + h / 2 - a, Math.max(0.04 / spb * v.zx - 0.5, 1), Math.max(2 * a, 1)); } }
  g.font = '600 13px "Barlow Semi Condensed", sans-serif'; g.fillStyle = '#fff'; const word = rec.phase === 'count' ? 'Count-in' : region ? `Take ${round + 1}` : 'Recording', w = g.measureText(word).width + 10; if (X(from) < v.W && l < v.W - 90) { g.fillStyle = RED; g.fillRect(l, y + 1, w, 17); g.fillStyle = '#fff'; g.fillText(word, l + 5, y + 10); } g.restore();
} });
