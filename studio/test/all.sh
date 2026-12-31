#!/bin/bash
# stopping only this script would leave its xargs behind, and that goes on starting browsers. A trap waits for a command in the foreground, but not for `wait`
below() { for c in $(pgrep -P "$1"); do below "$c"; echo "$c"; done; }; trap 'kill $(below $$) 2>/dev/null; exit 143' INT TERM
cd "$(dirname "$0")/.." || exit 1; L=test/out/all; rm -rf $L; mkdir -p $L
UI="playing fingers holding saving tries versions offline page firsts arrange away blocks drawing phone thumbs places notes keys arriving files sideways shared odds beside"
[ $# -gt 0 ] && ALL="$*" || ALL="$(ls test/tools/*.cjs 2>/dev/null | xargs -n1 basename -s .cjs) $UI $(ls test/*.test.mjs test/tools/*.test.mjs | xargs -n1 basename -s .test.mjs)"
# these measure milliseconds of sound, or tap in time: other browsers on the same machine would spoil them, so they come last, one at a time
QUIET="clock first-sound first-song first-edit jam jam-hands jam-best jam-mic tune-sound mixer-live pads rack"
one() {
  n=$1; if [[ " $UI " == *" $n "* ]]; then c="node test/ui.cjs $n"; elif [ -f test/tools/$n.cjs ] && [ -f test/tools/$n.test.mjs ]; then c="bash -c 'node --test test/tools/$n.test.mjs && node test/tools/$n.cjs'"; elif [ -f test/tools/$n.cjs ]; then c="node test/tools/$n.cjs"; elif [ -f test/tools/$n.test.mjs ]; then c="node --test test/tools/$n.test.mjs"; else c="node --test test/$n.test.mjs"; fi
  s=$SECONDS; eval "timeout ${TIMEOUT:-300} $c" > $L/$n.log 2>&1; e=$?; if [ $e = 0 ]; then echo "ok   $n ($((SECONDS - s)) s)"; else echo "FAIL $n (code $e, $((SECONDS - s)) s): $(grep -m3 -E '^ *(FAIL|not ok)' $L/$n.log | tr '\n' ' ' | cut -c1-400)"; fi
}
export -f one; export UI L; LIST=$(printf '%s\n' $ALL | awk '!a[$0]++' | awk -v part="${PART:-1/1}" 'BEGIN { split(part, p, "/") } NR % p[2] == p[1] % p[2]'); LAST=$(grep -xF -f <(printf '%s\n' $QUIET) <<< "$LIST")
{ grep -vxF -f <(printf '%s\n' $QUIET) <<< "$LIST" | SLACK=${SLACK:-$([ "${JOBS:-3}" -gt 1 ] && echo 3 || echo 1)} xargs -r -P "${JOBS:-3}" -I{} bash -c 'one {}'; xargs -r -I{} bash -c 'one {}' <<< "$LAST"; } | tee $L/summary.txt & wait $!; ! grep -q ^FAIL $L/summary.txt
