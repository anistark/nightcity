#!/bin/sh
# Packs the Linux screen saver into screensaver/build/nightcity-saver-linux.tar.gz.
# Run from the repository root: screensaver/linux/package.sh
set -eu
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="screensaver/build"
PKG="$OUT/nightcity-saver-linux"

[ -f "$OUT/web/index.html" ] || node scripts/saver-bundle.js

rm -rf "$PKG"
mkdir -p "$PKG"
cp "$HERE/nightcity-saver" "$HERE/nightcity-saver-idle" "$HERE/nightcity-saver-idle.service" "$HERE/install.sh" "$HERE/README.txt" "$PKG/"
chmod 755 "$PKG/nightcity-saver" "$PKG/nightcity-saver-idle" "$PKG/install.sh"
cp -R "$OUT/web" "$PKG/web"

# The settings file lists every scene, from the bundle's scenes.json.
node -e '
const fs = require("fs"), [xml, list, out] = process.argv.slice(1);
const esc = s => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const opts = JSON.parse(fs.readFileSync(list, "utf8")).filter(s => s.folder !== "basketball-court")
  .map(s => `    <option id="${esc(s.folder)}" _label="${esc(s.title)}" arg-set="--scene ${esc(s.folder)}"/>`).join("\n");
fs.writeFileSync(out, fs.readFileSync(xml, "utf8").replace("__OPTIONS__", opts));
' "$HERE/nightcity.xml" "$OUT/web/scenes.json" "$PKG/nightcity.xml"

COPYFILE_DISABLE=1 tar --no-xattrs -C "$OUT" -czf "$OUT/nightcity-saver-linux.tar.gz" nightcity-saver-linux
echo "Built $OUT/nightcity-saver-linux.tar.gz"
