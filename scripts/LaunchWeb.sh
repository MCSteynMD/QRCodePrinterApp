#!/bin/bash
# Launch the web interface from this folder without installing anything
# Usage: ./LaunchWeb.sh [index|runner|designer|quick|catalog]

set -e

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PAGE="${1:-index}"

case "$PAGE" in
    ""|"home"|"index")
        HTML="index.html"
        ;;
    "runner")
        HTML="src/pages/runner.html"
        ;;
    "designer")
        HTML="src/pages/designer.html"
        ;;
    "quick")
        HTML="src/pages/quick.html"
        ;;
    "catalog")
        HTML="src/pages/catalog.html"
        ;;
    *)
        echo "Invalid page '$PAGE'. Valid options: index, runner, designer, quick, catalog." >&2
        exit 1
        ;;
esac

TARGET="$ROOT/$HTML"

if [ ! -f "$TARGET" ]; then
    echo "File not found: $TARGET" >&2
    exit 1
fi

# Open in the default browser
if command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$TARGET"
elif command -v open >/dev/null 2>&1; then
    open "$TARGET"
elif command -v start >/dev/null 2>&1; then
    start "$TARGET"
else
    echo "No suitable command found to open browser. Please open $TARGET manually." >&2
    exit 1
fi

exit 0
