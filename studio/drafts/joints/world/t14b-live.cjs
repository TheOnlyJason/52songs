// a friend's page after it was loaded again: do the owner's changes still arrive?
const { house } = require('./devices.cjs'), { wait } = require('./kit.cjs');
(async () => {
  const h = await house({ seen: false }), a = await h.device('owner', { init: () => { localStorage.setItem('52songs-studio/seen', '1'); } }); await a.ev(async () => { await studio.songs.make({ style: 'pop', bpm: 104, key: 'C major', title: 'Rain on the roof' }); }); await a.until(() => studio.state.save === 'Saved'); await wait(500); const hash = `#song-${await a.ev(() => studio.state.week)}`;
  const f = await h.device('friend', { role: 'guest', at: `index.html${hash}`, boot: false }); await f.until(() => window.studio?.booted, null, 30000); await wait(500); const t = () => f.ev(() => [studio.project.title, studio.project.bpm, studio.store.seen, studio.store.live, studio.store.dirty, studio.state.save]);
  for (const [i, act] of ['title A', 'title B'].entries()) { if (i) { await f.page.reload(); await f.until(() => window.studio?.booted, null, 30000); await wait(1200); } console.log(i ? 'after loading again' : 'first visit', JSON.stringify(await t())); await a.ev(x => studio.edit('rename', p => ({ ...p, title: x })), act); await a.until(() => studio.state.save === 'Saved'); for (let k = 0; k < 6; k++) { await wait(700); console.log('  ', JSON.stringify(await t()), 'owner', JSON.stringify(await a.ev(() => [studio.project.title, studio.state.save]))); if ((await t())[0] === act) break; } }
  await h.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
