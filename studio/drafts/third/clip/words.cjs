// can a person write words onto the notes of the hook by hand? note menu, loop menu, double click, Find anything, plain wishes
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs'); const S = '/tmp/claude-0/s/704629355729/scratchpad/third/clip/shots/';
(async () => {
  const t = await open({ width: 1366, height: 768, claude: true, init: () => { window.asked = []; const sample = Object.assign(async (x) => { window.asked.push(JSON.stringify(x).slice(0, 300)); return { text: 'no' }; }, { limits: async () => ({}) }); window.mockMore = { sample }; } }), { page } = t; page.setDefaultTimeout(20000);
  await page.waitForFunction(() => window.studio?.booted && studio.shell.tools.size > 9 && studio.takes, null, { timeout: 30000 }); await page.waitForTimeout(600);
  const items = () => page.evaluate(() => [...document.querySelectorAll('#menu [role^=menuitem], #menu button')].map(b => b.textContent.trim()).filter((x, i, a) => a.indexOf(x) === i));
  const at = await page.evaluate(() => { const v = studio.views.notes, o = v.open, n = o.q.notes[1], r = v.over.getBoundingClientRect(); return { x: r.left + v.x(n.t) + 12, y: r.top + v.y(v.rowOf(o, n)) + v.rowH / 2, w: n.w }; }); console.log('note', at);
  await page.mouse.click(at.x, at.y, { button: 'right' }); await page.waitForTimeout(250); console.log('NOTE MENU', JSON.stringify(await items())); await page.screenshot({ path: S + 'note-menu.png' }); await page.keyboard.press('Escape');
  await page.mouse.dblclick(at.x, at.y); await page.waitForTimeout(400); console.log('after dblclick', await page.evaluate(() => ({ undo: studio.model.canUndo, active: document.activeElement?.tagName, notes: studio.views.notes.open.q.notes.length }))); if (await page.evaluate(() => studio.model.canUndo)) await page.keyboard.press('Control+z');
  // the block menu
  const b = await page.evaluate(() => { const v = studio.views.song, c = studio.index.clips.get(studio.state.clip), r = v.over.getBoundingClientRect(); return { x: r.left + v.x(c.t) + 14, y: r.top + v.y(v.rowOfClip ? v.rowOfClip(c.id) : 0) + 14 }; }); await page.mouse.click(b.x, b.y, { button: 'right' }); await page.waitForTimeout(250); console.log('BLOCK MENU', JSON.stringify(await items())); await page.keyboard.press('Escape');
  // the chat's own wishes
  const say = async words => { await page.evaluate(() => studio.shell.show('chat')); await page.waitForSelector('.tool.chat textarea'); await page.fill('.tool.chat textarea', words); await page.keyboard.press('Enter'); await page.waitForTimeout(900); console.log('SAID', words, '->', JSON.stringify((await page.evaluate(() => { const l = document.querySelector('.tool.chat [role=log]'); return l ? l.innerText.slice(-300) : document.querySelector('.tool.chat').innerText.slice(-300); }))), 'asked Claude', await page.evaluate(() => asked.length)); };
  await say('make a tiktok clip of the chorus'); await page.screenshot({ path: S + 'chat-tiktok.png' }); await say('make a 20 second video of the hook'); await say('export the chorus as mp3');
  console.log('errors', t.errors); await t.close();
})().catch(e => { console.error(e); process.exit(1); });
