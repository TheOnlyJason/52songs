const NO = /\b(not?|don'?t|never|without)\b[^,.;]{0,14}$/i;
const WISHES = [
  ['big', /\b(festival|huge|massive|epic|gigantic|anthem\w*|stadium|bigger|explod\w*|hits? hard(er)?|harder|more (power|energy|impact)|banger)\b/i], ['loud', /\b(louder|turn (it |them )?up|more level)\b/i], ['soft', /\b(softer|quieter|calmer|turn (it |them )?down|gentler)\b/i],
  ['bright', /\b(brighter|crisper|more (air|sparkle|treble|highs?)|clearer|sharper)\b/i], ['dark', /\b(darker|warmer|duller|less (harsh|treble|sharp)|mellower)\b/i], ['wide', /\b(wider|more (width|stereo|space around))\b/i],
  ['sparse', /\b(sparser|emptier|simpler|less busy|fewer notes|more (room|space|air between)|strip(ped)? (it )?down|thinner|breathe)\b/i], ['dense', /\b(busier|fuller|denser|richer|more (going on|layers|notes)|driving)\b/i],
  ['deep', /\b(deeper|more (bass|low end|sub|bottom)|bassier|fatter)\b/i], ['lean', /\b(less (bass|low end|sub|boomy|bottom)|(no|without) (the )?(808|bass|sub|kick)|tighter low end|(808|bass|kick) out)\b/i],
];
/** What the words ask for, as ids of WISHES: what follows from that is no fault. Whether a wish came true is not judged here: "softer" may mean a snare that was not there before. */
export const wishOf = text => WISHES.filter(([id, re]) => { const m = re.exec(text || ''); return m && (id === 'lean' || !NO.test(text.slice(0, m.index))); }).map(w => w[0]);
