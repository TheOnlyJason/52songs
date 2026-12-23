// node studio/test/tools/tune-finish.cjs   one press after singing: in tune, in time and in front of the band. ALL=1: every check
require('node:child_process').execFileSync('node', [require('node:path').join(__dirname, 'tune-voice.cjs'), 'finish'], { stdio: 'inherit' });
