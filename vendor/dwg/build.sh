#!/usr/bin/env bash
# Rebuilds vendor/dwg/plot_dwg_bg.wasm and plot_dwg.js from vendor/dwg/crate (README.md).
# Needs: Rust with the wasm32-unknown-unknown target, wasm-bindgen-cli 0.2.100
# (cargo install wasm-bindgen-cli --version 0.2.100 --locked) and binaryen's wasm-opt.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
cd "$here/crate"
cargo build --locked --release --target wasm32-unknown-unknown
wasm-bindgen --target web --out-dir "$here" target/wasm32-unknown-unknown/release/plot_dwg.wasm
wasm-opt -Oz --enable-bulk-memory --enable-nontrapping-float-to-int --enable-sign-ext \
  --enable-mutable-globals --enable-reference-types --enable-multivalue \
  -o "$here/plot_dwg_bg.wasm" "$here/plot_dwg_bg.wasm"
rm -f "$here/plot_dwg_bg.wasm.d.ts"
ls -l "$here/plot_dwg_bg.wasm"
