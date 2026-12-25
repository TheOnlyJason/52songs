// what a block says on the timeline. Pure
const KINDS = [['intro', /^intro/], ['verse', /^(verse|part)$/], ['pre', /^(pre-?chorus|pre-?hook|build)$/], ['hook', /^(hook|chorus|refrain|drop|once more)$/], ['break', /^(breakdown|break|bridge)$/], ['outro', /^(outro|ending|end)$/]], kindOf = w => KINDS.find(([, re]) => re.test(w))?.[0];
const PARTS = /^[a-d]$/, LOOSE = /^(beat|quiet|first|second|third|fourth|last|time|once|more|the|\d+|\(\d+\))$/, plain = s => s.toLowerCase().trim();
/**
 * The name of a block without what already stands around it: the name of its row on the left, the section above. '' when nothing is left.
 * Only names that the page puts together this way are shortened: "Melody, verse" under Verse 2. The same block under a hook says "Verse", because there it is news.
 */
export function blockText(name, row, section = '') {
  let left = name.trim(), made = false; if (plain(left).startsWith(plain(row))) { const rest = left.slice(row.trim().length); if (!rest.trim()) return ''; if (/^(,| \()/.test(rest)) { left = rest.replace(/^,?\s*/, ''); made = true; } else return name; } else if (!/\b(beat|build)$/i.test(left) && !/^(beat|build)$/i.test(left)) return name;
  const words = plain(left).split(/[\s,]+/).filter(Boolean), kinds = words.map(kindOf).filter(Boolean), here = plain(section).split(/\s+/).map(kindOf).find(Boolean); if (!words.every(w => LOOSE.test(w) || kindOf(w) || made && PARTS.test(w))) return left[0].toUpperCase() + left.slice(1);
  return !kinds.length || !here || kinds.includes(here) ? '' : left.replace(/\s*\(?\d+\)?$/, '').replace(/^./, c => c.toUpperCase());
}
