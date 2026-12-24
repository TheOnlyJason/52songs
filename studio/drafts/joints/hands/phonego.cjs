// a phone, a tool is open: what else sends the person to a panel that then lies behind the tool?
const { start, limit } = require('./lib.cjs'); limit(170);
(async () => {
  const s = await start('phone'); const { page, ev, shot, wait } = s; const tap = async l => { const b = await (typeof l === 'string' ? page.locator(l).first() : l).boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await wait(450); };
  const seen = () => ev(() => { const t = document.querySelector('#tabs [aria-selected=true]'), b = document.querySelector('#tool'), r = document.querySelector('main').getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height * 0.45); return { lit: t.textContent, tool: studio.state.tool, inFront: b.contains(at) ? `the tool "${document.querySelector('#tool-name').textContent}"` : 'the panel', say: say_() }; });
  await tap('#rail [data-v=sounds]'); console.log('Sounds opened:', await seen());
  await tap('#find'); await wait(300); await page.keyboard.type('mixer'); await wait(500); console.log('Find anything, first hit:', await ev(() => document.querySelector('#find-list [aria-selected=true]')?.innerText.replace(/\s+/g, ' '))); await page.keyboard.press('Enter'); await wait(700); console.log('  chosen:', await seen()); await shot('phonego-find-mixer');
  await tap('#new-song'); await wait(900); await tap(page.locator('#dialog button', { hasText: /^House/ })); await tap(page.locator('#dialog button.main').last()); await wait(2500); console.log('New song made:', await seen(), await ev(() => studio.state.desk)); await shot('phonego-newsong');
  await tap('#tabs [data-v=rack]'); console.log('the tab Rack tapped (it is lit):', await seen()); await tap('#tabs [data-v=words]'); console.log('the tab Words tapped:', await seen());
  await ev(() => studio.player.pause()); console.log(s.errors); await s.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
