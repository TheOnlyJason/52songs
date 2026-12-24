const { own } = require('./own.cjs');
(async () => {
  const l = await own(), { page } = l;
  const keys = await page.evaluate(() => ({ find: studio.find ? Object.keys(studio.find) : null, app: Object.keys(studio).slice(0, 80) })); console.log(JSON.stringify(keys));
  await page.click('button:has-text("Find anything")'); await page.waitForTimeout(400); await l.shot('find-empty.png');
  const qs = ['record my voice', 'sidechain', 'metronome', 'quantize', 'export mp3', 'tiktok', 'video', 'lyrics', 'reference song', 'autotune', 'loop this', 'half time', 'explain', 'help', 'undo history', 'shortcut', 'template', 'copy to another song', 'rules', 'always'];
  for (const q of qs) { await page.keyboard.press('Control+A'); await page.keyboard.type(q); await page.waitForTimeout(250); const r = await page.evaluate(() => [...document.querySelectorAll('[role=option]')].map(x => x.innerText.replace(/\s+/g, ' ')).slice(0, 5)); console.log(q.padEnd(22), '->', r.join(' | ')); }
  await l.close();
})().catch(e => { console.error(e); process.exit(1); });
