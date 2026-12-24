#!/bin/bash
# r.sh "script args" "script args" ... : all at the same time through slot.sh, each with 230 s; prints what each said
cd /tmp/claude-0/s/704629355729/scratchpad/joints/sound; i=0; for a in "$@"; do i=$((i+1)); n=$(echo "$a" | tr ' /' '__'); ( timeout ${LONG:-230} ../slot.sh node $a > "out-$n.txt" 2>&1; echo "exit $?" >> "out-$n.txt" ) & done; wait
for a in "$@"; do n=$(echo "$a" | tr ' /' '__'); echo "=== $a"; cut -c1-${WIDE:-1200} "out-$n.txt"; done
