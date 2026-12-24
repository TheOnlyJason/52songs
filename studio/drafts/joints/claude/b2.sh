#!/bin/bash
cd /tmp/claude-0/s/704629355729/scratchpad/joints/claude
timeout 100 node this-is-outro.cjs 2>&1 | cut -c1-420; echo "=== with the fix"; STUDIO=$PWD/fixed/studio timeout 100 node this-is-outro.cjs 2>&1 | cut -c1-420; echo "=== up front"; timeout 150 node upfront.cjs 2>&1 | cut -c1-700
