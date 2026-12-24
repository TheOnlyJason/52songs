const { start, limit } = require('./lib.cjs'), fs = require('fs'), path = require('path'); limit(400);
const LIB = fs.readFileSync(path.join(__dirname, 'cover.js'), 'utf8'), sizes = (process.argv[2] || 'big,low,phone,side').split(','), what = process.argv[3] || 'plain';
const SAMPLE = () => { const sample = async () => ({ text: 'A line that sings, a line that rings\nNext: more', stop: 'end' }); sample.limits = async () => ({ maxPromptBytes: 262144, tools: { maxCount: 16 } }); sample.json = async () => ({}); window.mockMore = { sample }; };
(async () => {
  for (const size of sizes) {
    const s = await start(size, { init: SAMPLE }); const { page, ev, shot, wait } = s; await page.evaluate(LIB);
    const tell = async name => { const l = await ev(() => cover()), c = await ev(() => cutText().filter(x => x[0] === 'cut')); if (l.length || c.length) console.log(`${size} ${name}\n   ${l.map(x => x.join(' | ')).concat(c.map(x => x.join(' | '))).join('\n   ')}`); };
    if (what === 'take') await ev(() => { const a = studio; a.takes.propose({ tool: 'arrange', title: 'Another shape of the song', versions: [{ title: 'Club', project: { ...a.project, mix: { vol: 0.9 }, tracks: a.project.tracks.map((x, i) => i < 3 ? { ...x, vol: 0.6 } : x) } }, { title: 'Pop', project: { ...a.project, mix: { vol: 0.8 } } }] }); }); await wait(800);
    for (const d of await ev(() => [...studio.shell.desks.values()].filter(d => !d.when || d.when()).map(d => d.id))) { await ev(id => { studio.shell.hide(); studio.shell.go(id); }, d); await wait(500); await tell(`desk ${d}`); await shot(`cover-${what}-${size}-desk-${d}`); }
    await ev(() => studio.shell.go('notes'));
    for (const d of await ev(() => [...studio.shell.tools.keys()])) { await ev(id => studio.shell.show(id), d); await wait(d === 'clip' ? 2500 : 700); await tell(`tool ${d}`); await shot(`cover-${what}-${size}-tool-${d}`); await ev(() => { const b = document.querySelector('#tool-body'); b.scrollTop = 1e6; for (const e of b.querySelectorAll('*')) if (e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = 1e6; }); await wait(200); await tell(`tool ${d}, scrolled to its end`); await shot(`cover-${what}-${size}-tool-${d}-end`); }
    console.log(size, 'errors', s.errors.slice(0, 4)); await s.close();
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
