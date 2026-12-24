#!/bin/bash
export STUDIO=/tmp/claude-0/s/704629355729/scratchpad/joints/claude/fixed/studio; cd /tmp/claude-0/s/704629355729/scratchpad/joints/claude
timeout 200 node names2.cjs 2>&1 | cut -c1-300; echo "=== up front, with the fix"; timeout 150 node upfront.cjs 2>&1 | cut -c1-500; echo "=== voice, with the fix"; timeout 110 node voice.cjs 2>&1 | cut -c1-520
