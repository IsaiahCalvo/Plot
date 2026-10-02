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
kind="$(file -b --mime-type "$out" 2>/dev/null || echo unknown)"
fail() {  # not the document: say why, and do not leave it where it looks like one
  rm -f "$out"
  echo "{\"ok\": false, \"url\": \"$url\", \"type\": \"$kind\", \"error\": \"$1\"}"
  exit 1
}
snippet="$(head -c 2048 "$out" | tr -d '\0')"
if grep -qi "<html\|<!doctype html" <<<"$snippet"; then
  fail "The link gave a web page, not the document (often a login or a robot check). Open it in a browser and download it by hand into $dir"
fi
if [ "$(head -c 5 "$out")" != "%PDF-" ]; then
  case "$out" in
    *.vsd|*.vsdx|*.vss|*.vssx|*.zip|*.dwg|*.dxf) ;;  # stencils and CAD files are not PDFs on purpose
    *) fail "The file is not a PDF (it is $kind). Check the link, or download it by hand into $dir" ;;
  esac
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
