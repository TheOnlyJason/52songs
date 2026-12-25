// node studio/test/tools/doctor-renew.cjs   "Give this song the new sound": offered for an old song, heard before it is kept, gone afterwards
const { open } = require('../page.cjs'); let bad = 0; const ok = (is, text) => { if (!is) bad++; if (!is || process.env.ALL) console.log(`${is ? 'ok  ' : 'FAIL'} ${text}`); };
(async () => {
  for (const width of [1366, 360]) {
    const t = await open({ width, height: 800, claude: true }), { page } = t, room = () => page.evaluate(() => Boolean(studio.project.mix?.room)), b = page.locator('[data-k=renew]'); page.setDefaultTimeout(20000);
    await page.waitForFunction(() => window.studio?.booted && studio.doctor); await t.page.evaluate(() => { studio.doctor.wide = true; }); await page.evaluate(() => studio.shell.show('doctor')); await b.waitFor(); ok(!await room(), `${width}: week 1 is as it was`);
    await b.click(); await page.waitForFunction(() => studio.takes.open?.tool === 'doctor'); ok(await room(), `${width}: heard at once`); ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}: nothing sticks out`);
    await page.getByRole('button', { name: 'Undo this change' }).first().click(); await page.waitForFunction(() => !studio.takes.open); ok(!await room(), `${width}: taken back`);
    await page.evaluate(() => { studio.shell.hide(); studio.shell.show('doctor'); }); await b.click(); await page.waitForFunction(() => studio.takes.open); await page.getByRole('button', { name: 'Keep the change' }).first().click(); await page.waitForFunction(() => !studio.takes.open); await page.evaluate(() => studio.shell.show('doctor')); await page.waitForTimeout(600); ok(await room() && !await b.count(), `${width}: kept, and not offered again`); await t.close();
  }
  console.log(bad ? `${bad} wrong` : 'all right'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(`FAIL ${e.message.slice(0, 400)}`); process.exit(1); });
