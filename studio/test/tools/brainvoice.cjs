const { open } = require('../page.cjs'); let bad = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) bad++; };
(async () => {
  const t = await open({ width: 1366, height: 800 }), { page } = t; try {
    await page.waitForFunction(() => window.studio?.booted, null, { timeout: 15000 });
    const rec = async up => page.evaluate(async up => {
      const rate = 44100, line = [60, 62, 64, 65, 67, 69, 67, 71, 72, 67, 64, 62, 60, 64, 67, 60], x = new Float32Array(rate * line.length * 0.5); line.forEach((n, i) => { const f = 440 * 2 ** ((n + up - 69) / 12); for (let k = 0; k < rate * 0.44; k++) { const s = k / rate; let v = 0; for (let h = 1; h < 9; h++) v += Math.sin(2 * Math.PI * f * h * s) / h; x[Math.floor(i * rate * 0.5) + k] = v * 0.15 * Math.min(1, s * 40, (0.44 - s) * 40); } });
      const kept = await studio.record.store([x], rate, { name: 'Sung', bits: 16 }); studio.record.place([kept], { t: 48 * 4, role: 'vocal' }); return studio.project.tracks.at(-1).kind;
    }, up);
    ok(await rec(0) === 'audio', 'a recording lies in the song'); await page.evaluate(() => { const id = studio.project.tracks.find(t => t.role === 'vocal').id; studio.edit('mute', p => ({ ...p, tracks: p.tracks.map(t => t.id === id ? { ...t, mute: true } : t) })); studio.shell.show('brain'); });
    await page.waitForFunction(() => studio.brain.voices.found.size === 1, null, { timeout: 40000 }); await page.waitForTimeout(150); const out = await page.$eval('.brain .out', e => e.innerText); ok(/Sung is sung in C major, the song is in E major/.test(out), `the voice is in another key: ${out.replace(/\n/g, ' | ').slice(0, 160)}`); ok(!/muted/.test(out) && !/timeline/.test(out), 'the lead muted for it is left alone');
    await page.click('.brain [data-k^=follow-]'); await page.waitForTimeout(150); ok(await page.evaluate(() => studio.project.key === 'C major' && studio.project.tracks.find(t => t.role === 'bass').tr === -4 && !studio.brain.outstanding.some(x => x.voice)), 'the song goes to the voice, and the point is gone'); await page.evaluate(() => studio.undo()); ok(await page.evaluate(() => studio.project.key === 'E major'), 'Undo');
    ok(!t.errors.length, `no errors ${t.errors.join(' | ')}`);
  } catch (e) { ok(false, e.message.split('\n').slice(0, 3).join(' ')); } finally { await t.close(); } process.exit(bad ? 1 : 0);
})();
