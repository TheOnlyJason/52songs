// small everyday things: F keys, sound while clicking notes during playback, the kick behind the 808, letters for the 808
const { run, at, withClaude } = require('./kit.cjs');
run({ init: withClaude }, async (t, page) => {
  await t.newSong('trap'); await page.waitForTimeout(500);
  await page.evaluate(() => { window.taken = {}; addEventListener('keydown', e => { setTimeout(() => { taken[(e.ctrlKey ? 'Ctrl ' : '') + (e.altKey ? 'Alt ' : '') + (e.shiftKey ? 'Shift ' : '') + e.key] = e.defaultPrevented; }); }, true); });
  await page.evaluate(() => { const c = studio.index.lanes.get('lead')[0]; studio.shell.go('notes'); studio.select([c.id], c.id); }); await page.waitForTimeout(400);
  const before = await page.evaluate(() => JSON.stringify(studio.project.patterns)); for (const k of ['F5', 'F6', 'F7', 'F8', 'F9', 'F2', 'F3', 'F4', 'F10', 'F11', 'Control+b', 'Control+q', 'Control+l', 'Control+g', 'Alt+s', 'Alt+u', 'Alt+a', 'Alt+f', 'Alt+r', 'Alt+x', 'Alt+y', 'Alt+o', 'Control+m', 'Control+n', 'Control+s', 'Control+o', 'b', 'd', 't', 'c', 'e', 'z', 'y', 'x', 'w', 'Tab', 'Insert']) { if (k === 'Tab') continue; await page.keyboard.press(k); await page.waitForTimeout(60); if (await page.locator('dialog[open]').count()) { console.log(k, 'opened a dialog', await page.evaluate(() => document.querySelector('dialog[open]').innerText.slice(0, 60))); await page.keyboard.press('Escape'); await page.waitForTimeout(100); } }
  console.log(JSON.stringify(await page.evaluate(() => taken)), 'notes changed:', before !== await page.evaluate(() => JSON.stringify(studio.project.patterns)));
  // auditions during playback
  console.log('while it plays, a click on a note:', await page.evaluate(() => { let n = 0; const v = studio.player, was = v.audition; v.audition = (...a) => { n++; return was.apply(v, a); }; const r = studio.views.notes, o = r.open; r.hear(o.q.notes[0]); const playing = v.playing, k = n; v.audition = was; return { playing, auditions: k }; }));
  // 808 open: is there anything of the drums behind it?
  await page.evaluate(() => { const c = studio.index.lanes.get('bass')[0]; studio.select([c.id], c.id); }); await page.waitForTimeout(500); await t.shot('g1-808');
  await page.locator('#rail [data-v=play]').click(); await page.waitForTimeout(1500); await t.shot('g1-play'); console.log(await page.evaluate(() => { const h = studio.record.hands; return JSON.stringify({ octave: h.octave, low: h.low, from: h.from, id: h.id }); }));
});
