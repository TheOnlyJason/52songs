// a finished song, a change open, then an edit by hand: where does the line "Same in bars ..." lie?
const { start, limit } = require('./lib.cjs'), fs = require('fs'), path = require('path'); limit(200); const LIB = fs.readFileSync(path.join(__dirname, 'cover.js'), 'utf8');
(async () => {
  for (const size of ['big', 'low', 'phone', 'side']) {
    const s = await start(size); const { page, ev, shot, wait } = s; await page.evaluate(LIB);
    await ev(() => { studio.shell.show('arrange'); }); await wait(900); await page.locator('.tool.arrange button', { hasText: /^Shorter$/ }).click(); await wait(300); await page.click('.tool.arrange [data-k=make]'); await wait(1200); await ev(() => studio.shell.hide()); await wait(300);
    // a note of the bass is moved with the arrow key (or its button on a phone)
    await ev(() => { studio.set({ panel: 'song' }); const c = studio.index.lanes.get('bass')[4]; studio.do.blocks.open(c.id); }); await wait(400); await ev(() => { const q = studio.index.pats.get(studio.state.pattern); studio.set({ notes: new Set([q.notes[3].i]) }); }); await page.locator('#note-up').click(); await wait(1800); await shot(`rippletake-${size}`);
    const r = await ev(() => { const n = document.querySelector('#next'), t = document.querySelector('#take'), a = n.getBoundingClientRect(), b = t.getBoundingClientRect(); return { next: n.hidden ? null : n.innerText.replace(/\s+/g, ' '), lies: n.className, nextAt: n.hidden ? null : [a.left, a.top, a.right, a.bottom].map(Math.round), take: t.hidden ? null : [b.left, b.top, b.right, b.bottom].map(Math.round) }; }); console.log(size, JSON.stringify(r)); const l = (await ev(() => cover())).filter(x => /take|next/i.test(x.join(' ')) && !/button "(Claude|Sounds|Jam|Record|Play|Stems|Arrange|Pitch|Doctor|Changes|Clip|Brain|Styles)"/.test(x[1]) && !/button.new/.test(x[1])); console.log('  ', l.map(x => x.join(' | ')).slice(0, 10).join('\n   ')); console.log('  ', s.errors.slice(0, 2)); await s.close();
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
