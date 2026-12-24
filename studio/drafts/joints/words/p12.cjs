const { start } = require('./kit.cjs');
// a song made by hand: copies of the loop, one of them is said to be the chorus
(async () => {
  const P = await start(), { page } = P; await P.style('pop'); await P.sectionMenu('Part 1', 'Add a copy right after it'); await P.wait(400); await P.sectionMenu('Part 1 (2)', 'Add a copy right after it'); await P.wait(400); console.log('sections:', await P.sections());
  await P.sectionMenu('Part 1 (2)', /^Kind of section/); await P.wait(300); console.log('menu:', await P.ev(() => [...document.querySelectorAll('#menu button')].map(b => b.innerText.replace(/\s+/g, ' ')).join(' | '))); await P.press(/^Chorus/, '#menu'); await P.wait(500); console.log('the Brain knows:', await P.ev(() => studio.brain.facts.sections.map(s => `${s.name}: ${s.kind}${s.hook ? ', the hook' : ''}`).join(' | ')), '|', await P.say());
  await page.click('#rail [data-v=clip]'); await P.until(() => studio.clip.panel?.clips?.size, null, 30000); await P.wait(1200); console.log('Clip takes:', await P.ev(() => { const c = studio.clip.panel; return [c.named, c.span.from / 4 + 1, c.span.to / 4]; })); await P.ev(() => studio.shell.hide());
  await P.sectionMenu('Part 1 (2)'); console.log('its menu has:', await P.ev(() => [...document.querySelectorAll('#menu button')].map(b => b.innerText.replace(/\s+/g, ' ')).filter(t => /tunes|clip|Kind/.test(t)).join(' | '))); await page.keyboard.press('Escape'); await P.shot('p12');
  if (P.t.errors.length) console.log('errors', P.t.errors.slice(0, 3)); await P.t.close();
})().catch(e => { console.error('FAIL', e.stack); process.exit(1); });
