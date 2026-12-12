#!/bin/bash
# Packs Calendhr into "Calendhr.dmg" to share: open it, drag Calendhr to Applications.
# Uses the copy built in this folder or the one installed in Applications, whichever is newer.
set -o pipefail
cd "$(dirname "$0")"
NAME="Calendhr.app"
DMG="Calendhr.dmg"
INSTALLED="/Applications/$NAME"

APP=""
[ -d "$NAME" ] && APP="$NAME"
if [ -d "$INSTALLED" ] && { [ -z "$APP" ] || [ "$INSTALLED" -nt "$NAME" ]; }; then APP="$INSTALLED"; fi
[ -n "$APP" ] || { echo "Calendhr isn't here or in Applications. Run Build Calendhr.command first."; exit 1; }
echo "Packing $APP"

codesign --verify --deep --strict "$APP" \
  || { echo "That copy of Calendhr is damaged. Run Build Calendhr.command, then try again."; exit 1; }

STAGE=$(mktemp -d)
trap 'rm -rf "$STAGE"' EXIT
mkdir "$STAGE/contents"
cp -Rc "$APP" "$STAGE/contents/" 2>/dev/null || cp -R "$APP" "$STAGE/contents/" || { echo "Couldn't copy the app."; exit 1; }
ln -s /Applications "$STAGE/contents/Applications"
echo "Compressing…"
hdiutil create -volname "Calendhr" -srcfolder "$STAGE/contents" -format UDZO "$STAGE/new.dmg" 2>&1 | sed "/deprecated/d" \
  || { echo "Couldn't create the installer."; exit 1; }
hdiutil verify -quiet "$STAGE/new.dmg" || { echo "The new installer didn't verify."; exit 1; }
mv -f "$STAGE/new.dmg" "$DMG" || { echo "Couldn't save the installer here."; exit 1; }
echo "Created: $PWD/$DMG"
