// empty song: the detour to an instrument one can hum into, by the plus of the Rack
const { phone, singer, audit } = require('./lib.cjs');
(async () => {
  const t = await phone({ init: singer }), { page } = t; await t.wait(600);
  await t.tap('#desk-start .more'); await t.tap('#desk-start [data-style=empty]'); await page.waitForFunction(() => /^o/.test(studio.state.week)); await t.wait(1800);
  await t.tap(page.getByRole('button', { name: 'Add a sound' }).first()); await t.wait(700); await t.shot('11-1-plus'); console.log('plus opens:', await t.ev(() => { const m = document.querySelector('#menu:not([hidden])'), d = document.querySelector('dialog[open]'); return (m || d)?.innerText.slice(0, 500); }));
  const menu = page.locator('#menu [role^=menuitem]:visible'); if (await menu.count()) { console.log('menu', await menu.allTextContents()); const m = menu.filter({ hasText: /instrument/i }).first(); if (await m.count()) await m.tap(); await t.wait(900); await t.shot('11-2-picker'); console.log(await t.ev(() => document.querySelector('dialog[open]')?.innerText.slice(0, 700))); }
  console.log(JSON.stringify(await t.ev(() => { const d = document.querySelector('dialog[open]'), r = d?.getBoundingClientRect(); return [r?.left, r?.top, r?.width, r?.height]; })));
  await t.close();
})().catch(e => { console.log('FAIL', e.stack); process.exit(1); });
