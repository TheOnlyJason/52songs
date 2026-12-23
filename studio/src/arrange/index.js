// Arranger: turns a loop into a song, and a song into another shape of itself. Panel at the side (panel.js), operation `arrange` (op.js); README.md says how it works inside.
import { Panel } from './panel.js';
import { install as operation } from './op.js';
import { spanOfClips } from './panel.js';

export function install(app) {
  operation(); let panel = null; const open = take => { app.shell.show('arrange'); panel?.from(take); };
  app.shell.side({ id: 'arrange', name: 'Arranger', short: 'Arrange', icon: 'arrange', order: 30, help: 'Turns a few bars into a whole song, or gives a song another shape. Choose a shape and a length, look at the plan, change it if you like, then make it. You hear it before and after.', open(host) { panel = new Panel(app, host); return panel; } });
  app.adds.section.push(i => { const s = app.project.sections[i]; return s && [{ label: 'Build a song from this section', off: app.readOnly, run: () => open([s.t, s.t + s.len]) }]; });
  app.adds.block.push(() => app.state.sel.size ? [{ label: 'Build a song from these bars', off: app.readOnly, run: () => open(spanOfClips(app)) }] : []);
  app.arranger = { open };
}
