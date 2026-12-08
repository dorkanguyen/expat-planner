#!/usr/bin/env bash
# Static export (no AI, rule-based fallbacks), e.g. for a preview.
set -euo pipefail
cd "$(dirname "$0")/.."
mv src/app/api /tmp/expat-api-stash
trap 'mv /tmp/expat-api-stash src/app/api' EXIT
STATIC_EXPORT=1 npx next build
# relative paths, so it also works from a subfolder
find out -name '*.css' -exec sed -i 's#url(\./_next/static/media/#url(../media/#g; s#url(/_next/static/media/#url(../media/#g' {} +
echo "done: out/"
# claude.ai artifact: paths starting with "_" are reserved, so _next -> nx
if [ "${ARTIFACT:-0}" = "1" ]; then
  mv out/_next out/nx
  grep -rl "_next" out --include=*.html --include=*.js --include=*.css | xargs sed -i 's#_next/#nx/#g'
  find out -name '*.txt' -delete
  find out/nx -name '_*' -delete
fi
