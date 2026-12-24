// node trial.cjs JOBS.json   like render.cjs, with the patched compile.js and the trial drums in the page. job: {proj, out, finish?: true, aim?: {...}, parts?, from?, to?}
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs'), fs = require('fs'), http = require('http'), patched = require('./compile-patch.cjs');
const R = '/tmp/claude-0/s/704629355729/scratchpad/third/record';
(async () => {
  const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).filter(j => process.env.AGAIN || !fs.existsSync(`${R}/wav/${j.out}.f32`)); if (!jobs.length) return console.log('nothing to do');
  const srv = http.createServer((q, r) => { if (q.method === 'OPTIONS') { r.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }); return r.end(); } const name = decodeURIComponent(q.url.slice(1)), f = fs.createWriteStream(`${R}/wav/${name}.part`); q.pipe(f); f.on('finish', () => { fs.renameSync(`${R}/wav/${name}.part`, `${R}/wav/${name}`); r.writeHead(200, { 'Access-Control-Allow-Origin': '*' }); r.end('ok'); }); }); await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const port = srv.address().port;
  const t = await open({ width: 900, height: 700, claude: true }), { page } = t; const code = patched(); await page.route('**/compile.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: code })); await page.route('**/trykit/*', r => r.fulfill({ status: 200, contentType: 'audio/wav', body: fs.readFileSync(`${R}/kit/${r.request().url().split('/').pop()}`) })); await page.reload(); t.errors.length = 0;
  await page.waitForFunction(() => window.studio?.booted, null, { timeout: 60000 }); page.on('console', m => { if (/warn/.test(m.type())) console.log('  page:', m.text().slice(0, 200)); });
  for (const j of jobs) {
    const t0 = Date.now(), p = JSON.parse(fs.readFileSync(j.proj.includes('/') ? j.proj : `${R}/proj/${j.proj}`, 'utf8'));
    try {
      const r = await page.evaluate(async ([p, j, port]) => {
        const [{ renderSong, renderParts }, { prepare }, { finish }] = await Promise.all([import('/render.js'), import('/model.js'), import('/doctor/finishing.js')]); let q = prepare(p), mark = null, put = async (name, l, r) => { const x = new Float32Array(l.length * 2); for (let i = 0; i < l.length; i++) { x[2 * i] = l[i]; x[2 * i + 1] = r[i]; } const a = await fetch(`http://127.0.0.1:${port}/${encodeURIComponent(name)}.f32`, { method: 'POST', body: new Blob([x]) }); if (!a.ok) throw new Error('not stored'); };
        if (j.finish) { const f = await finish(q); q = prepare(f.project); mark = f.mark; }
        if (j.parts || j.from !== undefined) { const a = await renderParts(q, { from: j.from ?? 0, to: j.to ?? q.length, tail: j.tail ?? 1, ...(j.parts ? {} : { tracks: [] }), ...(Array.isArray(j.parts) ? { tracks: j.parts } : {}), whole: Boolean(j.whole) }); await put(j.out, ...a.mix); if (a.whole) await put(`${j.out}~~whole`, ...a.whole); if (j.parts) for (const [k, [l, r]] of Object.entries(a.tracks)) await put(`${j.out}~${k}`, l, r); return { secs: a.mix[0].length / a.rate, tracks: Object.keys(a.tracks), mark }; }
        const a = await renderSong(q); await put(j.out, a.left, a.right); return { secs: a.left.length / a.rate, mark, project: j.finish ? JSON.stringify(q) : null };
      }, [p, j, port]);
      if (r.project) { fs.writeFileSync(`${R}/proj/${j.out}.json`, r.project); delete r.project; } console.log(j.out, JSON.stringify(r).slice(0, 420), `${((Date.now() - t0) / 1000).toFixed(1)} s`);
    } catch (e) { console.log(`BROKE ${j.out} ${e.message.slice(0, 300)}`); }
  }
  if (t.errors.length) console.log('errors', t.errors.slice(0, 4)); await t.close(); srv.close();
})().catch(e => { console.log(`BROKE ${e.stack}`); process.exit(1); });
