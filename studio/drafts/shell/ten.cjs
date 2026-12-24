// node studio/drafts/shell/ten.cjs FOLDER [1440x900,...]   ten moments of somebody who has never seen the studio, one picture each
const { open } = require('../../test/page.cjs'), path = require('path'), fs = require('fs'), dir = path.resolve(process.argv[2] || 'ten'), sizes = (process.argv[3] || '1200x800,1440x900,1920x1080').split(','); fs.mkdirSync(dir, { recursive: true });
const services = () => {
  const sample = async (turns, o = {}) => { const t = (o.tools || []).find(x => x.name === 'change'); if (t) await t.execute({ title: 'More bounce in the bass', ops: [{ op: 'level', tracks: 'Bass', db: 2 }, { op: 'level', tracks: 'Drums', db: -1.5 }] }); return { text: 'The bass is louder and the drums make room for it.' }; };
  sample.limits = async () => ({ maxPromptBytes: 262144, tools: { maxCount: 16 } }); sample.json = async () => ({}); window.mockMore = { ...window.mockMore, sample, desktop: Object.freeze({ install: { state: async () => 'installed' } }) };
};
const run = async size => {
  const [width, height] = size.split('x').map(Number), t = await open({ width, height, claude: true, fresh: true, init: services }), { page } = t, ev = (f, a) => page.evaluate(f, a), wait = ms => page.waitForTimeout(ms); let n = 0; page.setDefaultTimeout(20000); await page.waitForFunction(() => window.studio?.booted); await wait(700);
  const pic = async name => { await page.screenshot({ path: path.join(dir, `${size}-${String(++n).padStart(2, '0')}-${name}.png`) }); }, step = async (name, f) => { try { await f(); } catch (e) { console.log(size, name, String(e).slice(0, 200)); } await pic(name); };
  await step('start', async () => {});
  await step('style', async () => { await page.click('.tile[data-style=pop]'); await page.waitForFunction(() => studio.player.playing); await wait(1800); });
  await step('note', async () => { await ev(() => { const c = studio.project.clips.find(c => { const q = studio.index.pats.get(c.p); return studio.index.tracks.get(q.track).kind === 'notes' && q.notes.length > 4; }); studio.do.blocks.open(c.id); }); await wait(500); const p = await ev(() => { const v = studio.views.notes, o = v.open, m = o.q.notes.find(n => v.x(n.t) > v.gutter + 20), r = v.stick.getBoundingClientRect(), row = v.rowOf(o, m); return { x: r.left + v.x(m.t) + 14, y: r.top + v.y(row) + v.rowH / 2, h: v.rowH }; }); await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p.x, p.y - p.h, { steps: 4 }); await page.mouse.move(p.x, p.y - 2 * p.h, { steps: 4 }); await page.mouse.up(); await wait(900); });
  await step('sound', async () => { await page.click('#rail [data-v=sounds]'); await page.fill('#sounds-words', 'warm piano'); await page.waitForSelector('.sounds li .hear'); await page.click('.sounds li .hear'); await wait(1200); await page.click('.sounds li .use'); await wait(700); });
  await step('ask', async () => { await page.click('#rail [data-v=chat]'); await page.fill('.chat textarea', 'this needs more bounce, what would you do?'); await page.press('.chat textarea', 'Enter'); await page.waitForFunction(() => studio.takes.open); await wait(1200); });
  await step('heard', async () => { await page.click('#take .seg button >> nth=0'); await wait(1200); });
  await step('built', async () => { await page.click('.takes-keep').catch(() => {}); await wait(900); for (let k = 0; k < 6 && await ev(() => studio.project.sections.length < 5); k++) { if (await page.isVisible('.takes-keep')) { await page.click('.takes-keep'); await wait(900); } await page.click('#next button.main'); await wait(1300); } });
  await step('finished', async () => { if (await page.isVisible('.takes-keep')) { await page.click('.takes-keep'); await wait(900); } await page.click('#rail [data-v=doctor]'); await page.click('.doctor button:has-text("Finish the sound")'); await page.waitForFunction(() => studio.takes.open?.tool === 'doctor', null, { timeout: 60000 }); await wait(1200); });
  await step('words', async () => { await page.click('.takes-keep'); await wait(900); await page.click('#desks [data-v=words]'); await wait(900); });
  await step('video', async () => { await page.click('#rail [data-v=clip]'); await wait(4000); });
  console.log(size, 'errors', t.errors.slice(0, 3)); await t.close();
};
Promise.all(sizes.map(run)).then(() => process.exit(0));
