export const CARRIED = 'application/x-studio-sound';
export const carries = e => { const l = [...(e.dataTransfer?.types || [])]; return l.includes('Files') || l.includes(CARRIED); };
/** while something is pulled a browser tells only that it is there, not what: the list of the Sound Finder leaves its sound here */
export const hand = { sound: null };
export const carried = () => hand.sound;
