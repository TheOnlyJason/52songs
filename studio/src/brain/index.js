// The Project Brain in the studio: app.brain, its panel at the side, and its lines in the menus of sections and instruments. README.md in this folder says what tools can ask and tell.
import { Brain } from './brain.js';
import { KINDS, PARTS } from './facts.js';
import { AIMS } from './insight.js';
import { panel } from './panel.js';
import { Visits } from './visits.js';

export { AIMS, Brain, KINDS, PARTS };
export function install(app) {
  app.brain = new Brain(app); app.brain.watch(app); app.brain.visits = new Visits(app, () => app.brain.tell());
  app.shell?.side({ id: 'brain', name: 'Project Brain', short: 'Brain', icon: 'brain', order: 90, help: 'What the studio believes about this song and about how you work. Every tool goes by it. Correct a chord, a key, a section or an instrument, write down what the song wants, and let it forget what is not true.', open: host => panel(host, app) });
  app.adds?.section.push(i => { const s = app.brain.facts?.sections[i]; return s ? [{ label: 'Kind of section', hint: KINDS[s.kind], off: app.readOnly, sub: () => app.brain.kindMenu(i) }] : []; });
  app.adds?.track.push(id => { const t = app.brain.facts?.tracks.find(x => x.id === id); return t ? [{ label: 'Part it plays', hint: PARTS[t.part], off: app.readOnly, sub: () => app.brain.partMenu(id) }] : []; });
}
