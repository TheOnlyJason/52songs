// the band of the hook without the lead voice, rendered by the page, for the sung trial
const { begin, toWav } = require('../maker/kit.cjs'); const fs = require('fs');
(async () => {
  for (const week of process.argv.slice(2)) {
    const at = JSON.parse(fs.readFileSync(`${__dirname}/sung/at-${week}.json`)), t = await begin({ width: 1366, height: 768 }), { page } = t;
    if (week !== '01') { await page.click('#pick'); await page.waitForTimeout(500); const item = page.locator('[role^=menuitem]', { hasText: /Week 12|No Results/i }).first(); await item.click(); await page.waitForFunction(w => studio.state.week === w, week, { timeout: 20000 }); await page.waitForTimeout(800); }
    await toWav(page, `${__dirname}/sung/band-${week}.wav`, { from: at.sec[0], to: at.sec[0] + at.sec[1], tail: 1.5, make: `p => ({ ...p, tracks: p.tracks.map(k => k.role === 'vocal' ? { ...k, mute: true } : k) })` });
    console.log(week, 'band rendered', fs.statSync(`${__dirname}/sung/band-${week}.wav`).size, t.errors); await t.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
