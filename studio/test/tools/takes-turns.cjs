// node studio/test/tools/takes-turns.cjs   more of takes.cjs, so that it can run beside it: Compare, the list of all takes, and edits by hand in a piece
process.argv.push('compare', 'list', 'hands'); require('./takes.cjs');
