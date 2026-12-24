const { begin } = require('./kit.cjs');
(async () => {
  const t = await begin({ fresh: true }), { page } = t;
  await t.shot('a1-start');
  await page.click('#new-song'); await page.waitForTimeout(500); await t.shot('a1-newsong');
  await page.click('.styles [data-v=empty]'); await page.waitForTimeout(300); await t.shot('a1-newsong-empty');
  await page.getByRole('button', { name: 'Make the song' }).click(); await page.waitForFunction(() => /^o/.test(studio.state.week)); await page.waitForTimeout(800);
  await t.shot('a1-empty');
  console.log(JSON.stringify(await page.evaluate(() => ({ tracks: studio.project.tracks.map(k => [k.id, k.name, k.role, k.kind, k.rows]), len: studio.project.length, pats: studio.project.patterns.length, clips: studio.project.clips.length, sec: studio.project.sections }))));
  console.log('errors', t.errors); await t.close();
})();
