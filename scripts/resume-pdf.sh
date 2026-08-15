#!/usr/bin/env bash
# Renders the live page's print stylesheet to files/Dario-Car-Resume.pdf.
# Run after changing data/positions.json or any copy, so the downloadable
# resume never drifts from the site. macOS + Google Chrome.
set -euo pipefail

PORT=8788
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
OUT="files/Dario-Car-Resume.pdf"

cd "$(dirname "$0")/.."

[ -x "$CHROME" ] || { echo "Google Chrome not found at $CHROME" >&2; exit 1; }

python3 -m http.server "$PORT" >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null || true' EXIT
sleep 2

"$CHROME" \
  --headless --disable-gpu --no-sandbox \
  --no-pdf-header-footer \
  --virtual-time-budget=8000 \
  --print-to-pdf="$OUT" \
  "http://localhost:$PORT/" 2>/dev/null

echo "Wrote $OUT"
