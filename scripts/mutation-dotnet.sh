#!/usr/bin/env bash
set -uo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root" || exit 1
dotnet tool restore >/dev/null

status=0
while read -r tests project; do
  echo "mutation: $project"
  (cd "src/backend/$tests/Tests" && dotnet stryker \
    --config-file "$root/stryker-config.json" \
    --project "$project" \
    --output "$root/StrykerOutput/$project" "$@") || status=1
done <<'LIST'
Managers/Feed NewsFeed.Managers.Feed.Service.csproj
Accessors/Stories NewsFeed.Accessors.Stories.Service.csproj
LIST

exit "$status"
