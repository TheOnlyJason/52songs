#!/bin/bash
export STUDIO=/tmp/claude-0/s/704629355729/scratchpad/joints/claude/fixed/studio; cd /tmp/claude-0/s/704629355729/scratchpad/joints/claude
for s in this-is-outro move newsong feed-loses; do echo "=================== $s, with the fix"; timeout 110 node $s.cjs 2>&1 | cut -c1-420; done
