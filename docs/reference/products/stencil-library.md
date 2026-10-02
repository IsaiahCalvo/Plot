# Product stencil library

Vector stencils (front, side and sometimes back, top or bottom views) of the products EDC installs, for elevations and typical details. Rebuilt 2026-10-01 after Isaiah's review of the first contact sheet. Isaiah approved using manufacturer drawings in EDC's internal shop drawings (these stencils are for EDC's own drawings, not for redistribution).

**One stencil per look, not per model.** Models that look the same share one stencil, sized per model from the maker's published dimensions: 55 stencils cover 76 current models (the first build had 76 stencils, one per model, including discontinued ones). AX11 and CR63-TE got their own stencils in the second fix round, since Verkada draws them differently from AC43 and CR63-E. The catalog below dates from the first build; for what changed per stencil since, see `docs/ui/build-v3/stencils/fixes-2.md`.

## Where things are

| What | Where |
|---|---|
| Stencil data (one small TS module per look) | `src/document/typical-gen/symbols/products/<maker>/` |
| Types and lookup | `src/document/typical-gen/symbols/products/index.ts`, `types.ts` |
| Source list per maker (file, page, view clips, fit, models and their published sizes) | `scripts/typical-gen/product-sources/<maker>*.json` (Verkada is split over `verkada.json` … `verkada-4.json`) |
| Extractor | `scripts/typical-gen/extract-products.py` (+ `products_vector.py`, `products_trace.py`, `products_lib.py`, `products_geom.py`, `products_drawn.py`) |
| Independent check, stencil next to source | `scripts/typical-gen/verify-stencils.py`; results in `docs/ui/build-v3/stencils/VERIFY.md` |
| Contact sheets for review | `docs/ui/build-v3/stencils/<maker>.svg` / `.png`, `all.png` (`node --experimental-strip-types scripts/typical-gen/stencil-sheet.mjs`) |
| Test | `test/product-stencils.test.ts` |
| Makers' own Visio art (Aruba, Fortinet, Panduit, Leviton, APC): kept outside the repo, loaded at run time from `PLOT_VENDOR_ART` | `docs/ui/build-v3/stencils/vendor-import.md` |

The source PDFs are **not** in the repo. Every stencil links its public URL; download them into `<dir>/<maker>/` (file names as in the JSON) and run `python3 scripts/typical-gen/extract-products.py <dir> [maker ...] [--manifest m.json]`, then `python3 scripts/typical-gen/verify-stencils.py <dir> m.json <out dir>`. `misc` holds Interlogix/Edwards, Bosch, Honeywell and dormakaba.

## Using it

- `productStencil("verkada/dome-cd43")`: the look, its views at its first model's size.
- `productModel("verkada/CD63-E")`: resolves any model to its shared stencil and returns the views **scaled to that model** (`views`), plus the stencil and the model record. `PRODUCT_MODELS` is the model → (stencil, size) table.
- `placeStencilView(view, x, y, scale)`: a view at a sheet scale (0.25 for 1:4) at (x, y), in paper inches.
- Every model record carries its published size and, when it differs from the stencil's first model, a per-view `scale` [sx, sy] taken from the published sizes along each view's axes (`axes` in the JSON: front `w × h`, side `d × h`, dome `dia × h`, bullet `l × dia` …).

## Units and format

- Full size, inches, y down. Each view's box runs from (0, 0) to `size`.
- Line work only: fills become outlines, white fills and specks (closed loops under 0.12 in, grille dots) are dropped. Two weights: outline 0.35 pt, detail 0.18 pt.
- Ceiling cameras are drawn base up, as mounted (Axis draws them base down; those views are flipped).

## How each stencil is made (`method`)

- **vector**: paths lifted from the maker's vector PDF with PyMuPDF `get_drawings()`, scaled from the drawing's own inch labels or fitted to the published size. Dimension, extension, leader, door-edge and center lines are removed: long thin straight parts are dropped; for data sheets that draw the product inside door and extension lines, `prune` peels off every straight piece with a free end (the product's outline closes on itself, the leader and door lines run into empty paper); thin `exclude` boxes take out center lines and labels; `minWidth` keeps only the heavy line work of a template.
- **traced**: for makers who publish their drawing as a picture (Verkada multisensor, fisheye, split and PTZ cameras, the BZ11 horn; the HES 1006 dimension sheet) or only a product photo (AD64, AD34, AW33), the view is rendered from the PDF and traced: the outline is the contour of the filled silhouette (heavy), inner lines are the center lines of the ink (light), short scraps dropped. Gray dimension lines fall below the ink threshold. Photo traces keep the silhouette plus strong edges; keypad buttons and vent slots a photo cannot give cleanly are placed by measuring the photo.
- **fitted**: clean shapes in inches (lines, arcs, circles, splines) measured off the maker's drawing or photo, for art that a trace would leave wobbly or gapped (Verkada multisensor, fisheye, split, PTZ, controllers, readers, BZ11; Von Duprin EPT-10; HES 9600; Securitron M62). The source picture is named in `ref` and overlaid by `verify-stencils.py`.
- **drawn**: where the maker publishes neither, a clean outline from the published dimensions (`products_drawn.py`); the outer size is the maker's number, inner detail is schematic.

Every lifted or traced view is then cleaned of stray marks (`products_vector.clean_view`): lone strokes under 1/4 in that touch nothing, crosshairs (two short strokes crossing square at their middles) and center marks (a stroke through a hole's middle). The test fails if any are left.

## Only current products

Checked against each maker's current product pages on 2026-10-01 (Verkada's product pages and its End-of-Sale list; Axis series pages; reseller and distributor listings for the door hardware). Dropped, with the reason:

| Dropped | Why |
|---|---|
| Verkada CD42, CD52 | End of sale 2025-07-31 (Verkada End-of-Sale list); replaced by CD43, CD53 |
| Verkada CD62 | End of sale 2025-05-01; replaced by CD63 |
| Verkada CB52-E, CB62-E | End of sale 2026-08-05; replaced by CB53-E, CB63-E |
| Verkada CF81-E | End of sale 2025-07-31; CF83-E is the current fisheye |
| Verkada CH52-E | End of sale 2026-02-01; CH53-E, CH63-E current |
| Verkada AC41 | End of sale 2024-07-31 |
| Verkada AC42 | End of sale 2026-07-16; AC43 current |
| Verkada AD32, AD33 | End of sale 2023-05-05 and 2025-07-31; AD34, AD64 current |
| Verkada TD52 | End of sale 2025-02-01; TD53 current |
| Verkada BX21 | Classic Alarms wireless relay (Classic Alarms end of sale 2025-02-07 in the US); not on Verkada's current alarm pages |
| HES 1006 "J" faceplate-only stencil | Superseded by the full-body HES 1006 stencil (faceplate, body, keeper) |

Added current models that share an existing look: CD53-E, CD22-E, CD32-E (a new outdoor look), CB63-TE, CR63-TE. The Interlogix 1078C and 2202A contacts are still sold, now under Carrier's Edwards brand; kept.

## New in this build

- **Multi-sensor**: Axis P3735/P3737/P3738-PLE (4-lens, vector), Axis P3747/P3748-PLVE (4-lens IR, vector), Axis P4705/P4707/P4708-PLVE (2-lens, vector); Verkada CH53-E/CH63-E (4 heads) and CY53-E/CY63-E (2 lenses) redone from Verkada's own drawings.
- **Mortise electric strikes, full body**: Von Duprin 6211 (vector, from template 30215_b) and HES 1006 (traced from the HES dimension drawing: face, side, top). The Von Duprin 6300 surface strike is kept.
- **Redone from the maker's art**: Verkada CH53, CH63, CY53, CY63, CP52, CP63 (from the datasheet photo), BZ11 (install-guide line drawing), CF83, CM42-S, TS12; Schlage L9000 lock front (full plate, no crosshairs) and L9000 case (lifted); Schlage XE360, NDE, LE, AD-400 views without door, extension and leader lines.

## Catalog

### allegion (4 stencils, 4 models)

| Stencil (look) | Method | Views (in, W×H, at the first model's size) | Models → size (in) | Source |
|---|---|---|---|---|
| `allegion/6211` Mortise electric strike, full body with wire leads (faceplate and body) | vector | face 1.744×7.064, side 1.605×7.104 | **6211**: w 1.25 × h 4.875 × d 1.656; 4-7/8 x 1-1/4 faceplate, frame depth 1-21/32 | [source](https://us.allegion.com/content/dam/allegion-us-2/web-files/von-duprin-/installation-documents/Von_Duprin_6211_Electric_Strike_with_Mortise_Cylinder_Single_Door_Application_Template_107222.pdf) p1 |
| `allegion/6300` Surface-mount electric strike for rim exit devices (cf. HES 9600) | vector | front 1.76×9, side 0.861×9 | **6300**: w 1.75 × h 9 × d 0.75 | [source](https://us.allegion.com/content/dam/allegion-us-2/web-files/von-duprin-/installation-documents/Von_Duprin_6300_Strike_Installation_Instructions_105530.pdf) p1 |
| `allegion/99EL` Electrified rim exit device (crash bar), electric latch retraction | drawn | front 36×2.75, side 3.812×2.75 | **99EL / QEL99 (rim, 3 ft)**: l 36 × h 2.75 × d 3.8125; 3 ft device; center case 8 x 2-3/4 x 2-3/8; rail 2-1/4 x 2-1/4; projection 3-13/16 neutral (reseller copy of Von Duprin spec) | [source](https://www.craftmasterhardware.com/shop-by-category/exit-devices/exit-devices/vd99eo-von-duprin-99-series-exit-devices) |
| `allegion/EPT-10` Electric power transfer (door and frame halves, door closed) | drawn | front 1.25×9, side 1.625×9 | **EPT-10**: w 1.25 × h 9 × d 1.625; housing 9 x 1-1/4 x 1-5/8 (reseller listing) | [source](https://us.allegion.com/content/dam/allegion-us-2/web-files/von-duprin-/installation-documents/Von_Duprin_Power_Transfer_Unit_EPT2_EPT10_and_PNT1_Template_107293.pdf) |

### assa-abloy (5 stencils, 5 models)

| Stencil (look) | Method | Views (in, W×H, at the first model's size) | Models → size (in) | Source |
|---|---|---|---|---|
| `assa-abloy/EEB2` Request-to-exit push button, single gang, 2 in square button | drawn | front 2.8×4.5, side 3×4.5 | **EEB2**: w 2.8 × h 4.5 × d 3 | [source](https://accesshardware.com/wp-content/uploads/2014/08/Securitron-EEB-Series-is.pdf) |
| `assa-abloy/HES-1006` Mortise electric strike, full body (faceplate, body, keeper) | traced | face 2.067×4.875, side 1.741×4.875, top 1.615×2.062 | **1006**: w 1.25 × h 4.875 × d 1.6875; faceplate 4-7/8 x 1-1/4; body 3-3/8 tall, depth 1-11/16; lip 1-3/4 | [source](https://www.hesinnovations.com/content/dam/assa-abloy/americas/ems/hes/document/AADSS1203080.pdf) p2 |
| `assa-abloy/HES-9600` Surface-mount electric strike for rim exit devices | drawn | front 1.75×9, side 0.75×9 | **9600**: w 1.75 × h 9 × d 0.75; 9 x 1-3/4 x 3/4 (ADI listing); 9400/9500 similar | [source](https://www.cisco-eagle.com/uploads/WireCrafters-Specs/Electric-Strike.pdf) |
| `assa-abloy/M62` Magnalock, 1,200 lb, surface mount with armature | drawn | front 8×5.87, side 2.37×3 | **M62**: l 8 × h 3 × d 1.75; magnet 8 x 3 x 1.75 (Securitron PN 500-10420); armature 6 x 2.75 x 0.5 (ADI listing) | [source](https://static-mpc-spear-production.assaabloy.com/asfe//Fetchfile.aspx?id=45247) |
| `assa-abloy/PTH-4.5` Electrified (power transfer) hinge, full mortise, e.g. McKinney ElectroLynx / Hager ETW | drawn | front 4.5×4.5, side 0.768×4.5 | **Power transfer hinge 4-1/2 x 4-1/2**: w 4.5 × h 4.5; standard 4-1/2 x 4-1/2 butt hinge size (ANSI A156.1); leaf 0.134 | [source](n/a: standard ANSI A156.1 4-1/2 x 4-1/2 hinge size, no maker drawing used) |

### axis (3 stencils, 8 models)

| Stencil (look) | Method | Views (in, W×H, at the first model's size) | Models → size (in) | Source |
|---|---|---|---|---|
| `axis/dual-p470x` Dual-sensor (2-lens) panoramic camera | vector | front 8.2×4.98, side 5.25×4.983, bottom 8.2×5.253 | **P4705-PLVE**: w 8.2 × d 5.25 × h 4.98<br>**P4707-PLVE**: w 8.2 × d 5.25 × h 4.98<br>**P4708-PLVE**: w 8.2 × d 5.25 × h 4.98 | [source](https://www.axis.com/dam/public/b6/45/8e/dimension-drawing-axis-p4705-plve-panoramic-camera-en-US-367947.pdf) p1 |
| `axis/multi-p373x` Multidirectional (4-lens) panoramic camera | vector | side 10.03×2.682, bottom 10.03×9.95 | **P3737-PLE**: dia 10.03<br>**P3735-PLE**: dia 10.03<br>**P3738-PLE**: dia 10.03 | [source](https://www.axis.com/dam/public/44/ea/0d/dimension-drawing-axis-p3737-ple-panoramic-camera-en-US-404492.pdf) p1 |
| `axis/multi-p374x` Multidirectional (4-lens) panoramic camera, IR | vector | side 12.44×4.498, bottom 12.44×12.415 | **P3747-PLVE**: dia 12.44 × h 4.5<br>**P3748-PLVE**: dia 12.44 × h 4.5 | [source](https://www.axis.com/dam/public/06/50/fa/dimension-drawing-axis-p3747-plve-panoramic-camera-en-US-453780.pdf) p1 |

### misc (5 stencils, 5 models)

| Stencil (look) | Method | Views (in, W×H, at the first model's size) | Models → size (in) | Source |
|---|---|---|---|---|
| `misc/1078C` Recessed door position switch, steel door, 3/4 in | drawn | front 0.75×0.75, side 1.125×0.75 | **1078C**: dia 0.75 × l 1.125 | [source](https://greenwaveelectronics.com/products/utc-interlogix-formerly-ge-security-sentrol-1078cw-m-recessed-steel-door-contact-wire-leads-3-4-diameter-3-4-wide-gap-closed-loop-brown) |
| `misc/2202A` Overhead door contact, floor mount, armored cable | vector | front 3.5×1.417, end 1.5×1.388, top 4.973×0.39 | **2202A**: l 3.5 × w 1.5 × h 1.5 | [source](https://cdn.shopify.com/s/files/1/0637/2838/6287/files/sr2202al_1.pdf) p2 |
| `misc/Argus-60` Optical swing-glass turnstile (one cabinet and wing) | drawn | front 18.2×39, side 64.94×39 | **Argus 60**: h 39 × l 64.94; height 39, length 64-15/16, lane width 41-3/4 overall; cabinet width and glass wing drawn schematically | [source](https://www.securityinfowatch.com/perimeter-security/physical-hardening/turnstiles/product/21296089/alvarado-manufacturing-company-inc-alvarado-argus-v60-optical-turnstile-from-dormakaba) |
| `misc/DS160` PIR request-to-exit detector | drawn | front 6.75×1.8, side 1.75×1.8 | **DS160**: w 6.75 × h 1.8 × d 1.75 | [source](https://commerce.boschsecurity.com/ca/en/DS160-Series-High-Performance-Request-to-exit-Detectors/p/2634909195) |
| `misc/FG-1625` Acoustic glass break detector | drawn | front 2.4×3.875, side 0.875×3.875 | **FG-1625**: w 2.4 × h 3.875 × d 0.875 | [source](https://alarmgrid.com/documents/honeywell-fg-1625-and-fg-1625t-data-sheet) |

### schlage (7 stencils, 7 models)

| Stencil (look) | Method | Views (in, W×H, at the first model's size) | Models → size (in) | Source |
|---|---|---|---|---|
| `schlage/AD-400` Networked wireless electronic lock (cylindrical, keypad + prox shown) | vector | front 5.769×9.46, side 3.629×9.46, back 3.535×14.38, backSide 3.673×14.38 | **AD-400**: w 3.44 × h 9.46 × d 3.67; outside trim 3.44 x 9.46; inside trim 3.44 x 14.38; projection 3.67 | [source](https://commercial.schlage.com/content/dam/allegion-us-2/web-files/schlage/information-documents/Schlage_AD-400_Data_Sheet_104446.pdf) p2 |
| `schlage/L9000-case` L9000 mortise lock case in the door (side elevation, latch and deadbolt thrown), also L9080EL/EU | vector | case 5.438×8 | **L9000 (case)**: w 4.4375 × h 6.0625 × d 1; case 4-7/16 x 6-1/16 x 1 behind a 1-1/4 x 8 lock front; backset 2-3/4 | [source](https://us.allegion.com/content/dam/allegion-us-2/web-files/schlage/installation-documents/Schlage_L_LV9000-Series_Lock_Case_Dimensions_Door_Prep_Template_-_English_106371.pdf) p1 |
| `schlage/L9000` L9000 mortise lock front (faceplate edge view), also L9080EL/EU | vector | edge 1.25×8 | **L9000**: w 1.25 × h 8 × d 0.21875; lock front 1-1/4 x 8 x 7/32; door-prep template (not to scale), fitted to the published height | [source](https://us.allegion.com/content/dam/allegion-us-2/web-files/schlage/installation-documents/Schlage_L_LV9000-Series_Lock_Case_Dimensions_Door_Prep_Template_-_English_106371.pdf) p1 |
| `schlage/LE` LE wireless mortise lock, Addison trim (LEB) | vector | front 5.691×9.53, side 2.511×9.53, back 6.109×10.747, backSide 2.48×10.747 | **LE**: w 2.125 × h 9.53 × d 2.903; Addison exterior 2.125 x 9.530, projection 2.903; interior 3.000 x 10.747, projection 2.498 | [source](https://commercial.schlage.com/content/dam/allegion-us-2/web-files/schlage/information-documents/Schlage_LE_Series_Data_Sheet_111389.pdf) p2 |
| `schlage/NDE` NDE wireless cylindrical lock (NDEB) | vector | front 6.412×4.94, side 3.31×5.173, back 6.373×7.2, backSide 3.161×7.2 | **NDE**: w 3.66 × h 4.94 × d 3.31; exterior escutcheon 3.66 x 4.94, projection 3.31; interior 3.59 x 7.20, projection 2.80 | [source](https://cdn11.bigcommerce.com/s-iqhkw55zf5/content/product-attachments/Schlage_NDE_Series_Wireless_Lock_Data_Sheet.pdf) p2 |
| `schlage/XE360-exit` XE360 wireless exit trim (rim device inside) | vector | front 5.316×10, side 3.313×10, back 2.931×4.1, backSide 1.521×4.1 | **XE360 (exit trim)**: w 2.65 × h 10 × d 3.3; exterior 2.65 x 10.00; interior rim cover 3.00 x 4.10 x 1.53 | [source](https://www.allegion.ca/content/dam/allegion-us-2/web-files/schlage/information-documents/Schlage_XE360_Exit_Trim_Data_Sheet_115590.pdf) p2 |
| `schlage/XE360-mortise` XE360 wireless mortise lock | vector | front 5.313×8.58, side 3.236×8.58, back 5.455×9.77, backSide 3.229×9.77 | **XE360 (mortise)**: w 2.65 × h 8.58 × d 3.25; exterior 2.65 x 8.58; interior 3.00 x 9.77; depth 3.25 | [source](https://commercial.schlage.com/content/dam/allegion-us-2/web-files/schlage/information-documents/Schlage_XE360_Mortise_Data_Sheet_115589.pdf) p2 |

### verkada (29 stencils, 47 models)

| Stencil (look) | Method | Views (in, W×H, at the first model's size) | Models → size (in) | Source |
|---|---|---|---|---|
| `verkada/AC12` One-door access controller | vector | front 6.954×6.954, side 2.198×6.964 | **AC12**: w 6.9 × h 6.9 × d 2.2 | [source](https://docs.verkada.com/docs/ac12-one-door-controller-datasheet.pdf) p5 |
| `verkada/AC62` Sixteen-door access controller | drawn | front 20×30, side 7×30 | **AC62**: w 20 × h 30 × d 7 | [source](https://docs.verkada.com/docs/door-controller-ac62-datasheet.pdf) |
| `verkada/AD34` Door reader, mullion (single-gang plate 3.1 x 5.7 x 0.8 sold with it) | traced | front 1.6×5.17, side 0.69×5.17 | **AD34**: w 1.6 × h 5.17 × d 0.69; mullion 131.2 x 40.7 x 17.6 mm; single gang 145 x 80 x 20.1 mm | [source](https://docs.verkada.com/docs/ad34-door-reader-datasheet.pdf) p1 |
| `verkada/AD64` Door reader with keypad, single gang | traced | front 3.2×5.2, side 0.9×5.2 | **AD64**: w 3.2 × h 5.2 × d 0.9; 81 x 131.5 x 22.5 mm with mount plate | [source](https://docs.verkada.com/docs/ad64-door-reader-datasheet.pdf) p1 |
| `verkada/AF64` Access Station Pro (face reader) | vector | front 5.631×6.126, side 1.317×5.989 | **AF64**: w 5.6 × h 6 × d 1.3 | [source](https://docs.verkada.com/docs/af64-access-station-pro-datasheet.pdf) p4 |
| `verkada/AW33` Wireless access controller with its two paddle antennas | traced | front 7.485×13.5, side 1.8×13.5 | **AW33**: w 7.5 × h 13.5 × d 1.8; main unit 7.5 x 7.5 x 1.8; 13.5 tall with antennas | [source](https://docs.verkada.com/docs/aw33-wireless-access-controller-datasheet.pdf) p1 |
| `verkada/bullet-cb53` Bullet camera | vector | side 11.874×4.025, front 3.716×3.816 | **CB53-E**: l 11.85 × dia 3.94<br>**CB53-TE**: l 11.85 × dia 3.94<br>**CB63-E**: l 11.85 × dia 3.94<br>**CB63-TE**: l 11.85 × dia 3.94 | [source](https://docs.verkada.com/docs/video-security-cb53-e-datasheet.pdf) p3 |
| `verkada/controller-ac43` Access / I/O controller enclosure | drawn | front 12.6×16.4, side 4.6×16.4 | **AC43**: w 12.6 × h 16.4 × d 4.6<br>**AX11**: w 12.6 × h 16.3 × d 4.4 | [source](https://docs.verkada.com/docs/ac43-door-controller-datasheet.pdf) |
| `verkada/dome-cd22-e` Dome camera, outdoor (3 or 4 MP) | vector | front 6.06×4.693, side 6.309×4.885 | **CD22-E**: dia 6.1 × h 4.51; H with mount plate<br>**CD32-E**: dia 6.1 × h 4.51 | [source](https://docs.verkada.com/docs/video-security-cd22-e-datasheet.pdf) p3 |
| `verkada/dome-cd22` Dome camera, indoor (3 or 4 MP) | vector | front 5.712×4.423, side 5.749×4.452 | **CD22**: dia 5.75 × h 4.11; H with mount plate<br>**CD32**: dia 5.75 × h 4.11 | [source](https://docs.verkada.com/docs/video-security-cd22-datasheet.pdf) p3 |
| `verkada/dome-cd43` Dome camera (fixed or varifocal) | vector | front 6.235×4.374, side 6.174×4.332 | **CD43**: dia 6.1 × h 4.29; H with mount plate<br>**CD43-E**: dia 6.1 × h 4.39<br>**CD53**: dia 6.1 × h 4.29<br>**CD53-E**: dia 6.1 × h 4.39<br>**CD63**: dia 6.1 × h 4.39<br>**CD63-E**: dia 6.1 × h 4.39 | [source](https://docs.verkada.com/docs/video-security-cd43-datasheet.pdf) p3 |
| `verkada/dual-cy53` Dual-sensor (two-lens) camera | traced | front 9.96×4.53, bottom 9.96×5.63, back 9.96×4.53 | **CY53-E**: l 9.96 × w 5.63 × h 4.53; H with mount plate<br>**CY63-E**: l 9.96 × w 5.63 × h 4.53 | [source](https://docs.verkada.com/docs/video-security-cy53-e-datasheet.pdf) p3 |
| `verkada/fisheye-cf83` Fisheye camera, 12 MP | traced | bottom 6.1×6.1, side 6.1×3.033 | **CF83-E**: dia 6.1 × h 3; H with mount plate | [source](https://docs.verkada.com/docs/video-security-cf83-e-datasheet.pdf) p3 |
| `verkada/horn-bz11` Network horn speaker | traced | side 11.3×7.592, plan 10.8×11.608 | **BZ11**: w 10.8 × h 7.8 × l 11.3 | [source](https://docs.verkada.com/docs/bz11-quick-start-guide.pdf) p1 |
| `verkada/mini-cm41-e` Mini dome camera, outdoor | vector | front 4.758×2.819, side 4.905×2.906 | **CM41-E**: dia 4.78 × h 2.83 | [source](https://docs.verkada.com/docs/video-security-cm41-e-datasheet.pdf) p3 |
| `verkada/mini-cm42` Mini dome camera | vector | front 4.863×3.051, side 4.669×2.929 | **CM42**: dia 4.9 × h 2.81<br>**CM22**: dia 4.9 × h 2.81 | [source](https://docs.verkada.com/docs/video-security-cm42-datasheet.pdf) p3 |
| `verkada/multi-ch53` Multisensor camera, 4 heads | traced | bottom 10.32×10.3, side 10.32×4.61 | **CH53-E**: dia 10.32 × h 4.61; H with mount plate<br>**CH63-E**: dia 10.32 × h 4.61 | [source](https://docs.verkada.com/docs/video-security-ch53-e-datasheet.pdf) p3 |
| `verkada/NS151` Network speaker, surface / desk | drawn | front 6.2×9.9, side 6.3×9.9 | **NS151**: w 6.2 × h 9.9 × d 6.3 | [source](https://docs.verkada.com/docs/ns151-network-speaker-datasheet.pdf) |
| `verkada/NS261` Network speaker, in-ceiling | drawn | bottom 13.1×13.1, side 13.1×9.7 | **NS261**: dia 13.1 × h 9.7; ceiling cutout 10.5 | [source](https://docs.verkada.com/docs/ns261-network-speaker-datasheet.pdf) |
| `verkada/NS631-E` Network speaker, outdoor surface | drawn | front 8.7×16.1, side 6.3×16.1 | **NS631-E**: w 8.7 × h 16.1 × d 6.3 | [source](https://docs.verkada.com/docs/ns631-e-network-speaker-datasheet.pdf) |
| `verkada/ptz-cp52` PTZ camera (pendant cap not shown) | traced | front 10.08×13.23 | **CP52-E**: dia 10.08 × h 13.23; 15.98 with pendant cap<br>**CP63-E**: dia 10.08 × h 13.23; 15.98 with pendant cap | [source](https://docs.verkada.com/docs/video-security-cp52-e-datasheet.pdf) p3 |
| `verkada/remote-cr63` Remote / LPR camera with arm mount | vector | side 9.771×11.311, front 4.345×12.547 | **CR63-E**: l 10 × w 4 × h 12.5<br>**CR63-TE**: l 12 × w 4 × h 12.5 | [source](https://docs.verkada.com/docs/video-security-cr63-e-datasheet.pdf) p5 |
| `verkada/sensor-sv2x` Air quality / vape sensor | drawn | front 6.67×6.69, side 1.89×6.69 | **SV21**: w 6.67 × h 6.69 × d 1.89<br>**SV23**: w 6.67 × h 6.69 × d 1.89<br>**SV25**: w 6.67 × h 6.69 × d 1.89 | [source](https://docs.verkada.com/docs/sv21_datasheet_sensor.pdf) |
| `verkada/split-cm42-s` Split mini camera: sensor head on bracket, main unit above the ceiling | traced | front 1.83×2.165, side 2.36×2.329, main 5.98×3.5 | **CM42-S**: w 1.43 × h 1.87 × d 1.58; sensor unit 1.43 x 1.87 x 1.58; main unit 5.98 x 3.50 x 1.00 | [source](https://docs.verkada.com/docs/video-security-cm42-s-datasheet.pdf) p3 |
| `verkada/TD33` Mullion video intercom with reader | vector | front 1.701×9.106, side 1.589×9.087 | **TD33**: w 1.7 × h 9 × d 1.1 | [source](https://docs.verkada.com/docs/td33-video-intercom-datasheet.pdf) p2 |
| `verkada/TD53` Video intercom with reader | vector | front 4.704×9.106, side 1.915×9.086 | **TD53**: w 4.7 × h 9 × d 1.3 | [source](https://docs.verkada.com/docs/td53-video-intercom-datasheet.pdf) p2 |
| `verkada/TD63` Video intercom with reader and keypad | vector | front 4.638×10.4, side 1.891×10.4 | **TD63**: w 4.7 × h 10.4 × d 1.3 | [source](https://docs.verkada.com/docs/td63-video-intercom-datasheet.pdf) p2 |
| `verkada/TK74` Touchscreen intercom | vector | front 4.797×13.216, side 1.795×13.216 | **TK74**: w 4.8 × h 13.5 × d 1.34 | [source](https://docs.verkada.com/docs/tk74-touchscreen-intercom-datasheet.pdf) p4 |
| `verkada/TS12` Square audio intercom | traced | front 5×5, side 2.176×5 | **TS12**: w 5 × h 5 × d 2.2 | [source](https://docs.verkada.com/docs/ts12-square-audio-intercom-datasheet.pdf) p2 |
