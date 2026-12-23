// Live Jam: a band that hears you. README.md in this folder says how it works.
import { icon } from '../ui.js';
export function install(app) {
  let stand = null, stage = null;
  const start = async () => {
    if (stage) return; app.player.pause(); const [{ Stand }, { Stage }] = await modules; stand ||= new Stand(); const shut = app.shell.stage({ name: 'Live Jam', open(host) { stage = new Stage(host, { stand, shut: () => shut(), make: app.songs?.start && (async song => { const week = `o${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`; await app.songs.start({ ...song, week, src: week, title: app.songs.free?.(song.title) || song.title }); shut(); app.say('Your jam is a song now. It is in the song menu, under My songs'); }) }); app.jam.stage = stage; return { closed() { stage.closed(); stage = app.jam.stage = null; } }; } });
  };
  const modules = Promise.all([import('./stand.js'), import('./stage.js')]); modules.catch(() => {});
  app.jam = { start, stage: null };
  app.shell.side({ id: 'jam', name: 'Live Jam', short: 'Jam', icon: 'jam', order: 60, help: 'A band that listens. Play on the keys of the computer or on the screen: the drummer finds your tempo, the bass comes in when the key is clear, the keys fill what you leave free. Play harder and the band opens up.', open(host) {
    host.innerHTML = `<p>A band that listens. Play a riff that goes round, on the keys of your computer or on the screen. The drummer finds your beat, the bass comes in when the key is clear, and the more you play, the more they give.</p><button type="button" class="jam-start">${icon('jam')}<span>Start a jam</span></button>`; host.querySelector('.jam-start').onclick = start;
  } });
}
