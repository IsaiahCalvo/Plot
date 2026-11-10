# Plan symbols

Plot's Devices now draw real plan symbols, in two sets you pick per job. The plan, the Legend and the Issue PDF all follow the choice. Screenshots are in `plan-symbols/`.

## The two sets

Since 2026-11-09 a new job starts in the **Line** set: small black symbols, as Schneider's SE-011 plans draw them (measured on its page 7: about 0.11 in of ink on 11x17). A saved job keeps its set. Switch with Project > Symbol set, or `plot job symbols <job> --set line|color [--ink black|color]`.

**Size.** A symbol's ink fills about two thirds of its box, so the old 0.25 in default printed 1.5 to 2 mm on 11x17 (look pass 2, Nov 9). The default is 0.375 in on the canvas, which prints the ink at Schneider's 0.11 in (2.8 mm). A job saved at the old default takes the new size once when it opens (`symbolSizeEdition: 2` marks it); a size he chose stays.

**Horns.** A Device whose Typical hangs a horn draws the `horn` symbol in both sets: a flared bell with two sound arcs at its mouth, so it reads apart from a speaker and shows where it points. Turn it with Rotation, or `plot device aim <job> <device...> --deg 90` (clockwise from up). A head-end box keeps its letters (AMP, PA) in the Line set, on the plan and in the Legend.

**Casing.** Over a Color Underlay a symbol wears a white casing 0.03 in wide that hugs its ink (print: `figureOperators(..., casingIn)`; desk: four white drop-shadows on `.figure-svg`). The old square plate the size of the symbol's box wiped room names and zone colors (Kent Place, Watchung; look pass 3).

**Size on 11x17.** A job on 11x17 prints the canvas at 11/24, so its symbols measure about 0.12 in of ink. That is SE-011's size, not a fault. An Arch D job prints them at 0.25 in, the same share of its sheet.

**No plan.** A Legend row he shows for a Block with nothing on a plan reads its Devices off the Schedule: kind, side, model and count (Cape May's satellites).

**Plan legend.** The box sits lower left, or slides along the bottom, left and top edges to the first spot that covers no Device.

**Cones.** Camera view cones stop at the Viewport frame on the desk and in the Issue, and their edge prints near the Layer's full color so they read on a grey aerial.

Existing, future and to-remove Devices draw screened in gray in either set, so color (or full black) always means this contract's work. The Legend page counts each symbol under Qty and gives those Devices their own gray row ("Speaker, interior, existing 434"). A plan can carry its own legend box of what is on it, with counts: the Legend box in the Sheet card's Show row, or `plot sheet layer <job> <sheet> "Plan legend" --show`. It is off unless asked for; the Legend page is the key's home.

**EDC color** (for Google Earth aerials and survey maps; the default until 2026-11-09)
- Redrawn clean from the symbols in EDC's own Visio designs (Isaiah's gallery, 2026-10-02). No raster images.
- A camera is a lens circle with its view cone. The model picks the color:
  - CD53 yellow, CM42 green, CD43-E and CD63-E purple, CD43 teal.
  - Any other camera: teal inside, pink outside.
  - Bullet: a long red wedge. Dual-lens: two red cones. Multisensor: an orange square with an X. Fisheye: a hatched purple circle. PTZ: a green arrow round the lens.
- Access: card reader blue plus, AD34 two-by-two grid, keypad three-by-three grid, door red hatched box, door contact green hatched box, intercom yellow box with an I, request to exit a red EXIT button, push button a square with a pressed button.
- Network and alarm: access point a Wi-Fi sign in a red ring, gateway in a black ring, PIM orange box, IDF and ACP green boxes, AMP green box, air quality sensor a blue target (Verkada SV a red one), speaker a horn (yellow outside, white inside).
- Kinds EDC has no symbol for use the LENS and clock drawings (lockdown button, strobe, button box, LENS cabinet, signboard, the eight clocks), else the Line drawing (motion, hub).

**Line** (for black-and-white plans)
- NCS plan symbols redrawn after Verkada's Bluebeam tool set (49 tools in `model-symbols-specs/btx`), not copied.
- **Filled grey is interior, outlined is exterior.**
- Cameras: fixed (body with the lens flaring out), bullet (longer body), PTZ (two-way arrow over the lens), dual-head, and 180, 270 and 360 multisensors (half, three-quarter and whole ring).
- Boxed codes for access devices, as Bluebeam does: R card reader, K keypad, DC door contact, IC intercom.
- Air quality sensor (ring cut in a grid), motion sensor (box with the detector fan), REX (fan with RX), hub (H in a ring), lockdown button (P), speaker (S), clock (hands), strobe (flash in a box), access point (Wi-Fi in a ring), gateway (antenna on a mast), wireless lock (R with waves), PIM.
- Card reader, push button, wireless lock, intercom and door contact are EDC's own Visio shapes; motion, gateway, speaker and the lettered head-end boxes follow Schneider's SE-011 legend. Corner letters (T1 top right, T2 bottom right) mark a wireless or mullion reader, a keypad, a REX, a panic button, a video master station. See `docs/reference/shop-symbols.md` and `after-shop-symbols.png`.
- Many like panels at one closet draw as one box. Three or more like head-end symbols that touch (23 ACPs at an MDF, seven amplifiers), tagged or not, draw as one symbol with their run of tags under it, "ACP-1-01 to ACP-1-23", on the plan and in the PDF; the run stands in for a bubble each, and other bubbles keep off it. Schneider's SE-011 draws one box for each kind of gear at a closet (SEC-B06); the count stays on the riser and the wall layout. Each Device keeps its own point, and the stack opens on the desk while one of them is picked (`src/document/head-end-stack.ts`).
- The Line gateway is a white ring with two heavy Wi-Fi arcs and a dot. Three thin arcs on a grey body ran together at print size.
- Head-end boxes, the door, furniture, and the LENS and clock kinds with no Line drawing keep their one drawing, inked black.

## How a Device picks its symbol

- The Block's figure is the start. Five figures are new, so you can add a Block for them: keypad, REX, alarm hub, gateway and air quality sensor. The LENS and clock work added lockdown, strobe, the clocks and the rest; this set reuses them.
- A camera's Typical picks the kind. Plot reads the camera part's product: the catalog form (PTZ, bullet, dual lens, fisheye), else the lens (heads, panorama), else the Typical's words. Verkada CH53-E is a 360 multisensor, CY53-E dual-head, CF83-E fisheye, CP63-E PTZ, CB53-E bullet.
- Other kinds read the Block name and the Typical's words: "panic" or "lockdown" makes a lockdown button, "keypad" a keypad, "clock" a clock, "strobe" with no speaker a strobe, "gateway" a gateway, "PIM" a panel interface.
- Inside or outside is the camera schedule's In/Out rule, now shared (`typicalIsOutdoor`): the Typical's words or its wiring title say outdoor, exterior, pole, parking or weather, a view is marked exterior, or it runs the outdoor cable A7.
- Code: `src/document/plan-symbols.ts`. Drawings: `src/sheet/figures-edc.ts`, `figures-line.ts`, `figures-kit.ts`.

## Turning

- Every symbol points up the page at 0°.
- It turns by the Device's Rotation. A camera with no Rotation turns to its view heading, so the lens points where the cone does.
- The tag never turns. A bubble's leader ends on the turned outline (`glyph-reach.ts`).

## Legend

- The Legend prints one row per symbol the set draws. A Block with a fixed camera inside and a PTZ outside gets two rows.
- In EDC color each camera model gets its own row ("Fixed camera, exterior (CD63-E)"). In Line they share by kind and side ("Fixed camera, interior").
- A Block named only by a code ("ST") prints what it is ("Strobe").

## Where to switch

- Nothing picked: the right panel's Project section has **Symbol set**: EDC color or Line.
- **Symbol ink** still turns the PDF black. In black ink a colored fill prints grey, so a filled body still reads as filled.

## Checked

- `npm run test:walk`-style walk: `node scripts/plan-symbols-walk.mjs <out>` (own dev server, throwaway jobs root). At 1440 px: every Device draws, EDC colors show, Rotation and heading turn the symbol, Rotation 45° turns it with the tag upright, switching to Line repaints and survives a refresh, the Legend lists both sets' rows. At 390 px: the symbols draw and nothing scrolls sideways.
- Job with one of every symbol: `node scripts/plan-symbols-job.ts <jobs root> [pdf dir]` writes the job and the Issue PDF in EDC color, black ink and Line.
- One page of every symbol: `node scripts/plan-symbols-sheet.ts out.html`.
- Tests: `test/plan-symbols.test.ts`, and `test/print-devices.test.ts` now reads every symbol in both sets.

## Screenshots (`plan-symbols/`)

- **Before:** `before-symbols.png`. One placeholder per Block; every camera the same circle, no inside or outside.
- **After, every symbol:** `after-symbols-both-sets.png`.
- **Desk at 1440:** `after-desk-edc-fit.png`, `after-desk-edc-zoomed.png`, `after-desk-rotated-45.png`, `after-desk-line-fit.png`.
- **Legend:** `after-legend-edc.png`, `after-legend-line.png`, `after-pdf-legend.png`.
- **Issue PDF, plan B01:** `after-pdf-edc.png`, `after-pdf-black-ink.png`, `after-pdf-line.png`.
- **Phone:** `after-phone.png`.

## Open

- EDC's varifocal 4K camera (hatched pink) needs a model to key on; Plot draws it only for a model named "varifocal".
- In black ink every EDC camera prints the same grey cone. Pick Line for black-and-white plans.
