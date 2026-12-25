import { lock } from './lock.js';
import { sing as enter } from './enter.js';
import { Made } from './polish.js';
import { Singing } from './screen.js';

const WISH = '52songs-studio/sing';
export function install(app) {
  const sing = app.sing = new Singing(app, WISH); lock(app); if (app.record) app.record.made = new Made(app); else app.tools?.then?.(() => { if (app.record) app.record.made = new Made(app); });
  const item = i => app.project?.sections[i] && { label: 'Sing it', hint: '', off: app.readOnly, run: () => app.sing.enter(i) }; app.sing.item = item; app.sing.enter = i => enter(app, i);
  app.adds.find.push(() => (app.project?.sections || []).map((s, i) => ({ id: `sing${i}`, label: `Sing ${s.name}`, words: 'record voice vocal microphone karaoke', icon: 'record', run: () => sing.enter(i) })));
  let w = null; try { w = JSON.parse(sessionStorage.getItem(WISH)); sessionStorage.removeItem(WISH); } catch { /* storage can be blocked */ }   // claude.ai asked about the microphone and loaded the page again
  if (w && Date.now() - w.at < 120000 && w.week === app.state.week && app.project?.sections[w.i]) setTimeout(() => { if (!w.clip) return sing.open(w.i); app.clip?.show(); app.say('The microphone is allowed now: press Sing it yourself once more', null, 9000); }, 500);
}
