// an instrument is on solo (S), or the lead is muted: can the five tunes, the 16 styles and the clip be heard?
const R = '/tmp/claude-0/s/704629355729/scratchpad/online/studio/src/'; const fs = await import('fs'), M = await import(R + 'model.js'), D = await import(R + 'feed/dress.js'), { five, hookOf } = await import(R + 'ghost/hooks.js'), { laneLevels } = await import(R + 'session.js'), { KINDS, choose } = await import(R + 'clip/stretch.js'), { facts } = await import(R + 'brain/facts.js');
const p0 = M.prepare(JSON.parse(fs.readFileSync('/tmp/claude-0/s/704629355729/scratchpad/online/studio/songs/w01.json'))), lead = p0.tracks.find(t => t.role === 'vocal').id;
const heard = (p, id) => { const l = laneLevels(p, () => false); return `${M.index(p).tracks.get(id)?.name}: level ${l[id]}`; };
for (const [what, p] of [['nothing', p0], ['Drums on solo', M.setTrack(p0, 'drums', { solo: true })], ['Lead vocal muted', M.setTrack(p0, lead, { mute: true })]]) {
  const H = hookOf(p, 3), l = H.why ? null : five(p, H), t = D.tuneOf(p), v = t && D.dress(D.bare(p, t), D.LOOKS[0], 0, t), w = choose(p, facts(p)), clip = KINDS[0].make(p, { ...w, first: true });
  console.log(`${what}: five tunes ${H.why ? `refused (${H.why})` : `${l.length}, ${H.track ? heard(l[0].project, H.track) : 'new instrument ' + heard(l[0].project, l[0].project.tracks.at(-1).id)}`}; 16 styles: ${t ? heard(v, t.track) : 'no tune'}; clip: ${heard(clip.p, lead)}, drums ${laneLevels(clip.p, () => false).drums}`);
}
