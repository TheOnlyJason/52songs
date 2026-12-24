// a song from a style, built to a whole song: does its hook have words, how long is it, what would a clip have to work with
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs'); const S = '/tmp/claude-0/s/704629355729/scratchpad/third/clip/shots/';
(async () => {
  const style = process.argv[2] || 'pop'; const t = await open({ width: 1366, height: 768, claude: true, fresh: true }), { page } = t; page.setDefaultTimeout(30000);
  await page.waitForSelector('#desk-start .tile'); await page.waitForFunction(() => window.studio?.booted && studio.shell.tools.size > 9 && studio.takes, null, { timeout: 30000 });
  await page.click(`#desk-start [data-style=${style}]`); await page.waitForFunction(() => /^o/.test(studio.state.week)); await page.waitForTimeout(1500); await page.screenshot({ path: S + `style-${style}.png` });
  const look = () => page.evaluate(() => { const p = studio.project; return { title: p.title, genre: p.genre, bpm: p.bpm, secs: +(p.length * 60 / p.bpm).toFixed(1), sections: p.sections.map(s => `${s.name} ${s.t / p.bar + 1}+${s.len / p.bar}${s.hook ? ' HOOK' : ''}`), tracks: p.tracks.map(k => `${k.name}/${k.role}/${k.color}`), words: p.patterns.filter(q => q.notes.some(n => n.w)).map(q => `${q.name}:${q.part || ''}:${q.notes.map(n => n.w || '-').join(' ')}`) }; });
  console.log(JSON.stringify(await look(), null, 1));
  await page.keyboard.press('Space'); await page.waitForTimeout(300);
  await page.click('#rail [data-v=arrange]'); await page.waitForSelector('.tool.arrange'); await page.waitForTimeout(600); await page.locator('.tool.arrange button', { hasText: /^Make the song/ }).first().click(); await page.waitForTimeout(1200); console.log(JSON.stringify(await look(), null, 1)); await page.screenshot({ path: S + `style-${style}-song.png` });
  console.log('errors', t.errors); await t.close();
})().catch(e => { console.error(e); process.exit(1); });
