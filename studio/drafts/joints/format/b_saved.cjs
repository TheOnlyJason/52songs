// Week 1: rename a drum and give an instrument another colour, wait for "Saved", load the page again
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs');
(async () => {
  const t = await open({ width: 1366, height: 1000, claude: true }), { page } = t; const ready = () => page.waitForFunction(() => window.studio?.booted, null, { timeout: 30000 });
  const item = n => page.locator('[role^=menuitem]').filter({ has: page.getByText(n, { exact: true }) }), menu = async (n, ...what) => { await page.click(`[aria-label="More for ${n}"]`); for (const w of what) { await item(w).click(); await page.waitForTimeout(150); } }, now = () => page.evaluate(() => { const p = studio.project; return { drum: p.tracks.find(x => x.id === 'drums').rows[1], bass: p.tracks.find(x => x.id === 'bass').color, volume: p.tracks.find(x => x.id === 'bass').vol, undo: document.querySelector('#undo').disabled ? 'off' : 'on', line: document.querySelector('#save').textContent, changed: studio.model.changed }; });
  try {
    await ready(); console.log('week', await page.evaluate(() => studio.state.week)); await page.evaluate(() => studio.shell.go('rack')); await page.waitForTimeout(300); console.log('before     ', JSON.stringify(await now()));
    await menu('Snare', 'Rename'); await page.keyboard.press('Control+a'); await page.keyboard.type('Handclap'); await page.keyboard.press('Enter'); await page.waitForTimeout(200); await menu('Bass', 'Colour', 'Red'); await page.waitForTimeout(3000); console.log('after      ', JSON.stringify(await now()));
    console.log('kept in the browser:', await page.evaluate(() => { const c = JSON.parse(localStorage.getItem('52songs-studio/w01')); return JSON.stringify({ project: c?.project && 'a project' }); }), '| online:', await page.evaluate(() => { const d = mock.docs()['songs/w01']; return JSON.stringify(d && { project: d.project === '' ? '(empty: "back to the original")' : 'a project', changes: d.changes }); }));
    console.log('Export menu says:', await page.evaluate(() => studio.menus.export().filter(x => x && x.label && /changed|original/.test(x.label)).map(x => `${x.label} ${x.hint || ''}${x.off ? ' (off)' : ''}`).join(' | ')));
    await page.screenshot({ path: 'b_saved_1.png' }); await page.reload(); await ready(); await page.waitForTimeout(800); await page.evaluate(() => studio.shell.go('rack')); await page.waitForTimeout(300); console.log('loaded anew', JSON.stringify(await now())); await page.screenshot({ path: 'b_saved_2.png' });
  } catch (e) { console.log('STOPPED', e.message.slice(0, 600)); await page.screenshot({ path: 'b_saved_err.png' }); }
  console.log('errors', t.errors.slice(0, 3)); await t.close();
})();
