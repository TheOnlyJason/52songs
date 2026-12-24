// every key with every modifier on every panel, FL keys off and on: what changes in the song, what moves in the page
const { start, limit } = require('./lib.cjs'), fs = require('fs'); limit(560);
const MODE = process.argv[2] || 'own', WHERE = (process.argv[3] || 'song,notes,drums,words,line,rack,mixer').split(',');
const KEYS = [...'abcdefghijklmnopqrstuvwxyz', '0', '1', '2', '3', '9', ' ', 'Enter', 'Escape', 'Delete', 'Backspace', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown', '[', ']', ',', '.', '/', '-', '=', "'", ';', 'F2', 'F6', 'F7', 'F8', 'F9', 'F10', 'Insert'];
const MODS = ['', 'Shift+', 'Alt+', 'Control+', 'Control+Shift+', 'Control+Alt+', 'Alt+Shift+'];
(async () => {
  const s = await start('big'); const { page, ev } = s; const out = [];
  await ev(m => { try { localStorage.setItem('52songs-studio/hands', m); } catch {} studio.flKeys.fl = m === 'fl'; studio.flKeys.done = true;
    window.reset = where => { studio.unmenu(); const d = document.querySelector('#dialog'); if (d.open) d.close(); document.querySelector('#find-box')?.open && document.querySelector('#find-box').close(); for (const x of document.querySelectorAll('dialog.stage[open]')) x.close(); if (document.querySelector('.spot')) document.querySelector('.spot').remove(); if (studio.player.playing) studio.player.pause(); studio.takes?.open && studio.takes.takeBack(); while (studio.model.canUndo) studio.model.undo(); studio.ghost.next.on = false; studio.ghost.next.now();
      const c = studio.index.lanes.get(where === 'drums' ? 'drums' : 'pad')[1]; studio.select([c.id], c.id); studio.set({ mode: 'song', looping: false, loop: null, notes: new Set(), draw: false, slide: false, many: false, times: [], tool: null, follow: true, lock: false }); studio.player.seek(c.t + 2);
      const desk = { song: 'notes', notes: 'notes', drums: 'notes', words: 'words', line: 'words', rack: 'rack', mixer: 'mixer' }[where]; studio.shell.go(desk); if (where === 'song') studio.set({ panel: 'song' }); document.activeElement?.blur(); document.querySelector('#say').textContent = ''; document.querySelector('#say').classList.remove('on');
      if (where === 'notes' || where === 'drums') { const n = studio.index.pats.get(studio.state.pattern).notes[0]; studio.set({ notes: new Set([n.i]) }); }
      if (where === 'words') { studio.words.sheet.leave(); studio.words.sheet.draw(); }
      if (where === 'line') { const sh = studio.words.sheet; sh.leave(); const l = sh.all[3]; sh.cur = `${l.track}@${Math.round(l.from * 100)}`; sh.editing = false; sh.draw(); sh.field.focus({ preventScroll: true }); }
      if (where === 'rack') { const r = studio.views.rack; r.choose({ track: 'drums', row: 0 }); }
    };
    window.state = () => { const s = studio.state; return { panel: s.panel, desk: s.desk, tool: s.tool, mode: s.mode, looping: s.looping, draw: s.draw, slide: s.slide, sel: [...s.sel].join(), notes: [...s.notes].join(), clip: s.clip, playing: studio.player.playing || studio.player.status === 'loading', menu: !document.querySelector('#menu').hidden, dialog: Boolean(document.querySelector('dialog[open]')), side: s.side, rest: +studio.player.rest.toFixed(2), focus: (e => e ? `${e.tagName}.${e.className}`.slice(0, 40) : '')(document.activeElement) }; };
    window.addEventListener('keydown', e => { window.lastKey = e; }, true);
  }, MODE);
  for (const where of WHERE) {
    for (const mod of MODS) for (const k of KEYS) {
      if (mod.startsWith('Control') && /^[wnt]$/.test(k)) continue;
      await ev(w => reset(w), where); const was = await ev(() => ({ s: state(), p: look(), mix: JSON.stringify(studio.project.tracks.map(t => [t.id, t.vol, t.mute, t.solo, t.pan])) }));
      await page.keyboard.press(mod + (k === ' ' ? 'Space' : k)); await page.waitForTimeout(12);
      const now = await ev(() => ({ s: state(), p: look(), mix: JSON.stringify(studio.project.tracks.map(t => [t.id, t.vol, t.mute, t.solo, t.pan])), label: studio.model.last?.label, say: say_(), stopped: window.lastKey?.defaultPrevented }));
      const moved = Object.keys(now.s).filter(x => now.s[x] !== was.s[x]).map(x => `${x}: ${String(was.s[x]).slice(0, 18)} > ${String(now.s[x]).slice(0, 24)}`);
      out.push({ mode: MODE, where, key: mod + (k === ' ' ? 'Space' : k), song: now.p !== was.p, mix: now.mix !== was.mix, label: now.p !== was.p || now.mix !== was.mix ? now.label : undefined, moved, say: now.say, stopped: now.stopped });
    }
    console.log(where, out.filter(o => o.where === where && (o.song || o.mix)).length, 'change the song');
  }
  fs.writeFileSync(`${__dirname}/matrix-${MODE}.json`, JSON.stringify(out)); console.log(s.errors.slice(0, 5)); await s.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
