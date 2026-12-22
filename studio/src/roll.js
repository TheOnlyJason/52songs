import { View } from './view.js';
export class Roll extends View {
  constructor(host, app) { super(host, app, { gutter: 64, top: 24, bottom: 60, label: 'Notes' }); app.on(() => this.redraw()); }
  show() {}
}
