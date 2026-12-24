// forty things somebody who knows FL Studio types in the first weeks: done by the page at once, or a question to Claude?
const { own } = require('./own.cjs');
const L = ['kick louder in hook 2', 'mute the hats in verse 1', 'turn the clap up in the hook', 'pan the hats left', 'more reverb on the clap', 'export the stems', 'kick louder'];
(async () => {
  const l = await own(), { page } = l; const out = []; await page.evaluate(() => studio.select([]));
  for (const w of L) { await page.evaluate(() => { studio.player.pause?.(); }); const before = await page.evaluate(() => { window.w0 = studio.project; return studio.state.tool; }); const r = await l.wish(w, { calls: [], answer: 'x' }); const s = await page.evaluate(() => { const m = [...document.querySelectorAll('.chat .msg.claude')].at(-1); return { said: m?.querySelector('.text')?.innerText, changed: studio.project !== window.w0, tool: studio.state.tool }; }); out.push([w, r ? 'Claude' : 'page', r ? '' : s.said, s.changed]); if (s.changed) await page.evaluate(() => { while (studio.project !== window.w0 && studio.model.canUndo) studio.undo(); }); await page.keyboard.press('Escape'); }
  for (const o of out) console.log(o[0].padEnd(40), o[1].padEnd(7), o[2], o[3] ? '(changed)' : ''); console.log('asked Claude', out.filter(o => o[1] === 'Claude').length, 'of', out.length); console.log('errors', l.errors); await l.close();
})().catch(e => { console.error(e); process.exit(1); });
