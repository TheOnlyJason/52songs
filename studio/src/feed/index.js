import { icon } from '../ui.js';
export function install(app) {
  let open = null; const modules = Promise.all([import('./stage.js'), import('./dress.js')]); modules.catch(() => {});
  /** the notes in the recording that plays, null when there is none; undefined: another song was opened, or it takes too long */
  const heard = async () => {
    const { week } = app.project, look = () => app.ghost?.next?.sung(app.project) ?? null; let l = look(); if (l === 'busy') app.say('Finding the notes in your recording');
    for (let k = 0; l === 'busy' && k < 600; k++) { await new Promise(r => setTimeout(r, 100)); if (app.project.week !== week) return undefined; l = look(); } if (l === 'busy') { app.say('Finding the notes takes too long. Try again in a moment'); return undefined; } return l;
  };
  const start = async () => {
    if (open) return; app.player.pause(); if (!app.player.allow()) return void app.say('This browser cannot play the studio\'s sounds'); const waking = app.player.wake(); waking.catch(() => {}); const [{ Feed }, { tuneOf }] = await modules; if (open) return; const sung = await heard(); if (open || sung === undefined) return;
    if (!tuneOf(app.project, sung)) { app.say('There is no tune in this song yet. Play, draw or hum one first'); return; } const shut = app.shell.stage({ name: 'Your tune in 16 styles', open(host) { open = app.feed.stage = new Feed(host, { app, sung, shut: () => shut() }); return { closed() { open.closed(); open = app.feed.stage = null; } }; } });
  };
  app.feed = { start, stage: null }; app.adds.more.push(() => [{ label: 'My tune in 16 styles', run: start }]);
  app.shell.side({ id: 'feed', name: 'My tune in 16 styles', short: 'Styles', icon: 'loop', order: 55, help: 'Plays the tune of your song as trap, lo-fi, house and 13 other styles, one after the other without a gap. Swipe or use the arrow keys, and keep the one you like.', open(host) { host.innerHTML = `<p>What does your tune want to be? It plays on while you swipe up through 16 styles, always from the same beat. Swipe sideways for other chords, tap twice to keep one.</p><button type="button" class="main feed-start">${icon('play')}<span>Play my tune</span></button>`; host.querySelector('.feed-start').onclick = start; } });
}
