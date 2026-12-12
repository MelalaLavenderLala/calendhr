#!/bin/bash
# Rebuilds Calendhr, installs it in /Applications and relaunches it.
# The running app is only quit once the new one has built and copied successfully.
cd "$(dirname "$0")"
{
  if bash build.sh; then echo "BUILD_OK"; else echo "BUILD_FAILED"; fi
} 2>&1 | tee build-run.log
if grep -q BUILD_OK build-run.log; then
  if [ -d "/Applications/Calendhr.app" ]; then open "/Applications/Calendhr.app"; else open "Calendhr.app"; fi
fi
