# Vendor stencil import (makers' own Visio art)

Built 2026-10-02. Isaiah approved bringing in the makers' own stencils for the network and structured-cabling gear EDC installs, as many as possible. Survey and licences: `docs/reference/products/edc-stencil-coverage.md`, `stencils.md`.

## Where the art lives

The bundles are in this repo's `vendor-art/` folder. Isaiah decided (2026-10-02) to keep the makers' product art in the private Plot repo rather than a separate private repo: it is used in EDC's own drawings only, and the repo is never published. The licence notes stay in each bundle (HPE/VisioCafe: "no redistribution, no modification"; Panduit, Leviton, APC, Fortinet and Cisco Meraki publish no redistribution grant), so the art must not leave EDC: no public fork, no hosted demo build that ships it.

| What | Where | In git? |
|---|---|---|
| Downloads (zips, .vssx, .vss) | `<downloads>/<maker>/`, outside the repo | No |
| Converted line work, one bundle per maker | `vendor-art/<maker>.json`, format `plot-vendor-art/1` (largest about 6 MB; GitHub warns at 50 MB and refuses 100 MB, so no LFS) | Yes |
| Which master is which view, which models share a look, sizes, licence notes | `scripts/typical-gen/vendor-sources/<maker>.json` | Yes (facts only, no geometry) |
| Converter | `scripts/typical-gen/extract-vendor.py` + `vendor_*.py` | Yes |
| Loader | `src/document/typical-gen/symbols/products/vendor.ts`, `src/node/vendor-art.ts`, `GET /api/vendor-art` | Yes |

How it loads: the local server reads every `*.json` bundle in `vendor-art/` (`readVendorArt`) and serves them at `/api/vendor-art`; the app calls `fetchVendorArt()` (or `registerVendorArt(bundle)` in Node) and from then on `productStencil("hpe-aruba/ap-635")` and `productModel("hpe-aruba/AP-635")` resolve exactly like built-in looks. `PLOT_VENDOR_ART` set to another folder reads that folder instead (a fresh build, or an empty folder for plain faces). `PRODUCT_MODELS` (the shipped table) never contains vendor models. `test/vendor-art.test.ts` checks that `vendor-art/` holds one bundle per source list, each under 40 MB, and that no bundle or line work lands in `src/`, `scripts/` or `docs/`.

Rebuild a maker into the repo folder with:

```
python3 scripts/typical-gen/extract-vendor.py <downloads dir> vendor-art [maker ...] [--check <dir>] [--only id,id]
```

Needs `inkscape` (EMF import), `vss2xhtml`/`vss2raw` (libvisio-tools), Python `svgelements`, `shapely`, `numpy`, `Pillow`.

## How a look is made

1. libvisio's `vss2xhtml` renders every master as SVG: Visio geometry as paths, each embedded EMF picture as an image placed where Visio puts it (groups, rack ears and pictures land right).
2. Each EMF goes through Inkscape's EMF import to SVG (`vendor_emf.py`).
2a. `vendor_logos.py` removes each maker's logo and wordmark before the visible-line pass (Isaiah's rule: no logos, no dimension lines, no stray marks). A logo is known by its glyphs, each path's kind and command letters hashed, listed under `"logos"` in `vendor-sources/<maker>.json` (hashes only, no geometry). Where enough distinct glyphs of one logo sit in a row (or up a side), everything drawn inside that row's box goes: the letters, their holes and the badge behind them, so the panel under it draws as if the logo was never there. A logo can also name exact fill colours (the Fortinet bars, the HPE element). The view keeps its size: the art box and the view extent are fitted as if the logo were still there. Logos no rule reaches use per-look `"dropIn"` boxes (view inches), as the APC "NO STEP" labels on the rack tops do. The build prints `logos dropped: ...` per look. `test/vendor-art.test.ts` fails if a known logo mark (`test/vendor-logo-marks.json`, prints only) or a wordmark text shows up in any loaded look.
3. `vendor_clip.py` replays what is painted, in order, with Shapely: strokes cut to their clip path, solid fills give their edge and hide what was drawn under them, gradients (EMF writes them as bands or wedges under a clip) give one merged edge, see-through glints give nothing.
4. `vendor_contrast.py` keeps only what a reader sees: each line is checked against Inkscape's own render of the same EMF; a line stays if the picture changes tone across it, if it is a drawn stroke, or if it is the outer silhouette. This removes shading facets and band edges.
5. `vendor_text.py` drops lettering: rows of small closed shapes of uneven width (logos, model names, label text, approval marks). Rows of identical shapes (ports, LEDs) stay.
6. Shared clean-up from the built-in pipeline: specks under 0.09 in, doubled strokes, stray marks (`products_vector.clean_view`).
7. Scale: masters are drawn at 1:10 (HPE, Panduit, Leviton, Fortinet, Meraki) or 1:8 (APC); the page size times that scale is the true size. Spot checks against published sizes: AP-635 8.66 in, AP-735 9.45 in, 6200F 17.40 x 1.73 in, 6100 12G 10.0 in, FG-60F 8.5 x 1.5 in, AR3100 23.62 x 78.39 in, AR3104 47.17 in high. The extractor warns when a look's front differs from a published width by more than 3 %.

One look per set of models that look alike: models were grouped by size plus a pixel comparison of their source renders (SKU variants such as TAA, PSU or colour suffixes share one look; a different port count is a different look). Current products only: the VisioCafe 2026 HPE set already prunes end-of-sale gear; on top of that the older Wi-Fi 5 and earlier APs (AP-1xx/2xx/3xx, Instant On AP11/12/15/17) and the first-build 6200F "A" parts were left out, as were Fortinet D/E/B/C-series switches and firewalls, FortiAP U and E series, and Panduit's discontinued DPoE midspans.

## What was added

374 looks covering 582 models, 520 views (bundles total about 19 MB, in `vendor-art/`). Cisco Meraki was added the same day from the stencil Isaiah uploaded:

| Maker | Looks | Models | Views | Kinds | Source |
|---|---|---|---|---|---|
| HPE Aruba Networking | 108 | 187 | 215 | 44 Wi-Fi APs (AP-5xx, 6xx, 7xx, Instant On AP2x/3x; front and back), 64 switches (CX 6000, 6100, 6200F/M, 6300F/M/L, 8100, 8360 v2, 2930F, CX 4100i, Instant On 1430/1830/1930/1960; front and rear) | VisioCafe `HPE-Aruba-Networking.zip` (2026-09-21) |
| Fortinet | 72 | 121 | 72 | 41 FortiGate (30G to 4800F, rugged FGR), 24 FortiSwitch (108F to 3032G, rugged FSR), 7 FortiAP (23JF, 231F/233F/431F/433F, 231K, 234F/432F, 234G, 241K, 243K) | Fortinet icon library `Fortinet Visio Stencil.zip` (2026Q2) |
| Panduit | 68 | 105 | 69 | 29 patch panels (Mini-Com CPP/CPPA/CPPL flat and angled, DP punch-down, keystone KP24), 13 vertical and 11 horizontal cable managers, 9 PanZone wall cabinets, faceplates, Mini-Com jack, surface box | Panduit stand-alone Visio shape catalog |
| Leviton | 77 | 101 | 88 | 28 wall plates and surface boxes (41080, 42080, 43080, 41089 front and side, 80401/80409), 18 patch panels (eXtreme flat and angled, QuickPort), 10 horizontal managers, blank panels, 110 blocks, HDX fiber panels, Opt-X UHDX enclosures (front, open, rear), jacks | Leviton Network Solutions Visio page (one zip per family) |
| APC | 4 | 4 | 20 | NetShelter SX AR3100, AR3104, AR3300 (front, rear, side with and without panels, top, frame) and AR203A 4-post open frame | per-product `.vss` from se.com |
| Cisco Meraki | 45 | 64 | 56 | 21 switches (MS120, MS125, MS210, MS225, MS350, MS355, MS425, MS450; front, and rear where drawn), 7 Wi-Fi APs (MR20, MR30H, MR42E, MR45, MR53E, MR55, MR70), 10 MX security appliances (MX67/67W/67C, MX68/68W/68CW, MX84, MX100, MX250, MX450), 3 MV cameras (MV22, MV32, MV72), 2 MG21 cellular gateways, 2 Z3 teleworker gateways | Cisco's `Security - Cisco Meraki.vss` (2019-12), uploaded by Isaiah |

Models were checked for current status as far as the sources allow: HPE does not publish end-of-sale dates ahead, so "current" for Aruba means "in VisioCafe's 2026 set, minus the pruned families above".

## Checked

Every view was rendered side by side with the maker's master at the same scale (40 px per inch: source above or left, line work below or right) with `--check`, and reviewed sheet by sheet. Notes from that review:

- Sizes match the published numbers (AP-635 8.66 in, AP-735 9.45 in, 6200F 17.40 x 1.73 in, FG-60F 8.5 x 1.5 in, Panduit 2U panel 19 x 3.47 in, Leviton 41080 single-gang plate 2.78 x 4.54 in over its bevel, AR3100 23.6 x 78.4 x 43.0 in over handles). `productModel()` returns these sizes once the bundles are registered.
- Ports, SFP cages, LEDs, fans, power inlets, mounting holes and ears come through. RJ45 jack rows are kept even where lettering is dropped (lettering is told apart from ports because ports repeat one shape).
- Logos and label text are gone on APs, Fortinet, Panduit and most switches. The merged-blob leftovers of the first build (the Leviton word mark on panels, blanks and UHDX enclosures, the "aruba" and "Instant On" marks on switch faces, the PANDUIT badge on cable managers, the Fortinet bars and outlined wordmarks) are removed by `vendor_logos.py` since 2026-10-02. **Still there:** the HPE regulatory label boxes on AP backs (a sticker outline, no lettering), and a faint joint line on the 2930F fronts where the picture is built from two halves.
- Shaded shells keep their real edges: the AP-635 swirl lobes and the faceted AP-7xx shells (734/735/745/754/755) show their facets, as HPE draws them. Raising the tone threshold removed the facets but also the fins on the backs, so the facets stay.
- Dropped after review: Aruba 2930M (ports drawn dark on dark gradients came out as empty boxes; its sale status is also unclear) and the JL258A master whose "front" is really the back panel (JL258A now shares the JL692A look).
- Two pictures whose art does not fill its Visio picture box (FortiSwitch 108F-POE, 124F, 124F-POE; FortiGate Rugged 60F-3G4G, 60G; Leviton 5R1UD-S12) are placed by the EMF frame instead; the FGR-60F-3G4G still sits slightly off its source and should be checked before use.

Test: `test/vendor-art.test.ts` (loader, validation, art never in the repo; with `PLOT_VENDOR_ART` set it also checks every bundle: all five parse, every line inside its view box).

## Could not get

- **Cisco Catalyst 9200/9300, and current Meraki (CW916x/9172 APs, MS130, MS390, MT sensors).** cisco.com (Akamai) answers 403 to every scripted download, including `switches-catalyst-9000.zip`; Isaiah's 2019 Meraki stencil (above) predates these; the community copy (bhdicaire/visioStencils) could not be attached to this session. Download the zip by hand into `<downloads>/cisco/` and add `vendor-sources/cisco.json`; nothing else changes.
- **Panduit racks (R2P, R4P, CMR) and Panduit power.** The `Panduit Rack Products.vss` masters are Visio geometry that libvisio renders empty (no pages content), so there is nothing to convert on this toolchain. APC racks stand in.
- **APC 2-post rack, WX wall-mount, AR3150 and AR204A.** Their se.com pages carry no Visio file.
- **Chatsworth, Tripp Lite, Middle Atlantic.** Only in the community repo or behind an account.
