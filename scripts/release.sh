#!/bin/bash
# Run from this checkout. Only release a tested main commit present locally.
set -euo pipefail
export PATH=/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin
export HTTPS_PROXY=http://127.0.0.1:12450 HTTP_PROXY=http://127.0.0.1:12450
export WRANGLER_HIDE_BANNER=true NODE_USE_ENV_PROXY=1
repo=kain26/island-life
target=https://island-life.xpengkang.workers.dev
head=$(git rev-parse refs/heads/main)
marker=$(git rev-parse --git-path island-released)
if [[ -f $marker && $(cat "$marker") == "$head" ]]; then exit 0; fi
remote_head(){
  git -c http.proxy=http://127.0.0.1:12450 ls-remote https://github.com/$repo.git refs/heads/main | cut -f1
}
[[ $(remote_head) == "$head" ]] || exit 0
status=$(gh api "repos/$repo/actions/workflows/ci.yml/runs?branch=main&event=push&head_sha=$head&per_page=1" --jq '.workflow_runs[0].conclusion')
[[ $status == success ]] || { echo "Waiting for CI $head ($status)"; exit 0; }
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
git archive "$head" | tar -x -C "$dir"
echo "$(date -u) Deploying $head"
(
  cd "$dir"
  npm ci --ignore-scripts --prefer-offline --no-audit --no-fund
  npm run assets
  [[ $(remote_head) == "$head" ]] || exit 1
  ./node_modules/.bin/wrangler deploy --var "REVISION:$head"
  for attempt in 1 2 3; do
    sleep 5
    if EXPECT_REVISION="$head" node scripts/smoke.mjs "$target"; then exit 0; fi
  done
  exit 1
)
echo "$head" > "$marker"
echo "$(date -u) Published $head"
