#!/usr/bin/env bash
set -euo pipefail

mode=${1:-quick}
case "$mode" in
  quick|full) ;;
  *) echo "Usage: bash scripts/verify-pr.sh [quick|full]" >&2; exit 2 ;;
esac

# Run on GitHub's PR merge commit. Its first parent is the checked base.
git rev-parse --verify HEAD^2 >/dev/null
changed=$(git diff --name-only --diff-filter=ACMR HEAD^1 HEAD -- 'test/**/*.test.ts' 'test/*.test.ts')
printf 'Testing merge commit %s\n' "$(git rev-parse HEAD)"
npm run build

if [[ "$mode" == full ]]; then
  ./node_modules/.bin/vitest run
elif [[ -n "$changed" ]]; then
  tests=()
  while IFS= read -r file; do tests+=("$file"); done <<< "$changed"
  ./node_modules/.bin/vitest run "${tests[@]}"
else
  echo 'No test files changed.'
fi
