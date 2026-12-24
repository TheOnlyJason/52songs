// The panel Play is open beside the page Words: who gets the letters? And the order in which the parts take keys
const { start, limit } = require('./lib.cjs'); limit(170);
(async () => {
  for (let round = 0; round < 3; round++) {
    const s = await start('big'); const { page, ev, shot, wait } = s;
    if (!round) console.log('who is asked for a key, in this order:\n  ', (await ev(() => studio.keys.map(f => String(f).replace(/\s+/g, ' ').slice(0, 110)))).join('\n   '));
    await s.block('Lead vocal', 1); await page.click('#rail [data-v=play]'); await wait(2200); await page.click('#desks [data-v=words]'); await wait(500);
    const box = await page.locator('.words .page').boundingBox(); await page.mouse.click(box.x + box.width - 40, box.y + 20); await wait(200);
    const first = await ev(() => ({ panel: studio.state.panel, tool: studio.state.tool })); await page.keyboard.down('h'); await wait(120); const notes = await ev(() => [...studio.record.hands.down.values()].map(d => d.n)); await page.keyboard.up('h'); await wait(150);
    console.log(`round ${round}`, first, 'H pressed on Words: piano plays', notes, '| line being written', await ev(() => studio.words.sheet.editing), '| field', await ev(() => studio.words.sheet.field?.value), '| says', await ev(() => say_()));
    // the same with an empty line in sight: a song without words
    if (round === 0) { await shot('wordsplay'); }
    console.log(s.errors); await s.close();
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
