// with a change open and scrolled to the very end: what is left of the last instrument, the last line of the words, the last channel row, and is M of the mixer hit?
const { start, limit } = require('./lib.cjs'); limit(170);
(async () => {
  for (const size of ['big', 'low', 'side', 'phone']) {
    const s = await start(size); const { page, ev, shot, wait } = s;
    await ev(() => { const a = studio; a.takes.propose({ tool: 'arrange', title: 'Another shape of the song', versions: [{ title: 'Club', project: { ...a.project, tracks: a.project.tracks.map((x, i) => i < 3 ? { ...x, vol: 0.6 } : x) } }] }); }); await wait(900);
    const bar = await ev(() => { const r = document.querySelector('#take').getBoundingClientRect(); return [r.top, r.bottom].map(Math.round); }); console.log(size, 'bar of the change', bar);
    await ev(() => { studio.set({ panel: 'song' }); studio.views.song.scroll.scrollTop = 1e6; }); await wait(400); console.log('  timeline: last instrument', await ev(() => { const h = [...document.querySelectorAll('.heads .head')].at(-1), r = h.getBoundingClientRect(), v = studio.views.song.host.getBoundingClientRect(); return { name: h.querySelector('.name').textContent, top: Math.round(r.top), bottom: Math.round(r.bottom), viewEnds: Math.round(v.bottom) }; }));
    await ev(() => studio.shell.go('words')); await wait(500); await ev(() => { const p = document.querySelector('.words .page'); p.scrollTop = 1e6; }); await wait(300); console.log('  words: last line', await ev(() => { const l = [...document.querySelectorAll('.words .ln')].at(-1), r = l.getBoundingClientRect(); return { text: l.innerText.replace(/\s+/g, ' ').slice(0, 30), top: Math.round(r.top), bottom: Math.round(r.bottom) }; })); await shot(`lastrow-${size}-words`);
    await ev(() => studio.shell.go('rack')); await wait(500); await ev(() => { document.querySelector('.rack .rows').scrollTop = 1e6; }); await wait(300); console.log('  rack: last row', await ev(() => { const l = [...document.querySelectorAll('.rack .rr')].at(-1), r = l.getBoundingClientRect(); return { text: l.innerText.replace(/\s+/g, ' ').slice(0, 20), top: Math.round(r.top), bottom: Math.round(r.bottom) }; })); await shot(`lastrow-${size}-rack`);
    console.log('  ', s.errors.slice(0, 2)); await s.close();
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
