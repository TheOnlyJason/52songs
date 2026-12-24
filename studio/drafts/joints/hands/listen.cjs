// A friend opens the link: name and Play. A click on the empty background, then keys
const { start, limit } = require('./lib.cjs'); limit(170);
(async () => {
  for (const size of ['big', 'phone']) {
    const s = await start(size, { fresh: true, path: 'index.html#week-12' }); const { page, ev, shot, wait } = s; await wait(500); await shot(`listen-${size}`); console.log(size, 'listening page', await ev(() => document.body.classList.contains('listening')), 'focus', await ev(() => document.activeElement.className));
    const box = page.viewportSize(); await page.mouse.click(box.width - 30, 60); await wait(200); console.log('  after a click on the background: focus', await ev(() => document.activeElement.className || document.activeElement.tagName));
    const st = () => ev(() => ({ clips: studio.project.clips.length, sel: studio.state.sel.size, dialog: [...document.querySelectorAll('dialog[open]')].map(d => d.id || d.className).join(), menu: !document.querySelector('#menu').hidden, looping: studio.state.looping, playing: studio.player.playing || studio.player.status === 'loading', say: say_(), draw: studio.state.draw, bpm: studio.project.bpm, tool: studio.state.tool }));
    for (const k of ['f', 'Escape', '?', 'Escape', 'n', 'Escape', 'l', 'Control+a', 'Backspace', 'F6', 't', 't', 't', 't', 'r']) { const a = await st(); await page.keyboard.press(k); await wait(k === 't' ? 330 : 500); const b = await st(), d = Object.keys(b).filter(x => JSON.stringify(a[x]) !== JSON.stringify(b[x])); console.log(`  ${k.padEnd(10)} ${d.map(x => `${x}: ${a[x]} -> ${b[x]}`).join(' | ') || 'nothing'}`); if (k === 'f' || k === '?' || k === 'n' || k === 'Backspace') await shot(`listen-${size}-${k === '?' ? 'help' : k}`); }
    await wait(1500); await shot(`listen-${size}-end`); console.log('  end', await st(), s.errors.slice(0, 3)); await s.close();
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
