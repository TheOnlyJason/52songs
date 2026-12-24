import { kindOf } from '../brain/facts.js';
import { index, lengthOf } from '../model.js';
import { FONT, box } from '../view.js';

/** the song that is only heard, over the timeline: what lies below it is another song, and the playhead has to run through the one that sounds */
export function preview(app, heard) {
  app.views.song.layers.push({ front(g, v) {
    const p = heard(); if (!p) return; const { gutter: G, W, H, top: T } = v, x = b => G + b / lengthOf(p) * (W - G - 8), foot = H - v.bottom, rows = p.tracks.filter(t => index(p).lanes.get(t.id).some(c => !c.mute)), h = Math.min((foot - T - 4) / Math.max(rows.length, 1), 40), title = 'The new song';
    g.save(); g.fillStyle = '#20292ef8'; g.fillRect(0, 0, W, foot); g.textBaseline = 'middle'; g.font = `600 13px ${FONT}`; g.fillStyle = '#ffb066'; g.fillText(v.clipText(g, title, W - 20), 10, Math.max(T - 38, 10));
    for (const s of p.sections) { const a = x(s.t), w = x(s.t + s.len) - a; g.fillStyle = kindOf(s.name) === 'hook' ? '#f2bd4b' : '#6b7a84'; g.fillRect(a, T - 24, w - 1, 20); g.fillStyle = '#12171a'; g.fillText(v.clipText(g, s.name, w - 8), a + 4, T - 14); }
    rows.forEach((t, i) => { const y = T + 2 + i * h; if (h >= 12) { g.fillStyle = '#dfe7eb'; g.fillText(v.clipText(g, t.name, G - 16), 10, y + h / 2); } g.fillStyle = t.color; for (const c of index(p).lanes.get(t.id)) if (!c.mute) { box(g, x(c.t), y + 1, Math.max(x(c.t + c.len) - x(c.t) - 1, 1), Math.max(h - 3, 1), 2); g.fill(); } });
    if (app.player.playing) { g.fillStyle = '#fff'; g.fillRect(Math.round(x(app.player.position)) - 1, T - 26, 2, foot - T + 26); } g.restore();
  } });
}
