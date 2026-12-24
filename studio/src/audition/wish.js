const NO = /\b(not?|don'?t|never|without)\b[^,.;]{0,14}$/i;
const WISHES = [
  ['big', /\b(festival|huge|massive|epic|gigantic|anthem\w*|stadium|bigger|explod\w*|hits? hard(er)?|harder|more (power|energy|impact)|banger|drop)\b/i], ['loud', /\b(louder|turn (it |them )?up|more level)\b/i], ['soft', /\b(softer|quieter|calmer|turn (it |them )?down|gentler)\b/i],
  ['bright', /\b(brighter|crisper|more (air|sparkle|treble|highs?)|clearer|sharper)\b/i], ['dark', /\b(darker|warmer|duller|less (harsh|treble|sharp)|mellower)\b/i], ['wide', /\b(wider|more (width|stereo|space around))\b/i],
  ['sparse', /\b(sparser|emptier|simpler|less busy|fewer notes|more (room|space|air between)|strip(ped)? (it )?down|thinner|breathe)\b/i], ['dense', /\b(busier|fuller|denser|richer|more (going on|layers|notes)|driving)\b/i],
  ['deep', /\b(deeper|more (bass|low end|sub|bottom)|bassier|fatter)\b/i], ['lean', /\b(less (bass|low end|sub|boomy|bottom)|(no|without) (the )?(808|bass|sub|kick)|tighter low end|(808|bass|kick) out)\b/i],
];
/** What the words ask for, as far as it can be measured: ids of WISHES. "Not louder" asks for nothing that could be measured. */
export const wishOf = text => WISHES.filter(([id, re]) => { const m = re.exec(text || ''); return m && (id === 'lean' || !NO.test(text.slice(0, m.index))); }).map(w => w[0]);

const SIGNS = { loud: 'louder', wide: 'wider', dense: 'fuller', bright: 'brighter', low: 'deeper' }, LEAST = { loud: 0.7, wide: 0.7, dense: 0.08, bright: 1, low: 0.03 };
export function moves(a, b) { return { loud: b.loud - a.loud, wide: a.wide - b.wide, dense: a.dense ? b.dense / a.dense - 1 : 0, bright: b.bright - a.bright, low: b.low - a.low }; }
const WANT = { big: null, loud: ['loud', 1], soft: ['loud', -1], bright: ['bright', 1], dark: ['bright', -1], wide: ['wide', 1], sparse: ['dense', -1], dense: ['dense', 1], deep: ['low', 1], lean: ['low', -1] }, BACK = { loud: 'softer', dense: 'less busy', bright: 'darker', low: 'less deep', wide: 'narrower' };
/** Did it happen? [{wish, ok, text}]. A big moment has to be louder, and wider or fuller as well. */
export function granted(wishes, a, b) {
  const d = moves(a, b), up = Object.keys(SIGNS).filter(k => k !== 'low' && k !== 'bright' && d[k] >= LEAST[k]);
  return wishes.map(w => {
    if (w === 'big') { const ok = up.length >= 2 && up.includes('loud'); return { wish: w, ok, text: up.length ? `It is ${up.map(k => SIGNS[k]).join(' and ')} than before${d.loud <= -0.3 ? ', but softer' : up.includes('loud') ? '' : ', but no louder'}` : 'It is no bigger than before' }; }
    const [k, way] = WANT[w], ok = d[k] * way >= LEAST[k] * 0.7, word = way > 0 ? SIGNS[k] : BACK[k]; return { wish: w, ok, text: ok ? `It is ${word} than before` : `It is not ${word} than before` };
  });
}
