/** The questions about an open change, said in the line below the song (partner.js): what the ear offers, and once, whether changes shall play by themselves */
export function speaks(app, takes) {
  let about = null, handle = null, label = ''; const { ear, itself, compare } = takes;
  const question = o => { const on = compare.on && compare.on.t === o.pair; return { say: on ? `Stop. You hear it ${o.pair.names[compare.heard < 0 ? 0 : 1]}` : 'Hear both', buttons() { return [{ label: 'Yes', title: o.title, run: () => ear.accept() }, { label: this.say, stays: true, run: () => ear.both() }, { label: 'Not now', no: true, run: () => ear.dismiss() }]; } }; };
  const draw = () => {
    if (!app.partner) return; const o = ear.asks, first = o ? null : itself?.asks, now = o || first;
    if (now === about && handle && !handle.over) { if (o) { const q = question(o); if (q.say !== label) { label = q.say; handle.renew({ buttons: q.buttons() }); } } return; }
    if (now !== about) { const old = handle; about = now; handle = null; old?.take(); if (o) { const q = question(o); label = q.say; handle = app.partner.say({ text: o.text, weight: 3, id: 'ear', from: 'take diff', buttons: q.buttons() }); } else if (first) handle = app.partner.say({ text: 'Shall every change play by itself, before and after?', weight: 3, id: 'plays', from: 'take diff', buttons: [{ label: 'Yes', run: () => itself.answer(true) }, { label: 'No', no: true, run: () => itself.answer(false) }] }); }
  };
  // passed over counts only when it was there to be read
  app.partner?.on(view => { if (view?.id === 'plays') itself.passed(); }); takes.on(draw); draw();
}
