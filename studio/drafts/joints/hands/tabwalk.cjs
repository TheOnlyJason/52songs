// only with the keyboard: Tab from the top of the page to the bottom, in a song of one's own and in a finished one
const { start, limit } = require('./lib.cjs'); limit(170);
(async () => {
  for (const own of [true]) {
    const s = await start('big'); const { page, ev, shot, wait } = s; if (own) { await ev(async () => { await studio.songs.make({ style: 'pop', bpm: 118, key: 'C major', title: 'Mine' }); }); await wait(2500); await ev(() => studio.player.pause()); } await ev(() => { document.activeElement?.blur(); studio.ghost.next.near = false; if (studio.project.week[0] === 'o') studio.shell.go('notes'); });  await page.focus('#pick'); await wait(300);
    const seen = [], path = []; let was = await ev(() => studio.model.past.length); for (let i = 0; i < 90; i++) { await page.keyboard.press('Tab'); await wait(120); const r = await ev(() => { const e = document.activeElement; return { k: `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}.${String(e.className).split(' ')[0]} ${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 24)}`, past: studio.model.past.length, label: studio.model.past.at(-1)?.label, take: Boolean(studio.takes.open) }; }); path.push(r.k); if (r.past !== was) { console.log(`${own ? 'own song' : 'week 1'}: Tab number ${i + 1} changed the song: "${r.label}", the keyboard was on ${path.at(-2)}, is on ${r.k}`); was = r.past; if (seen.push(i) > 3) break; await wait(1500); } }
    console.log(own ? 'own song' : 'week 1', 'path:', path.slice(0, 60).map(x => x.slice(0, 34)).join(' > ')); await shot(`tabwalk-${own}`); console.log(s.errors.slice(0, 2)); await s.close();
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
