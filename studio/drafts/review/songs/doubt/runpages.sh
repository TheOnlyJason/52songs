#!/bin/bash
# runs the page scripts one after another; every browser waits for a free place
S=/tmp/claude-0/s/704629355729/scratchpad/joints/slot.sh; R=/tmp/claude-0/s/704629355729/scratchpad/review/songs; D=$R/doubt
run() { echo "== $(date +%T) $*" ; timeout 400 "$S" node "$@" 2>&1; echo "-- exit $?"; }
case $1 in
  a) run $R/p4.cjs tree 5; run $R/p4.cjs before 5; run $D/p1.cjs tree; run $D/p1.cjs before ;;
  b) run $D/p2.cjs tree 3; run $D/p2.cjs before 3; run $R/p7.cjs tree; run $R/p7.cjs before ;;
  c) run $R/p6.cjs tree; run $R/p6.cjs before; run $R/p5.cjs tree; run $R/p5.cjs before ;;
esac
