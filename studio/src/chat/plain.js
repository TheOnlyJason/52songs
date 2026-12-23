// A wrong guess is worse than a question to Claude. So every word of a wish must have a meaning here, and all of them together must add up to exactly one thing to do; a word that is
// left over, two directions, two places or two groups of instruments, and the wish goes to Claude.

const DIGIT = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 }, TEEN = { ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 }, TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const ORDER = { first: 1, '1st': 1, second: 2, '2nd': 2, third: 3, '3rd': 3, fourth: 4, '4th': 4 };
const any = o => Object.keys(o).join('|'), set = s => new Set(s.split(' '));

const COURTESY = /\b(?:if (?:you (?:can|could|would|like|please|dont mind)|possible)|would you mind|do you mind|thank you|thanks(?: a lot)?|for me|for us|for now|for a moment|right now|really quick|real quick|go ahead and|is it possible to|help me(?: to)?|id (?:like|love)(?: it)?(?: to)?|i (?:would|should) (?:like|love)(?: to)?|we (?:would|should) (?:like|love)(?: to)?|wed (?:like|love)(?: to)?|i (?:want|need|wanna)(?: you)?(?: to)?|we (?:want|need|wanna)(?: you)?(?: to)?|i (?:think|guess|feel|say|believe)(?: that)?|(?:can|could|would|will|may|might) (?:you|we|i|u)|you know|you should|we should|lets|let us|let me|lemme|try to|sort of|kind of|of course|so much)\b/g;
const FILLER = set('hey hi hello ok okay alright so well um umm uh uhh erm hm hmm oh ooh ah yo ayo bro dude man mate guys please pls plz thx cheers now quickly quick kinda maybe perhaps actually basically simply just really the a an my our your some there then and yeah yes yep yup right dear love darling sweetie buddy friend claude computer lol haha rq fr tbh me us also oops ah_ sweetheart honey thingy stuff overall some n altogether kindly nvm omg anymore sir folks lads yaar aight about rather');
const NEUTRAL = set('wanna gimme pump bump make made switch turn turned bring brought push move take put get set give have has play playing sound sounds sounding go goes be is are was should needs need want let pull bump nudge in on at to of for with by from into being seems feels its do does can could would will that_ it_ part line track instrument mean run sit shall ought must');
const STOP = /\b(?:not|dont|do not|never|cant|cannot|wont|isnt|arent|doesnt|didnt|shouldnt|wouldnt|no longer|but|if|until|till|unless|except|besides|than|as|why|how|what|whats|which|who|whose|when|whether|or|nor|without|because|since|although|almost|half|gradually|slowly|between|before|after|towards|where|while|sometimes|same|match|matching|other|others|else|rest|nah|nope)\b/;

const SIZE = [['little', /\b(?:by )?(?:a |just )?(?:very |tiny |little |lil |wee |small |teeny |ever so )*(?:bit|touch|tad|hair|smidge|smidgen|notch|shade|pinch|fraction)(?: of)?\b|\b(?:ever so )?slightly\b|\bsomewhat\b|\ba (?:little|lil)\b/], ['much', /\b(?:a )?(?:whole )?(?:lot|bunch|ton)\b|\blots\b|\bmuch\b|\bway\b|\bsignificantly\b|\bconsiderably\b|\ba great deal\b|\bloads\b|\bheaps\b|\bsuper\b/]];
const MEANING = {
  up: 'up louder raise raised boost boosted increase increased lift crank', down: 'down quieter softer reduce decrease reduced decreased trim attenuate', higher: 'higher', lower: 'lower lowered', add: 'add', volume: 'volume level loudness gain fader', faster: 'faster quicker', slower: 'slower', tempo: 'tempo speed bpm pace',
  mute: 'mute muted silence silenced kill', unmute: 'unmute unmuted reinstate', solo: 'solo soloed alone only', unsolo: 'unsolo', remove: 'del delete remove erase scrap ditch cut chop lose omit deleted removed erased', repeat: 'repeat duplicate twice', undo: 'undo revert', redo: 'redo', stop: 'stop pause halt', hear: 'audition hear listen start skip jump play',
  reverb: 'reverb echo echoey echoy reverberation hall verb', wetter: 'wetter', drier: 'drier dryer', dry: 'dry', off: 'off', on: 'on_', back: 'back', more: 'more', less: 'less', no: 'no zero', pitch: 'pitch transpose transposed tune', slow: 'slow', again: 'again', drop: 'drop', silent: 'silent', out: 'out away',
};
const SENSE = new Map(Object.entries(MEANING).flatMap(([k, s]) => s.split(' ').map(w => [w, k])));
const PHRASE = [
  [/\bpick up (?:pace|tempo|speed)\b/g, 'faster'], [/\bless wet\b/g, 'drier'], [/\ball reverb\b/g, 'reverb'], [/\bno more\b/g, 'no'], [/\bP only\b/g, 'P'], [/\b(?:hear|listen to|play) just\b|\bisolate\b/g, 'solo'],
  [/\b(?:it )?from (?:top|beginning|start|scratch)(?: of (?:song|it))?\b/g, 'ALL'], [/\b(?:hit|press) play\b/g, 'play'], [/\bplaying\b/g, 'play'], [/\bdry (.*?)\s?\bup\b/g, 'dry $1'], [/\ball(?: of)? (?=this|these|that|it)/g, ''], [/\bthroughout\b/g, ''],
  [/\btoo (?:loud|strong|noisy)\b/g, 'quieter'], [/\btoo (?:quiet|soft|silent|weak)\b/g, 'louder'], [/\btoo slow\b/g, 'faster'], [/\btoo fast\b/g, 'slower'], [/\btoo much\b/g, 'less'], [/\btoo little\b/g, 'more'], [/\bmore (?:quiet|silent|soft)\b|\bless loud\b/g, 'quieter'], [/\bmore loud\b|\bless quiet\b/g, 'louder'], [/\bmore (?:fast|quick)\b/g, 'faster'], [/\bmore slow\b|\bless fast\b/g, 'slower'], [/\bmore low\b/g, 'lower'], [/\bmore high\b/g, 'higher'],
  [/\bget rid of\b|\btake (?:out|away)\b|\bthrow (?:out|away)\b|\bcut out\b/g, 'remove'], [/\b(?:all )?(?:by itself|by themselves|on its own|on their own)\b/g, 'alone'], [/\b(?:switch|turn) (.*?)\s?off\b/g, 'off $1'], [/\btwo times\b|\bone time more\b|\bone more time\b|\bonce more\b|\bonce again\b/g, m => m.startsWith('two') ? 'twice' : 'again'], [/\btake (.*?)\s(?:out|away)\b/g, 'remove $1'], [/\bspeed (.*?)\s?\bup\b/g, 'faster $1'], [/\bslow (.*?)\s?\bdown\b/g, 'slower $1'], [/\bback (?:in|on)\b/g, 'back'], [/\b(?:un mute|take off mute)\b/g, 'unmute'], [/\bun solo\b/g, 'unsolo'], [/\bsolo off\b|\bturn off solo\b|\bno solo\b/g, 'unsolo'], [/\b(?:completely|totally|entirely|fully)\b/g, ''],
];
const SECTIONS = { 'pre-chorus': /^pre ?chorus(?:es)?$/, chorus: /^(?:chorus(?:es)?|hooks?|refrains?)$/, verse: /^verses?$/, bridge: /^(?:bridges?|middle eight)$/, breakdown: /^break ?downs?$/, intro: /^(?:intros?|introduction)$/, outro: /^outros?$/ }, SECTION = 'pre ?chorus(?:es)?|chorus(?:es)?|hooks?|refrains?|verses?|bridges?|middle eight|break ?downs?|intros?|introduction|outros?';

const clean = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`´]/g, '').replace(/−/g, '-').replace(/([a-z])\1{2,}/g, '$1').replace(/>/g, ' to ').replace(/(\d)\s*st\b(?<!1st)/g, '$1 semitones').replace(/\boct\b/g, 'octave').replace(/(\d)\s*(db|bpm|decibels?|semitones?|octaves?|steps?)\b/g, '$1 $2').replace(/(\d),(\d)/g, '$1.$2').replace(/&/g, ' and ').replace(/\bdecibels?\b/g, 'db').replace(/\bbeats (?:per|a) minute\b/g, 'bpm').replace(/([a-z])-(?=[a-z])/g, '$1 ').replace(/\.(?!\d)|[^a-z0-9.%#+ -]+/g, ' ').replace(/[-+](?!\d)|(?<=\S)[-+]/g, m => m === '-' ? '-' : ' ').replace(/(?<=[a-z\s])-(?!\d)/g, ' ').replace(/\s+/g, ' ').trim();
const NUMERAL = `${any(DIGIT)}|\\d+`, value = w => DIGIT[w] || Number(w);
const counted = s => s.replace(new RegExp(`\\b(${NUMERAL}|a|an) and a half\\b`, 'g'), (_, w) => (/^an?$/.test(w) ? 1 : value(w)) + 0.5).replace(new RegExp(`\\ba (db|semitone|octave) and a half\\b`, 'g'), '1.5 $1').replace(/\bhalf a dozen\b/g, '6').replace(/\bhalf a (db)\b/g, '0.5 $1').replace(new RegExp(`\\bone (${any(TENS)}|${any(TEEN)})(?: (${any(DIGIT)}))?\\b`, 'g'), (_, t, d) => 100 + (TENS[t] || TEEN[t]) + (DIGIT[d] || 0)).replace(/\bplus (?=\d|one|two|three|four|five|six)/g, '+').replace(/\bminus (?=\d|one|two|three|four|five|six)/g, '-').replace(new RegExp(`([-+])(${any(DIGIT)})\\b`, 'g'), (_, m, w) => m + DIGIT[w]).replace(new RegExp(`\\b(?:(?:one|a) )?hundred(?: and)?(?: (${any(TENS)}|${any(TEEN)}))?(?: (${any(DIGIT)}))?\\b`, 'g'), (_, t, d) => 100 + (TENS[t] || TEEN[t] || 0) + (DIGIT[d] || 0)).replace(new RegExp(`\\b(${any(TENS)})(?: (${any(DIGIT)}))?\\b`, 'g'), (_, t, d) => TENS[t] + (DIGIT[d] || 0)).replace(new RegExp(`\\b(?:${any(TEEN)})\\b`, 'g'), w => TEEN[w]).replace(new RegExp(`\\b(${any(DIGIT)})(?= (?:db|bpm|octaves?|semitones?|half|whole|full|steps?|tones?)\\b)`, 'g'), w => DIGIT[w]);

/** at most one slip: a letter too many, too few, wrong, or two swapped */
function slipped(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}
const TYPED = [...'louder quieter softer faster slower tempo unmute octave octaves semitone semitones transpose repeat duplicate remove delete reverb chorus choruses verse verses bridge outro breakdown everything instrument section please raise increase decrease higher lower undo play guitar guitars vocal vocals drums change replace switch down little volume'.split(' ')];
// Real words that lie one letter from one of those: they are left alone, and so send the wish to Claude.
const REAL = set('loudest quietest softest fastest slowest verge verso inverse reserve bride fridge ridge tempt temple drugs crumbs drams dorms town gown dawn done drown volumes locals vocal vowels focal local strange charge chance changes praise rinse later sound bound octet raised please');

const singular = w => w.replace(/ies$/, 'y').replace(/([^s])s$/, '$1'), stem = w => singular(w).replace(/(?:([a-z])\1)?(?:ing|ed)$/, '$1');
const ROLE = { vocal: 'vocal vox lead_vocal main_vocal lead_singer singer', drums: 'drum drum_kit drumkit kit', bass: 'bass bassline bass_line bass_guitar', pad: 'pad', backing: 'backing_vocal background_vocal backing' }, SHORT = { gtr: 'guitar', gtrs: 'guitars', keys: 'piano', vox: 'vocal' };
/** what the instruments can be called: words -> id, or null when they could mean several */
function names(p) {
  const all = new Map(), add = (w, id) => { if (!all.has(w)) all.set(w, new Set()); all.get(w).add(id); }, full = new Set(), whole = (w, id) => { full.add(w); all.set(w, new Set([id])); if (/y$/.test(w)) all.set(w.replace(/y$/, 'ies'), new Set([id])); };
  for (const t of p.tracks) { const l = clean(t.name.replace(/\(.*\)/, '')).split(' '); for (const w of l) if (w.length > 2 && !/^(?:soft|lead|sub|sounds?|voices?|line|part)$/.test(w)) for (const v of new Set([w, singular(w), `${singular(w)}s`, stem(w).length > 2 ? stem(w) : w, `${stem(w)}ming`])) add(v, t.id); if (/^sub\b/.test(l.join(' '))) add('sub', t.id); if (/\bvoice|vocal/i.test(t.name) || t.role === 'vocal') { add('voice', t.id); add('voices', t.id); } for (const w of (ROLE[t.role] || '').split(' ').filter(Boolean)) for (const v of [w, `${w}s`]) add(v.replace(/_/g, ' '), t.id); }
  if (p.tracks.filter(t => /vocal|backing/.test(t.role)).length > 1) for (const w of ['vocals', 'voices']) { add(w, '?'); add(w, '??'); }
  for (const t of p.tracks) { const w = clean(t.name.replace(/\(.*\)/, '')); for (const v of [w, singular(w), `${singular(w)}s`]) whole(v, t.id); }
  const kit = p.tracks.find(t => t.kind === 'drums' && t.role === 'drums') || p.tracks.find(t => t.kind === 'drums'), rows = kit ? kit.rows.map(r => [clean(r), `${kit.id}#${r}`]) : [], last = new Map(); for (const [w, id] of rows) for (const v of new Set([w, `${w}s`])) if (!all.has(v)) whole(v, id); for (const [w, id] of rows) { const v = w.split(' ').pop(); last.set(v, last.has(v) ? null : id); } for (const [w, id] of last) for (const v of [w, `${w}s`]) if (!all.has(v)) { if (id) whole(v, id); else { full.add(v); all.set(v, new Set(['?', '??'])); } }
  return new Map([...all].map(([w, s]) => [w, s.size === 1 ? [...s][0] : null]));
}
const longest = l => [...l].sort((a, b) => b.length - a.length), escaped = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** takes the places out of a sentence: P, or F for "from ..." */
function placed(p, text, here) {
  const found = [], bare = s => clean(s.replace(/\([^)]*\)/g, '')), of = w => Object.keys(SECTIONS).find(k => SECTIONS[k].test(w)); let unclear = false, several = false, spots = 0;
  const pick = (w, q, o, k) => {
    const l = p.sections.filter(s => of(bare(s.name).replace(/ \d+$/, '')) === of(w)); if (!l.length) { unclear = true; return; } if (/^(?:last|final)$/.test(q)) { found.push(l.at(-1)); return; }
    const n = o ? ORDER[o] : k ? Number(DIGIT[k] || k) : 0; if (n) { const s = l.find(x => bare(x.name).endsWith(` ${n}`)) || (l.length === 1 && n === 1 ? l[0] : null); if (s) found.push(s); else unclear = true; return; }
    const own = here && !q && l.find(s => s.name === here); if (own) { found.push(own); return; } found.push(...l); several ||= l.length > 1;
  };
  const prep = '(?:\\b(?:only |just )?(?:back )?(in|on|at|during|for|of|from|to|within|inside|throughout|over) )?(?:the )?', one = `(?:(all|both|every|each|last|final) (?:of )?(?:the )?)?(?:(${any(ORDER)}) )?(${SECTION})(?: (?:number )?(\\d+|${any(DIGIT)})(?! (?:db|bpm|octave|semitone|half|whole|step|times)))?`;
  let out = text.replace(new RegExp(`${prep}\\b${one}((?: and ${prep}${one})*)\\b(?: (?:section|part))?`, 'g'), (all, by) => { spots++; for (const m of all.matchAll(new RegExp(`\\b${one}`, 'g'))) pick(m[3], m[1], m[2], m[4]); return by === 'from' ? ' F ' : ' P '; }), bars = null;
  out = out.replace(/(?:\b(in|on|at|during|for|of|from) )?\bbars? (\d+)(?: ?(?:to|through|-) ?(\d+))?\b/g, (_, by, a, b) => { spots++; bars = b ? `${a}-${b}` : a; return by === 'from' ? ' F ' : ' P '; });
  out = out.replace(/\b(?:(?:right )?here|(?:in|on|during|for) (?:this|that) (?:section|part|bit))\b/g, () => { spots++; found.push('here'); return ' P '; });
  return { text: out, found, bars, several, unclear: unclear || spots > 1, spots };
}

/**
 * What a sentence asks for when it is simple and leaves no doubt; null: that is for Claude.
 * sel: {kind: 'section' | 'track' | 'blocks' | 'notes' | 'marked' | undefined, section?: name, tracks?: ids}
 */
export function understood(p, said, { sel = {}, sounds = [] } = {}) {
  const wish = withoutReason(p, said); return read(p, wish, { sel, sounds }) || (wish === said ? null : read(p, said, { sel, sounds }));
}
// A reason after the wish changes nothing about it ("mute the clock, it makes me nervous"). Anything else after it can ("only the second half", "I mean the guitars", "it should fade in").
const REASON = /^(?:because |cause |cos |as )?(?:it|its|itd|they|theyre|he|hes|she|shes|i|im|ive|we|were|my|kid|people|thats|too)\b/, CHANGED = /\b(?:should|must|need|needs|want|wanted|could|can|please|make|let|mind|joking|kidding|meant?|wait|later|first|only|just|actually|instead|also|too|even|again|same|stay|stays|keep|leave|start|starting|end|half|bars?|beats?|fade|sorry|undo|last|next|other|others|rest|except|but|unless|if|until|when|then|and|or)\b/;
function withoutReason(p, said) {
  const m = /^(.{4,}?)(?:[.!?;,]\s+|\s+-\s+)([^.!?;]{4,70}?)[.!?]*$/.exec(said.trim()); if (!m) return said; const why = clean(m[2]), called = names(p);
  if (!REASON.test(why) || STOP.test(why) || CHANGED.test(why.replace(/^too /, '')) || /\d/.test(why) || new RegExp(`\\b(?:${SECTION}|section|part|song)\\b`).test(why) || why.split(' ').some(w => (SENSE.has(w) && !/^on_$/.test(w)) || called.has(w) || DIGIT[w])) return said; return m[1];
}
function read(p, said, { sel, sounds }) {
  if (said.length > 160 || (/\?\s*$/.test(said) && !/\b(?:can|could|would|will|may|might|shall) (?:the|you|we|i|u|this|it|these)\b/i.test(said))) return null;
  const like = said.replace(/,\s*like\s*,/gi, ' ').replace(/\blike (?=(?:just |a |way |\d|turn|make|mute|bring|play|solo|ten|twelve|two|three|four|five|six))/gi, m => /\b(?:sound|sounds) like /i.test(said) ? m : ''), called = names(p), spelled = [...new Set([...[...called.keys()].flatMap(w => w.split(' ')).filter(w => w.length > 4), ...TYPED])];
  let text = counted(clean(like).split(' ').map(w => { w = SHORT[w] && !called.has(w) ? SHORT[w] : w; if (w.length < 4 || /\d/.test(w) || REAL.has(w) || spelled.includes(w) || SENSE.has(w) || FILLER.has(w) || NEUTRAL.has(w)) return w; const l = spelled.filter(v => v.length > 3 && slipped(w, v) && (w.length > 4 || v.length === w.length && [...w].sort().join() === [...v].sort().join())); return l.length === 1 ? l[0] : w; }).join(' ')).replace(COURTESY, ' ').replace(/\s+/g, ' ').trim();
  if (/^(?:(?:oh|oops|nvm|ok|okay|please|no|nah|ah|yeah|can you|could you) )*(?:put (?:it|that|this) back (?:how|the way|like) (?:it was|i had it)(?: before| a (?:second|moment) ago)?|ctrl z(?: (?:it|that))?|nah go back|(?:yeah )?undo (?:that|the) last (?:thing|one|change))$/.test(clean(said))) return { act: 'undo' };
  if (/^(?:(?:oh|oops|no|nah|actually|ok|okay|please|can you|could you) )*redo (?:it|that|the)?(?: last)?(?: one| thing)?(?: i (?:just )?undid)?(?: please)?$/.test(clean(said))) return { act: 'redo' };
  text = text.replace(/^(?:please )?just (?:the |my )?(?=(\S+)(?: \S+)?(?: please)?$)/, (m, w) => SENSE.has(w) ? '' : 'solo ').replace(/\b(?:i |we )?only (?:want|wanna)(?: to)? hear\b/, 'solo');
  if (STOP.test(text) || /\blike\b/.test(text)) return null; const sound = soundAsked(p, text, called, sel, sounds); if (sound !== undefined) return sound;
  if (/\b(?:is|are|was|were|sounds?|seems?|feels?|got|gets) (?:a bit |a little |much |way |so |already |now )*(?:louder|quieter|softer|faster|slower|higher|lower|muted|off|gone)\b/.test(text)) return null;   // a remark, not a wish
  const plain = text.split(' ').filter(w => !FILLER.has(w)).join(' '); if (/^(?:undo|revert)(?: (?:it|that|this|last|change|step|1|one|thing|to))*$|^(?:go|step)(?: 1| one)?(?: step)? back(?: (?:1|one)(?: step)?)?$|^(?:take|put) (?:it|that|this) back$/.test(plain)) return { act: 'undo' }; if (/^redo(?: (?:it|that|this))?$/.test(plain)) return { act: 'redo' }; if (/^(?:stop|pause|halt)(?: (?:it|playing|music|song|playback|stop))*$/.test(plain)) return { act: 'stop' };

  const place = placed(p, text, /section|marked/.test(sel.kind) ? sel.section : null); if (place.unclear) return null; text = place.text.replace(/\b(?:the|please)\b/g, ' ').replace(/\s+/g, ' '); for (const [r, to] of PHRASE) text = text.replace(r, to);
  let tones = 0, bpm = null, db = null, sign = '', size = null; text = text.replace(/\b(?:a|(\d+)) tones?\b/g, (_, k) => { tones += 2 * Number(k || 1); return ' '; }).replace(/\b(minor|major) third\b/g, (_, w) => { tones += w === 'minor' ? 3 : 4; return ' '; }).replace(/\bperfect (fourth|fifth)\b/g, (_, w) => { tones += w === 'fifth' ? 7 : 5; return ' '; }).replace(/\b(\d+)? ?(octaves?|semitones?|half ?(?:steps?|tones?)|whole ?(?:steps?|tones?)|full ?(?:steps?|tones?))\b/g, (_, k, unit) => { tones += Number(k || 1) * (/^oct/.test(unit) ? 12 : /^(?:whole|full)/.test(unit) ? 2 : 1); return ' '; });
  text = text.replace(/(^|\s)([-+])?(\d+(?:\.\d+)?) db\b/g, (_, s, m, v) => { db = db === null ? Number(v) : NaN; sign = m || ''; return ' '; }).replace(/(^|\s)(?:(by) )?(\d+(?:\.\d+)?)(?: bpm)?\b(?=\s|$)/g, (all, s, by, v) => { const unit = /bpm/.test(all); if (bpm !== null) { bpm = NaN; return ' '; } bpm = Number(v); if (by || bpm < 40) sign = 'by'; return unit ? ' tempo ' : ' '; });
  if (bpm !== null && !sign && !sel.kind && !/\b(?:tempo|speed|faster|slower|pitch)\b/.test(text) && /\b(?:it|this|song) (?:up |down )?to \d/.test(plain) && Math.abs(Math.log2(bpm / p.bpm)) < 0.6) text += ' tempo';
  const bare = /(?:^|\s)([-+])(\d+(?:\.\d+)?)(?=\s|$)/.exec(text); if (bare && db === null) { db = Number(bare[2]); sign = bare[1]; text = text.replace(bare[0], ' '); if (db > 12) return null; } if (Number.isNaN(db) || Number.isNaN(bpm)) return null;
  text = text.replace(/\b(?:this|that|these|those)(?: whole| entire)? (?:section|part|bit|thing)\b/g, 'S');
  for (const [name, r] of SIZE) if (r.test(text)) { if (size) return null; size = name; text = text.replace(r, ' '); }
  const ids = new Set(); let unsure = false; text = ` ${text} `; for (const w of longest(called.keys())) text = text.replace(new RegExp(`(?<= )${escaped(w)}(?: (?:track|part|line|sounds?|noises?|instrument))?(?= )`, 'g'), () => { if (called.get(w)) ids.add(called.get(w)); else unsure = true; return 'T'; }); if (unsure) return null;
  text = text.replace(/\b(?:whole|entire|full|complete) (?:song|track|thing|mix|lot|piece|tune)\b|\b(?:everything|everybody|everyone|all instruments|all tracks|song|piece|tune|all)\b/g, 'ALL').replace(/\b(?:this|these|that|those|it|them|selection|selected)(?: (?:section|part|bit|one|ones|blocks?|notes?|loop|track|instrument|piece|thing))?\b/g, 'S').replace(/\bT(?: (?:and )?(?:the |my )?T)+\b/g, 'T').replace(/(?<=\bT\b.*) (?:of|from|in|on|for) ALL\b/g, '').replace(/\s+/g, ' ').trim();

  const has = new Set(), count = {}; for (const w of text.split(' ').filter(Boolean)) { if (/^(?:T|S|P|F|ALL)$/.test(w)) { count[w] = (count[w] || 0) + 1; continue; } if (SENSE.has(w)) has.add(SENSE.get(w)); else if (!FILLER.has(w) && !NEUTRAL.has(w)) return null; } if (count.T > 1 || (count.ALL && ids.size)) return null;
  // "A solo for the piano" and "piano solo" ask for new music, "solo the piano" for silence around it.
  if (/\bsolo\b/.test(text) && !/\bsolo (?:T|S)\b|\b(?:on|in) solo\b/.test(text)) return null;
  const own = sel.kind ? sel : {}, wide = /section|blocks|notes|marked/.test(own.kind), where = place.bars ? { bars: place.bars } : place.found[0] === 'here' ? 'selection' : place.found.length ? [...new Set(place.found.map(s => s.name))] : null; if (where === 'selection' && !wide) return null; const one = Array.isArray(where) && where.length === 1 && !place.several ? where[0] : null;
  const only = (...l) => [...has].every(k => l.includes(k)), named = ids.size > 0; let tracks = named ? [...ids] : count.ALL ? 'all' : own.kind && (count.S || !where || own.kind !== 'section') ? own.tracks?.length ? own.tracks : 'all' : where ? 'all' : null, at = where || (own.kind && own.kind !== 'track' && !count.ALL && !(named && /blocks|notes/.test(own.kind) && [...ids].some(id => !own.tracks?.includes(id))) ? 'selection' : 'song');

  const rowed = [...ids].filter(i => i.includes('#')); if (rowed.length) {
    if (ids.size > 1 || where || at === 'selection') return null; const got = drum(has, { sign, db, size, tones, bpm }); return got && { ...got, tracks: [rowed[0].split('#')[0]], row: rowed[0].split('#')[1] };
  }
  const up = has.has('up') || (has.has('higher') && !has.has('down')) || sign === '+', down = has.has('down') || has.has('lower') || sign === '-' || (has.has('drop') && (tones > 0 || db !== null || (bpm !== null && sign !== 'by'))), more = has.has('more'), less = has.has('less'); if ((up && down) || (more && less) || ((up || down) && has.has('higher') && down)) return null;
  if (has.has('reverb') || has.has('wetter') || has.has('drier') || has.has('dry')) {
    if (tones || bpm !== null || db !== null || where || !tracks || (tracks === 'all' && !(count.ALL && (has.has('off') || has.has('no') || has.has('remove')))) || !only('reverb', 'wetter', 'drier', 'dry', 'up', 'down', 'more', 'less', 'no', 'off', 'remove', 'mute', 'add')) return null; const off = has.has('no') || has.has('off') || has.has('remove') || has.has('mute') || (has.has('dry') && !has.has('up') && !more), plus = up || more || has.has('wetter'), minus = down || less || has.has('drier');
    if (plus + minus + off !== 1 && !(off && minus && !plus)) return !plus && !minus && !off && size !== 'much' && /\b(?:add|put|give|with|on)\b/.test(said.toLowerCase()) ? { act: 'reverb', dir: 'up', tracks, ...(size ? { size } : {}) } : null; return { act: 'reverb', dir: off ? 'off' : plus ? 'up' : 'down', tracks, ...(size ? { size } : {}) };
  }
  if (tones || (has.has('pitch') && bpm !== null && sign === 'by')) { if (db !== null || size || !tracks || !only('up', 'down', 'higher', 'lower', 'pitch', 'drop', ...(down || up ? ['more'] : []))) return null; const n = tones || bpm, low = down || has.has('drop'); if (!up && !low || up && low || n > 24) return null; return { act: 'pitch', tracks, where: at, semitones: up ? n : -n }; }
  if (has.has('faster') || has.has('slower') || has.has('tempo')) {
    if (db !== null || where || named || /blocks|notes|track/.test(own.kind) || !only('faster', 'slower', 'tempo', 'up', 'down', 'drop', ...(bpm !== null && sign !== 'by' ? ['slow'] : [])) || (has.has('faster') && has.has('slower'))) return null; const quick = has.has('faster') || up, slow = has.has('slower') || down; if (quick && slow) return null;
    if (bpm !== null && sign !== 'by') return bpm > 260 || (quick && bpm <= p.bpm) || (slow && bpm >= p.bpm) || size ? null : { act: 'tempo', dir: bpm > p.bpm ? 'faster' : 'slower', bpm }; if (!quick && !slow) return null; return { act: 'tempo', dir: quick ? 'faster' : 'slower', ...(bpm ? { by: bpm } : {}), ...(size ? { size } : {}) };
  }
  if (bpm !== null) return null;
  if (has.has('unsolo')) return only('unsolo') && !where && db === null && !size ? { act: 'unsolo', tracks: named ? [...ids] : 'all', where: 'song' } : null;
  if (has.has('unmute') || (has.has('back') && (named || own.kind === 'track') && only('back'))) return only('unmute', 'back', 'again') && tracks && db === null && !size ? { act: 'unmute', tracks, where: at } : null;
  if (has.has('solo')) return only('solo', 'hear') && tracks && tracks !== 'all' && db === null && !size && !(count.S && named) ? { act: 'solo', tracks, where: where ? at : 'song' } : null;
  if (db === null && !size) {
    if (has.has('mute') || has.has('off') || has.has('silent') || (has.has('no') && named)) return only('mute', 'off', 'silent', 'no') && tracks && !(tracks === 'all' && at === 'song') ? { act: 'mute', tracks, where: at } : null;
    if (named && where && has.has('out') && only('out', 'drop')) return { act: 'mute', tracks, where: at };
    if (has.has('remove') || (has.has('drop') && place.spots && !named)) { if (!only('remove', 'drop', 'out') || count.ALL) return null; if (named) return at !== 'song' ? { act: 'mute', tracks, where: at } : ids.size < p.tracks.length ? { act: 'remove', what: 'instrument', tracks } : null; if (where && where !== 'selection') return one ? { act: 'remove', what: one } : null; if (wide) return { act: 'remove', what: 'selection' }; return own.kind === 'track' ? { act: 'remove', what: 'instrument', tracks } : null; }
    if (has.has('repeat')) { if (named || count.ALL || !only('repeat', 'again') || /\bplay\b/i.test(said)) return null; if (where && where !== 'selection') return one ? { act: 'repeat', what: one } : null; return wide ? { act: 'repeat', what: 'selection' } : null; }
    if (has.has('hear') || (count.F && only('again')) || (!has.size && /^\W*(?:ok |okay |now |and |please )*from (?:the )?(?:top|beginning|start)\b/i.test(said))) { if (named || !only('hear', 'again', 'back')) return null; const begin = /\b(?:top|beginning)\b/i.test(said); if (place.bars) return { act: 'play', where: { bars: place.bars } }; if (where && where !== 'selection') return { act: 'play', where: where[0] }; if (count.ALL) return { act: 'play', where: 'song', ...(begin ? { begin } : {}) }; if (count.S || where) return wide ? { act: 'play', where: own.kind === 'section' ? own.section : 'selection' } : own.kind || !count.S || !/\bit\b/i.test(said) ? null : { act: 'play', where: 'song' }; return begin || /\bplay\b|\bstart\b/i.test(said) ? { act: 'play', where: 'song', ...(begin ? { begin } : {}) } : null; }
  }
  if (!only('up', 'down', 'lower', 'volume', 'more', 'less', ...(db === null ? [] : ['drop'])) || !tracks || (has.has('lower') && !has.has('volume') && db === null && !/^\W*(?:(?:please|can you|could you|just|ok|okay) )*lower\b/i.test(said))) return null;
  const rhythm = named && [...ids].some(id => p.tracks.find(t => t.id === id).kind === 'drums'), plus = up || (more && !down && (db !== null || has.has('volume') || (named && !rhythm))), minus = down || (less && !up && (db !== null || has.has('volume') || (named && !rhythm))); if (plus === minus || (up && less) || (down && more && named && db === null)) return null;
  if (db !== null && (!db || db > 24)) return null; return { act: 'level', dir: plus ? 'up' : 'down', tracks, where: at, ...(db !== null ? { db } : {}), ...(size ? { size } : {}) };
}

/** louder, quieter or silent for one drum of the kit, in the whole song */
const drum = (has, { sign, db, size, tones, bpm }) => {
  if (tones || bpm !== null) return null; const only = (...l) => [...has].every(k => l.includes(k)), on = { where: 'song' }; if (db === null && !size && has.size) { if (only('mute', 'off', 'silent', 'no', 'remove')) return { act: 'mute', ...on }; if (only('unmute', 'back', 'again')) return { act: 'unmute', ...on }; }
  const up = has.has('up') || has.has('more') || sign === '+', down = has.has('down') || has.has('less') || sign === '-'; if (up === down || !only('up', 'down', 'volume', 'more', 'less') || (db !== null && (!db || db > 24))) return null; return { act: 'level', dir: up ? 'up' : 'down', ...on, ...(db !== null ? { db } : {}), ...(size ? { size } : {}) };
};

const CHANGE = set('of change swap switch replace use make turn give put set want try sound with to into for by as on be instead have play it this that these them selection track instrument could can would the a an and_ out one');
/** another sound by its full name for one instrument; undefined: not about a sound; null: about one, but not clear */
function soundAsked(p, text, called, sel, sounds) {
  const line = ` ${text} `, of = new Map(); for (const s of sounds) { const w = clean(s.name); of.set(w, of.has(w) ? null : s); } const name = longest(of.keys()).filter(w => line.includes(` ${w} `)); if (!name.length) return undefined;
  for (const w of name) {
    const s = of.get(w), rest = line.replace(` ${w} `, ' ').replace(/ sound sound /g, ' sound ').trim(); let who = null, left = ` ${rest} `; for (const n of longest(called.keys())) if (!called.get(n)?.includes('#') && left.includes(` ${n} `)) { if (who || !called.get(n)) { who = 'several'; break; } who = called.get(n); left = left.replace(` ${n} `, ' '); }
    let row; if (!who) for (const t of p.tracks) for (const r of t.kind === 'drums' ? t.rows : []) { const v = clean(r); if (left.includes(` ${v} `) || left.includes(` ${v}s `)) { if (t.role !== 'drums' && who) continue; who = t.id; row = r; } } if (row) left = left.replace(new RegExp(` ${escaped(clean(row))}s? `), ' ');
    if (who === 'several' || left.split(' ').filter(Boolean).some(x => !CHANGE.has(x) && !FILLER.has(x)) || !(/\b(?:change|swap|switch|replace|use|instead|sound|into|try)\b/.test(left) || (who && /\b(?:make|give|turn|be|for|on|as|with)\b/.test(left)))) continue; if (!s) return null;
    const id = who || (sel.tracks?.length === 1 ? sel.tracks[0] : null), t = p.tracks.find(x => x.id === id); if (!t || (called.get(w) === id && !/\b(?:instead|sound|into|to)\b/.test(left)) || (t.kind === 'drums' && !row) || t.kind === 'audio') return null; return { act: 'sound', tracks: [id], ...(row ? { row } : {}), sound: s.id, name: s.name };
  }
  return undefined;
}
