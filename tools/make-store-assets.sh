#!/usr/bin/env bash
# Build Chrome Web Store graphic assets (1280x800 screenshots, 128px icon, promo tile).
# Chrome Web Store requires exact sizes and RGB (no alpha) for uploads.
set -euo pipefail
cd "$(dirname "$0")/.."

OUT=store
mkdir -p "$OUT"
BG=0B1220

# 1. Store icon: 128x128, opaque (tile composited over the same slate background)
node tools/round-icon.mjs assets/icon-1024-v2.png "$OUT/icon-128-src.png" 0.223 "#${BG}"
sips -z 128 128 -s format png "$OUT/icon-128-src.png" --out "$OUT/icon-128.png" >/dev/null
rm -f "$OUT/icon-128-src.png"

# 2. Screenshots: letterbox each capture onto 1280x800 without clipping
i=1
for src in docs/screenshots/*.png; do
  base=$(printf "shot-%02d" "$i")
  sips --resampleHeightWidthMax 1264 "$src" --out "$OUT/.${base}.png" >/dev/null
  sips --padToHeightWidth 800 1280 --padColor "$BG" "$OUT/.${base}.png" --out "$OUT/.${base}-pad.png" >/dev/null
  sips -s format jpeg -s formatOptions 90 "$OUT/.${base}-pad.png" --out "$OUT/${base}.jpg" >/dev/null
  rm -f "$OUT/.${base}.png" "$OUT/.${base}-pad.png"
  i=$((i + 1))
done

# 3. Small promo tile 440x280 (required-ish, cheap to include)
sips --resampleHeightWidthMax 432 docs/screenshots/01-live-vest-journal.png --out "$OUT/.promo.png" >/dev/null
sips --padToHeightWidth 280 440 --padColor "$BG" "$OUT/.promo.png" --out "$OUT/promo-440x280.png" >/dev/null
rm -f "$OUT/.promo.png"

echo "--- store assets ---"
for f in "$OUT"/*; do
  printf "%-28s %s\n" "$(basename "$f")" "$(sips -g pixelWidth -g pixelHeight "$f" 2>/dev/null | awk '/pixel/{printf "%s ", $2}')"
done
