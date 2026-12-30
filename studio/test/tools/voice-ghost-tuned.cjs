// node studio/test/tools/voice-ghost-tuned.cjs   the half of voice-ghost.cjs about pitch: after a new tuning the doubles sing the new tune, and until then they are silent
process.argv[2] = 'tuned'; require('./voice-ghost.cjs');
