// node studio/test/tools/sing-stop-finished.cjs   sing-stop.cjs in a song whose whole mix was finished: a limiter that pushes, a volume curve, a row with a level of its own
process.argv[2] = 'finished'; require('./sing-stop.cjs');
