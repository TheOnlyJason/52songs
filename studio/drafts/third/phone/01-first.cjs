// the first visit: what stands there at which moment, how long, then the first tap on a style
const { phone, audit, small } = require('./lib.cjs');
(async () => {
  const t = await phone({ wait: false }), { page } = t, marks = [];
  for (const at of [150, 400, 800, 1500, 2500, 4000, 6000]) { const left = at - (Date.now() - t.from); if (left > 0) await page.waitForTimeout(left); await t.shot(`01-load-${String(at).padStart(4, '0')}`); marks.push([at, Date.now() - t.from, await page.evaluate(() => ({ booted: Boolean(window.studio?.booted), tiles: document.querySelectorAll('#desk-start .tile').length, tools: window.studio?.shell?.tools.size }))]); }
  console.log(JSON.stringify(marks)); await page.waitForFunction(() => window.studio?.booted && studio.shell.tools.size > 9, null, { timeout: 30000 });
  await t.wait(800); await t.shot('01-start');
  const a = await audit(page); console.log('on the screen:'); for (const x of a.filter(x => x.on)) console.log(`${x.w}x${x.h} @${x.x},${x.y} ${x.label}${x.covered ? ' COVERED by ' + x.covered : ''}`);
  console.log('errors', t.errors); await t.close();
})();
