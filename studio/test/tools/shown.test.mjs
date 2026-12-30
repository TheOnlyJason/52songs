// node --test studio/test/tools/shown.test.mjs   what a block says beside the name of its row and under that of its section
import test from 'node:test';
import assert from 'node:assert/strict';
import { colorOf } from '../../src/clip/colors.js';
import { blockText } from '../../src/shown.js';

test('what stands beside it and above it is not said again, everything else is', () => {
  for (const [name, row, section, text] of [['Melody, verse', 'Melody', 'Verse 1', ''], ['Melody', 'Melody', 'Hook 1', ''], ['Beat', 'Drums', 'Hook 1', ''], ['Second verse beat', 'Drums', 'Verse 2', ''], ['Melody, last hook (2)', 'Melody', 'Chorus 3', ''], ['Keys, part b', 'Keys', 'Part B', ''], ['Drums, last once more', 'Drums', 'Once more', ''], ['Build', 'Drums', 'Pre-Chorus 1', ''], ['Drums, breakdown', 'Drums', 'Hook 1', 'Breakdown'], ['Verse beat', 'Drums', 'Chorus 1', 'Verse beat'], ['Melody, verse 2', 'Melody', 'Hook 1', 'Verse'],
    ['Last bar', 'Drums', 'Part 1', 'Last bar'], ['Crazy fill', 'Drums', 'Verse', 'Crazy fill'], ['Bass line', 'Bass', 'Verse', 'Bass line'], ['Melody, my idea', 'Melody', 'Verse', 'My idea'], ['Chorus A', 'Bass', 'Chorus 1', 'Chorus A'], ["It's day one", 'Lead vocal', 'Chorus 1', "It's day one"], ['Take 1', 'Recording 1', 'Verse', 'Take 1'], ['', 'Bass', '', '']]) assert.equal(blockText(name, row, section), text, `${name} | ${row} | ${section}`);
});
test('the name of a hook can be read on the colour of every song', () => {
  const light = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, ink = light([0x16, 0x1d, 0x22]); let worst = 99;
  for (const tonic of ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']) for (const mode of ['major', 'minor', 'dorian']) for (let bpm = 60; bpm < 74; bpm++) worst = Math.min(worst, (light(colorOf(`${tonic} ${mode}`, bpm)) + 0.05) / (ink + 0.05)); assert.ok(worst >= 4.5, `${worst}`);
});
