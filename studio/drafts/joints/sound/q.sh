#!/bin/bash
# works through queue/*.job (one line: script and arguments), in order of name, each in a slot of its own; the output goes to done/NAME.txt
cd /tmp/claude-0/s/704629355729/scratchpad/joints/sound
while [ ! -f queue/stop ]; do
  j=$(ls queue/*.job 2>/dev/null | head -1); if [ -z "$j" ]; then sleep 2; continue; fi
  n=$(basename "$j" .job); mv "$j" "queue/$n.run$$" 2>/dev/null || continue; a=$(cat "queue/$n.run$$"); t0=$(date +%s)
  ../slot.sh timeout -k 5 ${LONG:-300} env LONG=270 node $a > "done/$n.part" 2>&1; echo "exit $? after $(( $(date +%s) - t0 )) s: $a" >> "done/$n.part"; mv "done/$n.part" "done/$n.txt"; rm -f "queue/$n.run$$"
done
