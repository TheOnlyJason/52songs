const { start, limit } = require('./lib.cjs'), fs = require('fs'), path = require('path'); limit(300); const LIB = fs.readFileSync(path.join(__dirname, 'cover.js'), 'utf8');
(async () => {
  for (const size of ['big', 'low', 'phone', 'side']) {
    const s = await start(size, { fresh: true }); const { page, ev, shot, wait } = s; await page.evaluate(LIB); await wait(500); await shot(`fresh-${size}`); console.log(size, await ev(() => ({ desk: studio.state.desk, panel: studio.state.panel, tabs: [...document.querySelectorAll('#tabs button, #desks button')].filter(b => b.offsetWidth).map(b => `${b.textContent}${b.getAttribute('aria-selected') === 'true' ? '*' : ''}`).join(' ') }))); console.log('  ', (await ev(() => cover())).map(x => x.join(' | ')).slice(0, 8).join('\n   '));
    for (const k of ['Escape', 'Tab', 'Delete', 'ArrowRight', 'p', 'n', 'F6']) { const was = await ev(() => JSON.stringify([look().length, studio.state.desk, studio.state.panel, studio.state.draw])); await page.keyboard.press(k); await wait(250); const now = await ev(() => JSON.stringify([look().length, studio.state.desk, studio.state.panel, studio.state.draw])); console.log('  ', k, was === now ? 'nothing' : `${was} -> ${now}`, JSON.stringify(await ev(() => say_())), await ev(() => document.querySelector('#menu').hidden ? '' : 'a menu is open')); await ev(() => studio.unmenu()); }
    await shot(`fresh-${size}-after`); console.log(s.errors.slice(0, 3)); await s.close();
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
