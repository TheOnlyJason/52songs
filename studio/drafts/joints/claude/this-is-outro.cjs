// Find anything (F) makes the last section "this". Only real presses.
const { start, shot } = require('./lib.cjs');
(async () => {
  let t = await start(), { page } = t; await t.play(async (tools, turns) => { window.sent = turns.at(-1).content; return 'CLAUDE'; });
  const chip = () => page.evaluate(() => document.querySelector('.chat .this span')?.textContent), last = () => page.evaluate(() => { const m = studio.chat.log.at(-1); return m ? m.text : ''; }), songs = () => page.evaluate(() => studio.project.sections.map(s => s.name).join(' | '));
  const chat = async on => { if (await page.evaluate(on => (studio.state.tool === 'chat') !== on, on)) await page.click('#rail [data-v=chat]'); await page.waitForTimeout(900); };
  await page.keyboard.press('Home'); await chat(true); console.log('1. Claude is open, nothing selected. Above the field stands:', await chip()); await chat(false);
  await page.keyboard.press('f'); await page.waitForSelector('#find-box[open]'); await page.keyboard.type('mixer'); await page.waitForTimeout(150); await page.keyboard.press('Enter'); await page.waitForTimeout(400); console.log('2. F, "mixer", Enter. The panel below is now:', await page.evaluate(() => studio.state.desk));
  await chat(true); console.log('3. Claude again. Above the field stands:', await chip()); await shot(page, 'this-is-outro');
  console.log('   sections:', await songs());
  await page.fill('.chat textarea', 'this is too loud'); await page.keyboard.press('Enter'); await page.waitForTimeout(500); console.log('4. "this is too loud" ->', await last());
  await page.fill('.chat textarea', 'delete this'); await page.keyboard.press('Enter'); await page.waitForTimeout(500); console.log('5. "delete this" ->', await last()); console.log('   sections:', await songs());
  await t.close(); t = await start(); ({ page } = t); await t.play(async (tools, turns) => { window.sent = turns.at(-1).content; return 'CLAUDE'; });
  await page.keyboard.press('f'); await page.waitForSelector('#find-box[open]'); await page.keyboard.press('Escape'); await page.waitForTimeout(200); await page.keyboard.press('Control+k'); await page.waitForTimeout(300); console.log('6. another page: F, Esc, then Ctrl K. The field says:', await page.evaluate(() => document.querySelector('.spot-what')?.textContent), '| buttons:', await page.evaluate(() => [...document.querySelectorAll('.spot-quick button')].map(b => b.textContent).join(', '))); await shot(page, 'this-is-outro-2');
  await page.keyboard.type('make this less busy'); await page.keyboard.press('Enter'); await page.waitForTimeout(900); console.log('7. a wish for Claude: "make this less busy". Claude reads:', await page.evaluate(() => (window.sent || '').match(/SELECTED: .*/)?.[0]));
  console.log('errors', t.errors); await t.close();
})().catch(e => { console.error(e); process.exit(1); });
