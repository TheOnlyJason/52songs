const { lab, tokens } = require('./lab.cjs');
(async () => {
  const l = await lab({ fresh: true }), { page } = l;
  const cards = await page.$$eval('button', bs => bs.filter(b => b.offsetParent).map(b => b.innerText.trim().replace(/\s+/g, ' ')).filter(Boolean)); console.log('buttons', cards.join(' | '));
  await page.click('button:has-text("Trap")'); await page.waitForTimeout(2500); await l.shot('own-1.png');
  const info = () => page.evaluate(() => { const p = studio.project, f = studio.brain.facts; return { title: p.title, bpm: p.bpm, key: p.key, bars: f.bars, sections: f.sections.map(s => `${s.name} ${s.bars.join('-')}`), tracks: f.tracks.map(t => `${t.name} (${t.part}) ${JSON.stringify(t.plays)}`), playing: studio.player.playing, next: document.querySelector('.next, #next, [class*=next]')?.innerText }; });
  console.log(JSON.stringify(await info(), null, 1));
  for (let i = 0; i < 8; i++) { await page.waitForTimeout(2200); const line = await page.evaluate(() => [...document.querySelectorAll('*')].filter(e => e.offsetParent && /next/i.test(e.className?.toString?.() || e.id)).map(e => `${e.tagName}.${e.className}#${e.id}: ${e.innerText?.replace(/\s+/g, ' ').slice(0, 160)}`).slice(0, 4)); console.log(i, line); await page.keyboard.press('Tab'); await page.waitForTimeout(1500); const s = await info(); console.log('   after Tab', JSON.stringify({ bars: s.bars, sections: s.sections, tracks: s.tracks.length })); await l.shot(`own-next-${i}.png`); }
  l.write('own-info.json', await info()); await page.evaluate(() => studio.player.stop?.());
  console.log('errors', l.errors); await l.close();
})().catch(e => { console.error(e); process.exit(1); });
