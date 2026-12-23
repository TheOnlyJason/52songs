// Take Diff: every change a tool proposes goes through here, to be heard before and after and kept or taken back piece by piece.
// Base version: takes the first proposal as one step that Undo takes back (studio/PLAN.md, "Take Diff").
export class Takes {
  constructor(app) { this.app = app; this.list = []; }
  /** {tool, title, about?, versions: [{title?, note?, project}]} -> the open take, or null when nothing would change */
  propose({ tool, title, versions }) {
    const { app } = this, [v] = versions; if (app.readOnly) { app.say('This is the original. Switch to My version to change it.'); return null; }
    if (!app.edit(title, () => v.project, { quiet: true })) return null; const take = { tool, title, versions, at: Date.now() }; this.list.push(take); app.say(title, { label: 'Undo', now: true, run: () => app.undo() }); return take;
  }
}
export function install(app) { app.takes = new Takes(app); }
