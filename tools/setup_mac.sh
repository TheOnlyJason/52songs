#!/bin/bash
# Electron for studio/test/mac.cjs, once per container. Its installer is started by hand, because npm does not run it when scripts are switched off
set -e; cd "$(dirname "$0")/../studio" && mkdir -p .cache/electron && cd .cache/electron; [ -f package.json ] || echo '{"private":true}' > package.json; npm install --no-audit --no-fund electron@45.8.2; node node_modules/electron/install.js; command -v Xvfb pulseaudio > /dev/null || apt-get install -y xvfb pulseaudio
echo "ready: MAC=1 node studio/test/evening.cjs"
