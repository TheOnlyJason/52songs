// Week 1: "Eight a.m." is tried on another instrument, the line is written anew there, then the block goes back to the Lead vocal
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs');
(async () => {
  const t = await open({ width: 1366, height: 900, claude: true, path: 'index.html#week-01' }), { page } = t;
  const item = n => page.locator('[role^=menuitem]').filter({ has: page.getByText(n, { exact: true }) }), playWith = async n => { await page.evaluate(() => studio.shell.go('notes')); await page.click('#block-more'); await item('Play with another instrument').click(); await page.waitForTimeout(150); await item(n).click(); await page.waitForTimeout(250); };
  const text = id => page.evaluate(async id => { const S = await import('/score.js'), l = S.linesOf(studio.project, 0, Infinity).find(l => l.c.id === id); return l ? `${l.text} (played by ${studio.index.tracks.get(l.q.track).name})` : 'no words'; }, id);
  try {
    await page.waitForFunction(() => window.studio?.booted && studio.state.week === '01' && studio.words, null, { timeout: 30000 }); await page.waitForTimeout(500);
    const id = await page.evaluate(() => { const l = studio.words.lines().find(l => studio.project.sections.some(s => s.name === 'Verse 2' && l.from >= s.t)); studio.select([l.c.id], l.c.id); return l.c.id; }); console.log('at first     ', await text(id));
    await playWith('Harmony'); console.log('other instrument', await text(id));
    await page.evaluate(id => { studio.words.show({}); const s = studio.words.sheet; s.write(s.all.find(l => l.c.id === id)); }, id); await page.waitForTimeout(300); const n = await page.evaluate(() => studio.words.sheet.line.syl.length); const line = 'Rain on the roof and nobody is home now'.split(' '); console.log('notes in the line', n); await page.keyboard.press('Control+a'); await page.keyboard.type(line.join(' ')); await page.waitForTimeout(100); console.log('  the panel says:', await page.evaluate(() => document.querySelector('.words .said').textContent)); await page.keyboard.press('Enter'); await page.waitForTimeout(200); await page.keyboard.press('Escape'); await page.waitForTimeout(200); console.log('after writing', await text(id));
    await page.evaluate(id => studio.select([id], id), id); await playWith('Lead vocal'); console.log('back again   ', await text(id)); console.log('message', await page.evaluate(() => document.querySelector('#say').textContent)); console.log('found anywhere?', await page.evaluate(() => JSON.stringify(studio.project).includes('"roof')));
  } catch (e) { console.log('STOPPED', e.message.slice(0, 700)); await page.screenshot({ path: 'b_err.png' }); }
  console.log('errors', t.errors.slice(0, 3)); await t.close();
})();
