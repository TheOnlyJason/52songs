const { start } = require('./kit.cjs');
// words on the eight bars first, then the whole song is built from them
(async () => {
  const P = await start(), { page } = P, style = process.argv[2] || 'dnb'; await P.style(style); await P.wordsPage(); const first = await P.ev(() => studio.project.sections[0].name); await P.write(first, ['I left the light on', 'in case you came back home', 'and every single night', 'I hear the same old song']); console.log('loop:', JSON.stringify((await P.read())[0].lines));
  console.log('Next:', await P.song()); console.log(await P.sections()); await P.wordsPage(); for (const s of await P.read()) if (!/verse|pre|build|groove/i.test(s.name)) console.log('  Words,', s.name, JSON.stringify(s.lines)); await P.ev(() => studio.words.show({ section: studio.project.sections.findIndex(s => s.hook) })); await P.wait(300); await P.shot(`p13-${style}`);
  if (P.t.errors.length) console.log('errors', P.t.errors.slice(0, 3)); await P.t.close();
})().catch(e => { console.error('FAIL', e.stack); process.exit(1); });
