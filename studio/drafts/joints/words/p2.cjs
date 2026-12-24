const { start } = require('./kit.cjs');
// words first, then another of the five tunes
(async () => {
  const P = await start(), style = process.argv[2] || 'pop', { page } = P;
  await P.style(style); await P.song(); console.log('sections:', await P.sections());
  await P.wordsPage(); const hook = await P.ev(() => studio.project.sections.find(s => s.hook).name);
  await P.write(hook, ['I left the light on', 'in case you came back home', 'and every single night', 'I hear the same old song']); const hooks = async () => (await P.read()).filter(s => /chorus|hook|drop|line|more/i.test(s.name) && !/pre/i.test(s.name)); console.log('before:'); for (const s of await hooks()) console.log('  ', s.name, JSON.stringify(s.lines)); const steps = await P.ev(() => studio.model.depth); await P.shot('p2-1-before');
  await P.sectionMenu(hook, 'Five tunes for this hook'); await P.until(() => studio.tunes.stage && studio.player.playing); await P.wait(1200); await page.keyboard.press('2'); await P.wait(500); console.log('on the screen:', await P.ev(() => document.querySelector('.ghost-tunes').innerText.replace(/\s+/g, ' ').slice(0, 700))); await P.shot('p2-2-five');
  await P.press('Keep this tune', '.ghost-tunes'); await P.until(() => !studio.tunes.stage); await P.wait(500); console.log('the page says:', await P.say(), '| steps', steps, '->', await P.ev(() => studio.model.depth));
  await P.ev(() => studio.do.song.stop()); await P.wordsPage(); console.log('after:'); for (const s of await hooks()) console.log('  ', s.name, JSON.stringify(s.lines)); await P.ev(() => studio.words.show({ section: studio.project.sections.findIndex(s => s.hook) })); await P.wait(200); await P.shot('p2-3-after');
  // the same when Claude's answer or another card is kept; and what Undo does
  await page.click('#undo'); await P.wait(300); console.log('after one Undo:'); for (const s of await hooks()) console.log('  ', s.name, JSON.stringify(s.lines));
  if (P.t.errors.length) console.log('errors', P.t.errors.slice(0, 3)); await P.t.close();
})().catch(e => { console.error('FAIL', e.stack); process.exit(1); });
