#!/usr/bin/env bash
# Commit one week's folder:  bash tools/commit_week.sh 07 "week-07: Title (genre)"
# Serialised with a lock so parallel workers never collide on the git index. Only week-XX/ is staged.
# If .git/commit-trailer.txt exists its content is appended to the message. A push is attempted and,
# if the remote refuses, the commit simply stays local.
set -euo pipefail
week=$(printf '%02d' "$((10#$1))")
msg="$2"
cd "$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
[ -d "week-$week" ] || { echo "week-$week does not exist"; exit 1; }
exec 9>.git/commit_week.lock
flock 9
git add "week-$week"
if git diff --cached --quiet -- "week-$week"; then echo "nothing new to commit for week-$week"; exit 0; fi
trailer=""
[ -f .git/commit-trailer.txt ] && trailer=$'\n\n'"$(cat .git/commit-trailer.txt)"
git commit -q -m "$msg$trailer" -- "week-$week"
echo "committed week-$week as $(git log -1 --format=%h)"
if timeout 60 git push -q -u origin "$(git branch --show-current)" 2>/dev/null; then echo "pushed"; else echo "push not possible right now; the commit is local"; fi
