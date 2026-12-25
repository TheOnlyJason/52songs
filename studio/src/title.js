import { given, lineOfHook } from './naming.js';

const NO = '52songs-studio/unnamed', REST = 2500, read = () => { try { return JSON.parse(localStorage.getItem(NO)) || []; } catch { return []; } };
/** "My R&B song 7" is a number. As soon as the hook has words, its first line is offered as the name: once for each song, and never to somebody who has typed one */
export function titles(app) {
  let said = null, timer = 0, line = '', back = false; const passed = new Set(); const week = () => app.state.week, open = () => app.songs.here && !app.readOnly && !app.takes?.open && given(app.model.project) && !app.store.foreign(week()) && !read().includes(week()) && !passed.has(week());
  const no = () => { try { localStorage.setItem(NO, JSON.stringify([...read().filter(w => w !== week()), week()].slice(-200))); } catch { /* for this visit the line remembers it */ } };
  const look = () => {
    line = open() ? lineOfHook(app.model.project) : ''; if (!line) { back = true; said?.take(); back = false; said = null; return; } const text = `Call this song “${line}”?`, of = week();
    const buttons = [{ label: 'Call it that', run: () => { const title = app.songs.free(line); if (week() === of && app.edit('name the song', p => ({ ...p, title }))) app.say(`It is called “${title}” now`, { label: 'Undo', now: true, run: () => { no(); app.undo(); } }); } }, { label: 'Another name', run: () => { no(); app.songs.rename(line); } }, { label: 'No', no: true, run: no }];
    if (said && !said.over) said.renew({ text, buttons }); else said = app.partner.say({ id: 'name', weight: 3, from: 'title', until: () => week() === of && given(app.model.project), text, buttons, gone: () => { if (!back) passed.add(of); } });
  };
  app.model.on(() => { clearTimeout(timer); timer = setTimeout(look, REST); }); app.takes?.on?.(() => { clearTimeout(timer); timer = setTimeout(look, REST); }); timer = setTimeout(look, REST);
}
