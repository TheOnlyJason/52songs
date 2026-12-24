/** the program's own sign: loops as blocks on a timeline, as a square PNG address */
export function icon(size = 256) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), k = size / 256, box = (x, y, w, h, r, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x * k, y * k, w * k, h * k, r * k); g.fill(); }; c.width = c.height = size; const back = g.createLinearGradient(0, 0, 0, size); back.addColorStop(0, '#4a5a64'); back.addColorStop(1, '#263037'); box(12, 12, 232, 232, 52, back);
  for (const [x, y, w, fill] of [[40, 60, 84, '#f5b23f'], [132, 60, 48, '#f5b23f'], [72, 102, 104, '#9b84e8'], [40, 144, 60, '#45b39a'], [108, 144, 108, '#45b39a'], [72, 186, 60, '#e06464'], [140, 186, 76, '#e06464']]) box(x, y, w, 30, 8, fill); box(150, 40, 7, 188, 3, '#ff9a3d'); return c.toDataURL('image/png');
}
