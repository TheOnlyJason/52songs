import { bring, sorry } from '../arrive.js';
import { icon } from '../ui.js';
import { Reel } from './reel.js';
import { Ballot, stageOf } from './crowd.js';
export function install(app) {
  const reel = new Reel(); let stand = null, stage = null, ballot = null; const room = Promise.resolve(window.claude?.use?.('room')).catch(() => null);
  room.then(r => { if (!r) return; let told = null; r.onPeers(() => { const s = stageOf(r.peers()); if (s && s.peer !== told && !stage && !document.querySelector('.jam-crowd')) { told = s.peer; app.say('Somebody is jamming here right now', { label: 'Vote on the next move', run: () => app.shell.show('jam') }); } }, () => {}); });
  const start = async ({ list = false } = {}) => {
    if (stage) return; app.player.pause(); let parts; try { parts = await load(); } catch (e) { return sorry(e); } if (stage) return; const [{ Stand }, { Stage }] = parts; stand ||= new Stand(); if (stand.page !== app.player.volume) stand.loudness(stand.page = app.player.volume); const shut = app.shell.stage({ name: 'Live Jam', open(host) { stage = new Stage(host, { stand, reel, list, left: text => app.say(text, { label: 'Show them', run: () => start({ list: true }) }), shut: () => shut(), room, make: app.songs?.start && (async song => { const week = `o${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`; await app.songs.start({ ...song, week, src: week, title: app.songs.free?.(song.title) || song.title }); shut(); app.say('Your jam is a song now. It is in the song menu, under My songs'); }) }); app.jam.stage = stage; return { closed() { stage.closed(); stage = app.jam.stage = null; } }; } });
  };
  const load = quiet => Promise.all([bring('jam/stand.js', { quiet }), bring('jam/stage.js', { quiet })]); load(true).catch(() => {});
  // the recorded drums are two megabytes: on their way while somebody still reads what a jam is
  const ahead = () => load(true).then(() => Promise.all([bring('engine.js', { quiet: true, same: true }), bring('jam/kit.js', { quiet: true, same: true })])).then(([{ warm }, { stage }]) => warm(stage())).catch(() => {});
  app.jam = { start, stage: null, reel }; let forget = null;
  app.shell.side({ id: 'jam', name: 'Live Jam', short: 'Jam', icon: 'jam', order: 60, help: 'A band that listens. Play on the keys of the computer or on the screen: the drummer finds your tempo, the bass comes in when the key is clear, the keys fill what you leave free. Play harder and the band opens up.', open(host) {
    ahead(); host.innerHTML = `<p>A band that listens. Play a riff that goes round, on the keys of your computer or on the screen. The drummer finds your beat, the bass comes in when the key is clear, and the more you play, the more they give.</p><button type="button" class="jam-start">${icon('jam')}<span>Start a jam</span></button><button type="button" class="jam-kept" hidden></button><div class="jam-crowd" hidden></div>`; ballot?.end(); ballot = null; room.then(r => { const to = host.querySelector('.jam-crowd'); if (r && to?.isConnected) ballot = new Ballot(to, r); }); host.querySelector('.jam-start').onclick = () => start(); const kept = host.querySelector('.jam-kept'), count = () => { const n = reel.list.length; kept.hidden = !n; kept.textContent = `Best moments of ${n === 1 ? 'your jam' : `your ${n} jams`}`; }; kept.onclick = () => start({ list: true }); forget?.(); forget = reel.onChange(count); count();
  } });
}
