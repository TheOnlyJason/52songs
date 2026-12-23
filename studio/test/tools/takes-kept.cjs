// node studio/test/tools/takes-kept.cjs   more of takes.cjs, so that it can run beside it: playing on while switching, reload, and ways in which work could get lost
process.argv.push('sound', 'reload', 'lost'); require('./takes.cjs');
