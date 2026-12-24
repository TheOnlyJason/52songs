// Words: a line is chosen, "Hear it over and over" or Play is clicked, then Arrow down (to the next line), Backspace (to change the line). A vocal block was chosen in the timeline before
const { start, limit } = require('./lib.cjs'); limit(150);
(async () => {
  for (const what of ['Hear it over and over', 'the big Play button', 'nothing']) {
    const s = await start('big'); const { page, ev, shot, wait } = s; await s.block('Lead vocal', 1); await page.click('#desks [data-v=words]'); await wait(500); await page.locator('.words .ln .show', { hasText: 'Fireworks' }).first().click(); await wait(400);
    if (what === 'Hear it over and over') await page.locator('.words .ln.cur button', { hasText: 'Hear it over and over' }).click(); else if (what !== 'nothing') await page.click('#play'); await wait(500);
    const st = () => ev(() => { const id = 'vocal@139', c = studio.index.clips.get(id); return { lineChosen: document.querySelector('.words .ln.cur .show')?.innerText, block: c ? { bar: c.t / 4 + 1, pitch: c.tr || 0 } : 'gone', blocks: studio.project.clips.length, says: say_() }; }); console.log(`after a click on ${what}, keyboard on ${await ev(() => document.activeElement.className || document.activeElement.tagName)}\n   `, JSON.stringify(await st()));
    for (const k of ['ArrowDown', 'ArrowDown', 'Backspace']) { await page.keyboard.press(k); await wait(350); console.log(`    ${k.padEnd(10)}`, JSON.stringify(await st())); if (k === 'ArrowDown') await shot(`words4-${what[0]}`); } console.log('    steps:', JSON.stringify(await ev(() => studio.model.past.map(x => x.label))), s.errors); await s.close();
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
