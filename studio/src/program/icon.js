/** Drawn with the room around it that macOS gives its icons (824 of 1024 pixels), or it would stand larger than its neighbours in the Dock */
export function icon(size = 256) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), box = (x, y, w, h, r, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }; c.width = c.height = size; g.scale(size / 256, size / 256); g.translate(25, 25); g.scale(206 / 232, 206 / 232); g.translate(-12, -12); const back = g.createLinearGradient(0, 0, 0, 256); back.addColorStop(0, '#4a5a64'); back.addColorStop(1, '#263037'); box(12, 12, 232, 232, 52, back);
  for (const [x, y, w, fill] of [[40, 60, 84, '#f5b23f'], [132, 60, 48, '#f5b23f'], [72, 102, 104, '#9b84e8'], [40, 144, 60, '#45b39a'], [108, 144, 108, '#45b39a'], [72, 186, 60, '#e06464'], [140, 186, 76, '#e06464']]) box(x, y, w, 30, 8, fill); box(150, 40, 7, 188, 3, '#ff9a3d'); return c.toDataURL('image/png');
}
