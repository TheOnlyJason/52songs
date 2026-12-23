// The four players as small drawn people. They look down at what they play and look up just before something changes.
export const PLAYERS = [['drums', 'Drums', '#d95d5d'], ['bass', 'Bass', '#3fb68b'], ['keys', 'Keys', '#5aa9e6'], ['lead', 'Lead', '#e86a92']];
const HAIR = { drums: 'M-15-6a15 15 0 0 1 30 0q-6-7-15-7t-15 7z', bass: 'M-16 4q-3-24 16-24t16 24q-2-12-7-14-9 4-18 0-5 3-7 14z', keys: 'M-14-7q2-12 14-12t14 12q-7-4-14-4t-14 4zM-4-19a5 5 0 1 1 8 0z', lead: 'M-15-3q-2-17 13-18 17-1 17 13-8-7-16-6-10 1-14 11z' };
const GEAR = {
  drums: '<g class="gear"><ellipse cx="-34" cy="26" rx="17" ry="4"/><path d="M-34 28v30"/><ellipse cx="35" cy="20" rx="18" ry="4"/><path d="M35 22v36"/><circle cx="0" cy="48" r="17"/><rect x="-32" y="38" width="20" height="12" rx="3"/><rect x="13" y="36" width="20" height="13" rx="3"/></g><path class="arm a" d="M-13 20q-10 4-13 13l-6-4"/><path class="arm b" d="M13 20q10 3 12 12l7-6"/>',
  bass: '<g class="gear" transform="rotate(-24 0 34)"><path d="M-20 26q-10 0-10 10t12 10h10q8 0 10-8l2-8q-10-6-24-4z"/><path d="M-2 33h50v5h-50z"/><path d="M48 31h9v9h-9z"/></g><path class="arm a" d="M-14 20q-8 8-2 20l7 2"/><path class="arm b" d="M14 20q13 0 20 2l6-3"/>',
  keys: '<g class="gear"><path d="M-44 40h88v12h-88z"/><path d="M-36 40v7m9-7v7m9-7v7m9-7v7m9-7v7m9-7v7m9-7v7m9-7v7m9-7v7" class="thin"/><path d="M-30 52l-6 12m66-12l6 12"/></g><path class="arm a" d="M-13 20q-10 6-9 18"/><path class="arm b" d="M13 20q10 6 9 18"/>',
  lead: '<g class="gear" transform="rotate(-18 0 34)"><path d="M-22 28q-7 1-7 8 0 8 9 8 4 0 8-3 4 3 9 2 8-2 6-9-1-6-8-6-5 0-8 2-4-3-9-2z"/><path d="M2 32h40v4h-40z"/><path d="M42 30l9-3v9l-9 1z"/></g><path class="arm a" d="M-14 20q-7 8-1 17l8 1"/><path class="arm b" d="M14 20q10 1 16 3l5-2"/>',
};
export function figure(id, name, color) {
  const el = document.createElement('div'); el.className = 'jam-who'; el.dataset.who = id; el.style.setProperty('--own', color);
  el.innerHTML = `<svg viewBox="-60 -44 120 110" aria-hidden="true"><ellipse class="floor" cx="0" cy="63" rx="50" ry="3.500"/><g class="body"><path class="torso" d="M-16 62q-4-34 1-42 5-6 15-6t15 6q5 8 1 42z"/><g class="head"><circle r="15" cy="-4" class="skin"/><path d="${HAIR[id]}" transform="translate(0 -2)" class="hair"/><g class="shut"><path d="M-9 1q3 3 6 0M3 1q3 3 6 0"/></g><g class="open"><circle cx="-6" cy="-4" r="3.600"/><circle cx="6" cy="-4" r="3.600"/><circle cx="-6" cy="-4" r="1.700" class="pupil"/><circle cx="6" cy="-4" r="1.700" class="pupil"/></g></g>${GEAR[id]}</g></svg><b>${name}</b><small></small>`; return el;
}
