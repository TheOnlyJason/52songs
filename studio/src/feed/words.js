import { LOOKS } from './dress.js';
const NAMES = { trap: 'trap', pop: 'pop', lofi: 'lo-?\\s?fi(?: hip-?\\s?hop| beats?)?|chillhop', house: '(?:deep |tech )?house', rnb: 'r\\s?(?:&|and|n|\'n\'?)\\s?b|rnb', boombap: 'boom-?\\s?bap|(?:old school |90s )?hip-?\\s?hop', drill: '(?:uk )?drill', afro: 'afro-?\\s?beats?|afro', reggaeton: 'reggaet[oó]n|dembow', poppunk: 'pop-?\\s?punk|punk', ballad: '(?:a |piano |pop )?ballad', synthwave: 'synth-?\\s?wave|retro-?wave|(?:19)?80s|eighties', dnb: 'drum\\s?(?:&|and|n|\'n\'?)\\s?bass|d\\s?(?:&|n)\\s?b|dnb|jungle', disco: '(?:nu )?disco(?: funk)?|funk', amapiano: 'amapiano', folk: 'folk(?: pop)?|acoustic' };
const PLEASE = /^(?:hey |hi |ok(?:ay)? |claude |please |pls |can you |could you |would you |let'?s |now |just |i want (?:you )?to |i'?d like (?:you )?to )+|(?: please| pls| for me| now| instead| once| thanks| thank you)+$/g;
const VERB = '(?:make|turn|play|do|try|change|put|give|hear|show me|let me hear|have)', LIKE = '(?:into |to |in |as |like |sound like |sound more like |sound |more like |go |feel like )?(?:an? |the |some )?', STYLE = '(?: (?:style|version|beat|song|track|band|vibe|vibes|feel|remix|manner|genre))?';
/** a wish for another style: {look (null: any, let me hear them), where: 'this' | 'song' | the name of a section as it was said}, or null when the sentence holds anything else */
export function styleIn(words) {
  let s = String(words).toLowerCase().replace(/[’‘]/g, "'").replace(/[.!?,]+/g, ' ').replace(/\s+/g, ' ').trim(); for (let was; was !== s;) { was = s; s = s.replace(PLEASE, '').trim(); } if (!s || s.length > 80) return null;
  const song = /^(?:it all|(?:all|everything|(?:the |this |my )?(?:whole|entire|full) (?:song|thing|track)|(?:the |this |my )(?:song|track)))$/, here = /^(?:it|this|that|this (?:part|section|bit|loop)|here|the (?:loop|beat|band|tune|melody)|my (?:loop|beat|tune|melody))$/, at = w => !w || here.test(w) ? 'this' : song.test(w) ? 'song' : /^(?:the |my |this )?(?:(?:first|second|third|last|final) )?(?:intro|verse|pre-?\s?chorus|chorus|hook|drop|bridge|breakdown|outro)(?: \d)?$/.test(w) ? w.replace(/^(?:the|my|this) /, '') : null;
  const any = new RegExp(`^(?:(?:${VERB}) )?(?:(.+?) )?(?:in |as |into |to )?(?:an?other|different|other|a different|some other|a new) styles?$`).exec(s); if (any) { const where = at((any[1] || '').replace(/^(?:in|as|to)$/, '')); return where && { look: null, where }; }
  if (new RegExp(`^${VERB} .+ pop$`).test(s) && !/ (?:in|into|as|to|like) pop$/.test(s)) return null;   // "make it pop" mostly means that it should stand out
  for (const l of LOOKS) {
    const n = `(?:${NAMES[l.id]})`, forms = [new RegExp(`^${VERB} (.+?) ${LIKE}${n}(?:-?ish|-like)?${STYLE}$`), new RegExp(`^(.+?) (?:in |as |like )(?:an? )?${n}${STYLE}$`), new RegExp(`^(?:in |as |like )(?:an? )?${n}${STYLE}()$`), new RegExp(`^${n} (?:style|version|remix)()$`), new RegExp(`^${VERB} (?:me )?an? ${n} (?:version|remix)(?: of (.+))?$`)];
    for (const f of forms) { const m = f.exec(s); if (!m) continue; const where = at((m[1] || '').trim()); if (where) return { look: l.id, where }; }
  } return null;
}
/** the number of the section that is meant, or null when no single one is */
export function sectionFor(p, said, here = 0) {
  const m = /^(?:(first|second|third|last|final) )?(intro|verse|pre-?\s?chorus|chorus|hook|drop|bridge|breakdown|outro)(?: (\d))?$/.exec(said); if (!m) return null; const kind = m[2].replace(/[\s-]/g, ''), l = p.sections.map((s, i) => ({ i, n: s.name.toLowerCase().replace(/[\s-]/g, '') })).filter(s => (kind === 'chorus' || kind === 'hook' ? /chorus|hook|drop/ : new RegExp(kind)).test(s.n) && (/^pre/.test(kind) || !/^pre/.test(s.n))); if (!l.length) return null;
  const k = m[3] ? +m[3] - 1 : m[1] ? { first: 0, second: 1, third: 2, last: l.length - 1, final: l.length - 1 }[m[1]] : Math.max(l.findIndex(s => s.i === here), 0); return l[k]?.i ?? null;
}
