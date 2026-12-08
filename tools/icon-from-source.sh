#!/usr/bin/env bash
# Rasterise a single 1024px master PNG into the four Chrome icon sizes.
# Usage: tools/icon-from-source.sh [path/to/master.png]
set -euo pipefail
cd "$(dirname "$0")/.."
SRC="${1:-assets/icon-1024.png}"
[ -f "$SRC" ] || { echo "missing master icon: $SRC" >&2; exit 1; }
for s in 16 32 48 128; do
  sips -z "$s" "$s" "$SRC" --out "icons/icon${s}.png" >/dev/null
done
echo "icons/icon{16,32,48,128}.png regenerated from $SRC"
