const RATE = 8000, SECS = 12;
/** a file of silence: phones show a title and buttons on the lock screen, and let a dark page go on, only for a page that plays a file */
function silence() { const n = RATE * SECS, b = new DataView(new ArrayBuffer(44 + n)), text = (at, s) => [...s].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0))); text(0, 'RIFF'); b.setUint32(4, 36 + n, true); text(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, RATE, true); b.setUint32(28, RATE, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); text(36, 'data'); b.setUint32(40, n, true); for (let i = 0; i < n; i++) b.setUint8(44 + i, 128); return URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' })); }

/** Title, play and pause, the section before and the next one, on the lock screen and on headphones with buttons */
export function lock(app) {
  const ms = navigator.mediaSession, pl = app.player, coarse = matchMedia('(pointer: coarse)'); if (!ms) return; let quiet = null, shown = '';
  const singing = () => Boolean(app.record?.rec && app.record.rec.phase !== 'idle'), section = () => app.project?.sections.findLast(s => s.t <= pl.position + 1e-3), go = dir => { const l = app.project?.sections || [], i = l.indexOf(section()), t = dir < 0 && section() && (pl.position - section().t) * 60 / app.project.bpm > 3 ? section().t : l[Math.min(Math.max(i + dir, 0), l.length - 1)]?.t; if (t !== undefined) app.do.song.to(t); };
  const on = (what, fn) => { try { ms.setActionHandler(what, fn); } catch { /* this browser has no such button */ } };
  on('play', () => { if (!pl.playing && !singing()) app.do.song.play(); }); on('pause', () => { if (pl.playing) pl.pause(); }); on('stop', () => { if (pl.playing) pl.pause(); }); on('previoustrack', () => { if (!singing()) go(-1); }); on('nexttrack', () => { if (!singing()) go(1); });
  const tell = () => {
    const p = app.project; if (!p || typeof MediaMetadata === 'undefined') return; const s = section(), key = `${p.title} ${s?.name}`; if (key !== shown) { shown = key; ms.metadata = new MediaMetadata({ title: p.title || 'My song', artist: s?.name || '', album: '52songs studio' }); } ms.playbackState = pl.playing ? 'playing' : 'paused';
    const k = 60 / p.bpm, dur = app.length * k; try { ms.setPositionState?.({ duration: dur, position: Math.min(Math.max(pl.position * k, 0), dur), playbackRate: 1 }); } catch { /* not a length yet */ }
  };
  pl.on(w => {
    if (!/^(play|stop|seek)$/.test(w)) return; if (coarse.matches && !singing()) { if (w === 'play') { quiet ||= Object.assign(new Audio(silence()), { loop: true }); quiet.play().catch(() => {}); } else if (w === 'stop') quiet?.pause(); } else if (singing()) quiet?.pause(); if (app.project && (w !== 'seek' || shown)) tell();
  }); setInterval(() => { if (pl.playing) tell(); }, 1000);
}
