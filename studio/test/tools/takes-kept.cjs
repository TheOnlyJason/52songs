// node studio/test/tools/takes-kept.cjs   the other half of takes.cjs: playing on while switching, reload, and ways in which work could get lost
process.argv.push('sound', 'reload', 'lost'); require('./takes.cjs');
