#!/bin/bash
# Builds "Calendhr.app" in this folder and installs a copy in /Applications.
# Needs Apple's command line tools (free): xcode-select --install
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v swiftc >/dev/null 2>&1; then
  echo "swiftc not found. Install Apple's command line tools first:  xcode-select --install"
  exit 1
fi

APP="Calendhr.app"
MIN_MACOS="14.0"
TARGET="$(uname -m)-apple-macos$MIN_MACOS"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"

echo "Compiling…"
if ! swiftc -O -parse-as-library -swift-version 5 -target "$TARGET" \
  -o "$APP/Contents/MacOS/Calendhr" app/Homeroom.swift > build.log 2>&1; then
  grep -E "error:" build.log | head -20
  echo
  echo "Build failed. Full details are in build.log"
  rm -rf "$APP"
  exit 1
fi

# The widget (desktop / Notification Center), packed inside the app.
WIDGET="$APP/Contents/PlugIns/HomeroomWidget.appex"
mkdir -p "$WIDGET/Contents/MacOS"
if ! swiftc -O -parse-as-library -swift-version 5 -application-extension -target "$TARGET" \
  -o "$WIDGET/Contents/MacOS/HomeroomWidget" app/HomeroomWidget.swift >> build.log 2>&1; then
  grep -E "error:" build.log | head -20
  echo
  echo "Build failed (widget). Full details are in build.log"
  rm -rf "$APP"
  exit 1
fi
cat > "$WIDGET/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>HomeroomWidget</string>
  <key>CFBundleDisplayName</key><string>Calendhr</string>
  <key>CFBundleIdentifier</key><string>local.homeroom.calendar.widget</string>
  <key>CFBundleExecutable</key><string>HomeroomWidget</string>
  <key>CFBundlePackageType</key><string>XPC!</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSMinimumSystemVersion</key><string>__MIN_MACOS__</string>
  <key>NSExtension</key>
  <dict>
    <key>NSExtensionPointIdentifier</key><string>com.apple.widgetkit-extension</string>
  </dict>
</dict>
</plist>
PLIST
plutil -replace LSMinimumSystemVersion -string "$MIN_MACOS" "$WIDGET/Contents/Info.plist"
# Widgets must run in a sandbox; this one may only read Homeroom's own folder.
ENT=$(mktemp)
cat > "$ENT" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>com.apple.security.app-sandbox</key><true/>
  <key>com.apple.security.temporary-exception.files.home-relative-path.read-only</key>
  <array><string>/Library/Application Support/Homeroom/</string></array>
</dict>
</plist>
PLIST
codesign --force --sign - --entitlements "$ENT" "$WIDGET" >> build.log 2>&1
rm -f "$ENT"

# App icon (drawn once, then reused)
if [ ! -f app/AppIcon.icns ]; then
  TMP=$(mktemp -d)
  if swiftc -O -target "$TARGET" -o "$TMP/make-icon" app/make-icon.swift >> build.log 2>&1 \
     && "$TMP/make-icon" "$TMP/icon.png"; then
    mkdir "$TMP/AppIcon.iconset"
    for s in 16 32 128 256 512; do
      sips -z $s $s "$TMP/icon.png" --out "$TMP/AppIcon.iconset/icon_${s}x${s}.png" >/dev/null
      d=$((s * 2))
      sips -z $d $d "$TMP/icon.png" --out "$TMP/AppIcon.iconset/icon_${s}x${s}@2x.png" >/dev/null
    done
    iconutil -c icns "$TMP/AppIcon.iconset" -o app/AppIcon.icns || true
  fi
  rm -rf "$TMP"
fi
[ -f app/AppIcon.icns ] && cp app/AppIcon.icns "$APP/Contents/Resources/AppIcon.icns"

cat > "$APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>Calendhr</string>
  <key>CFBundleDisplayName</key><string>Calendhr</string>
  <key>CFBundleIdentifier</key><string>local.homeroom.calendar</string>
  <key>CFBundleExecutable</key><string>Calendhr</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSMinimumSystemVersion</key><string>__MIN_MACOS__</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.education</string>
  <key>NSHighResolutionCapable</key><true/>
</dict>
</plist>
PLIST

plutil -replace LSMinimumSystemVersion -string "$MIN_MACOS" "$APP/Contents/Info.plist"
if ! codesign --force --sign - "$APP" >> build.log 2>&1 \
   || ! codesign --verify --deep --strict "$APP" >> build.log 2>&1; then
  echo "Build failed: the app's signature is invalid. Full details are in build.log"
  exit 1
fi
echo "Built: $PWD/$APP"

# Install into Applications. The new copy is put in place whole, and the old one is only removed once that has worked.
if [ "${HOMEROOM_NO_INSTALL:-}" != "1" ]; then
  DEST="/Applications/$APP"; NEW="/Applications/.Calendhr.new.app"; OLD="/Applications/.Calendhr.old.app"
  rm -rf "$NEW" "$OLD"
  if ! { cp -Rc "$APP" "$NEW" 2>/dev/null || cp -R "$APP" "$NEW"; } || ! codesign --verify --deep --strict "$NEW"; then
    rm -rf "$NEW"
    echo "Install failed: couldn't copy into /Applications. The installed app was left as it was."
    exit 1
  fi
  # Quit the running app, under its new name or the old one (it was called Homeroom before).
  for P in Calendhr Homeroom; do
    if pgrep -x $P >/dev/null; then
      osascript -e "tell application id \"local.homeroom.calendar\" to quit" >/dev/null 2>&1 || true
      for i in 1 2 3 4 5; do pgrep -x $P >/dev/null || break; sleep 1; done
      pkill -x $P 2>/dev/null || true
    fi
  done
  if [ -d "$DEST" ] && ! mv "$DEST" "$OLD"; then
    rm -rf "$NEW"
    echo "Install failed: couldn't replace the installed app. It was left as it was."
    exit 1
  fi
  if ! mv "$NEW" "$DEST"; then
    if [ -d "$OLD" ]; then mv "$OLD" "$DEST"; fi
    echo "Install failed: the previous app was put back."
    exit 1
  fi
  rm -rf "$OLD"
  # The app used to be called Homeroom: move that old copy to the Trash so there's only one (same app, same data).
  if [ -d "/Applications/Homeroom.app" ]; then
    mv "/Applications/Homeroom.app" "$HOME/.Trash/Homeroom $(date +%H.%M.%S).app" 2>/dev/null || true
  fi
  echo "Installed: $DEST"
fi
