// Words with Claude there: write a line with one syllable more; what does the line Next offer, and whose is Tab?
const { start, limit } = require('./lib.cjs'); limit(170);
const SAMPLE = () => { window.asked = 0; const sample = async () => { window.asked++; return { text: 'x', stop: 'end' }; }; sample.limits = async () => ({ maxPromptBytes: 262144, tools: { maxCount: 16 } }); sample.json = async () => { window.asked++; return { endings: ['new shoes on the floor', 'new shoes at the door', 'new shoes and no more'], lines: ['new shoes on the floor', 'new shoes at the door', 'new shoes and no more'] }; }; window.mockMore = { sample }; };
(async () => {
  const s = await start('big', { init: SAMPLE }); const { page, ev, shot, wait } = s;
  await page.click('#desks [data-v=words]'); await wait(500); const line = page.locator('.words .ln .show', { hasText: 'Brand new shoes' }).first(); await line.click(); await wait(200); await ev(() => studio.player.pause());
  await page.keyboard.type('Brand new shoes, the plan says Week One and Day One: Go and go!'); await wait(300); await shot('wordsnext-typing'); await page.keyboard.press('Enter'); await wait(1500);
  const next = () => ev(() => document.querySelector('#next').hidden ? null : document.querySelector('#next').innerText.replace(/\s+/g, ' ')); console.log('after Enter: Next says', JSON.stringify(await next()), '| song changed', await ev(() => studio.model.past.length)); await shot('wordsnext-sung');
  // the next line: type its beginning; Tab is written on two buttons?
  await page.keyboard.press('ArrowDown'); await wait(300); await ev(() => studio.player.pause()); await page.keyboard.type('Knew page one by'); await wait(600); await shot('wordsnext-two-tabs');
  const tabs = await ev(() => [...document.querySelectorAll('kbd')].filter(k => k.offsetWidth && /^Tab$/.test(k.textContent.trim())).map(k => (k.closest('button') || k.previousElementSibling)?.innerText.replace(/\s+/g, ' ') || k.parentNode.innerText.slice(0, 60))); console.log('Tab is written beside:', tabs, '| Next says', JSON.stringify(await next()));
  const was = await ev(() => ({ past: studio.model.past.length, asked })); await page.keyboard.press('Tab'); await wait(700); console.log('Tab pressed:', was, '->', await ev(() => ({ past: studio.model.past.length, asked, field: studio.words.sheet.field?.value })), 'said', await page.locator('.words .said').textContent().catch(() => '')); await shot('wordsnext-tab');
  // leave the field with a click beside, then Tab
  const box = await page.locator('.words .page').boundingBox(); await page.mouse.click(box.x + box.width - 60, box.y + 20); await wait(500); console.log('beside: Next says', JSON.stringify(await next()), await ev(() => ({ past: studio.model.past.length, focus: document.activeElement.className }))); await page.keyboard.press('Tab'); await wait(600); console.log('Tab: ', await ev(() => ({ past: studio.model.past.length, last: studio.model.past.at(-1)?.label, focus: document.activeElement.className || document.activeElement.id })), JSON.stringify(await next()));
  console.log(s.errors); await s.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
