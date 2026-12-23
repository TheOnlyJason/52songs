// node studio/test/tools/takes-turns.cjs   more of takes.cjs, so that it can run beside it: Compare, and the list of all takes
process.argv.push('compare', 'list'); require('./takes.cjs');
