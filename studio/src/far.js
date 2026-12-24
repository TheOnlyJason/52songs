const LONG = 0.1; let told = false;
/** Under a finger a tenth of a second is long. Said once per visit, and only to somebody who plays live: for listening it does not matter. seconds: from the key to the ear, as the browser states it */
export function far(seconds, say) {
  if (told || !(seconds > LONG && seconds < 2)) return; told = true;
  say(`You hear what you play ${seconds.toFixed(1)} seconds late: wireless headphones need that long. With a cable, or without headphones, it answers at once.`, null, 9000);
}
