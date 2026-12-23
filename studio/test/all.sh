#!/bin/bash
# bash studio/test/all.sh [name ...]   every test of the studio in one go, up to three browsers at a time; without names: all. Needs the vendor folder (python3 tools/studio_build.py).
# Names: the parts of ui.cjs (firsts, tries, ...), the files in test/ without ending (model, files, sonicpi) and in test/tools/ (base, shell, ...). Logs in test/out/all/. A tool's own tests are test/tools/NAME.test.mjs (Node) and test/tools/NAME*.cjs (browser; prints "FAIL ..." lines and ends with code 1 when something is wrong) and are found by themselves.
cd "$(dirname "$0")/.." || exit 1; L=test/out/all; rm -rf $L; mkdir -p $L
UI="playing fingers holding saving tries versions offline page firsts arrange away blocks drawing phone thumbs places notes keys arriving files sideways shared odds beside"
[ $# -gt 0 ] && ALL="$*" || ALL="$(ls test/tools/*.cjs 2>/dev/null | xargs -n1 basename -s .cjs) $UI $(ls test/*.test.mjs test/tools/*.test.mjs | xargs -n1 basename -s .test.mjs)"
one() {
  n=$1; if [[ " $UI " == *" $n "* ]]; then c="node test/ui.cjs $n"; elif [ -f test/tools/$n.cjs ] && [ -f test/tools/$n.test.mjs ]; then c="bash -c 'node --test test/tools/$n.test.mjs && node test/tools/$n.cjs'"; elif [ -f test/tools/$n.cjs ]; then c="node test/tools/$n.cjs"; elif [ -f test/tools/$n.test.mjs ]; then c="node --test test/tools/$n.test.mjs"; else c="node --test test/$n.test.mjs"; fi
  s=$SECONDS; eval "timeout ${TIMEOUT:-300} $c" > $L/$n.log 2>&1; e=$?; if [ $e = 0 ]; then echo "ok   $n ($((SECONDS - s)) s)"; else echo "FAIL $n (code $e, $((SECONDS - s)) s): $(grep -m3 -E '^ *(FAIL|not ok)' $L/$n.log | tr '\n' ' ' | cut -c1-400)"; fi
}
export -f one; export UI L; printf '%s\n' $ALL | awk '!a[$0]++' | xargs -P "${JOBS:-3}" -I{} bash -c 'one {}' | tee $L/summary.txt; ! grep -q ^FAIL $L/summary.txt
