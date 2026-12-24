// a phone: a tool lies over the panel; which tab is lit, and what do the tabs do?
const { start, limit } = require('./lib.cjs'); limit(120);
(async () => {
  for (const size of ['phone', 'side']) {
    const s = await start(size); const { page, ev, shot, wait } = s; const tap = async sel => { const b = await page.locator(sel).boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await wait(400); };
    const now = () => ev(() => ({ lit: [...document.querySelectorAll('#tabs button[aria-selected=true]')].map(b => b.textContent).join(), tool: studio.state.tool, seen: under_(innerWidth / 2, innerHeight * 0.6).slice(0, 60) }));
    await tap('#tabs [data-v=notes]'); console.log(size, 'Notes tapped', await now()); await tap('#rail [data-v=sounds]'); console.log(size, 'Sounds tapped', await now()); await tap('#tabs [data-v=notes]'); console.log(size, 'the lit tab Notes tapped', await now()); await shot(`tabs-${size}`);
    await tap('#tabs [data-v=words]'); console.log(size, 'Words tapped', await now()); await tap('#tabs [data-v=notes]'); await tap('#rail [data-v=clip]'); await wait(1500); await tap('#tabs [data-v=song]'); console.log(size, 'Clip, then Song tapped', await now()); await shot(`tabs-${size}-song`);
    console.log(s.errors); await s.close();
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
