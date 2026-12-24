const { open } = require('../page.cjs'), fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process'); let bad = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) bad++; };
const DIR = path.join(__dirname, '../../vendor/samples');
(async () => {
  const t = await open({}), { page } = t; await page.waitForFunction(() => window.studio?.booted); const names = fs.readdirSync(DIR); ok(names.length > 60 && names.every(n => n.endsWith('.txt')), `${names.length} packed sounds`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wav-')); let wrong = [];
  for (const n of names.filter((_, i) => i % 6 === 0).concat('mda_piano.txt')) {
    fs.writeFileSync(`${tmp}/x.flac`, Buffer.from(fs.readFileSync(path.join(DIR, n), 'utf8'), 'base64')); execFileSync('sox', [`${tmp}/x.flac`, `${tmp}/x.wav`]); const wav = fs.readFileSync(`${tmp}/x.wav`).toString('base64');
    const same = await page.evaluate(async ([n, b64]) => { const ctx = window.quiet ||= new OfflineAudioContext(2, 44100, 44100), a = await ctx.decodeAudioData(Uint8Array.from(atob(await (await fetch(`/vendor/samples/${n}`)).text()), c => c.charCodeAt(0)).buffer), b = await ctx.decodeAudioData(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer); return a.length === b.length && a.numberOfChannels === b.numberOfChannels && Array.from({ length: a.numberOfChannels }, (_, c) => { const x = a.getChannelData(c), y = b.getChannelData(c); return x.every((v, i) => v === y[i]); }).every(Boolean); }, [n, wav]); if (!same) wrong.push(n);
  }
  ok(!wrong.length, `they decode to exactly the numbers of a WAV ${wrong}`); fs.rmSync(tmp, { recursive: true });
  await page.addInitScript(() => performance.setResourceTimingBufferSize(5000));   // the browser lists only the first 250 files, and the page has more
  const asked = []; page.on('request', r => asked.push(r.url())); await page.reload(); await page.waitForFunction(() => window.studio?.booted); await page.waitForFunction(() => performance.getEntriesByName(`${location.origin}/vendor/samples/guit_e_fifths.txt`).length); await page.waitForLoadState('networkidle');
  const before = asked.length; await page.click('#play'); await page.waitForFunction(() => studio.player.peak > 0.001, null, { timeout: 9000 }); ok(!asked.slice(before).some(u => /samples|scsynth/.test(u)), `Play finds its sounds already there ${asked.slice(before)}`); ok(!t.errors.length, `no errors ${t.errors}`);
  await t.close(); console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
