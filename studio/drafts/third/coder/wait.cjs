// what the person sees while Claude works, second by second, and what they can do meanwhile
const { own } = require('./own.cjs'); const F = require('./scenes/festB.js').steps[0].calls;
(async () => {
  const l = await own(), { page } = l; await page.evaluate(() => studio.select([])); await page.click('#rail [data-v=chat]');
  await page.evaluate(calls => { window.script = [{ calls: calls.slice(0, 3), answer: 'The hooks now have wide synth stabs, a riser before them and one beat of silence before the drop.\nNext: More bass | Only the last hook', wait: 9000, slow: 40 }]; }, F);
  await page.fill('.chat textarea', 'make the hook hit like a festival'); await page.press('.chat textarea', 'Enter'); const t0 = Date.now(), seen = []; let last = '';
  const look = async () => { const s = await page.evaluate(() => [...document.querySelectorAll('.chat .msg.claude')][0]?.innerText.replace(/\s+/g, ' ') || ''); if (s !== last) { seen.push(`${((Date.now() - t0) / 1000).toFixed(1)} s: ${s.slice(0, 200)}`); last = s; } };
  const until = async s => { while (Date.now() - t0 < s * 1000) { await look(); await page.waitForTimeout(100); } };
  await until(3); await l.shot('wait-1.png');
  // a second wish while the first is worked on
  await page.fill('.chat textarea', 'and write a calmer bass for verse 1'); await page.press('.chat textarea', 'Enter'); await page.waitForTimeout(300); console.log('second wish ->', await page.evaluate(() => document.querySelector('.chat .heard')?.innerText), '| field still holds:', await page.inputValue('.chat textarea'), '| asked so far', await page.evaluate(() => asked.length)); await l.shot('wait-2.png');
  await until(6); await page.keyboard.press('Control+K'); await page.waitForTimeout(300); await page.keyboard.type('give me a different drum fill here'); await page.keyboard.press('Enter'); await page.waitForTimeout(300); console.log('at the spot ->', await page.evaluate(() => document.querySelector('.spot')?.innerText.replace(/\s+/g, ' '))); await l.shot('wait-3.png'); await page.keyboard.press('Escape');
  // a simple wish goes on working?
  await page.fill('.chat textarea', 'bass louder'); await page.press('.chat textarea', 'Enter'); await page.waitForTimeout(300); console.log('simple wish meanwhile ->', await page.evaluate(() => [...document.querySelectorAll('.chat .msg')].slice(-2).map(x => x.innerText.replace(/\s+/g, ' ')))); await l.shot('wait-4.png');
  while (await page.evaluate(() => Boolean(studio.chat.busy)) && Date.now() - t0 < 100000) { await look(); await page.waitForTimeout(100); } await look();
  console.log(seen.join('\n')); console.log('done after', ((Date.now() - t0) / 1000).toFixed(1)); await l.shot('wait-5.png'); console.log((await l.chat()).slice(-900)); console.log('errors', l.errors); await l.close();
})().catch(e => { console.error(e); process.exit(1); });
