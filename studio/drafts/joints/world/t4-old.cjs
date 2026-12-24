// a second tab still runs the older page (0de00a3) with the same song
const { world, wait, loopWav, W } = require('./kit.cjs'); const only = process.argv.slice(2), on = n => !only.length || only.includes(n);
const state = w => w.ev(() => ({ bpm: studio.project.bpm, tracks: studio.project.tracks.map(t => t.name).join(), clips: studio.project.clips.length, loops: Object.values(studio.project.samples).filter(s => s.of?.loop).length, past: studio.model.past.map(s => s.label).join(', '), save: studio.state.save, trouble: studio.state.trouble, news: studio.state.news, dialog: document.querySelector('#dialog').open ? document.querySelector('#dialog').innerText.replace(/\n+/g, ' | ').slice(0, 260) : '', say: document.querySelector('#say.on')?.textContent || '' }));
(async () => {
  if (on('loop')) {
    const w = await world({}), n = await w.win(); await n.ev(async () => { await studio.songs.make({ style: 'house', bpm: 124, key: 'A minor', title: 'Old and new' }); }); await n.until(() => studio.state.save === 'Saved'); const week = await n.ev(() => studio.state.week);
    const o = await w.win(`old/index.html#song-${week}`); await o.until(() => studio.state.save === 'Saved'); console.log('old tab opened:', JSON.stringify(await state(o)));
    await n.page.bringToFront(); await n.ev(async b => { const u = Uint8Array.from(atob(b), c => c.charCodeAt(0)); await studio.takeFiles([new File([u], 'chords 100bpm.wav', { type: 'audio/wav' })], { t: 0 }); }, loopWav().toString('base64')); await n.until(() => studio.state.save === 'Saved'); await wait(1500);
    console.log('new tab, loop dropped:', JSON.stringify(await state(n))); console.log('old tab then:', JSON.stringify(await state(o))); await o.page.bringToFront(); await o.page.screenshot({ path: `${W}/shots/old-loop-o.png` });
    await o.page.keyboard.press('Escape'); await o.page.click('#block-up').catch(() => {}); await wait(3500); console.log('old tab, one press (pitch of a block):', JSON.stringify(await state(o))); await n.page.bringToFront(); await wait(500); console.log('new tab now:', JSON.stringify(await state(n))); await n.page.screenshot({ path: `${W}/shots/old-loop-n.png` });
    await n.page.click('#export'); await n.page.click('#menu >> text=Earlier versions'); await wait(900); console.log('Earlier versions in the new tab:', (await n.page.innerText('#dialog')).replace(/\n+/g, ' | ')); console.log('errors', o.errors.slice(0, 3), n.errors.slice(0, 3)); await w.close();
  }
  if (on('reopen')) {   // the old tab is opened after the loop was dropped
    const w = await world({}), n = await w.win(); await n.ev(async () => { await studio.songs.make({ style: 'house', bpm: 124, key: 'A minor', title: 'Old and new' }); }); await n.until(() => studio.state.save === 'Saved'); const week = await n.ev(() => studio.state.week);
    await n.ev(async b => { const u = Uint8Array.from(atob(b), c => c.charCodeAt(0)); await studio.takeFiles([new File([u], 'chords 100bpm.wav', { type: 'audio/wav' })], { t: 0 }); }, loopWav().toString('base64')); await n.until(() => studio.state.save === 'Saved'); await wait(500);
    const o = await w.win(`old/index.html#song-${week}`); await wait(2500); console.log('old page opens the song with the loop:', JSON.stringify(await state(o)), 'week', await o.ev(() => studio.state.week)); await o.page.screenshot({ path: `${W}/shots/old-reopen.png` }); console.log('errors', o.errors.slice(0, 3)); await w.close();
  }
})().catch(e => { console.error('FAIL', e); process.exit(1); });
