const { own } = require('./own.cjs');
(async () => {
  const l = await own(), { page } = l; await page.evaluate(() => studio.shell.go('mixer')); await page.waitForTimeout(1200); await l.shot('mixer.png');
  const t = await page.evaluate(() => { const host = document.querySelector('.mixer'); return { titles: [...new Set([...host.querySelectorAll('[title]')].map(e => e.title))].slice(0, 60), buttons: [...new Set([...host.querySelectorAll('button')].filter(b => b.offsetParent).map(b => (b.innerText || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ')))].slice(0, 80) }; }); console.log(JSON.stringify(t, null, 1));
  // the menu "Settings by name" and "Add effect": is there a line that says what each does?
  await l.close();
})().catch(e => { console.error(e); process.exit(1); });
