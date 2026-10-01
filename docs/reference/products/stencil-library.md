# Product stencil library

Vector stencils (front, side and sometimes back or top views) of the products EDC installs, for elevations and typical details. Built 2026-10-01. Isaiah approved using manufacturer drawings in EDC's internal shop drawings (see `stencils.md` for each maker's licence wording; these stencils are for EDC's own drawings, not for redistribution).

## Where things are

| What | Where |
|---|---|
| Stencil data (one small TS module per product) | `src/document/typical-gen/symbols/products/<maker>/` |
| Types and lookup (`PRODUCT_STENCILS`, `productStencil(id)`, `placeStencilView(view, x, y, scale)`) | `src/document/typical-gen/symbols/products/index.ts`, `types.ts` |
| Source list per maker (file, page, view clips, fit, published sizes, or drawn shapes) | `scripts/typical-gen/product-sources/<maker>.json` |
| Extractor | `scripts/typical-gen/extract-products.py` (+ `products_lib.py`, `products_geom.py`, `products_drawn.py`) |
| Contact sheets for review | `docs/ui/build-v3/stencils/<maker>.svg` / `.png`, `all.png` (`node --experimental-strip-types scripts/typical-gen/stencil-sheet.mjs`) |
| Test | `test/product-stencils.test.ts` (every module parses, line work only, no raster, positive size, art inside its box) |

The source PDFs are **not** in the repo. Every row below links its public URL; download them into `<dir>/<maker>/` (file names as in the JSON) and run `python3 scripts/typical-gen/extract-products.py <dir> [maker ...]` to rebuild. `misc` holds Interlogix, Bosch, Honeywell and dormakaba.

## Units and format

- Full size, inches, y down. Each view's box runs from (0, 0) to `size`. Multiply by the sheet scale (0.25 for 1:4) with `placeStencilView`.
- Line work only: fills become outlines, white/background fills and specks (closed loops under 0.12 in) are dropped. Two weights: outline 0.35 pt, detail 0.18 pt.
- Views are as the maker drew them: `front` (outside face), `side` (profile), `back`/`backSide` (inside trim of a lock), `top`, `end`, `case`/`edge` (mortise lock case and lock front), `bottom` (ceiling speaker).

## How the vector art was lifted

1. PyMuPDF `get_drawings()` on the shown page, inside a clip box per view (`views` in the JSON).
2. Art hidden by a PDF clip path is skipped (the Schlage data sheets carry a second, clipped copy).
3. Dimension and extension lines are dropped: straight-only parts that are long and thin, and (for `itemClip` sources, where body, dimensions and outlined label text share one path) every piece is cut to the clip box and lines that cross the whole view are removed.
4. Scale: from the drawing's own `X.XXin` labels on its dimension lines when they are text (Verkada), else `fit` to the published height or width. Measured sizes are within about 3 % of the datasheet values (CD43 6.24 × 4.37 vs 6.10 × 4.29 published; CB53-E 11.87 long vs 11.85).
5. Straight runs are thinned (Douglas-Peucker, 0.01 in at full size).

"Drawn" stencils are clean outlines built from the published dimensions only (`products_drawn.py`): the outer size is the maker's number; inner detail (lens, LED, door seam, keeper, knuckles) is schematic.

## Counts

| Maker folder | Vector (lifted) | Drawn from dimensions | Total |
|---|---|---|---|
| verkada | 25 | 30 | 55 |
| schlage | 6 | 1 | 7 |
| allegion (Von Duprin) | 1 | 3 | 4 |
| assa-abloy (HES, Securitron, generic hinge) | 1 | 4 | 5 |
| misc (Interlogix, Bosch, Honeywell, dormakaba) | 1 | 4 | 5 |
| **All** | **34** | **42** | **76** |

## Known gaps and caveats

- **Verkada raster-only drawings:** CF81/CF83 fisheye, CH5x/CH63 multisensor, CY53/63, CP52/63 PTZ, CM42-S, TS12, AC42/AC43/AC62/AC41/AX11 controllers, SV2x sensors, BZ11 and the AD3x/AD64 readers publish their dimension art as pictures (or not at all), so they are drawn. AD31 and BR33 publish no dimensions; not included.
- **Schlage templates are "not to scale"** (Allegion's words). The L9000 lock front is lifted and fitted to its published 8 in height; the case behind it is drawn from the published case size. Schlage Control (FE410F) and ND (wired cylindrical, ND80EL) have no public trim elevation with sizes; not included. NDE stands in for a cylindrical trim, L9000 for the electrified mortise (L9080EL/EU uses the same case).
- **Leftover dimension stubs:** a few lifted views keep a short extension line or centre line where it touched the body (XE360 side views, NDE side, HES 1006 centre line). They are thin and outside the product outline.
- **Reseller numbers:** M62 armature, HES 9600, EPT-10, 1078C, FG-1625 and the 99EL sizes come from reseller copies of the maker's spec; marked in each row. The Argus 60 cabinet width and wing are schematic (only height, length and lane width are published).
- Bosch DS160 vector CAD sits behind Bosch's media service (403 to scripts); drawn from 171 × 45 × 44 mm.

## Catalog

### allegion (4)

| Model | What | Method | Views (in, W×H) | Published size (in) | Source |
|---|---|---|---|---|---|
| 6211 | Mortise electric strike for cylindrical or mortise locks | drawn | front 1.25×4.875, side 1.656×4.875 | w 1.25 × h 4.875 × d 1.656; 4-7/8 x 1-1/4 faceplate, frame depth 1-21/32; body height schematic | [source](https://us.allegion.com/content/dam/allegion-us-2/web-files/von-duprin-/installation-documents/Von_Duprin_6211_Electric_Strike_with_Mortise_Cylinder_Single_Door_Application_Template_107222.pdf) |
| 6300 | Surface-mount electric strike for rim exit devices (cf. HES 9600) | vector | front 1.854×9, side 0.861×9 | w 1.75 × h 9 × d 0.75 | [source](https://us.allegion.com/content/dam/allegion-us-2/web-files/von-duprin-/installation-documents/Von_Duprin_6300_Strike_Installation_Instructions_105530.pdf) p1 |
| 99EL / QEL99 (rim, 3 ft) | Electrified rim exit device (crash bar), electric latch retraction | drawn | front 36×2.75, side 3.812×2.75 | h 2.75 × d 3.8125 × l 36; 3 ft device; center case 8 x 2-3/4 x 2-3/8; rail 2-1/4 x 2-1/4; projection 3-13/16 neutral (reseller copy of Von Duprin spec) | [source](https://www.craftmasterhardware.com/shop-by-category/exit-devices/exit-devices/vd99eo-von-duprin-99-series-exit-devices) |
| EPT-10 | Electric power transfer (door and frame halves, door closed) | drawn | front 1.25×9, side 1.625×9 | w 1.25 × h 9 × d 1.625; housing 9 x 1-1/4 x 1-5/8 (reseller listing) | [source](https://us.allegion.com/content/dam/allegion-us-2/web-files/von-duprin-/installation-documents/Von_Duprin_Power_Transfer_Unit_EPT2_EPT10_and_PNT1_Template_107293.pdf) |

### assa-abloy (5)

| Model | What | Method | Views (in, W×H) | Published size (in) | Source |
|---|---|---|---|---|---|
| EEB2 | Request-to-exit push button, single gang, 2 in square button | drawn | front 2.8×4.5, side 3×4.5 | w 2.8 × h 4.5 × d 3 | [source](https://accesshardware.com/wp-content/uploads/2014/08/Securitron-EEB-Series-is.pdf) |
| 1006 (J faceplate) | Mortise electric strike, HES 1006 with J faceplate | vector | front 1.376×4.875 | w 1.25 × h 4.875 × d 1.3125; ANSI 4-7/8 x 1-1/4 faceplate | [source](https://www.hesinnovations.com/content/dam/assa-abloy/americas/ems/hes/document/AADSS1203080.pdf) p7 |
| 9600 | Surface-mount electric strike for rim exit devices | drawn | front 1.75×9, side 0.75×9 | w 1.75 × h 9 × d 0.75; 9 x 1-3/4 x 3/4 (ADI listing); 9400/9500 similar | [source](https://www.cisco-eagle.com/uploads/WireCrafters-Specs/Electric-Strike.pdf) |
| M62 | Magnalock, 1,200 lb, surface mount with armature | drawn | front 8×5.87, side 2.37×3 | h 3 × d 1.75 × l 8; magnet 8 x 3 x 1.75 (Securitron PN 500-10420); armature 6 x 2.75 x 0.5 (ADI listing) | [source](https://static-mpc-spear-production.assaabloy.com/asfe//Fetchfile.aspx?id=45247) |
| Power transfer hinge 4-1/2 x 4-1/2 | Electrified (power transfer) hinge, full mortise, e.g. McKinney ElectroLynx / Hager ETW | drawn | front 4.5×4.5, side 0.768×4.5 | w 4.5 × h 4.5; standard 4-1/2 x 4-1/2 butt hinge size (ANSI A156.1); leaf 0.134 | n/a: standard ANSI A156.1 4-1/2 x 4-1/2 hinge size, no maker drawing used |

### misc (5)

| Model | What | Method | Views (in, W×H) | Published size (in) | Source |
|---|---|---|---|---|---|
| 1078C | Recessed door position switch, steel door, 3/4 in | drawn | front 0.75×0.75, side 1.125×0.75 | dia 0.75 × l 1.125 | [source](https://greenwaveelectronics.com/products/utc-interlogix-formerly-ge-security-sentrol-1078cw-m-recessed-steel-door-contact-wire-leads-3-4-diameter-3-4-wide-gap-closed-loop-brown) |
| 2202A | Overhead door contact, floor mount, armored cable | vector | front 3.5×1.417, end 1.5×1.388, top 4.973×0.39 | w 1.5 × h 1.5 × l 3.5 | [source](https://cdn.shopify.com/s/files/1/0637/2838/6287/files/sr2202al_1.pdf) p2 |
| Argus 60 | Optical swing-glass turnstile (one cabinet and wing) | drawn | front 18.2×39, side 64.94×39 | h 39 × l 64.94; height 39, length 64-15/16, lane width 41-3/4 overall; cabinet width and glass wing drawn schematically | [source](https://www.securityinfowatch.com/perimeter-security/physical-hardening/turnstiles/product/21296089/alvarado-manufacturing-company-inc-alvarado-argus-v60-optical-turnstile-from-dormakaba) |
| DS160 | PIR request-to-exit detector | drawn | front 6.75×1.8, side 1.75×1.8 | w 6.75 × h 1.8 × d 1.75 | [source](https://commerce.boschsecurity.com/ca/en/DS160-Series-High-Performance-Request-to-exit-Detectors/p/2634909195) |
| FG-1625 | Acoustic glass break detector | drawn | front 2.4×3.875, side 0.875×3.875 | w 2.4 × h 3.875 × d 0.875 | [source](https://alarmgrid.com/documents/honeywell-fg-1625-and-fg-1625t-data-sheet) |

### schlage (7)

| Model | What | Method | Views (in, W×H) | Published size (in) | Source |
|---|---|---|---|---|---|
| AD-400 | Networked wireless electronic lock (cylindrical, keypad + prox shown) | vector | front 5.782×9.46, side 3.629×9.46, back 3.616×14.38, backSide 3.898×14.38 | w 3.44 × h 9.46 × d 3.67; outside trim 3.44 x 9.46; inside trim 3.44 x 14.38; projection 3.67 | [source](https://commercial.schlage.com/content/dam/allegion-us-2/web-files/schlage/information-documents/Schlage_AD-400_Data_Sheet_104446.pdf) p2 |
| L9000 (case) | L9000 mortise lock case in the door (side elevation), also L9080EL/EU | drawn | case 4.66×8 | w 4.4375 × h 6.0625 × d 1; case 4-7/16 x 6-1/16 x 1 behind a 1-1/4 x 8 lock front; backset 2-3/4; lever hub to cylinder 3-55/64. Hub, cylinder, latch and deadbolt positions schematic | [source](https://us.allegion.com/content/dam/allegion-us-2/web-files/schlage/installation-documents/Schlage_L_LV9000-Series_Lock_Case_Dimensions_Door_Prep_Template_-_English_106371.pdf) |
| L9000 | L9000 mortise lock front (faceplate edge view), also L9080EL/EU | vector | edge 1.478×8 | w 1.25 × h 8 × d 0.21875; lock front 1-1/4 x 8 x 7/32; door-prep template (not to scale), fitted to the published height | [source](https://us.allegion.com/content/dam/allegion-us-2/web-files/schlage/installation-documents/Schlage_L_LV9000-Series_Lock_Case_Dimensions_Door_Prep_Template_-_English_106371.pdf) p1 |
| LE | LE wireless mortise lock, Addison trim (LEB) | vector | front 5.691×9.53, side 3.202×9.53, back 6.109×10.747, backSide 2.354×10.747 | w 2.125 × h 9.53 × d 2.903; Addison exterior 2.125 x 9.530, projection 2.903; interior 3.000 x 10.747, projection 2.498 | [source](https://commercial.schlage.com/content/dam/allegion-us-2/web-files/schlage/information-documents/Schlage_LE_Series_Data_Sheet_111389.pdf) p2 |
| NDE | NDE wireless cylindrical lock (NDEB) | vector | front 6.302×4.94, side 3.31×5.477, back 6.535×7.2, backSide 3.198×7.2 | w 3.66 × h 4.94 × d 3.31; exterior escutcheon 3.66 x 4.94, projection 3.31; interior 3.59 x 7.20, projection 2.80 | [source](https://cdn11.bigcommerce.com/s-iqhkw55zf5/content/product-attachments/Schlage_NDE_Series_Wireless_Lock_Data_Sheet.pdf) p2 |
| XE360 (exit trim) | XE360 wireless exit trim (rim device inside) | vector | front 5.486×10, side 3.378×10, back 2.835×4.1, backSide 2.141×4.1 | w 2.65 × h 10 × d 3.3; exterior 2.65 x 10.00; interior rim cover 3.00 x 4.10 x 1.53 | [source](https://www.allegion.ca/content/dam/allegion-us-2/web-files/schlage/information-documents/Schlage_XE360_Exit_Trim_Data_Sheet_115590.pdf) p2 |
| XE360 (mortise) | XE360 wireless mortise lock | vector | front 5.383×8.58, side 3.315×8.58, back 5.38×9.77, backSide 3.299×9.77 | w 2.65 × h 8.58 × d 3.25; exterior 2.65 x 8.58; interior 3.00 x 9.77; depth 3.25 | [source](https://commercial.schlage.com/content/dam/allegion-us-2/web-files/schlage/information-documents/Schlage_XE360_Mortise_Data_Sheet_115589.pdf) p2 |

### verkada (55)

| Model | What | Method | Views (in, W×H) | Published size (in) | Source |
|---|---|---|---|---|---|
| AC12 | One-door access controller | vector | front 6.954×6.954, side 2.198×6.964 | w 6.9 × h 6.9 × d 2.2 | [source](https://docs.verkada.com/docs/ac12-one-door-controller-datasheet.pdf) p5 |
| AC41 | Four-door access controller (previous gen) | drawn | front 12.58×16.36, side 4.4×16.36 | w 12.58 × h 16.36 × d 4.4; 319.6 x 415.6 x 111.7 mm with mount | [source](https://docs.verkada.com/docs/door-controller-ac41-datasheet.pdf) |
| AC42 | Four-door access controller | drawn | front 12.6×16.4, side 4.6×16.4 | w 12.6 × h 16.4 × d 4.6 | [source](https://docs.verkada.com/docs/door-controller-ac42-datasheet.pdf) |
| AC43 | Four-door access controller | drawn | front 12.6×16.4, side 4.6×16.4 | w 12.6 × h 16.4 × d 4.6 | [source](https://docs.verkada.com/docs/ac43-door-controller-datasheet.pdf) |
| AC62 | Sixteen-door access controller | drawn | front 20×30, side 7×30 | w 20 × h 30 × d 7 | [source](https://docs.verkada.com/docs/door-controller-ac62-datasheet.pdf) |
| AD32 | Door reader, mullion (older) | drawn | front 1.77×3.74, side 0.83×3.74 | w 1.77 × h 3.74 × d 0.83; 95 x 45 x 21 mm mullion; single gang 120 x 80 x 21 mm | [source](https://docs.verkada.com/docs/door-reader-ad32-datasheet.pdf) |
| AD33 | Door reader, mullion | drawn | front 1.8×3.7, side 0.82×3.7 | w 1.8 × h 3.7 × d 0.82; single gang 3.1 x 4.7 x 0.82 | [source](https://docs.verkada.com/docs/door-reader-ad33-datasheet.pdf) |
| AD34 | Door reader, mullion (single-gang plate 3.1 x 5.7 x 0.8 sold separately) | drawn | front 1.6×5.2, side 0.7×5.2 | w 1.6 × h 5.2 × d 0.7; mullion 1.6 x 5.2 x 0.7; single gang 3.1 x 5.7 x 0.8 | [source](https://docs.verkada.com/docs/ad34-door-reader-datasheet.pdf) |
| AD64 | Door reader, single gang | drawn | front 3.2×5.2, side 0.9×5.2 | w 3.2 × h 5.2 × d 0.9 | [source](https://docs.verkada.com/docs/ad64-door-reader-datasheet.pdf) |
| AF64 | Access Station Pro (face reader) | vector | front 5.631×6.126, side 1.317×5.989 | w 5.6 × h 6 × d 1.3 | [source](https://docs.verkada.com/docs/af64-access-station-pro-datasheet.pdf) p4 |
| AW33 | Wireless access controller (main unit, antennas not drawn) | drawn | front 7.5×7.5, side 1.8×7.5 | w 7.5 × h 7.5 × d 1.8; 13.5 in tall with antennas | [source](https://docs.verkada.com/docs/aw33-wireless-access-controller-datasheet.pdf) |
| AX11 | I/O controller | drawn | front 12.6×16.3, side 4.4×16.3 | w 12.6 × h 16.3 × d 4.4 | [source](https://docs.verkada.com/docs/io-controller-ax11-datasheet.pdf) |
| BX21 | Wireless relay | drawn | front 1.73×4.71, side 1.19×4.71 | w 1.73 × h 4.71 × d 1.19; length 119.6 mm (datasheet prints 7.86 in, a typo) | [source](https://docs.verkada.com/docs/wireless-relay-bx21-datasheet.pdf) |
| BZ11 | Network horn speaker | drawn | front 10.8×7.8, side 11.3×7.8 | w 10.8 × h 7.8 × l 11.3 | [source](https://docs.verkada.com/docs/horn-speaker-bz11-datasheet.pdf) |
| CB52-E | Bullet camera, 5 MP (previous gen) | vector | side 9.969×3.337 |  | [source](https://docs.verkada.com/docs/video-security-cb52-e-datasheet.pdf) p3 |
| CB53-E | Bullet camera, 5 MP | vector | side 11.874×4.025, front 3.716×3.816 | dia 3.94 × l 11.85 | [source](https://docs.verkada.com/docs/video-security-cb53-e-datasheet.pdf) p3 |
| CB53-TE | Bullet camera, 5 MP, telephoto | vector | side 11.874×4.025, front 3.716×3.816 | dia 3.94 × l 11.85 | [source](https://docs.verkada.com/docs/video-security-cb53-te-datasheet.pdf) p3 |
| CB62-E | Bullet camera, 4K (previous gen) | vector | side 9.969×3.337 |  | [source](https://docs.verkada.com/docs/video-security-cb62-e-datasheet.pdf) p3 |
| CB63-E | Bullet camera, 4K | vector | side 11.874×4.025, front 3.716×3.816 |  | [source](https://docs.verkada.com/docs/video-security-cb63-e-datasheet.pdf) p3 |
| CD22 | Fixed dome camera, 3 MP | vector | front 5.712×4.423, side 5.749×4.452 |  | [source](https://docs.verkada.com/docs/video-security-cd22-datasheet.pdf) p3 |
| CD32 | Fixed dome camera, 4 MP | vector | front 5.712×4.423, side 5.749×4.452 |  | [source](https://docs.verkada.com/docs/video-security-cd32-datasheet.pdf) p3 |
| CD42 | Fixed dome camera, 5 MP (previous gen) | vector | front 5.712×4.423, side 5.749×4.452 |  | [source](https://docs.verkada.com/docs/video-security-cd42-datasheet.pdf) p3 |
| CD43-E | Fixed dome camera, 5 MP, outdoor | vector | front 6.235×4.374, side 6.318×4.433 | h 4.29 × dia 6.1 | [source](https://docs.verkada.com/docs/video-security-cd43-e-datasheet.pdf) p3 |
| CD43 | Fixed dome camera, 5 MP | vector | front 6.235×4.374, side 6.174×4.332 | h 4.29 × dia 6.1; H with mount plate | [source](https://docs.verkada.com/docs/video-security-cd43-datasheet.pdf) p3 |
| CD52 | Varifocal dome camera, 5 MP (previous gen) | vector | front 5.712×4.423, side 5.749×4.452 |  | [source](https://docs.verkada.com/docs/video-security-cd52-datasheet.pdf) p3 |
| CD53 | Varifocal dome camera, 5 MP | vector | front 6.014×4.219, side 6.174×4.332 | h 4.29 × dia 6.1 | [source](https://docs.verkada.com/docs/video-security-cd53-datasheet.pdf) p3 |
| CD62 | Varifocal dome camera, 4K (previous gen) | vector | front 5.691×4.407, side 5.728×4.435 |  | [source](https://docs.verkada.com/docs/video-security-cd62-datasheet.pdf) p3 |
| CD63-E | Varifocal dome camera, 4K, outdoor | vector | front 5.997×4.314, side 6.168×4.437 | h 4.39 × dia 6.1 | [source](https://docs.verkada.com/docs/video-security-cd63-e-datasheet.pdf) p3 |
| CD63 | Varifocal dome camera, 4K | vector | front 6.082×4.375, side 6.168×4.437 | h 4.39 × dia 6.1 | [source](https://docs.verkada.com/docs/video-security-cd63-datasheet.pdf) p3 |
| CF81-E | Fisheye camera, 12 MP | drawn | front 6.1×2.82, side 6.1×2.82 | h 2.82 × dia 6.1 | [source](https://docs.verkada.com/docs/video-security-cf81-e-datasheet.pdf) |
| CF83-E | Fisheye camera | drawn | front 6.1×3, side 6.1×3 | h 3 × dia 6.1 | [source](https://docs.verkada.com/docs/video-security-cf83-e-datasheet.pdf) |
| CH52-E | Multisensor camera, 4 x 5 MP | drawn | front 10.82×4.65, side 10.82×4.65 | h 4.65 × dia 10.82 | [source](https://docs.verkada.com/docs/video-security-ch52-e-datasheet.pdf) |
| CH53-E | Multisensor camera, 4 heads | drawn | front 10.32×4.61, side 10.32×4.61 | h 4.61 × dia 10.32 | [source](https://docs.verkada.com/docs/video-security-ch53-e-datasheet.pdf) |
| CH63-E | Multisensor camera, 4 heads, 4K | drawn | front 10.32×4.61, side 10.32×4.61 | h 4.61 × dia 10.32 | [source](https://docs.verkada.com/docs/video-security-ch63-e-datasheet.pdf) |
| CM22 | Mini dome camera, 3 MP | vector | front 4.863×3.051, side 4.669×2.929 |  | [source](https://docs.verkada.com/docs/video-security-cm22-datasheet.pdf) p3 |
| CM41-E | Mini dome camera, outdoor | vector | front 4.758×2.819, side 4.905×2.906 |  | [source](https://docs.verkada.com/docs/video-security-cm41-e-datasheet.pdf) p3 |
| CM42-S | Split mini camera, sensor head (main unit 3.50 x 1.00 x 5.98 above ceiling) | drawn | front 1.43×1.87, side 1.58×1.87 | w 1.43 × h 1.87 × d 1.58 | [source](https://docs.verkada.com/docs/video-security-cm42-s-datasheet.pdf) |
| CM42 | Mini dome camera, 5 MP | vector | front 4.863×3.051, side 4.669×2.929 |  | [source](https://docs.verkada.com/docs/video-security-cm42-datasheet.pdf) p3 |
| CP52-E | PTZ camera with pendant cap | drawn | front 10.08×15.98, side 10.08×15.98 | h 15.98 × dia 10.08; 13.23 without pendant cap | [source](https://docs.verkada.com/docs/video-security-cp52-e-datasheet.pdf) |
| CP63-E | PTZ camera with pendant cap, 4K | drawn | front 10.08×15.98, side 10.08×15.98 | h 15.98 × dia 10.08 | [source](https://docs.verkada.com/docs/video-security-cp63-e-datasheet.pdf) |
| CR63-E | Remote/LPR camera with arm mount, 4K | vector | side 9.771×11.311, front 4.345×12.547 |  | [source](https://docs.verkada.com/docs/video-security-cr63-e-datasheet.pdf) p5 |
| CY53-E | Dual-sensor multisensor camera | drawn | front 9.96×4.53, side 5.63×4.53 | w 5.63 × h 4.53 × l 9.96 | [source](https://docs.verkada.com/docs/video-security-cy53-e-datasheet.pdf) |
| CY63-E | Dual-sensor multisensor camera, 4K | drawn | front 9.96×4.53, side 5.63×4.53 | w 5.63 × h 4.53 × l 9.96 | [source](https://docs.verkada.com/docs/video-security-cy63-e-datasheet.pdf) |
| NS151 | Network speaker, surface | drawn | front 6.2×9.9, side 6.3×9.9 | w 6.2 × h 9.9 × d 6.3; printed 6.2 x 6.3 x 9.9 in | [source](https://docs.verkada.com/docs/ns151-network-speaker-datasheet.pdf) |
| NS261 | Network speaker, in-ceiling | drawn | bottom 13.1×13.1, side 13.1×9.7 | h 9.7 × dia 13.1; ceiling cutout 10.5 | [source](https://docs.verkada.com/docs/ns261-network-speaker-datasheet.pdf) |
| NS631-E | Network speaker, outdoor | drawn | front 8.7×16.1, side 6.3×16.1 | w 8.7 × h 16.1 × d 6.3 | [source](https://docs.verkada.com/docs/ns631-e-network-speaker-datasheet.pdf) |
| SV21 | Air quality sensor | drawn | front 6.67×6.96, side 1.9×6.96 | w 6.67 × h 6.96 × d 1.9 | [source](https://docs.verkada.com/docs/sv21_datasheet_sensor.pdf) |
| SV23 | Air quality and vape sensor | drawn | front 6.67×6.96, side 1.9×6.96 | w 6.67 × h 6.96 × d 1.9 | [source](https://docs.verkada.com/docs/sv23_datasheet_sensor.pdf) |
| SV25 | Air quality, vape and sound sensor | drawn | front 6.7×6.7, side 1.9×6.7 | w 6.7 × h 6.7 × d 1.9 | [source](https://docs.verkada.com/docs/sv25_datasheet_sensor.pdf) |
| TD33 | Mullion video intercom with reader | vector | front 1.701×9.106, side 1.589×9.087 | w 1.7 × h 9 × d 1.1 | [source](https://docs.verkada.com/docs/td33-video-intercom-datasheet.pdf) p2 |
| TD52 | Video intercom (previous gen) | drawn | front 5×9.4, side 1.7×9.4 | w 5 × h 9.4 × d 1.7 | [source](https://docs.verkada.com/docs/verkada-td52-video-intercom-install-guide.pdf) |
| TD53 | Video intercom with reader | vector | front 4.704×9.106, side 1.915×9.086 | w 4.7 × h 9 × d 1.3 | [source](https://docs.verkada.com/docs/td53-video-intercom-datasheet.pdf) p2 |
| TD63 | Video intercom with reader and keypad | vector | front 4.638×10.4, side 1.891×10.4 | w 4.7 × h 10.4 × d 1.3 | [source](https://docs.verkada.com/docs/td63-video-intercom-datasheet.pdf) p2 |
| TK74 | Touchscreen intercom | vector | front 4.797×13.216, side 1.795×13.216 | w 4.8 × h 13.5 × d 1.34 | [source](https://docs.verkada.com/docs/tk74-touchscreen-intercom-datasheet.pdf) p4 |
| TS12 | Square audio intercom | drawn | front 5×5, side 2.2×5 | w 5 × h 5 × d 2.2 | [source](https://docs.verkada.com/docs/ts12-square-audio-intercom-datasheet.pdf) |
