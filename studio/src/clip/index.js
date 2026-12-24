const SAY = 'The hook as a vertical video to post: the words in time with the voice, a picture made of the song. The white bracket on the timeline shows the stretch; drag it or its ends.';
export function install(app) {
  let clip = null, coming = null, wanted = null; const ready = host => coming ||= import('./panel.js').then(m => { clip = app.clip.panel = new m.Clip(app, host); if (wanted) clip.take(wanted); wanted = null; return clip; }), show = section => { if (section !== undefined) { if (clip) clip.take(section); else wanted = section; } app.shell.show('clip'); };
  app.clip = { show, panel: null };
  app.shell.side({ id: 'clip', name: 'Clip', icon: 'clip', order: 46, help: SAY, open: host => {
    // sound may only start in the click itself, and the panel is still on its way then
    const pressed = () => navigator.userActivation?.isActive ?? true; let open = false, go = false; const run = () => ready(host).then(c => { if (open) c.show(go); go = false; }).catch(e => { console.error(`clip: ${e.stack || e}`); coming = null; host.textContent = 'This panel did not arrive. Is the connection working? Close it and open it again.'; });
    return { shown() { open = true; go = pressed() && app.booted; if (go) app.player.allow(); run(); }, hidden() { open = false; clip?.hide(); } };
  } });
  app.adds.section.push(i => { const s = app.project.sections[i]; return [{ label: 'Make a clip', run: () => show(s) }]; });
  app.adds.export.push(() => [{ label: 'The hook as a video to post', run: () => show() }]);
  app.adds.find.push(() => [{ id: 'clip', label: 'Clip: the hook as a video to post', icon: 'clip', words: 'tiktok reel reels shorts instagram youtube video mp4 lyric lyrics words visualizer vertical film post caption hashtag hashtags cover artwork thumbnail text viral', run: () => show() }]);
}
