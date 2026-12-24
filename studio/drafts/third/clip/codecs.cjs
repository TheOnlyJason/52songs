// which encoders this Chromium has
const { open } = require('/tmp/claude-0/s/704629355729/scratchpad/online/studio/test/page.cjs');
(async () => {
  const t = await open({ width: 600, height: 400, claude: true }), { page } = t; console.log(await t.browser.version());
  console.log(JSON.stringify(await page.evaluate(async () => {
    const out = { ua: navigator.userAgent, video: {}, audio: {}, rec: {}, gpu: !!navigator.gpu, cores: navigator.hardwareConcurrency };
    for (const codec of ['avc1.42001f', 'avc1.42E01E', 'avc1.4d0028', 'avc1.640028', 'avc1.64002a', 'avc1.640032', 'hvc1.1.6.L123.B0', 'vp8', 'vp09.00.40.08', 'vp09.00.41.08', 'av01.0.08M.08', 'av01.0.09M.08']) for (const hw of ['no-preference', 'prefer-hardware', 'prefer-software']) { try { const r = await VideoEncoder.isConfigSupported({ codec, width: 1080, height: 1920, bitrate: 8e6, framerate: 30, hardwareAcceleration: hw }); (out.video[codec] ||= []).push(hw + ':' + r.supported); } catch (e) { (out.video[codec] ||= []).push(hw + ':' + e.name + ' ' + e.message.slice(0, 60)); } }
    for (const [codec, rate] of [['mp4a.40.2', 44100], ['mp4a.40.2', 48000], ['opus', 48000], ['opus', 44100], ['flac', 44100], ['mp3', 44100], ['vorbis', 44100], ['pcm-s16', 44100]]) { try { const r = await AudioEncoder.isConfigSupported({ codec, sampleRate: rate, numberOfChannels: 2, bitrate: 192000 }); out.audio[codec + ' ' + rate] = r.supported; } catch (e) { out.audio[codec + ' ' + rate] = e.name + ' ' + e.message.slice(0, 60); } }
    for (const m of ['video/mp4', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs="avc1.640028,mp4a.40.2"', 'video/mp4;codecs=avc1.42E01E,opus', 'video/mp4;codecs=vp9,opus', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=h264,opus', 'video/webm;codecs=av1,opus', 'video/webm']) out.rec[m] = MediaRecorder.isTypeSupported(m);
    return out;
  }), null, 1)); await t.close();
})().catch(e => { console.error(e); process.exit(1); });
