#!/bin/bash
set -e
cd "$(dirname "$0")"
DEST="$HOME/Library/Application Support/Adobe/CEP/extensions/com.shamil.logokit"
for v in 10 11 12 13; do defaults write com.adobe.CSXS.$v PlayerDebugMode 1; done
rm -rf "$DEST"; mkdir -p "$DEST"; cp -R plugin/. "$DEST/"
echo "Installed. Restart Illustrator, then open: Window > Extensions > Logo Kit"
