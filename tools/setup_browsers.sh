#!/usr/bin/env bash
# WebKit (Safari's engine) and Firefox for studio/test/others.cjs. Once per container, about a minute.
#   WebKitGTK with its driver from Ubuntu; Firefox and geckodriver from conda-forge into studio/.cache/firefox (git-ignored)
set -euo pipefail
cd "$(dirname "$0")/.."
export DEBIAN_FRONTEND=noninteractive
need=(); for p in webkit2gtk-driver xvfb pulseaudio gstreamer1.0-plugins-base gstreamer1.0-plugins-good zstd; do dpkg -s "$p" >/dev/null 2>&1 || need+=("$p"); done
if ((${#need[@]})); then
  apt-get install -y --no-install-recommends "${need[@]}" >/dev/null 2>&1 || { apt-get update >/dev/null; apt-get install -y --no-install-recommends "${need[@]}" >/dev/null; }
fi
to=studio/.cache/firefox
if [ ! -x "$to/bin/geckodriver" ] || [ ! -x "$to/bin/FirefoxApp/firefox" ]; then
  mkdir -p "$to"
  python3 -I - "$to" <<'EOF'
# the newest packages of the channel, with the check sums of its own index
import bz2, hashlib, json, pathlib, subprocess, sys, urllib.request, zipfile
base, to = 'https://conda.anaconda.org/conda-forge/linux-64/', pathlib.Path(sys.argv[1])
index = json.loads(bz2.decompress(urllib.request.urlopen(base + 'current_repodata.json.bz2', timeout=120).read()))['packages.conda']
for name in ('firefox', 'geckodriver'):
    file, meta = max(((f, m) for f, m in index.items() if m['name'] == name), key=lambda x: x[1]['timestamp'])
    data = urllib.request.urlopen(base + file, timeout=300).read()
    assert hashlib.sha256(data).hexdigest() == meta['sha256'], f'{file}: wrong check sum'
    pack = to / file; pack.write_bytes(data)
    with zipfile.ZipFile(pack) as z:
        inner = next(n for n in z.namelist() if n.startswith('pkg-')); z.extract(inner, to)
    subprocess.run(f'zstd -dqc "{to / inner}" | tar xf - -C "{to}"', shell=True, check=True)
    pack.unlink(); (to / inner).unlink(); print(name, meta['version'])
EOF
fi
echo "ready: node studio/test/others.cjs webkit, node studio/test/others.cjs firefox"
