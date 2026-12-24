process.chdir(__dirname);
const path = require('path');
const { open } = require(process.env.FIXED ? '/tmp/claude-0/s/704629355729/scratchpad/joints/sound/fixed/studio/test/page.cjs' : '/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs');
// every node that is connected to a loudspeaker is also connected to an analyser of ours: what is heard, whoever plays it
const tap = () => {
  const real = AudioNode.prototype.connect; window.taps = [];
  AudioNode.prototype.connect = function (to, ...r) {
    if (to instanceof AudioDestinationNode && !(this.context instanceof OfflineAudioContext)) { const c = this.context; let t = window.taps.find(x => x.c === c); if (!t) { const a = c.createAnalyser(); a.fftSize = 2048; t = { c, a, w: new Float32Array(2048) }; window.taps.push(t); } real.call(this, t.a); }
    return real.call(this, to, ...r);
  };
  const off = AudioNode.prototype.disconnect; AudioNode.prototype.disconnect = function (to, ...r) { if (to instanceof AudioDestinationNode) { const t = window.taps.find(x => x.c === this.context); if (t) try { off.call(this, t.a); } catch {} } return to === undefined ? off.call(this) : off.call(this, to, ...r); };
  window.loud = () => window.taps.map(t => { if (t.c.state !== 'running') return 0; t.a.getFloatTimeDomainData(t.w); let m = 0; for (const x of t.w) m = Math.max(m, Math.abs(x)); return m; });
  /** highest value of what comes out, over ms, all contexts */
  window.listen = async (ms = 1000) => { const end = performance.now() + ms; let m = 0, by = []; while (performance.now() < end) { loud().forEach((v, i) => { by[i] = Math.max(by[i] || 0, v); m = Math.max(m, v); }); await new Promise(r => setTimeout(r, 15)); } return { peak: +m.toFixed(4), by: by.map(x => +x.toFixed(4)) }; };
  window.whose = () => { const v = studio.player, p = v.project; return p === studio.project ? 'song' : p === studio.clip?.panel?.live.clip?.p ? 'clip' : p === studio.songs.preview.demo ? `style ${p.genre}` : p === studio.feed?.stage?.version?.() ? `feed ${studio.feed.stage.look.id}` : p === studio.tunes?.stage?.project ? 'tune' : p === studio.ghost?.next?.heard?.made?.project ? 'next' : studio.takes?.compare?.on?.songs?.includes(p) ? 'compare' : `other (${p.title}, ${p.tracks.length} tracks, ${p.clips.length} clips)`; };
  window.snap = () => { const v = studio.player, s = studio.state, b = document.querySelector('#play'); const bar = studio.project?.bar || 4; return { on: v.playing, whose: whose(), live: v.live === v.project, status: v.status, pos: +v.position.toFixed(2), rest: +v.rest.toFixed(2), home: +v.home.toFixed(2), spot: studio.spot === null ? null : +studio.spot?.toFixed(2), at: document.querySelector('#pos').textContent, button: b.getAttribute('aria-label') || b.textContent, loop: v.loop && v.loop.slice(0, 2), pattern: v.pattern, stateLoop: s.loop && s.loop.slice(0, 2), looping: s.looping, mode: s.mode, week: s.week, vol: v.volume, evened: +v.evened.toFixed(3), ahead: v.ahead ?? null, trying: Boolean(v.trying), endless: Boolean(v.endless), round: Boolean(v.round), leave: Boolean(v.leave), guarded: Object.hasOwn(v, 'play'), elsewhere: Boolean(studio.elsewhere), tool: s.tool, desk: s.desk, bpm: studio.project.bpm, say: document.querySelector('#say.on')?.innerText?.replace(/\s+/g, ' ') || '' }; };
};
async function start(o = {}) {
  const t = await open({ width: 1366, height: 800, claude: true, ...o, init: undefined, path: 'test/none' }), { page } = t; await page.addInitScript(tap); if (o.init) await page.addInitScript(o.init);
  await page.route(/fonts\.(googleapis|gstatic)/, r => r.abort()); await page.goto(`${t.url}${o.path || 'index.html'}`); t.errors.length = 0; page.setDefaultTimeout(o.patience || 8000);
  page.on('pageerror', e => console.log('   PAGE ERROR', (e.stack || e.message).split('\n').slice(0, 7).join(' < ').slice(0, 900))); await page.waitForFunction(() => window.studio?.booted, null, { timeout: 40000 }); await page.evaluate(() => studio.tools); const ev = (f, a) => page.evaluate(f, a);
  return { t, page, ev, snap: () => ev(() => snap()), listen: ms => ev(m => listen(m), ms), wait: ms => page.waitForTimeout(ms), close: () => t.close(), sounds: (min = 0.005, ms = 15000) => page.waitForFunction(m => Math.max(0, ...loud()) > m, min, { timeout: ms }).then(() => true, () => false) };
}
const show = (what, x) => console.log(`${what}: ${typeof x === 'string' ? x : JSON.stringify(x)}`);
const pick = (s, ...k) => Object.fromEntries(k.map(x => [x, s[x]]));
const run = (fn, limit = (+process.env.LONG || 175) * 1000 - 5000) => { const timer = setTimeout(() => { console.log('TIME LIMIT'); process.exit(3); }, limit); fn().then(() => { clearTimeout(timer); process.exit(0); }, e => { console.log('BROKE', e.stack || e); process.exit(2); }); };
module.exports = { start, show, pick, run };
/** a press on the name of section i above the timeline opens its menu, as a person does it */
async function sectionMenu(s, i) {
  const { page, ev } = s; await ev(i => { const v = studio.views.song, q = studio.project.sections[i]; if (v.x(q.t) < v.gutter || v.x(q.t) + 30 > v.W) v.zoomTo(Math.max(q.t - 8, 0), q.t + q.len + 8); }, i); await page.waitForTimeout(250);
  const box = await page.locator('#song .stick canvas').first().boundingBox(), at = await ev(i => { const v = studio.views.song, q = studio.project.sections[i]; return { x: Math.max(v.x(q.t), v.gutter) + 14, y: v.mini + v.parts / 2 }; }, i); await page.mouse.click(box.x + at.x, box.y + at.y); await page.waitForTimeout(150); return ev(() => document.querySelector('#menu').hidden ? 'no menu' : document.querySelector('#menu').innerText.replace(/\s*\n\s*/g, ' | '));
}
/** a click on the bar numbers above the timeline at this beat */
async function ruler(s, beat) {
  const { page, ev } = s; await ev(b => { const v = studio.views.song; if (v.x(b) < v.gutter + 5 || v.x(b) > v.W - 5) v.zoomTo(Math.max(b - 16, 0), b + 32); }, beat); await page.waitForTimeout(250);
  const box = await page.locator('#song .stick canvas').first().boundingBox(), at = await ev(b => { const v = studio.views.song; return { x: v.x(b) + 1, y: v.mini + v.parts + v.bars / 2 }; }, beat); await page.mouse.click(box.x + at.x, box.y + at.y);
}
Object.assign(module.exports, { sectionMenu, ruler });
