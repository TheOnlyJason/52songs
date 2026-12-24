// one file of the tools neither comes nor fails (a line that hangs)
const { world, wait, W } = require('./kit.cjs');
(async () => {
  for (const f of ['/sounds/library.json', '/record/mic.js']) { const w = await world({ shared: false, late: [[f, 1e6]] }), a = await w.win('index.html', { boot: false }); for (const s of [5, 25, 55]) { await a.page.waitForTimeout(s === 5 ? 5000 : s === 25 ? 20000 : 30000); console.log(f, `after ${s} s:`, JSON.stringify(await a.ev(() => ({ booted: Boolean(studio.booted), rail: [...document.querySelectorAll('#rail button')].map(b => b.textContent).join(), tabs: [...document.querySelectorAll('#desks button')].map(b => b.textContent).join(), say: document.querySelector('#say').textContent })))); } await a.page.screenshot({ path: `${W}/shots/hang${f.replace(/\W/g, '-')}.png` }); await w.close(); }
})().catch(e => { console.error('FAIL', e); process.exit(1); });
