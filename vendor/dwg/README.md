# DWG reader (acadrust, built to WebAssembly)

Plot opens a DWG floor plan by turning it into a DXF and handing that to its own DXF reader
(`src/document/dwg-read.ts`). The DWG reading is done by [acadrust](https://github.com/hakanaktt/acadrust)
0.6.8 (tag `v0.6.8`, commit `afffe4697b09f31f24080cc7a2a44928caeb3640`, crates.io `acadrust =0.6.8`),
Copyright the acadrust contributors (Hakan AK), under the **Mozilla Public License 2.0**
(`LICENSE-acadrust-MPL-2.0.txt`). Plot uses it **unmodified**; its source is on crates.io and at the link
above. acadrust's DWG code is ported from [ACadSharp](https://github.com/DomCR/ACadSharp), MIT,
Copyright (c) 2021 Albert Domenech (`acadrust-THIRD_PARTY_NOTICES.md`). CADCraft uses the same reader
through craft-libs `craft-dwg` (MIT OR Apache-2.0), which showed the way: failsafe reading, then
acadrust's own DXF writer.

| File | What it is |
|---|---|
| `crate/` | `plot-dwg`, Plot's own few lines of Rust (MIT): read the DWG failsafe, write it as DXF, count skipped records |
| `plot_dwg_bg.wasm` | the built reader (about 3.2 MB, 1.1 MB gzipped), loaded only when someone opens a DWG |
| `plot_dwg.js`, `plot_dwg.d.ts` | the loader wasm-bindgen 0.2.100 writes for it (MIT OR Apache-2.0) |
| `build.sh` | rebuilds the three files above |

It reads DWG R12 (AC1009) through DWG 2018 and later (AC1032), the format AutoCAD 2018 and later
save. Older and newer files, and damaged ones, get plain words instead (`dwg-read.ts`).

## Rebuilding

Needs Rust with the `wasm32-unknown-unknown` target, `wasm-bindgen-cli` 0.2.100
(`cargo install wasm-bindgen-cli --version 0.2.100 --locked`) and binaryen's `wasm-opt`. Then run
`vendor/dwg/build.sh`. `crate/Cargo.lock` pins every crate. To move to a newer acadrust, change the
`acadrust` line in `crate/Cargo.toml`, run `cargo update -p acadrust`, rebuild, run
`npx vitest run test/dwg-read.test.ts`, and update the version and commit above.

## Licences of what is compiled in

Everything inside `plot_dwg_bg.wasm` is under a permissive licence or MPL-2.0; nothing is GPL.
acadrust MPL-2.0; nom, oem_cp, phf, simd-adler32 MIT; foldhash Zlib; encoding_rs (Apache-2.0 OR MIT)
AND BSD-3-Clause; byteorder, memchr Unlicense OR MIT; ryu Apache-2.0 OR BSL-1.0; miniz_oxide
MIT OR Zlib OR Apache-2.0; adler2 0BSD OR MIT OR Apache-2.0; anyhow, bitflags, bumpalo, cfg-if,
crc32fast, equivalent, flate2, hashbrown, indexmap, itoa, js-sys, log, minimal-lexical, once_cell,
scopeguard, siphasher, thiserror, wasm-bindgen, web-time MIT OR Apache-2.0
(`cargo tree --target wasm32-unknown-unknown -e normal --format '{p} {l}'` in `crate/`).
