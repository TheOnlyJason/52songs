import { Panel } from './panel.js';
import { install as operation } from './op.js';
import { asPlan } from './again.js';
import { everywhere } from './build.js';
import { threeTakes } from './three.js';
import { spanOfClips } from './panel.js';

export function install(app) {
  operation(); let panel = null; const open = take => { app.shell.show('arrange'); panel?.from(take); };
  const otherTakes = s => {
    const p = app.project, whole = asPlan(p), i = whole.sections.findIndex(k => k.take[0] === Math.round(s.t / p.bar) * p.bar || (s.i !== undefined && k.of.i === s.i)), versions = i < 0 ? [] : threeTakes(p, whole, i); if (!versions.length) return app.say('There is nothing in this section that could be played differently');
    if (app.takes.propose({ tool: 'arrange', title: `Arranger: ${s.name}, played differently`, versions }) && !app.player.playing) app.do.song.to(s.t, true);
  };
  app.shell.side({ id: 'arrange', name: 'Arranger', short: 'Arrange', icon: 'arrange', order: 30, help: 'Turns a few bars into a whole song, or gives a song another shape. Choose a shape and a length, look at the plan, change it if you like, then make it. You hear it before and after.', open(host) { panel = new Panel(app, host); return panel; } });
  app.adds.section.push(i => { const s = app.project.sections[i]; return s && [{ label: 'Three other takes on this section', off: app.readOnly, run: () => otherTakes(s) }, { label: 'Build a song from this section', off: app.readOnly, run: () => open([s.t, s.t + s.len]) }]; });
  const inEvery = (id, ...rest) => { const q = everywhere(app.project, id, ...rest), s = app.project.sections.find(k => { const c = app.index.clips.get(id); return c && c.t + c.len / 2 >= k.t && c.t + c.len / 2 < k.t + k.len; }); return q && s && { label: `Put it in every ${s.name.replace(/\s*\(?\d+\)?$/, '')}`, off: app.readOnly, run: () => app.edit('put it in every section of this kind', () => q) }; };
  app.adds.block.push(() => app.state.sel.size ? [app.state.sel.size === 1 && inEvery([...app.state.sel][0]), { label: 'Build a song from these bars', off: app.readOnly, run: () => open(spanOfClips(app)) }].filter(Boolean) : []);
  app.arranger = { open, otherTakes, inEvery, everywhere: id => everywhere(app.project, id) };
}
