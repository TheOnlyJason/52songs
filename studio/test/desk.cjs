// A computer with loudspeakers and microphones of its own for Chromium, which otherwise plays into nothing: PulseAudio with outputs that only keep time. desk({rate, out, mics}) -> {page(url), pactl, stall(ms), sleep(ms), close}
// out: {name: rate}. mics: {name: {from: output it hears, rate, label}}. `rate` is the one the system gives to programs
const { spawn, execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), wait = ms => new Promise(r => setTimeout(r, ms));
exports.desk = async ({ rate = 48000, out = { speakers: rate }, mics = {} } = {}) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-')), kids = [], env = { ...process.env, HOME: dir, XDG_RUNTIME_DIR: dir, PULSE_SERVER: `unix:${dir}/sound`, DISPLAY: `:${500 + process.pid % 400}` }, start = (cmd, args) => { const p = spawn(cmd, args, { env, stdio: 'ignore' }); kids.push(p); return p; };
  fs.mkdirSync(`${dir}/.config/pulse`, { recursive: true }); fs.writeFileSync(`${dir}/.config/pulse/daemon.conf`, `default-sample-rate = ${rate}\nalternate-sample-rate = ${rate}\n`);
  const pulse = start('pulseaudio', ['-n', '--exit-idle-time=-1', '--daemonize=no', '--high-priority=no', '--realtime=no', ...Object.entries(out).flatMap(([n, r]) => ['-L', `module-null-sink sink_name=${n} rate=${r} channels=2 sink_properties=device.description=${n}`]), ...Object.entries(mics).flatMap(([n, m]) => ['-L', `module-remap-source source_name=${n} master=${m.from}.monitor rate=${m.rate} channels=1 master_channel_map=front-left channel_map=mono source_properties="device.description='${m.label}'"`]), '-L', `module-native-protocol-unix auth-anonymous=1 socket=${dir}/sound`, '-L', 'module-rescue-streams']);
  start('Xvfb', [env.DISPLAY, '-screen', '0', '1500x950x24', '-nolisten', 'tcp']); await wait(1200); const pactl = (...a) => execFileSync('pactl', a, { env }).toString();
  const { chromium } = require('playwright'), browser = await chromium.launch({ headless: false, env, ignoreDefaultArgs: ['--mute-audio'], args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--no-sandbox'] });
  const signal = (ids, s) => { for (const id of ids) try { process.kill(id, s); } catch { /* gone */ } };
  return { browser, pactl,
    page: async (url, init) => { const p = await (await browser.newContext({ viewport: { width: 1366, height: 800 }, permissions: ['microphone'] })).newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); p.errors = errors; p.setDefaultTimeout(30000); await p.addInitScript(() => { try { localStorage.setItem('52songs-studio/seen', '1'); } catch { /* a page without storage */ } }); if (init) await p.addInitScript(init); await p.goto(url); return p; },
    /** the loudspeaker stops for a while, as when headphones connect */
    stall: async ms => { signal([pulse.pid], 'SIGSTOP'); await wait(ms); signal([pulse.pid], 'SIGCONT'); },
    /** nothing runs for a while, as when the lid is closed */
    sleep: async ms => { const { processInfo } = await (await browser.newBrowserCDPSession()).send('SystemInfo.getProcessInfo'), ids = [...processInfo.map(x => x.id), pulse.pid]; signal(ids, 'SIGSTOP'); await wait(ms); signal(ids, 'SIGCONT'); },
    close: async () => { await browser.close().catch(() => {}); for (const k of kids.reverse()) k.kill(); await wait(200); fs.rmSync(dir, { recursive: true, force: true }); } };
};
