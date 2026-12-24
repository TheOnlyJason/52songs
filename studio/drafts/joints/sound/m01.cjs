// several scenes: node m01.cjs NAME
const { start, show, run, pick, sectionMenu, ruler } = require('./lib.cjs');
const few = x => JSON.stringify(pick(x, 'on', 'whose', 'pos', 'spot', 'at', 'loop', 'stateLoop', 'looping', 'mode', 'button', 'guarded', 'say'));
const scenes = {
  // a change is open and the person has gone back to Before; then Five tunes is opened and closed again: which version is the song?
  async before(s) {
    const { page, ev, snap, wait } = s; const same = () => ev(() => ({ shown: studio.takes.open ? studio.takes.label(studio.takes.open.shown) : 'no open change', asItWas: JSON.stringify(studio.project.clips) === window.was, drums: studio.project.clips.length }));
    await ev(() => { window.was = JSON.stringify(studio.project.clips); }); await sectionMenu(s, 3); await page.click('#menu >> text=Three other takes on this section'); await page.waitForFunction(() => studio.takes.open); await wait(900); show('the change came', await same()); await page.click('#take [data-v="-1"]'); await wait(700); show('Before pressed', await same()); if (await ev(() => studio.player.playing)) { await page.keyboard.press('Space'); await wait(300); }
    await sectionMenu(s, 3); await page.click('#menu >> text=Five tunes for this hook'); await page.waitForFunction(() => studio.tunes.stage || document.querySelector('#say.on'), null, { timeout: 20000 }); await wait(1500); show('Five tunes opened', await same()); await page.keyboard.press('Escape'); await wait(500); show('and closed with Esc', `${JSON.stringify(await same())} ${(await snap()).say}`); show('steps', await ev(() => studio.model.past.map(x => x.label)));
  },
  // the clip is paused; a note is clicked in the piano roll below
  async note(s) {
    const { page, ev, wait, listen, sounds } = s; const click = async () => { const box = await page.locator('#roll canvas').first().boundingBox(), at = await ev(() => { const v = studio.views.notes, o = v.open, n = o.q.notes.find(n => v.x(n.t) > v.gutter + 5 && v.x(n.t) < v.W - 20 && v.y(v.rowOf(o, n)) > v.top && v.y(v.rowOf(o, n)) < v.H - v.bottom - 10) || o.q.notes[0]; return { x: v.x(n.t) + 6, y: v.y(v.rowOf(o, n)) + v.rowH / 2 }; }); await page.mouse.click(box.x + at.x, box.y + at.y); return listen(900); };
    await ev(() => { const h = studio.project.sections.find(x => x.hook), t = studio.project.tracks.find(t => t.role === 'vocal'); studio.select([studio.index.lanes.get(t.id).find(c => c.t >= h.t).id]); studio.views.notes.show(); }); await wait(500); await page.keyboard.press('Space'); await sounds(); await page.keyboard.press('Space'); await wait(800); show('no clip: a note clicked', await click());
    await page.click('#rail [data-v=clip]'); await page.waitForFunction(() => studio.clip.panel?.live.playing); await wait(500); for (const k of [0, 1, 2]) { await page.click(`.clip-kind >> nth=${k}`); await wait(900); if (await ev(() => studio.player.playing)) await page.keyboard.press('Space'); await wait(700); show(`clip ${k + 1} paused (${await ev(() => studio.clip.panel.kind)}): a note clicked`, await click()); await wait(500); }
  },
  // a step of Next that is no whole song (from an edit): heard with H, then a click on another bar
  async ripple(s) {
    const { page, ev, snap, wait, sounds } = s; await ev(() => studio.songs.make({ style: 'trap', bpm: 140, key: 'F minor', title: 'Mine' })); await wait(800); await ev(() => studio.player.stop()); await wait(500); await ev(async () => { const { nextSteps } = await import('/ghost/next.js'), M = await import('/model.js'), r = nextSteps(studio.project).find(x => x.id === 'song').make(0); studio.edit('a song', () => M.prepare(r.project)); studio.set({ looping: false, loop: null, panel: 'song' }); }); await wait(1500); const line = () => ev(() => document.querySelector('#next')?.innerText.replace(/\s+/g, ' ').slice(0, 140));
    for (let i = 0; i < 6; i++) { const k = await ev(() => studio.ghost.next.step?.id); show('Next', `${k}: ${await line()}`); if (await ev(() => Boolean(studio.ghost.next.step?.make) && !document.querySelector('#next .ic').hidden)) break; await page.click('#next button:has-text("Other")'); await wait(900); }
    await ruler(s, 16); await wait(300); show('playhead', few(await snap())); await page.click('#next .ic >> nth=0'); await sounds(); await wait(1500); show('heard', few(await snap())); await ruler(s, 160); await wait(900); show('a click on bar 41', few(await snap())); await wait(1500); show('later', few(await snap())); show('line', await line()); await page.keyboard.press('Space'); await wait(500); show('Space', few(await snap()));
  },
};
run(async () => { const s = await start({ patience: 20000 }); await scenes[process.argv[2]](s); show('errors', s.t.errors); await s.close(); });
