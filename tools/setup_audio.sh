#!/usr/bin/env bash
# One-time setup for headless rendering (Ubuntu 24.04): Sonic Pi 3.2.2 server, JACK dummy driver, sox, ffmpeg.
set -euo pipefail
if ! command -v scsynth >/dev/null || [ ! -d /usr/lib/sonic-pi ]; then
  apt-get update -qq
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq sonic-pi jackd2 sox ffmpeg
fi
python3 -c "import numpy" 2>/dev/null || pip install -q numpy
echo "audio toolchain ready"
