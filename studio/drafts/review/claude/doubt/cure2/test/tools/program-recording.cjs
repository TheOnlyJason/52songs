// node studio/test/tools/program-recording.cjs   "Recording" in What works here, from end to end; 40 s of it are sound. ALL=1: every check
require('node:child_process').execFileSync('node', [require('node:path').join(__dirname, 'program.cjs'), 'recording'], { stdio: 'inherit' });
