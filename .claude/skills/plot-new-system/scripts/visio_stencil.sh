#!/usr/bin/env bash
# Turn a maker's Visio stencils into a vendor-art bundle (the existing extractor).
#
#   visio_stencil.sh [--install] <downloads dir> <art dir> [maker ...] [--check <dir>] [--only id,id]
#
# <downloads dir>/<maker>/ holds the archive named in scripts/typical-gen/vendor-sources/<maker>.json.
# Checks for inkscape, vss2xhtml (libvisio-tools) and the Python modules extract-vendor.py
# needs, prints how to install what is missing (installs it with --install), then runs
# scripts/typical-gen/extract-vendor.py. The art dir is the repo's vendor-art/ folder (where
# the makers' art is kept, for EDC's own drawings) or a folder outside every repo.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(cd "$here/../../../.." && pwd)"

install=0
if [[ "${1:-}" == "--install" ]]; then install=1; shift; fi
if [[ $# -lt 2 ]]; then
  sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'
  exit 2
fi
downloads="$1"; art="$2"; shift 2

abs() { python3 -c 'import os,sys; print(os.path.realpath(sys.argv[1]))' "$1"; }
art_abs="$(abs "$art")"
if [[ "$art_abs" != "$repo/vendor-art" ]]; then
  case "$art_abs/" in
    "$repo"/*) echo "Refusing: the art dir $art_abs is inside the repo ($repo) but not its vendor-art/ folder." >&2; exit 1 ;;
  esac
  probe="$art_abs"
  while [[ ! -d "$probe" && "$probe" != "/" ]]; do probe="$(dirname "$probe")"; done
  if top="$(git -C "$probe" rev-parse --show-toplevel 2>/dev/null)"; then
    echo "Refusing: the art dir $art_abs is inside the git repo $top." >&2; exit 1
  fi
fi
[[ -d "$downloads" ]] || { echo "No downloads dir: $downloads" >&2; exit 1; }

apt_missing=()
command -v inkscape >/dev/null 2>&1 || apt_missing+=(inkscape)
command -v vss2xhtml >/dev/null 2>&1 || apt_missing+=(libvisio-tools)
pip_missing=()
for mod in svgelements:svgelements shapely:shapely numpy:numpy PIL:Pillow; do
  python3 -c "import ${mod%%:*}" 2>/dev/null || pip_missing+=("${mod##*:}")
done

if (( ${#apt_missing[@]} + ${#pip_missing[@]} )); then
  echo "Missing tools for the Visio path:"
  (( ${#apt_missing[@]} )) && echo "  apt-get install -y ${apt_missing[*]}"
  (( ${#pip_missing[@]} )) && echo "  pip install ${pip_missing[*]}"
  if (( install )); then
    if (( ${#apt_missing[@]} )); then
      sudo_cmd=""; [[ $(id -u) -ne 0 ]] && sudo_cmd="sudo"
      $sudo_cmd apt-get update -y >/dev/null && $sudo_cmd apt-get install -y inkscape libvisio-tools
    fi
    (( ${#pip_missing[@]} )) && pip install "${pip_missing[@]}"
  else
    echo "Run again with --install to install them, or install them yourself." >&2
    exit 3
  fi
fi

mkdir -p "$art_abs"
exec python3 "$repo/scripts/typical-gen/extract-vendor.py" "$downloads" "$art_abs" "$@"
