#!/usr/bin/env bash
# Refreshes one folder of country files: only the files that are due, the oldest first, a commit after each country.
# Once the minutes are used up no new country starts, so the job always ends by itself, and what is left goes first next time.
# A job that its time limit cuts off never counts as done: live.yml then started the guide and the places again at once, around the clock,
# and the free map servers they ask had no rest.
# Use: refresh.sh <folder> <hours until a file is due> <minutes> <commit text> <script>...
folder=$1 hours=$2 minutes=$3 text=$4; shift 4
end=$(( $(date +%s) + minutes * 60 ))
list=$(node .github/scripts/due.mjs "$folder" "$hours")
echo "due, oldest first: ${list:-nothing}"
for c in $list; do
  if [ "$(date +%s)" -ge "$end" ]; then echo "time is up, $c and the rest go first next time"; break; fi
  for s in "$@"; do timeout 30m node ".github/scripts/$s" "$c" || echo "$s $c stopped"; done
  git add "$folder"
  git diff --cached --quiet && continue
  git commit -q -m "$text ($c)"
  for try in 1 2 3; do git pull -q --rebase && git push -q && break; sleep 5; done
done
exit 0
