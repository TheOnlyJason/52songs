// drawing levels across, chords, strum, arpeggio, cut; what "Find anything" knows of FL words
const { run, at } = require('./kit.cjs');
const notes = page => page.evaluate(() => { const q = studio.index.pats.get(studio.state.pattern); return q ? q.notes.slice().sort((a, b) => a.t - b.t || a.n - b.n).map(n => [n.t, n.n, n.l, +(n.v ?? 1).toFixed(2)].join(' ')) : null; });
run({}, async (t, page) => {
  await t.newSong('empty');
  await page.click('#desk-rack .add'); await t.item(/An instrument/); await page.waitForTimeout(500);
  const f = page.locator('dialog[open] input').first(); await f.fill('piano'); await page.waitForTimeout(400); await page.locator('dialog[open] .found button').first().click(); await page.locator('dialog[open]').getByRole('button', { name: 'Add it' }).click(); await page.waitForTimeout(700);
  await page.getByRole('button', { name: 'Draw its notes' }).click(); await page.waitForTimeout(700);
  // brush: pull with the pencil over eight steps on one pitch
  const pull = async (b, n, c, m, o = {}) => { const a = await at.note(page, b + 0.05, n), z = await at.note(page, c - 0.05, m); if (o.key) await page.keyboard.down(o.key); await page.mouse.move(a.x, a.y); await page.mouse.down({ button: o.button || 'left' }); await page.mouse.move(z.x, z.y, { steps: 12 }); await page.mouse.up({ button: o.button || 'left' }); if (o.key) await page.keyboard.up(o.key); await page.waitForTimeout(150); };
  await pull(0, 60, 2, 60); console.log('pencil pulled over 2 beats', JSON.stringify(await notes(page))); await page.keyboard.press('Control+z');
  const back = async () => { if ((await notes(page))?.length) await page.keyboard.press('Control+z'); await page.waitForTimeout(100); };
  for (const key of ['Shift', 'Control', 'Alt']) { await pull(0, 60, 2, 60, { key }); console.log(`pencil pulled with ${key}`, JSON.stringify(await notes(page))); await back(); }
  await pull(0, 60, 2, 66); console.log('pencil pulled diagonally', JSON.stringify(await notes(page))); await back();
  // a chord on one note
  t.reset(); await pull(0, 60, 4, 60); const c = await at.note(page, 1, 60); await page.keyboard.press('p'); await page.waitForTimeout(100); await page.mouse.click(c.x, c.y); await page.mouse.click(c.x, c.y, { button: 'right' }); await page.waitForTimeout(250); const m = await t.menu(); console.log(JSON.stringify(m));
  await t.item(/Make a chord of it/); await page.waitForTimeout(250); console.log('chord menu', JSON.stringify(await t.menu())); await t.shot('b4-chord'); await t.item(/Four notes/); await page.waitForTimeout(250); console.log('chord', JSON.stringify(await notes(page)));
  await page.mouse.click(c.x, c.y, { button: 'right' }); await page.waitForTimeout(250); await t.item(/Play the chord as/); await page.waitForTimeout(250); console.log('play as', JSON.stringify(await t.menu())); await t.item(/Strummed/); await page.waitForTimeout(250); console.log('strummed', JSON.stringify(await notes(page)));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(150); await page.mouse.click(c.x, c.y, { button: 'right' }); await page.waitForTimeout(250); await t.item(/Play the chord as/); await page.waitForTimeout(250); await t.item(/One note after/); await page.waitForTimeout(250); console.log('arpeggio', JSON.stringify(await notes(page)));
  // levels: pull across the lane
  const a = await at.level(page, 0.02, 0.2), b = await at.level(page, 3.9, 1.3); await page.keyboard.press('Escape'); await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 30 }); await page.mouse.up(); await page.waitForTimeout(250); console.log('levels drawn across', JSON.stringify(await notes(page))); await t.shot('b4-levels');
  // words an FL user types into Find anything
  for (const w of ['humanize', 'randomize', 'flam', 'strum', 'arpeggiate', 'legato', 'quantize', 'chop', 'stamp', 'glue', 'merge', 'consolidate', 'bounce', 'freeze', 'slicex', 'slice', 'fruity slicer', 'stretch', 'automation', 'lfo', 'send', 'sidechain', 'layer', 'oscillator', 'envelope', 'filter', 'cutoff', 'save preset', 'favourite', 'favorite', 'marker', 'time signature', 'tempo change', 'midi keyboard', 'template', 'group', 'make unique', 'slip', 'colour', 'color', 'rename', 'metronome', 'reverse', 'normalize', 'pan', 'ghost notes', 'scale', 'velocity', 'graph editor', 'plugin', 'vst', '3xosc', 'gross beat', 'loop points', 'crossfade', 'edison', 'dump score', 'arrangement', 'pattern', 'swing', 'groove']) {
    await page.keyboard.press('f'); await page.waitForTimeout(60); await page.locator('#find-field').fill(w); await page.waitForTimeout(60);
    console.log(`find "${w}":`, JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('#find-list [role=option]')].slice(0, 4).map(e => `${e.children[1].textContent} [${e.children[2].textContent}]`)))); await page.keyboard.press('Escape'); await page.waitForTimeout(30);
  }
});
