// A loop that comes with a style carries this in `part`. While it still fits the notes, nobody has changed them, so a song may tell the tune on; once it does not, the tune is the person's and stays as it is.
// Only steps between notes count, for a song that is moved to another key is still the same one.
export function printOf(notes) {
  const l = notes.map(m => [Math.round(m.t * 8), Math.round(m.n)]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), first = l[0]?.[1] ?? 0; let h = l.length;
  for (const [t, n] of l) h = (h * 131 + t * 97 + n - first + 128) % 1000003; return `like${h}`;
}
export const untouched = q => { const own = String(q.part || '').split(/\s+/).find(w => /^like\d+$/.test(w)); return Boolean(own) && own === printOf(q.notes); };
