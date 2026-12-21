#!/usr/bin/env bash
set -uo pipefail

cd "$(dirname "$0")/.." || exit 1

specs_for() {
  local base="${1%.ts}"
  local own="$base.spec.ts"
  if [ ! -f "$own" ]; then
    return 1
  fi
  echo "$own"
  case "$1" in
    src/app/core/i18n/language.service.ts)
      echo "src/app/shared/language-switch/language-switch.spec.ts" ;;
    src/app/core/theme.service.ts)
      echo "src/app/shared/theme-toggle/theme-toggle.spec.ts" ;;
  esac
  return 0
}

if [ "$#" -gt 0 ]; then
  files="$*"
else
  files="$(grep -o "'src/app/[^']*\.ts'" stryker.config.mjs | tr -d "'")"
fi

cores="$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4)"
concurrency="${MUTATION_CONCURRENCY:-$((cores / 2))}"
mkdir -p .stryker-cache reports/mutation

status=0
total_start="$(date +%s)"
for file in $files; do
  case "$file" in
    src/app/*.ts) ;;
    *) continue ;;
  esac
  if ! grep -q "'$file'" stryker.config.mjs; then
    continue
  fi
  if [ ! -f "$file" ]; then
    echo "mutation: skip $file (file does not exist)"
    continue
  fi
  specs="$(specs_for "$file")" || {
    echo "mutation: skip $file (no spec)"
    continue
  }
  includes=""
  for spec in $specs; do
    includes="$includes --include $spec"
  done
  name="$(basename "$file" .ts)"
  echo "mutation: $file"
  start="$(date +%s)"
  pnpm exec stryker run \
    --mutate "$file" \
    --commandRunner.command "pnpm exec ng test --watch=false$includes" \
    --incrementalFile ".stryker-cache/$name.json" \
    --concurrency "$concurrency" || status=1
  cp reports/mutation/index.html "reports/mutation/$name.html" 2>/dev/null || true
  echo "mutation: $file took $(($(date +%s) - start)) s"
done
echo "mutation: total $(($(date +%s) - total_start)) s"

exit "$status"
