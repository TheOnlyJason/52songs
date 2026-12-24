// Not the curves of one device: published measurements differ from model to model. A phone gives next to nothing below about 300 Hz, a laptop falls below about 200 Hz, a car lifts the bass by 6 to 8 dB and swallows some highs.
// Steep filters are two in a row (Butterworth); `gain` leaves room for what a place lifts.
const steep = hz => [['highpass', hz, 0.5412], ['highpass', hz, 1.3066]];
export const PLACES = [
  { id: 'phone', name: 'Phone', on: 'On a phone', as: 'a phone', mono: true, gain: 1, bands: [...steep(320), ['peaking', 2600, 0.8, 3], ['lowpass', 13000, 0.7071]] },
  { id: 'laptop', name: 'Laptop', on: 'On a laptop', as: 'a laptop', gain: 1, bands: [...steep(190), ['peaking', 1200, 0.9, 1.5], ['lowpass', 15000, 0.7071]] },
  { id: 'car', name: 'Car', on: 'In a car', as: 'a car', gain: 0.7, bands: [['lowshelf', 90, 0, 7], ['highshelf', 6000, 0, -4]] },
  { id: 'earphone', name: 'One earphone', on: 'On one earphone', as: 'one earphone', side: true, gain: 1, bands: [] },
];
export const placeOf = id => PLACES.find(p => p.id === id) || null;

const FADE = 0.015;
/** What one hears goes through here last, behind the engine: no file ever does. */
export class Speaker {
  constructor(ctx, node) { this.ctx = ctx; this.node = node; this.wet = null; this.place = null; this.plain = ctx.createGain(); this.out = ctx.createGain(); this.plain.connect(this.out); this.out.connect(ctx.destination); node.connect(this.plain); node.disconnect(ctx.destination); }
  set(id) {
    const place = placeOf(id), { ctx, node, plain, out } = this, at = ctx.currentTime, glide = (g, v) => { g.gain.cancelScheduledValues(at); g.gain.setTargetAtTime(v, at, FADE); }; if ((place?.id || null) === this.place) return; this.place = place?.id || null;
    const old = this.wet; if (old) { glide(old.last, 0); setTimeout(() => { try { node.disconnect(old.first); old.last.disconnect(); } catch { /* the engine is gone */ } }, FADE * 12000); } this.wet = null; glide(plain, place ? 0 : 1); if (!place) return;
    const first = ctx.createGain(), last = ctx.createGain(); last.gain.value = 0; let end = first; const to = n => { end.connect(n); end = n; };
    if (place.mono) { first.channelCount = 1; first.channelCountMode = 'explicit'; first.channelInterpretation = 'speakers'; }
    for (const [type, hz, q, db] of place.bands) { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = hz; if (/pass/.test(type)) f.Q.value = 20 * Math.log10(q); else { if (q) f.Q.value = q; f.gain.value = db; } to(f); }
    if (place.side) { const split = ctx.createChannelSplitter(2), join = ctx.createChannelMerger(2); end.connect(split); split.connect(join, 0, 0); end = join; }
    end.connect(last); last.connect(out); node.connect(first); glide(last, place.gain); this.wet = { first, last };
  }
}
