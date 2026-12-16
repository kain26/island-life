#!/bin/bash
# Deploy tested bundles without running repository scripts or importing credentials from CI.
set -euo pipefail
export PATH=/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin
export HTTPS_PROXY=http://127.0.0.1:12450 HTTP_PROXY=http://127.0.0.1:12450
export WRANGLER_HIDE_BANNER=true NODE_USE_ENV_PROXY=1
repo=kain26/island-life
target=https://island-life.xpengkang.workers.dev
base=$PWD
marker=published
remote_head(){
  git -c http.proxy=http://127.0.0.1:12450 ls-remote https://github.com/$repo.git refs/heads/main | cut -f1
}
head=$(remote_head)
[[ $head =~ ^[0-9a-f]{40}$ ]] || exit 1
if [[ -f $marker && $(cat "$marker") == "$head" ]]; then exit 0; fi
run=$(gh api "repos/$repo/actions/workflows/ci.yml/runs?branch=main&event=push&head_sha=$head&per_page=1" --jq '.workflow_runs[0] | select(.conclusion=="success") | .id')
[[ $run =~ ^[0-9]+$ ]] || { echo "Waiting for CI $head"; exit 0; }
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
gh run download "$run" --repo "$repo" --name island --dir "$dir"
test -s "$dir/worker.js" && test -s "$dir/static/index.html" || exit 1
cp wrangler.jsonc "$dir/"
echo "$(date -u) Deploying $head"
(
  cd "$dir"
  [[ $(remote_head) == "$head" ]] || exit 1
  "$base/node_modules/.bin/wrangler" deploy --no-bundle --var "REVISION:$head"
  for attempt in 1 2 3; do
    sleep 5
    if EXPECT_REVISION="$head" node "$base/smoke.mjs" "$target"; then exit 0; fi
  done
  exit 1
)
echo "$head" > "$marker"
echo "$(date -u) Published $head"
