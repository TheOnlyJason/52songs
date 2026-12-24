// tap a beat on the glass: the pads of the Rack, upright and sideways, two thumbs through real touches (CDP), what stands in the grid afterwards
const { phone, audit } = require('./lib.cjs');
(async () => {
  const side = process.argv[2] === 'side', t = await phone({ ...(side ? { width: 844, height: 390 } : {}), slow: +process.env.SLOW || 4 }), { page } = t; await t.wait(600); if (side) { const e = page.locator('#desk-start [data-style=empty]'); if (!await e.isVisible()) await t.tap('#desk-start .more'); } else await t.tap('#desk-start .more'); await t.tap('#desk-start [data-style=empty]'); await page.waitForFunction(() => /^o/.test(studio.state.week)); await t.wait(2500);
  await t.tap(page.locator('.rack button:visible', { hasText: /^Pads$/ })); await t.wait(2500); await t.shot(`20-${side ? 'side' : 'up'}-pads`); console.log(await t.ev(() => document.querySelector('.rack').innerText.replace(/\n+/g, ' | ').slice(0, 500)));
  const pads = await t.ev(() => [...document.querySelectorAll('.pads-grid .pad')].map(b => { const r = b.getBoundingClientRect(); return [b.textContent.trim().slice(0, 14), Math.round(r.left + r.width / 2), Math.round(r.top + r.height * 0.35), Math.round(r.width), Math.round(r.height)]; })); console.log(JSON.stringify(pads)); console.log('tempo can be tapped here:', await t.ev(() => /tempo/i.test(document.querySelector('.rack').innerText)), 'bpm', await t.ev(() => studio.project.bpm));
  await t.close();
})().catch(e => { console.log('FAIL', e.stack); process.exit(1); });
