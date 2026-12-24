import { index } from './model.js';
import { blockAt } from './rack/steps.js';

const EPS = 1e-3;
/** Whoever opens the Channel Rack, the notes or the words with nothing selected finds what plays at the playhead. If the playhead has not moved since, the place where they were stays. */
export function there(app) {
  const seen = new Map(), up = id => Boolean(app.shell.desks.get(id)?.el?.checkVisibility()); let shown = null, asked = false;
  const lane = (track, at) => track && blockAt(app.project, track, at)?.c;
  const go = {
    rack: at => { const r = app.views.rack; if (!r) return; const v = r.view; if (at < v.from - EPS || at >= v.from + v.step * v.count - EPS) r.go(at); },
    notes(at, from) {
      const x = index(app.project), rack = from === 'rack' && app.views.rack, v = rack?.view, now = x.clips.get(app.state.clip), strip = from === 'mixer' && x.tracks.get(app.views.mixer?.id), mine = rack?.cur?.track || strip?.id || (now && x.pats.get(now.p).track), kind = x.tracks.get(mine)?.kind; let c = null;
      if (v) for (let b = v.from; b < v.from + v.step * v.count - EPS && !c; b += 1) c = lane(mine, b); else c = lane(mine, at) || app.project.tracks.filter(t => t.kind === (kind === 'drums' ? 'drums' : 'notes')).map(t => lane(t.id, at)).find(Boolean); if (c && c.id !== app.state.clip) app.select([], c.id);
    },
    async words(at) {
      const { words } = app; await words.ready?.(); const { sheet } = words; if (!sheet?.all || sheet.editing || sheet.whole.open || !up('words') || performance.now() - (sheet.moved ?? -1e4) < 400) return;   // somebody was led to a line of its own
      const line = sheet.all.find(l => l.from <= at + EPS && l.to > at + EPS); sheet.reveal(line ? { line } : { section: Math.max(app.project.sections.findIndex(s => at >= s.t - EPS && at < s.t + s.len - EPS), 0) });
    },
  };
  const look = pressed => {
    asked = false; if (!app.project) return; const now = Object.keys(go).find(up) || app.state.desk; if (now === shown && pressed !== now) return; const from = shown, at = app.spot; shown = now; if (go[from] && from !== now) seen.set(from, at);
    if (!go[now] || at === null) return; if (from === null) return void seen.set(now, at);   // a song has just come up, at the place where somebody left it
    const moved = !seen.has(now) || Math.abs(seen.get(now) - at) > EPS; seen.set(now, at); if (!app.state.sel.size && (moved || now === 'notes' && (from === 'rack' || from === 'mixer' && app.index.tracks.has(app.views.mixer?.id)))) go[now](at, from);
  };
  app.on(what => { if (what.has('week')) { seen.clear(); shown = null; } if (!asked && (what.has('desk') || what.has('panel'))) { asked = true; queueMicrotask(look); } });
  // its tab or key pressed while it is open already asks for the same
  const { shell } = app, open = shell.go.bind(shell); shell.go = id => { open(id); queueMicrotask(() => look(id)); };
}
