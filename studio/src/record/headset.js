const NEAR = /built-?in|internal|macbook|imac/i, CABLE = /usb|\([0-9a-f]{4}:[0-9a-f]{4}\)/i, AIR = /bluetooth|airpods|\bbeats\b|\bbuds\b|hands-?free|headset \(/i, MAC = /Mac/.test(globalThis.navigator?.platform || '');
/**
 * Wireless headphones have one way for sound: as soon as their microphone is on, they play like a telephone, dull, in mono and late, whatever program asks for it.
 * null, or {own}: a microphone of the computer itself ({id, name}) to take instead, or null when there is none
 */
export function phoneCall({ label = '', settings = {}, device, devices = [] }) {
  // "Default" does not always say which one that is, but it has the same groupId
  const rate = settings.sampleRate || 0, names = [label, ...devices.filter(d => d.id === device || (d.group && d.group === settings.groupId)).map(d => d.name)]; if (names.some(n => CABLE.test(n)) || !names.some(n => AIR.test(n)) && !(rate > 0 && rate <= 24000)) return null;
  return { own: devices.find(d => d.id !== device && d.id !== 'default' && NEAR.test(d.name) && !AIR.test(d.name)) || null };
}
export const CALL = own => `Your headphones sound like a phone call while their microphone is on. ${own ? `Sing into the ${MAC ? "Mac's" : "computer's"} own microphone instead.` : 'Sing into another microphone instead.'}`;
export const OWN = `Use the ${MAC ? "Mac's" : "computer's"} own`;
