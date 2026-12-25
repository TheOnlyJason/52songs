import { bring, sorry } from '../arrive.js';

const SAY = 'The hook as a vertical video to post: the words in time with the voice, a picture made of the song. The white bracket on the timeline shows the stretch: drag it or its ends, or press the name of another section.';
export function install(app) {
  let clip = null, coming = null, wanted = null; const ready = host => coming ||= bring('clip/panel.js').then(m => { clip = app.clip.panel = new m.Clip(app, host); if (wanted) clip.take(wanted); wanted = null; return clip; }), show = section => { if (section !== undefined) { if (clip) clip.take(section); else wanted = section; } app.shell.show('clip'); };
  app.clip = { show, panel: null };
  app.shell.side({ id: 'clip', name: 'Clip', icon: 'clip', order: 46, help: SAY, open: host => {
    // sound may only start in the click itself, and the panel is still on its way then
    const pressed = () => navigator.userActivation?.isActive ?? true; let open = false, go = false; const run = () => ready(host).then(c => { if (open) c.show(go); go = false; }).catch(e => { console.error(`clip: ${e.stack || e}`); coming = null; host.textContent = 'This panel did not arrive. Is the connection working? Close it and open it again, or load the page again.'; });
    return { shown() { open = true; go = pressed() && app.booted; if (go) app.player.allow(); run(); }, hidden() { open = false; clip?.hide(); } };
  } });
  const part = about => { app.player.pause(); bring('clip/part.js').then(m => m.partSheet(app, about)).catch(sorry); }, bars = (a, b) => { const { bar } = app.project, x = Math.floor(a / bar + 0.01) + 1, y = Math.max(Math.ceil(b / bar - 0.01), x); return x === y ? `Bar ${x}` : `Bars ${x} to ${y}`; };
  app.adds.section.push(i => { const s = app.project.sections[i]; return [{ label: 'Make a clip', run: () => show(s) }, saves() && { label: 'Save as a sound file', run: () => part({ from: s.t, to: s.t + s.len, name: s.name }) }]; });
  app.adds.block.push(() => { const x = app.index, own = [...app.state.sel].map(id => x.clips.get(id)).filter(Boolean); if (!own.length) return []; const { bar } = app.project, from = Math.max(Math.floor(Math.min(...own.map(c => c.t)) / bar + 0.01) * bar, 0), to = Math.ceil(Math.max(...own.map(c => c.t + c.len)) / bar - 0.01) * bar; return [saves() && { label: 'Save as a sound file', run: () => part({ from, to, name: bars(from, to), tracks: [...new Set(own.map(c => x.pats.get(c.p).track))] }) }]; });
  const saves = () => app.saves?.() !== false;
  app.adds.export.push(() => [saves() && app.state.loop && { label: `Only the marked part, ${bars(...app.state.loop).toLowerCase()}`, run: () => part({ from: app.state.loop[0], to: app.state.loop[1], name: app.project.sections.find(s => Math.abs(s.t - app.state.loop[0]) < 1e-3 && Math.abs(s.len - app.state.loop[1] + app.state.loop[0]) < 1e-3)?.name || bars(...app.state.loop) }) }, { label: 'The hook as a video to post', run: () => show() }]);
  app.adds.find.push(() => [{ id: 'clip', label: 'Clip: the hook as a video to post', icon: 'clip', words: 'tiktok reel reels shorts instagram youtube video mp4 lyric lyrics words visualizer vertical film post caption hashtag hashtags cover artwork thumbnail text viral', run: () => show() }]);
}
