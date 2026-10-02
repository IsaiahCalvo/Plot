# AV typicals: fixes for re-audit 3 (13 defects)

Date 2026-10-01. Input: [av-reaudit-3.md](av-reaudit-3.md) and its crop pairs. Renders rebuilt with `scripts/typical-gen/review.mjs` (`REVIEW_ONLY=av`, `SCHNEIDER_DIR`, `BOGEN_DIR`; `RCH_AV_PDF` from `SCHNEIDER_DIR`). I also rendered every V typical whole at 300 to 400 dpi and compared it by eye with SE-011 N1, N2 and M3, Bogen's SPT15A tap sheet, "UTI1 to MVP130BG", "PBX to UTI1 switch set up", the UTI1 manual (pages 7 to 9), and Edwards 5530M Figure 4. The collision checker finds nothing in V1 to V10.

## Fixes

| # | Region | Defect | Change |
|---|---|---|---|
| 1 | v1-wiring, v3-wiring, v9-wiring, V2 wiring (W5) | Only two of the four conductors under a looped device carried a color. | The out-cable's conductor now carries its color too, higher on its own drop than the in-cable's word (`av-wiring-route.ts`; the plain fan in `av-wiring-draw.ts` does the same). Each speaker, horn and V9 back can now reads Red, Black, Red, Black below the box, as M3 names every fanned conductor. |
| 2 | v3-wiring 2 | The horn's screws 1 and 2 went to nothing. | The SPT15A is drawn like the V1 speaker. Screw 1 goes to the common end of the line transformer's primary. Screw 2 goes to the rotary tap selector, and the selector's wiper (arrowhead) rests on the primary tap for the set position: Position 4, the fourth stub. The secondary goes to the horn driver (driver can, throat and bell). Bogen's tap sheet is the source: the selector sets the tap, and the line lands on screws 1 and 2. The box widens to hold the art (`av-wiring-devices.ts`, `av-wiring-layout.ts`). |
| 3 | v10-wiring 1 | No interface named, no switch settings, GND STRT left undefined. | The library typical now uses a **PBX loop start trunk port**, which is how Bogen's own "UTI1 to MVP130BG" drawing sets its switches (LS, TRUNK). The cable reads "From Telephone System Loop Start Trunk Port (By Others)". A new note 7 says: slide switches GS/LS to LS and TRUNK/STATION to TRUNK; trunk disconnect is on by default and needs disconnect supervision on the port; GND STRT is used only with a ground start trunk, so leave it unconnected (UTI1 manual p. 8: "Used only when the ground start interface is selected"). Loop start also keeps clear of the manual's ground-start warning that no UTI1 system ground may touch earth ground. |
| 4 | v1-sections 1, v7-sections 1 | Leaders started on the left framing hanger wire. | Gypsum views only: the left word column moves out to X(−22). The cable is tapped at X(−19), left of the hanger. In V7 the Telecom Outlet sits out on the cable at X(−16.5), left of the hanger, as N1 sets its outlet away from the mount. The patch cord leaves the outlet's bottom (the cable takes its top), is tapped under the outlet, and then runs over the hanger into the can. No leader starts on or crosses the hanger, the framing or the rails. "Cable Connector" is now named in the lay-in view only, the same as "Speaker Terminal Strip", because in the gypsum view the hanger always stands between any word column and the can top (`av-section.ts`). |
| 5 | v2-elevation 1 | The WB8 was drawn as a square box. | The side outline is now Bogen's wedge: 9-1/2" H, 5-1/4" deep at the top, 3-1/4" deep at the bottom, with the grille line along the sloping front (`av-wall-art.ts`). |
| 6 | v3-elevations 1 | The cable words read "in 3/4" conduit", but the drawing shows a loose cable. | Now N2's words: "16/2 Speaker Cable / thru J-hooks or 3/4" conduit". |
| 7 | v4-wiring 1 | The box held the main unit's power leads but was captioned "24 V Input Board". | The caption is "Siren (Edwards 5530M-24N5)". "24 V INPUT BOARD" is printed under IN4, N, +VS and GND as a strip name. The BLACK, BLACK and GRN/YEL leads start a separate block (Edwards Figure 4: power leads on the main unit). |
| 8 | v10-rack 1 | The ground bar sat on top of the RPK82 bracket. | The ground bar now has its own space in the free rack space under the power strip. It lies along the bottom, mounted on the left rail, keyed (9) from the left column. Nothing is drawn over another unit (`av-rack.ts`). |
| 9 | v10-rack 2 | "10" touched its bubble. | A bubble with a two-digit number grows until the number clears it by 0.8 pt at the corners (`keyBubbleScale` in `annotate.ts`). The rack bubbles (`av-view-parts.ts`) and the key list use it. One-digit bubbles keep Schneider's 6.75 pt circle, so no door or camera typical changes. |

That covers 13 defects: W5 in four places (rows 1 and 2), the horn, V10 wiring, the two gypsum leader defects, the WB8, the V3 words, V4, and the two rack defects.

## Kept as the auditor accepted them

V4's plain jumper crossing over +VS, V4's power splice in the signal box, the TPU60B shorting clip left in place, and the sections drawn to N2's paper sizes ("Drawing Scale: None"). None of these changed.

## Left for Isaiah

- V10's two racks (the MVP130BG site-to-site pair) are unchanged. Whether the job needs the link is his call.
- The A1 code for CAT6 is unchanged until he rules on it.
- New: the V1 and V7 gypsum views no longer name the Cable Connector, for the same reason they never named the terminal strip. The lay-in view names both.

## Files

`src/document/typical-gen/`: `av-wiring-route.ts`, `av-wiring-draw.ts`, `av-wiring-devices.ts`, `av-wiring-layout.ts`, `av-section.ts`, `av-wall-art.ts`, `av-rack.ts`, `av-view-parts.ts`, `annotate.ts` (one exported helper and the key-list circle scale only), `presets/av-speakers.ts`, `presets/av-alerts.ts`, `presets/av-head-end.ts`, `presets/av-head-parts.ts`. Also `test/typical-gen-av.test.ts` (three new checks), `scripts/typical-gen/review-av-regions.mjs` (region text), `docs/reference/typicals/component-primer.md` (UTI1 interface), and the AV review renders. No `door-*` file was touched.

Checks: `npx tsc -p tsconfig.json --noEmit` is clean. `npx vitest run --maxWorkers=2 --exclude "**/*walk*"` passes: 114 files, 1468 tests.
