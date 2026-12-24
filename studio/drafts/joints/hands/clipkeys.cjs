// Clip: Space, Escape, arrows, digits, Home, L with the clip playing; the bar numbers under the bracket; a menu above it
const { start, limit } = require('./lib.cjs'); limit(170);
(async () => {
  const s = await start('big'); const { page, ev, shot, wait } = s;
  await s.block('Bass', 1); await page.click('#rail [data-v=clip]'); await wait(3500);
  const now = () => ev(() => ({ clip: Boolean(studio.elsewhere), playing: studio.player.playing, project: studio.player.project === studio.project ? 'song' : 'clip', pos: +studio.player.position.toFixed(1), rest: +studio.player.rest.toFixed(1), spot: studio.spot === null ? null : +studio.spot.toFixed(1), looping: studio.state.looping, bar: document.querySelector('#pos').textContent, tool: studio.state.tool, kind: studio.clip.panel?.kind }));
  console.log('opened', await now()); await page.keyboard.press(' '); await wait(400); console.log('Space', await now()); await page.keyboard.press(' '); await wait(600); console.log('Space again', await now());
  await page.keyboard.press('2'); await wait(500); console.log('2 (the focus is nowhere)', await now()); await page.keyboard.press('Home'); await wait(500); console.log('Home', await now()); await page.click('.clip .clip-play'); await wait(800); console.log('Play in the panel', await now());
  await page.keyboard.press('PageDown'); await wait(500); console.log('Page Down', await now()); await page.click('.clip .clip-play'); await wait(600); await page.keyboard.press('l'); await wait(500); console.log('L', await now(), await ev(() => say_()));
  await page.click('.clip .clip-play'); await wait(800); const b = await ev(() => { const v = studio.views.song, r = v.stick.getBoundingClientRect(), sp = studio.clip.panel.span; return { x: r.left + (v.x(sp.from) + v.x(sp.to)) / 2, y: r.top + v.mini + v.parts + v.bars / 2, mid: (sp.from + sp.to) / 2 }; }); console.log('bracket', b, await now()); await page.mouse.click(b.x, b.y); await wait(700); console.log('a click on the bar numbers inside the bracket', await now());
  await page.mouse.click(b.x, b.y, { button: 'right' }); await wait(300); console.log('right click there: menu', await ev(() => document.querySelector('#menu').hidden ? null : [...document.querySelectorAll('#menu button')].map(x => x.textContent).slice(0, 5))); await page.keyboard.press('Escape');
  await page.click('.clip .clip-play'); await wait(500); await page.keyboard.press('Escape'); await wait(300); console.log('Escape', await now()); await page.click('#play'); await wait(500); console.log('the big Play button', await now()); await page.click('#stop'); await wait(400); console.log('Stop', await now());
  console.log(s.errors); await s.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
