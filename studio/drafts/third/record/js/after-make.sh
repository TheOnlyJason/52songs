#!/bin/bash
R=/tmp/claude-0/s/704629355729/scratchpad/third/record; S=/tmp/claude-0/s/704629355729/scratchpad/third/slot.sh
while ! grep -q ALLDONE $R/an/make.log; do sleep 3; done
node $R/js/jobs.mjs whole >> $R/an/render.log; $S node $R/js/trial.cjs $R/an/jobs-whole.json >> $R/an/render.log 2>&1
node $R/js/jobs.mjs parts >> $R/an/render.log; $S node $R/js/trial.cjs $R/an/jobs-parts.json >> $R/an/render.log 2>&1
echo RENDERED >> $R/an/render.log
