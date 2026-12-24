// a melody in the head, nothing else: what a newcomer finds. Path A: the start panel's "Sing or play into it". Path B: Find anything "hum"
const { phone, audit, small, singer } = require('./lib.cjs');
(async () => {
  const t = await phone({ init: singer }), { page } = t; await t.wait(500);
  // path A
  await page.locator('#desk-start .way', { hasText: 'Sing or play into it' }).scrollIntoViewIfNeeded(); await t.wait(200); await t.shot('02-a0-start-scrolled');
  await t.tap(page.locator('#desk-start .way', { hasText: 'Sing or play into it' })); await t.wait(900); await t.shot('02-a1-after-sing-tap');
  console.log('A: state', JSON.stringify(await t.ev(() => ({ week: studio.state.week, tool: studio.state.tool, desk: studio.state.desk, panel: studio.state.panel, text: document.querySelector('#tool-body').innerText.slice(0, 900) }))));
  // path B
  await t.ev(() => studio.shell.hide()); await t.wait(200); await t.tap('#find'); await t.wait(400); await t.shot('02-b0-find'); 
  for (const w of ['hum', 'sing', 'melody', 'record melody', 'voice', 'new song', 'beatbox', 'lyrics', 'words', 'share', 'send', 'metronome', 'chords', 'idea', 'sketch', 'note', 'tap']) { await page.locator('#dialog input').first().fill(w); await t.wait(150); console.log(w.padEnd(14), JSON.stringify(await t.ev(() => [...document.querySelectorAll('#find-list > div, #find-list button, #find-list [role=option]')].filter(e => e.offsetParent).slice(0, 6).map(e => e.innerText.replace(/\s+/g, ' ').slice(0, 60))))); }
  await page.locator('#dialog input').first().fill('hum'); await t.wait(200); await t.shot('02-b1-find-hum');
  console.log('errors', t.errors); await t.close();
})().catch(e => { console.log('FAIL', e.stack); process.exit(1); });
