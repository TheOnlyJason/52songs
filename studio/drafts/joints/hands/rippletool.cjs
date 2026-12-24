// a finished song, a tool open at the side, a note is moved: what does the line "Same in bars ..." lie on?
const { start, limit } = require('./lib.cjs'), fs = require('fs'), path = require('path'); limit(300); const LIB = fs.readFileSync(path.join(__dirname, 'cover.js'), 'utf8');
const SAMPLE = () => { const sample = async () => ({ text: 'x', stop: 'end' }); sample.limits = async () => ({ maxPromptBytes: 262144, tools: { maxCount: 16 } }); sample.json = async () => ({}); window.mockMore = { sample }; };
(async () => {
  for (const size of ['big', 'low']) { const s = await start(size, { init: SAMPLE }); const { page, ev, shot, wait } = s; await page.evaluate(LIB);
    for (const tool of ['chat', 'clip', 'arrange', 'sounds', 'record', 'doctor', 'takes', 'brain']) {
      await page.locator(`#rail [data-v=${tool}]`).scrollIntoViewIfNeeded(); await page.click(`#rail [data-v=${tool}]`); await wait(tool === 'clip' ? 2500 : 800); await ev(() => studio.player.pause()); await ev(() => { studio.set({ panel: 'song' }); const c = studio.index.lanes.get('bass')[4]; studio.do.blocks.open(c.id); const q = studio.index.pats.get(studio.state.pattern); studio.set({ notes: new Set([q.notes[3].i]) }); }); await wait(300);
      const before = new Set((await ev(() => cover())).map(x => x[1])); await page.locator('#note-up').click(); await wait(1500); const r = await ev(() => { const n = document.querySelector('#next'), a = n.getBoundingClientRect(); return n.hidden ? null : { text: document.querySelector('.next-text').textContent, at: [a.left, a.top, a.right, a.bottom].map(Math.round).join() }; }); const l = (await ev(() => cover())).filter(x => !before.has(x[1]) && /next|Next/.test(x[2])); console.log(size, tool, JSON.stringify(r), l.length ? `\n   ${l.map(x => x.join(' | ')).join('\n   ')}` : 'covers nothing'); await shot(`rippletool-${size}-${tool}`);
      await ev(() => { while (studio.model.canUndo) studio.model.undo(); studio.shell.hide(); studio.ghost.next.follow.quiet = false; studio.ghost.next.follow.refusals = 0; }); await wait(400);
    } console.log(s.errors.slice(0, 2)); await s.close(); }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
