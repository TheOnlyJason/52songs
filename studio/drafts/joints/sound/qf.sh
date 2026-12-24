#!/bin/bash
# like q.sh, for the changed copy: queuef/*.job -> donef/
cd /tmp/claude-0/s/704629355729/scratchpad/joints/sound
while [ ! -f queuef/stop ]; do
  j=$(ls queuef/*.job 2>/dev/null | head -1); if [ -z "$j" ]; then sleep 2; continue; fi
  n=$(basename "$j" .job); mv "$j" "queuef/$n.run$$" 2>/dev/null || continue; a=$(cat "queuef/$n.run$$"); t0=$(date +%s)
  FIXED=1 ../slot.sh timeout -k 5 280 env LONG=270 node $a > "donef/$n.part" 2>&1; echo "exit $? after $(( $(date +%s) - t0 )) s: $a" >> "donef/$n.part"; mv "donef/$n.part" "donef/$n.txt"; rm -f "queuef/$n.run$$"
done
