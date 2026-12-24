// FL's Alt+S (strum), Alt+L, Alt+M, Alt+Q, Alt+N, Alt+P, Alt+/ in the notes; T pressed as in FL
const { run, at, withClaude } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.waitForTimeout(500);
  const st = () => page.evaluate(() => ({ clips: studio.project.clips.length, notes: studio.project.patterns.reduce((a, q) => a + q.notes.length, 0), bpm: studio.project.bpm, mute: studio.project.clips.filter(c => c.mute).length, loop: studio.state.looping, draw: studio.state.draw, tool: studio.state.tool, dlg: document.querySelector('dialog[open]')?.innerText.slice(0, 40) || '', say: document.querySelector('#say').textContent, undo: studio.model.canUndo }));
  for (const k of ['Alt+s', 'Alt+m', 'Alt+l', 'Alt+q', 'Alt+n', 'Alt+p', 'Alt+h', 'Alt+g', 'Alt+r', 'Alt+b', 'Alt+f']) {
    await page.evaluate(() => { const c = studio.index.lanes.get('lead')[0]; studio.shell.go('notes'); studio.select([c.id], c.id); studio.player.seek(5); }); await page.waitForTimeout(250); const a = await st(); await page.keyboard.press(k); await page.waitForTimeout(250); const b = await st(); const d = Object.keys(a).filter(x => JSON.stringify(a[x]) !== JSON.stringify(b[x])).map(x => `${x}: ${a[x]} -> ${b[x]}`); console.log(k, d.join('; ') || 'nothing'); await page.keyboard.press('Escape'); await page.waitForTimeout(100); await page.keyboard.press('Escape'); if (d.some(x => /clips|notes|mute/.test(x))) await page.keyboard.press('Control+z'); await page.waitForTimeout(100);
  }
  const a = await st(); for (let i = 0; i < 5; i++) { await page.keyboard.press('t'); await page.waitForTimeout(700); } await page.waitForTimeout(2500); console.log('T five times', a.bpm, '->', (await st()).bpm, (await st()).say);
});
