#!/usr/bin/env bash
# Download a maker's document into a folder outside the repo, then list its pages.
#
#   bash fetch_doc.sh <url> <downloads dir> [file name]
#
# Refuses a folder inside a git repo: makers' PDFs never go in Plot.
set -euo pipefail
url="${1:?give the document URL}"
dir="${2:?give a downloads folder outside the repo}"
name="${3:-$(basename "${url%%\?*}")}"
mkdir -p "$dir"
if git -C "$dir" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "{\"ok\": false, \"error\": \"$dir is inside a git repo; makers' documents stay outside it\"}"
  exit 1
fi
out="$dir/$name"
if ! curl -fsSL --retry 3 -A "Mozilla/5.0 (Plot document fetch)" -o "$out" "$url"; then
  echo "{\"ok\": false, \"error\": \"The download failed. The maker's site may block scripts; download it by hand into $dir\"}"
  exit 1
fi
kind="$(file -b --mime-type "$out")"
if [ "$kind" != "application/pdf" ]; then
  echo "{\"ok\": true, \"file\": \"$out\", \"type\": \"$kind\"}"
  exit 0
fi
here="$(cd "$(dirname "$0")" && pwd)"
python3 "$here/pdf_pages.py" "$out" | python3 -c "
import json, sys
pages = json.load(sys.stdin)
pages = pages.get('pages', pages) if isinstance(pages, dict) else pages
print(json.dumps({'ok': True, 'file': '$out', 'pages': [{'page': p['page'], 'drawings': p['drawings'], 'images': p.get('images', 0), 'text_blocks': len(p.get('text_blocks', []))} for p in pages]}))
"
