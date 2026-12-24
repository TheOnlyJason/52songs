// opens the page as a newcomer, picks a style, builds the song with one Tab and keeps it: the song of one's own for all trials
const { lab, tokens, OUT } = require('./lab.cjs');
async function own({ style = 'Trap', build = true, keep = true, ...o } = {}) {
  const l = await lab({ fresh: true, ...o }), { page } = l; await page.click(`button:has-text("${style}")`); await page.waitForTimeout(1500);
  if (build) { await page.waitForFunction(() => /Make it a song/.test(document.querySelector('#next')?.innerText || ''), null, { timeout: 15000 }); await page.waitForTimeout(700); await page.keyboard.press('Tab'); await page.waitForFunction(() => studio.brain.facts.sections.length > 3, null, { timeout: 15000 }); if (keep) { await page.waitForTimeout(500); await page.click('#take .takes-keep'); await page.waitForTimeout(300); } }
  await page.keyboard.press('Space'); await page.waitForTimeout(300); if (await page.evaluate(() => studio.player.playing)) await page.keyboard.press('Space'); await page.evaluate(() => { const n = document.querySelector('.next-shut'); }); return l;
}
module.exports = { own, lab, tokens, OUT };
