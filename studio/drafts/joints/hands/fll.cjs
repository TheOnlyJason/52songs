// FL keys on: L switches between the open loop and the whole song; what does the page say?
const { start, limit } = require('./lib.cjs'); limit(100);
(async () => {
  const s = await start('big'); const { page, ev, shot, wait } = s; await page.click('#help'); await page.click('#all-keys'); await page.click('#dialog .body button'); await page.keyboard.press('Escape'); await wait(200); await s.block('Bass', 1);
  for (let i = 0; i < 4; i++) { await page.keyboard.press('l'); await wait(300); console.log(`L: the switch Song/Loop stands on "${await ev(() => document.querySelector('#mode [aria-checked=true]').textContent)}", the message says ${JSON.stringify(await ev(() => say_()))}${await ev(() => document.querySelector('#state').hidden ? '' : `, the line below the bar says "${document.querySelector('#state').textContent}"`)}`); if (!i) await shot('fll'); }
  console.log(s.errors); await s.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
