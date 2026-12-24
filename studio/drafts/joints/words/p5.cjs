const { start } = require('./kit.cjs');
// a tune over a beat with words, then "My tune in 16 styles", kept
(async () => {
  const P = await start(), { page } = P, style = process.argv[2] || 'pop', whole = process.argv[3] === 'song';
  await P.style(style); if (whole) await P.song();
  await P.wordsPage(); const first = await P.ev(() => (studio.project.sections.find(s => s.hook) || studio.project.sections[0]).name); await P.write(first, ['I left the light on', 'in case you came back home', 'and every single night', 'I hear the same old song']);
  const show = async w => { console.log(w, await P.ev(() => studio.project.title), '|', await P.ev(() => studio.project.tracks.map(t => t.name).join(', '))); for (const s of (await P.read()).filter(s => s.name === first || !whole).slice(0, 2)) console.log('   Words,', s.name, JSON.stringify(s.lines)); }; await show('before:');
  await page.click('#rail [data-v=feed]'); await page.click('.feed-start'); await P.until(() => studio.feed.stage && studio.player.playing); await P.wait(1500); await page.keyboard.press('ArrowDown'); await P.wait(2500); console.log('on the card:', await P.ev(() => document.querySelector('.feed-name').textContent)); await P.shot(`p5-${whole ? 'song' : 'loop'}-1`); await P.press('Keep this one', '.feed-row'); await P.until(() => !studio.feed.stage); await P.wait(1200); console.log('the page says:', await P.say());
  await P.ev(() => studio.do.song.stop()); await P.wordsPage(); await show('after:'); await P.shot(`p5-${whole ? 'song' : 'loop'}-2`);
  if (!whole) { await page.click('#undo'); await P.wait(300); await show('after Undo:'); }
  if (P.t.errors.length) console.log('errors', P.t.errors.slice(0, 3)); await P.t.close();
})().catch(e => { console.error('FAIL', e.stack); process.exit(1); });
