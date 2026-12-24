// node make.cjs STYLE [turn] [shots]   a new song the way a person makes one: New song, style, Next until it says it is ready, then "Finish the sound"
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs'), fs = require('fs');
const R = '/tmp/claude-0/s/704629355729/scratchpad/third/record', [, , style, turn = '0', shots] = process.argv;
(async () => {
  const t0 = Date.now(), t = await open({ width: 1366, height: 768, claude: true }), { page } = t; page.setDefaultTimeout(20000);
  await page.waitForFunction(() => window.studio?.booted && studio.ghost?.next && studio.takes && studio.doctor && studio.songs, null, { timeout: 40000 }); await page.evaluate(() => studio.tools); await page.waitForTimeout(500);
  const shot = async n => { if (shots) await page.screenshot({ path: `${R}/shots/${style}-${n}.png` }); };
  await page.evaluate(k => { const r = Math.random; Math.random = () => { Math.random = r; return (k + 0.01) / 6; }; }, +turn);
  if (await page.locator('#new-song').isVisible().catch(() => false)) await page.click('#new-song'); else { await page.click('#pick'); await page.locator('[role^=menuitem]', { hasText: /^New song$/ }).first().click(); }
  await page.click(`.styles [data-v=${style}]`); await page.waitForTimeout(1200); await shot('1-dialog'); await page.getByRole('button', { name: 'Make the song' }).click(); await page.waitForFunction(() => /^o/.test(studio.state.week)); await page.waitForTimeout(1500);
  if (await page.evaluate(() => studio.player.playing)) await page.click('#play'); await page.waitForTimeout(400); await shot('2-loop');
  const loop = await page.evaluate(() => JSON.stringify(studio.project)); fs.writeFileSync(`${R}/proj/${style}${turn}-loop.json`, loop);
  const log = []; await page.evaluate(() => studio.views.song.scroll?.focus?.()); 
  for (let i = 0; i < 40; i++) {
    await page.waitForFunction(() => { const n = studio.ghost.next; return n.step && !n.step.wait && !n.box.hidden || !n.step && !studio.ghost.idea && n.box.hidden; }, null, { timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(700); const s = await page.evaluate(() => { const n = studio.ghost.next; return { id: n.step?.id, wait: n.step?.wait, text: n.box.hidden ? null : n.words.textContent, ghost: Boolean(studio.ghost.idea) }; });
    if (s.wait) { i--; continue; } if (!s.id) { log.push(`(${JSON.stringify(s)})`); break; } if (s.id === 'play') { log.push(s.text); break; }
    log.push(`${s.id}: ${s.text}`); if (shots) await shot(`3-next${String(i).padStart(2, '0')}`); await page.click('#next .main'); await page.waitForTimeout(500);
  }
  await page.waitForTimeout(800); await shot('4-ready'); const ready = await page.evaluate(() => { if (studio.takes.open) studio.takes.keep(); return JSON.stringify(studio.project); }); fs.writeFileSync(`${R}/proj/${style}${turn}-ready.json`, ready);
  await page.click('#rail [data-v=doctor]'); await page.waitForSelector('.doctor [data-k=final]'); await page.evaluate(() => document.querySelector('.doctor [data-k=final]').scrollIntoView({ block: 'center' })); await page.click('.doctor [data-k=final]'); await page.waitForFunction(() => studio.doctor.state !== 'final', null, { timeout: 180000 }); await page.waitForTimeout(700); await shot('5-finished');
  if (await page.evaluate(() => studio.player.playing)) await page.click('#play'); const done = await page.evaluate(() => { if (studio.takes.open) studio.takes.keep(); return JSON.stringify(studio.project); }); fs.writeFileSync(`${R}/proj/${style}${turn}-done.json`, done);
  const p = JSON.parse(done); fs.writeFileSync(`${R}/proj/${style}${turn}-log.json`, JSON.stringify({ style, turn, log, secs: (Date.now() - t0) / 1000, sections: p.sections.map(s => [s.name, s.t / p.bar, s.len / p.bar, Boolean(s.hook)]), finish: p.brain?.finish, errors: t.errors }, null, 1));
  console.log(style, turn, `${((Date.now() - t0) / 1000).toFixed(0)} s`, `${p.sections.length} sections, ${p.length / p.bar} bars, ${(p.length * 60 / p.bpm).toFixed(0)} s`, '\n  ' + log.join('\n  '), '\n  finish', JSON.stringify(p.brain?.finish?.was), '->', JSON.stringify(p.brain?.finish?.now), JSON.stringify(p.brain?.finish?.did), 'errors', t.errors.slice(0, 3)); await t.close();
})().catch(e => { console.log(`BROKE ${style} ${e.stack}`); process.exit(1); });
