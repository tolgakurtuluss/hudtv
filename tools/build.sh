#!/bin/sh
# Builds dist/com.tk.hudtv_<version>_all.ipk with LG's ares-package (app + service) and its checksum.
set -e
cd "$(dirname "$0")/.."
node tools/sync-shared.js
node tools/check.js
node tools/test.js
rm -rf dist && mkdir -p dist/src
cp -R app dist/src/app
cp -R service dist/src/service
rm -f dist/src/service/hudtv-settings.json dist/src/service/hudtv-settings.json.tmp
npx ares-package dist/src/app dist/src/service -o dist
VER=$(node -p "require('./app/appinfo.json').version")
IPK="com.tk.hudtv_${VER}_all.ipk"
[ -f "dist/$IPK" ] || { echo "dist/$IPK was not built" >&2; exit 1; }
rm -rf dist/src
(cd dist && sha256sum "$IPK" > SHA256SUMS.txt)
ls -la dist
