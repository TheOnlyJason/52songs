// a new line for the hook is typed on Words (no Enter), then Export, "The hook as a video to post": which words does the clip show?
const { start, limit } = require('./lib.cjs'); limit(170);
(async () => {
  for (const way of ['menu', 'rail', 'enter']) {
    const s = await start('big'); const { page, ev, wait, shot } = s; await page.click('#desks [data-v=words]'); await wait(500);
    const i = await ev(() => studio.words.sheet.all.findIndex(l => l.track === 'vocal' && l.from > 430 && l.text)); const key = await ev(k => { const l = studio.words.sheet.all[k]; return `${l.track}@${Math.round(l.from * 100)}`; }, i), row = page.locator(`.words .ln[data-k="${key}"] .show`); await row.scrollIntoViewIfNeeded(); console.log(way, 'line:', await row.innerText()); await row.click(); await wait(250); await ev(() => studio.player.pause()); await page.keyboard.type('Zebra time again'); await wait(250);
    if (way === 'enter') await page.keyboard.press('Enter'); if (way === 'rail') await page.click('#rail [data-v=clip]'); else { await page.click('#export'); await wait(400); await page.locator('#menu button', { hasText: 'The hook as a video to post' }).click(); }
    await page.waitForFunction(() => studio.clip.panel?.clips?.size, null, { timeout: 20000 }); await wait(2500); await ev(() => studio.player.pause()); console.log('   the clip sings:', JSON.stringify(await ev(() => studio.clip.panel.clips.get('sing').scene.lines.slice(0, 3).map(l => l.text || l.words?.map(w => w.text || w).join(' ')))), '| on the page Words stands:', JSON.stringify(await ev(() => studio.words.sheet.editing ? studio.words.sheet.field.value : studio.words.sheet.all.find(l => l.from > 430 && l.track === 'vocal').text)), '| still being written:', await ev(() => studio.words.sheet.editing)); await shot(`typedclip-${way}`); console.log('  ', s.errors.slice(0, 2)); await s.close();
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
