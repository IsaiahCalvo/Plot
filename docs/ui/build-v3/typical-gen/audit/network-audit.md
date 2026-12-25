# Network typicals audit (J1 to J3, W1 to W4, U1, U2)

Done 2026-10-02 on top of `claude/gallant-brahmagupta-12ilw6` (9c03329, then ecbc426). Build notes: `../network-typicals.md`.

## 1. Plain rack faces in the app

**Root cause.** Nothing in the app ever called `fetchVendorArt()`. The server served the bundles at `/api/vendor-art`, but no code in `src/main.ts` or `src/shell/` fetched them, so `vendorModelStencil()` was always empty in the browser and every `vendor:` look fell back to its plain bar or outline. The scratch renders showed faces only because those Node scripts called `registerVendorArt()` themselves. A second fault waited behind it: the generated-column caches (`typical-drawing.ts`, keyed by the spec's content, and `detail-sheet-view.ts`, keyed by the document's arrays) would have kept a column drawn plain before the art arrived.

**Fix.**
- `src/shell/vendor-art-boot.ts`: boot starts the load beside the jobs and repaints when it lands; the Issue waits for it (`vendorArtReady()`), so a PDF never prints plain faces the desk is about to show.
- `vendor.ts`: a generation number bumped on every register or unregister; both caches key on it. `vendorArtStatus()` keeps one plain sentence for why no art loaded (no folder set, folder empty, a bundle that did not parse, server not reached).
- `detail-sheet-view.ts`: when a Typical on the sheet names a maker's face and none loaded, the desk shows that sentence in one line at the sheet's foot. It is desk only; the Issue does not print it.
- `net-rack.ts`: the four-post frame (APC AR203A) and the vertical managers (Panduit PR2VD06) named their art but never drew it; both now draw. Over the AR203A frame the unit numbers move just outside it, clear of APC's own holes and marks.

**Proof** (scratchpad `netaud/shots/`, throwaway `PLOT_JOBS_ROOT`, `scripts/rack-faces-probe.mjs`):
- With art: `art-desk-T1-sheet.png` (U1 and U2 on T01, desk), `art-phone-T1.png` (390 px), `art-issued.pdf` and `art-pdf-U1-zoom.png` (faces print: Leviton enclosure, Panduit NM2 and CPP24 panels, Aruba JL675A, Panduit PR2VD06, APC AR203A).
- Without art: `plain-desk-T1-sheet.png` (clean labeled bars, the one line at the foot), `plain-issued.pdf` (no line in print). No page errors in either run.

Fortinet: no network typical names a Fortinet part, so there is no Fortinet face to draw; the loader handles its bundle like the others.

## 2. The nine typicals against their sources

| # | Typical | Source | Defect | Fixed |
|---|---|---|---|---|
| 1 | W1 to W4 | HPE AP Accessories Guide (the AP-630 install guide refuses scripted fetches) | Mounts were AP-220-MNT-C1 and AP-220-MNT-W1. HPE: those are "designed for the AP-1xx, 2xx, and 3xx"; the AP-MNT-A to E family is "designed for the AP-5xx and future APs". | Grid: AP-MNT-B (15/16" T-rail, R3J16A), note names AP-MNT-A for 9/16". Hard lid and wall: AP-MNT-E (flat, drilled for 1- and 2-gang boxes, R3J19A). |
| 2 | W2, W4 | SE-011 K2A p.78 at 400 dpi (overlay `netaud/w2-k2a-overlay-art.png`) | The side view drew the AP about 20 % taller than the front and its top about 3" below the 4'-11" line the front view dimensions. | Side art box set to the front's scale and top (`scene-regions/net.json`, `scenes/rc-k2a.ts`). |
| 3 | W2, W4 | ADA check | The AP on the wall kept its ceiling size (8.66" deep), so the height check said it stood out 8.66" and "moved" it to 81" (a move nobody drew). Its depth from the wall is 2.01". | Wall AP size is 8.66 x 8.66 x 2.01; no move. |
| 4 | U1, U2 | Generator report | The height resolver ran on rack items and reported moves (FE 78.75" to 87.25", ...) that the elevation never draws. | Racks place by rack unit; the resolver leaves rack items out. |
| 5 | U1, U2 | cable-codes.md (A1 vs A4) | The A4 panel said "From Access Points (Type W)" and note 2 "Access points patch from the CAT6A panel", but W1 and W2 run on A1 (CAT6). | A1: "From Data Outlets (Type J) and CAT6 APs (Types W1, W2)"; A4: "From CAT6A Access Points (Types W3, W4)"; note 2 says which panel takes which. |
| 6 | U1, U2 | Coordinator, circuit check "undrawn conductors" | The fiber jumper and the line cords (UPS, PDU, switches) were listed but drawn nowhere; the check skipped racks. Schneider's SE-T-G01 to G05 draw no cords at all. | `net-rack-cords.ts` draws each in its own lane left of the rack, named, the UPS cord ending at the floor with an arrow; patch cords stay with the Patching Schedule. The skip is gone: racks report `undrawn: []` because every cord is drawn. |
| 7 | J1 to J3, W1, W3 | SE-011 titles, writing rules | Titled "Detail" while W2 and W4 say "Installation and Wiring Detail"; all five carry a wiring diagram. | "Installation and Wiring Detail". |
| 8 | U1, U2 | writing-rules.md | Note 1 cited another client's job on EDC's drawing ("the cleanest patching (Rock Center SE-T-G01, note 2)"). | "Each 48-port switch sits between two 24-port patch panels, so every patch cord runs one unit up or down." |
| 9 | W1, W3 | writing-rules.md | Note 1 said "centered in the room as the Wi-Fi survey shows", two placements in one line. | "Mount the AP level, face down, where the Wi-Fi survey places it." Note 2 names the rail mount and the box. |

Checked with no defect: J1 to J3 sizes (4" box 2-1/8", single-gang ring 5/8", Leviton 41080 plates, 61110-RW6 jacks), one home run per jack with DOA/DOB labels, 18" AFF note; W1 grid and hard-lid construction; W3 and W4 on A4 with CAT6A cords; rack sizes, scale None with the 7'-0" height, sandwiched switches, current table (2 x 3.5 A, 7.00 A on the UPS), every item keyed by maker and model.

## Open, for Isaiah

1. **Rack letter.** `wall-fields-and-racks-decisions.md` item 2 gives racks Schneider's letter G (his sheets are SE-T-G01 to G05); the build used U, and U1 to U4 are also AV cable codes, so a rack bubble reads "N1,A1,A4/U1". I recommend renaming U1 and U2 to G1 and G2 (Network section T, as SE-T-G). Not changed here: it renames library ids that jobs and the walks already use.
2. **Wall AP over its box.** K2A keeps the device's top at 4'-11"; the smaller AP now covers only the top of the 4" box in the side view, while AP-MNT-E mounts on the box. I recommend centering the AP on its box once you give EDC's wall AP height.
3. **Leftover logo.** The Panduit word mark stays on the PR2VD06 face (a known extractor leftover, `vendor-import.md`).
