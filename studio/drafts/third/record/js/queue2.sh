#!/bin/bash
R=/tmp/claude-0/s/704629355729/scratchpad/third/record; S=/tmp/claude-0/s/704629355729/scratchpad/third/slot.sh; cd $R
while ! grep -q RENDERED an/render.log; do sleep 3; done
$S node js/trial.cjs an/jobs-cal.json >> an/render2.log 2>&1; (cd an && python3 kitgain.py) >> an/render2.log 2>&1
$S node js/look-mix.cjs > an/look-mix.log 2>&1
node js/trials.mjs part pop trap boombap folk poppunk rnb >> an/render2.log; $S node js/trial.cjs an/jobs-part.json >> an/render2.log 2>&1
node js/trials.mjs all pop trap boombap folk poppunk rnb house ballad >> an/render2.log; $S node js/trial.cjs an/jobs-all.json >> an/render2.log 2>&1
node js/trials.mjs hands pop boombap trap >> an/render2.log; $S node js/trial.cjs an/jobs-hands.json >> an/render2.log 2>&1
node js/trials.mjs ride pop trap rnb house >> an/render2.log; $S node js/trial.cjs an/jobs-ride.json >> an/render2.log 2>&1
node js/trials.mjs press pop trap house poppunk >> an/render2.log; $S node js/trial.cjs an/jobs-press.json >> an/render2.log 2>&1
node js/trials.mjs floors pop trap boombap folk rnb house >> an/render2.log; $S node js/trial.cjs an/jobs-floors.json >> an/render2.log 2>&1
$S node js/trial.cjs an/jobs-room.json >> an/render2.log 2>&1
$S node js/trial.cjs an/jobs-all.json >> an/render2.log 2>&1
$S node js/doc.cjs an/jobs-doc.json > an/doc.log 2>&1
$S node js/trial.cjs an/jobs-phone.json >> an/render2.log 2>&1
$S node js/look-mix2.cjs > an/look-mix2.log 2>&1
$S node js/trial.cjs an/jobs-dr.json >> an/render2.log 2>&1
$S node js/trial.cjs an/jobs-best1.json >> an/render2.log 2>&1
node js/best.mjs 2 pop boombap folk trap rnb >> an/render2.log; $S node js/trial.cjs an/jobs-best2.json >> an/render2.log 2>&1
echo TRIED >> an/render2.log
