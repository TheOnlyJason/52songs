#!/bin/bash
R=/tmp/claude-0/s/704629355729/scratchpad/third/record
for s in trap lofi house rnb boombap drill afro reggaeton poppunk ballad synthwave dnb disco amapiano folk; do
  [ -f $R/proj/${s}0-done.json ] || timeout 400 /tmp/claude-0/s/704629355729/scratchpad/third/slot.sh node $R/js/make.cjs $s 0 shots >> $R/an/make.log 2>&1
done
echo ALLDONE >> $R/an/make.log
