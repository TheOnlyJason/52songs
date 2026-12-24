import { icon } from '../ui.js';
export function install(app) {
  let open = null, ready = null; let loading = null; const load = () => loading ||= Promise.all([import('./stage.js'), import('./dress.js'), import('./restyle.js'), import('./words.js')]).then(m => ready = m).catch(e => { loading = null; throw e; }); load().catch(() => {});
  /** the notes in the recording that plays, null when there is none; undefined: another song was opened, or it takes too long */
  const heard = async () => {
    const { week } = app.project, look = () => app.ghost?.next?.sung(app.project) ?? null; let l = look(); if (l === 'busy') app.say('Finding the notes in your recording');
    for (let k = 0; l === 'busy' && k < 600; k++) { await new Promise(r => setTimeout(r, 100)); if (app.project.week !== week) return undefined; l = look(); } if (l === 'busy') { app.say('Finding the notes takes too long. Try again in a moment'); return undefined; } return l;
  };
  const start = async (part = null) => {
    if (open) return; app.player.pause(); if (!app.player.allow()) return void app.say('This browser cannot play the studio\'s sounds'); const waking = app.player.wake(); waking.catch(() => {}); let parts; try { parts = await load(); } catch (e) { console.warn('styles:', e); app.say('The styles did not load. Is the connection working? Try again in a moment'); return; } const [{ Feed }, { tuneOf }] = parts; if (open) return; const take = app.takes?.open; if (take) app.takes.settle(take.shown < 0 ? 'back' : 'kept', { quiet: true }); const sung = part === null ? await heard() : null; if (open || sung === undefined) return;
    if (part !== null && !ready[2].worth(app.project, part)) { app.say(`${app.project.sections[part]?.name || 'This part'} has no melody or chords that another band could play to`); return; }
    if (part === null && !tuneOf(app.project, sung)) { app.say('There is no tune in this song yet. Play, draw or hum one first'); return; } const shut = app.shell.stage({ name: 'Your tune in 16 styles', open(host) { open = app.feed.stage = new Feed(host, { app, sung, part, shut: () => shut() }); return { closed() { open.closed(); open = app.feed.stage = null; } }; } });
  };
  const all = () => app.project.sections.map((_, i) => i);
  /** a change with Before; the whole song as the second version */
  const change = (which, look, made) => {
    const p = app.project, { restyle } = ready[2], whole = which.length === p.sections.length, name = whole ? 'The song' : p.sections[which[0]].name, project = made || restyle(p, which, look), every = whole ? null : restyle(p, all(), look); if (!project) return null;
    return app.takes.propose({ tool: 'feed', title: `${name} as ${look.name}`, about: 'The melody and the chords stay as they are', versions: [{ title: whole ? 'The whole song' : 'This part', project }, ...(every ? [{ title: 'The whole song', project: every }] : [])] });
  };
  const here = () => { const l = app.project.sections, t = app.spot ?? 0; return Math.max(l.findLastIndex(s => s.t <= t + 1e-3), 0); };
  /** a typed wish: what the page did, or null when it is none for a style. a: what the chat takes "this" for: {kind, spans}. With an instrument, blocks or notes selected, those are meant and not the style of a section */
  const meant = (words, a) => {
    const [, { LOOKS }, { worth }, { styleIn, sectionFor }] = ready || []; const w = styleIn?.(words); if (!w || w.where === 'this' && ['track', 'blocks', 'notes'].includes(a?.kind)) return null; if (app.readOnly) return 'This is the original. Switch to My version to change it.'; const p = app.project, at = ['section', 'marked', 'here'].includes(a?.kind) ? a.spans?.[0]?.[0] : undefined, i = w.where === 'this' ? at === undefined ? here() : Math.max(p.sections.findLastIndex(s => s.t <= at + 1e-3), 0) : w.where === 'song' ? null : sectionFor(p, w.where, here()); if (w.where !== 'this' && w.where !== 'song' && i === null) return null;
    if (i !== null && !worth(p, i)) return `${p.sections[i].name} has no melody or chords that another band could play to`; if (!w.look) { start(i ?? here()); return 'Listen through the styles and keep the one you like'; }
    const look = LOOKS.find(l => l.id === w.look), which = i === null ? all() : [i], take = change(which, look); return take ? `${i === null ? 'The song' : p.sections[i].name} as ${look.name}. Compare it, keep it or take it back in the bar above the song` : 'Nothing in it could be played in another style';
  };
  /** the same wish as a line for Find anything, without doing it */
  const reads = words => { const w = ready?.[3].styleIn(words); if (!w || app.readOnly) return null; const name = w.where === 'song' ? 'the whole song' : w.where === 'this' ? app.project.sections[here()]?.name : app.project.sections[ready[3].sectionFor(app.project, w.where, here())]?.name; return name ? w.look ? `${name[0].toUpperCase()}${name.slice(1)} as ${ready[1].LOOKS.find(l => l.id === w.look).name}` : `${name} in another style` : null; };
  app.feed = { reads, start: () => start(), section: i => start(i), change, meant, stage: null };
  app.adds.section.push(i => !ready || ready[2].worth(app.project, i) ? [{ label: 'In another style', off: app.readOnly, run: () => start(i) }] : []); app.adds.more.push(() => [{ label: 'My tune in 16 styles', run: () => start() }]);
  app.shell.side({ id: 'feed', name: 'My tune in 16 styles', short: 'Styles', icon: 'loop', order: 55, help: 'Plays the tune of your song as trap, lo-fi, house and 13 other styles, one after the other without a gap. Swipe or use the arrow keys, and keep the one you like.', open(host) { host.innerHTML = `<p>What does your tune want to be? It plays on while you swipe up through 16 styles, always from the same beat. Swipe sideways for other chords, tap twice to keep one.</p><button type="button" class="main feed-start">${icon('play')}<span>Play my tune</span></button>`; host.querySelector('.feed-start').onclick = () => start(); } });
}
