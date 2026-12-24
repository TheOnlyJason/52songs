// one file is missing while the page loads (a line that drops one request); then the line is fine again and the person presses the part
const { world, wait, W } = require('./kit.cjs');
const only = process.argv.slice(2);
const seen = p => p.evaluate(() => ({ say: document.querySelector('#say.on')?.textContent || '', dialog: document.querySelector('#dialog')?.open ? document.querySelector('#dialog').innerText.slice(0, 300) : '', tool: studio.state.tool && document.querySelector('#tool-body .tool:not([hidden])')?.innerText.slice(0, 160), stage: Boolean(document.querySelector('.stage')), rail: [...document.querySelectorAll('#rail button')].map(b => b.textContent).join(), tabs: [...document.querySelectorAll('#desks button')].map(b => b.textContent).join() }));
const P = {
  styles: { files: ['/feed/stage.js'], press: async p => { await p.click('#rail [data-v=feed]'); await p.click('.feed-start'); } },
  jam: { files: ['/jam/stage.js'], press: async p => { await p.click('#rail [data-v=jam]'); await p.click('.jam-start'); } },
  library: { files: ['/sounds/library.json'], press: async p => { await p.click('#rail [data-v=sounds]'); } },
  own: { files: ['/sounds/own.js'], press: async p => { await p.click('#rail [data-v=sounds]'); } },
  words: { files: ['/words/index.js'], press: async p => { await p.click('#desks >> text=Words'); } },
  loop: { files: ['/loop/index.js'], press: async () => {} },
  record: { files: ['/record/index.js'], press: async p => { await p.click('#rail [data-v=record]'); } },
  takes: { files: ['/takes/index.js'], press: async () => {} },
  brain: { files: ['/brain/index.js'], press: async () => {} },
  mixer: { files: ['/mixer/index.js'], press: async () => {} },
};
(async () => {
  for (const [name, x] of Object.entries(P)) { if (only.length && !only.includes(name)) continue; const w = await world({ shared: false, missing: [...x.files] }), a = await w.win('index.html', { boot: false }), { page } = a;
    const booted = await a.until(() => window.studio?.booted, null, 25000); w.missing.length = 0; const e1 = a.errors.splice(0); await wait(500); const s0 = await seen(page); console.log(`== ${name}: ${x.files} missing at the start; booted=${booted}\n   sees: ${JSON.stringify(s0)}\n   errors: ${JSON.stringify(e1.slice(0, 3)).slice(0, 700)}`);
    try { await x.press(page); await wait(2500); const s1 = await seen(page); console.log(`   pressed: ${JSON.stringify({ say: s1.say, dialog: s1.dialog, tool: s1.tool, stage: s1.stage })}\n   errors: ${JSON.stringify(a.errors.slice(0, 3)).slice(0, 500)}`); } catch (e) { console.log(`   pressing: ${e.message.split('\n')[0]}`); } await page.screenshot({ path: `${W}/shots/start-${name}.png` }); await w.close(); }
})().catch(e => { console.error('FAIL', e); process.exit(1); });
