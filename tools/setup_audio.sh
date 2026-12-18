#!/usr/bin/env bash
# One-time setup per container (Ubuntu 24.04) for tools/check.rb and tools/render.rb:
# Sonic Pi 3.2.2 server + SuperCollider, JACK (dummy driver), sox, ffmpeg, numpy, and the private
# traced/fast-forward copy of the Sonic Pi runtime in /opt/sp52 (see tools/sp52_patch.rb).
set -euo pipefail
cd "$(dirname "$0")"
if ! command -v scsynth >/dev/null || [ ! -d /usr/lib/sonic-pi ] || ! command -v sox >/dev/null || ! command -v ffmpeg >/dev/null; then
  apt-get update -qq
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq sonic-pi jackd2 sox ffmpeg
fi
python3 -c "import numpy" 2>/dev/null || pip install -q numpy
[ -f /opt/sp52/app/server/ruby/lib/sonicpi/sp52.rb ] || LC_ALL=C.UTF-8 ruby sp52_patch.rb
echo "audio toolchain ready"
