// Find anything: the panel Play while the song stands still and while it plays; and the entries that come from Words
const { start, limit } = require('./lib.cjs'); limit(120);
(async () => {
  const s = await start('big'); const { page, ev, shot, wait } = s;
  const look = async words => { await ev(() => document.activeElement?.blur()); await page.keyboard.press('f'); await page.waitForSelector('#find-box[open]'); await page.keyboard.type(words); await wait(400); const l = await ev(() => [...document.querySelectorAll('#find-list [role=option]')].slice(0, 9).map(b => b.innerText.replace(/\s*\n\s*/g, ' / '))); await shot(`findplay-${words.replace(/\W/g, '')}-${await ev(() => studio.player.playing)}`); await page.keyboard.press('Escape'); await wait(200); return l; };
  for (const w of ['play', 'piano', 'keyboard', 'keys']) console.log(`stopped, "${w}":`, await look(w));
  await page.keyboard.press(' '); await page.waitForFunction(() => studio.player.playing, null, { timeout: 20000 }); for (const w of ['play', 'piano']) console.log(`playing, "${w}":`, await look(w)); await page.keyboard.press(' '); await wait(300);
  console.log('"words":', await look('words')); console.log('"lyrics":', await look('lyrics')); console.log(s.errors); await s.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
