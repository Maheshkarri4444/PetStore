#!/bin/bash
# Builds petStore.app and petStore.dmg into dist/. Needs only Apple's Command Line Tools.
set -euo pipefail
cd "$(dirname "$0")"
APP=dist/petStore.app; TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
rm -rf dist; mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
for arch in arm64 x86_64; do swiftc -O -swift-version 5 -target $arch-apple-macosx13.0 Sources/*.swift -o "$TMP/$arch"; done
lipo -create "$TMP/arm64" "$TMP/x86_64" -output "$APP/Contents/MacOS/petStore"
cp Info.plist "$APP/Contents/"; cp -R Web "$APP/Contents/Resources/"
SET="$TMP/petStore.iconset"; mkdir "$SET"
for s in 16 32 128 256 512; do sips -z $s $s Icon/petStore.png --out "$SET/icon_${s}x$s.png" >/dev/null; d=$((s*2)); sips -z $d $d Icon/petStore.png --out "$SET/icon_${s}x$s@2x.png" >/dev/null; done
iconutil -c icns "$SET" -o "$APP/Contents/Resources/petStore.icns"
xattr -cr "$APP"; codesign --force --sign - "$APP"; codesign --verify --strict "$APP"
mkdir "$TMP/disk"; cp -R "$APP" "$TMP/disk/"; ln -s /Applications "$TMP/disk/Applications"
hdiutil create -quiet -volname petStore -srcfolder "$TMP/disk" -format UDZO -ov dist/petStore.dmg
echo "Built $APP and dist/petStore.dmg"
