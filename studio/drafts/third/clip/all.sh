#!/bin/bash
# the four clips of the proof, one after the other, with their times
cd "$(dirname "$0")"; S=/tmp/claude-0/s/704629355729/scratchpad/third/slot.sh
run() { $S node proof.cjs "$1" "$2" "$3" "$4" "$5" "$6" | tr -d '\n ' | cut -c1-700; echo; }
run 01 35 17 week01-sing.mp4 "me, every monday" -
run 01 35 17 week01-built.mp4 "building my hook from nothing" built
run 01 35 17 week01-turn.mp4 "sing the second half" turn
run 12 0 0 week12-sing.mp4 "the song my mum never wrote down" -
run style:pop:words 0 0 pop-words.mp4 "wrote this in 10 minutes" -
