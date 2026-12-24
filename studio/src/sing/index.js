import { lock } from './lock.js';
import { Singing } from './screen.js';

const WISH = '52songs-studio/sing';
export function install(app) {
  const sing = app.sing = new Singing(app, WISH); lock(app);
  const item = i => app.project?.sections[i] && { label: 'Sing it', hint: '', off: app.readOnly, run: () => sing.open(i) }; app.sing.item = item;
  app.adds.find.push(() => (app.project?.sections || []).map((s, i) => ({ id: `sing${i}`, label: `Sing ${s.name}`, words: 'record voice vocal microphone karaoke', icon: 'record', run: () => sing.open(i) })));
  let w = null; try { w = JSON.parse(sessionStorage.getItem(WISH)); sessionStorage.removeItem(WISH); } catch { /* no wish */ }   // claude.ai asked about the microphone and loaded the page again
  if (w && Date.now() - w.at < 120000 && w.week === app.state.week && app.project?.sections[w.i]) setTimeout(() => sing.open(w.i), 500);
}
