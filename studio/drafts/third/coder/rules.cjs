// "always ..." said to Claude: does it hold in the next song? and can a rule be written by hand?
const { own } = require('./own.cjs');
(async () => {
  const l = await own(), { page } = l; await page.evaluate(() => studio.select([]));
  const r = await l.wish('i always want my 808s dark and no reverb on my drums, remember that for all my songs', { calls: [['remember', { text: '808s dark, no reverb on the drums' }]], answer: 'Written down for this song: dark 808s and dry drums. It holds for this song only, so say it again in the next one.\nNext: Make the 808 darker now' });
  console.log(r ? r.results.map(x => `${x.name}: ${x.result}`) : 'not asked'); console.log((await l.chat()).slice(-400)); await l.shot('rules-1.png');
  // the Brain panel: is there a field for it?
  await page.click('#rail [data-v=brain]'); await page.waitForTimeout(800); const text = await page.evaluate(() => document.querySelector('.tool.brain, .brain')?.innerText || ''); console.log('\nBRAIN PANEL\n' + text.slice(0, 3500)); await l.shot('rules-2.png');
  const fields = await page.evaluate(() => [...document.querySelectorAll('.brain input, .brain textarea')].map(f => [f.placeholder, f.getAttribute('aria-label'), f.type])); console.log('fields', JSON.stringify(fields));
  await l.close();
})().catch(e => { console.error(e); process.exit(1); });
