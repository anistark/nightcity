#!/bin/sh
# Builds Night City.saver from NightCityView.swift and the scenes bundle, with the Swift compiler alone, so it needs
# only the Xcode command line tools. Run from the repository root: screensaver/macos/build.sh [version]
#
# The result is a universal bundle for Apple silicon and Intel, ad-hoc signed, which an Apple silicon Mac needs before it
# will load it at all. It is not notarized, so the first time it opens macOS asks for it to be allowed in
# System Settings, Privacy and Security.
set -eu
VERSION="${1:-0.0.0}"
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="screensaver/build"
SAVER="$OUT/Night City.saver"
WEB="$OUT/web"

[ -f "$WEB/index.html" ] || node scripts/saver-bundle.js

rm -rf "$SAVER" "$OUT/obj"
mkdir -p "$SAVER/Contents/MacOS" "$SAVER/Contents/Resources" "$OUT/obj"

for ARCH in arm64 x86_64; do
  swiftc -O -parse-as-library -module-name NightCity \
    -target "$ARCH-apple-macos13.0" \
    -emit-executable -Xlinker -bundle \
    -framework AppKit -framework ScreenSaver -framework WebKit \
    -o "$OUT/obj/NightCity-$ARCH" "$HERE/NightCityView.swift"
done
lipo -create -output "$SAVER/Contents/MacOS/NightCity" "$OUT/obj/NightCity-arm64" "$OUT/obj/NightCity-x86_64"
rm -rf "$OUT/obj"

sed "s/__VERSION__/$VERSION/g" "$HERE/Info.plist" > "$SAVER/Contents/Info.plist"
cp -R "$WEB" "$SAVER/Contents/Resources/web"

codesign --force --deep --sign - "$SAVER"
codesign --verify --verbose "$SAVER"

( cd "$OUT" && rm -f NightCity.saver.zip && ditto -c -k --sequesterRsrc --keepParent "Night City.saver" NightCity.saver.zip )
echo "Built $SAVER and $OUT/NightCity.saver.zip"
