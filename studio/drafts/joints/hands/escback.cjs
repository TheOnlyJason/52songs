// Help says: "Enter, Esc: from a block to its notes, and back". In a finished song and in one of one's own
const { start, limit } = require('./lib.cjs'); limit(150);
(async () => {
  for (const own of [false, true]) {
    const s = await start('big'); const { page, ev, shot, wait } = s; if (own) { await page.click('#new-song'); await wait(700); await page.locator('#dialog button', { hasText: /^Pop/ }).first().click(); await wait(300); await page.locator('#dialog button.main').last().click(); await wait(3000); await ev(() => studio.player.pause()); await page.click('#desks [data-v=notes]'); await wait(300); }
    await s.block('Bass', 0); await page.keyboard.press('Enter'); await wait(500); const st = () => ev(() => ({ keyboard: studio.state.panel, next: document.querySelector('#next').hidden ? null : document.querySelector('.next-text').textContent, learned: localStorage.getItem('52songs-studio/next/learned') })); console.log(own ? 'own song' : 'week 1', 'after Enter', JSON.stringify(await st())); for (let i = 1; i <= 5; i++) { await page.keyboard.press('Escape'); await wait(800); const r = await st(); console.log(`  Esc ${i}:`, JSON.stringify(r)); if (r.keyboard === 'song') break; } await shot(`escback-${own}`); console.log(s.errors.slice(0, 2)); await s.close();
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
