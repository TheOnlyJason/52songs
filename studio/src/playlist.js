import { View } from './view.js';
export class Playlist extends View {
  constructor(host, app) { super(host, app, { gutter: 150, top: 40, label: 'Timeline' }); app.on(() => this.redraw()); }
  get beats() { return this.app.project ? this.app.length : 16; }
  get rows() { return this.app.project ? this.app.project.tracks.length : 1; }
  show() {}
}
