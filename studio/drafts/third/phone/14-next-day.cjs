// the next day: the page is opened again with the song. What stands there, where is the second verse, how does one get to change it
const { withSong, audit, small } = require('./lib.cjs');
(async () => {
  const t = await withSong('song.json'), { page } = t; console.log('booted', t.booted, 'tools', t.tools, JSON.stringify(await t.ev(() => ({ week: studio.state.week, title: studio.project.title, desk: studio.state.desk, panel: studio.state.panel, tool: studio.state.tool, pos: studio.player.rest, bars: studio.project.length / 4, sections: studio.project.sections.map(s => `${s.name}@${s.t / 4 + 1}`) }))));
  await t.wait(900); await t.shot('14-1-reopened'); if (await t.ev(() => studio.state.panel !== 'song')) { await t.tap('#tabs [data-v=song]'); await t.wait(500); } await t.shot('14-2-song');
  console.log('errors', t.errors); await t.close();
})().catch(e => { console.log('FAIL', e.stack); process.exit(1); });
