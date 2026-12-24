// three changes by Claude, each kept, one edit by hand between them: how does one get back to before the first of them?
const { own } = require('./own.cjs');
(async () => {
  const l = await own(), { page } = l; await page.evaluate(() => studio.select([]));
  const keep = async () => { await page.click('#take .takes-keep'); await page.waitForTimeout(300); };
  await l.wish('add soft strings under the hooks, long notes', { calls: [['change', { title: 'Strings under the hooks', ops: [{ op: 'add_track', name: 'Strings', sound: 'real-strings-slow' }, { op: 'write', track: 'Strings', notes: '5,9,33,37,41,45,69,73,77,81: 1 C5+F5 4\n6,10,34,38,42,46,70,74,78,82: 1 Db5+F5 4\n7,11,35,39,43,47,71,75,79,83: 1 C5+Eb5 4\n8,36,44,72,80: 1 Bb4+Eb5 4\n12,40,48,76: 1 C5+E5 4' }] }]], answer: 'Long strings lie under all three hooks.\nNext: Louder strings' }); await keep();
  await l.wish('give the verses a busier hat with little rolls', { calls: [['change', { title: 'Hat rolls in the verses', ops: [{ op: 'write', track: 'Drums', notes: '20,28,52,60: Hat xxx-xxxx-xxxxxxxxxx', add: true }] }], ['change', { title: 'Hat rolls in the verses', ops: [{ op: 'write', track: 'Drums', notes: '20,28,52,60: Hat x-x- x-x- x-xx xxxx', add: true }] }]], answer: 'Every eighth bar of the verses ends in a hat roll.\nNext: More rolls' }); await keep();
  await page.evaluate(() => studio.edit('808: volume', p => ({ ...p, tracks: p.tracks.map(t => t.name === '808' ? { ...t, vol: 1.2 } : t) })));
  await l.wish('make the last hook jump up a step', { calls: [['change', { title: 'Last hook one step higher', ops: [{ op: 'transpose', tracks: ['808', 'Melody', 'Keys', 'Dark choir', 'Answer', 'Glass run', 'Strings'], bars: 'Hook 3', by: 1 }] }]], answer: 'Hook 3 now lies a semitone higher.\nNext: Only the melody' }); await keep();
  console.log('PANEL\n' + await l.chat()); await l.shot('cp-1.png');
  const r = await l.wish('go back to how it was before the strings', { calls: [], answer: 'x' }); console.log('\nasked Claude:', Boolean(r)); if (r) { const s = l.prompt(r); l.write('p-back.txt', s); console.log('tools', r.tools.map(t => t.name).join(), 'turns', r.turns.length); console.log(r.turns.slice(1, -1).map(t => `${t.role}: ${t.content}`).join('\n')); }
  await page.click('#rail [data-v=takes]'); await page.waitForTimeout(600); console.log('\nCHANGES PANEL\n' + await page.evaluate(() => document.querySelector('.tool.takes, .takes-list, .takes')?.innerText)); await l.shot('cp-2.png'); console.log('errors', l.errors);
  await l.close();
})().catch(e => { console.error(e); process.exit(1); });
