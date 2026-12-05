#!/usr/bin/env bash
# Statikus export (AI nélkül, szabályalapú tartalékkal) – pl. előnézethez.
set -euo pipefail
cd "$(dirname "$0")/.."
mv src/app/api /tmp/expat-api-stash
trap 'mv /tmp/expat-api-stash src/app/api' EXIT
STATIC_EXPORT=1 npx next build
# relatív útvonalak, hogy almappából is működjön
find out -name '*.css' -exec sed -i 's#url(\./_next/static/media/#url(../media/#g; s#url(/_next/static/media/#url(../media/#g' {} +
echo "kész: out/"
# claude.ai artifact: a "_" kezdetű utak foglaltak, ezért _next -> nx
if [ "${ARTIFACT:-0}" = "1" ]; then
  mv out/_next out/nx
  grep -rl "_next" out --include=*.html --include=*.js --include=*.css | xargs sed -i 's#_next/#nx/#g'
  find out -name '*.txt' -delete
  find out/nx -name '_*' -delete
fi
