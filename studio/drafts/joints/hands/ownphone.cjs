// an own song (Next stands below), a change open, on the phone and sideways: every tab and the open tools
const { start, limit } = require('./lib.cjs'), fs = require('fs'), path = require('path'); limit(300); const LIB = fs.readFileSync(path.join(__dirname, 'cover.js'), 'utf8');
(async () => {
  for (const size of ['phone', 'side', 'low']) {
    const s = await start(size); const { page, ev, shot, wait } = s; await page.evaluate(LIB); const tap = async l => { const b = await (typeof l === 'string' ? page.locator(l).first() : l).boundingBox(); /phone|side/.test(size) ? await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2) : await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await wait(450); };
    await ev(async () => { await studio.songs.make({ style: 'trap', bpm: 142, key: 'F minor', title: 'Mine' }); }); await wait(2500); await ev(() => studio.player.pause()); await wait(400); await shot(`own-${size}-before`);
    if (size === 'side') { await tap('#next .next-name'); await wait(300); await shot('own-side-next'); } console.log(size, 'Next:', await ev(() => document.querySelector('#next').innerText.replace(/\s+/g, ' '))); await ev(() => studio.ghost.next.take()); await wait(1800); await ev(() => studio.player.pause()); await wait(300);
    for (const d of ['song', 'notes', 'words', 'rack', 'mixer']) { await ev(id => id === 'song' ? studio.set({ panel: 'song' }) : studio.shell.go(id), d); await wait(600); await shot(`own-${size}-${d}`); const l = await ev(() => cover()); if (l.length) console.log(`${size} ${d}\n   ${l.map(x => x.join(' | ')).slice(0, 16).join('\n   ')}`); }
    console.log(s.errors.slice(0, 3)); await s.close();
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
