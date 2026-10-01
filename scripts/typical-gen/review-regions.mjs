// Regions of the review set (review.mjs). `rect` is the crop of the SE-011
// page in points; `s` is a point on that page that matches Plot's anchor
// `ours` (a tagged primitive), so both crops share scale and framing.
// `changed` says what this round changed; `justified` lists each difference
// from Schneider that stays, with the reason.

const A1 = { page: 81 };
const N1 = { page: 95 };
const ceiling = { s: [94.5, 72], ours: { tag: "ceiling", at: "start" } };
const jb81 = { s: [79.36, 360], ours: { tag: "junctionBox", at: "topLeft" } };

/** Differences that show in every crop. */
const RENDER = "Schneider's lines and words look heavier on screen: his CAD export stacks each line 3 to 5 times and each word 2 to 4 times (checked with PyMuPDF), so the render darkens them. The widths are the same (0.25 pt wires, 0.5 pt boxes, 1 pt cables); on paper they print the same.";
const DOOR = "Default door is 3'-0\" x 7'-0\" (36 x 84 in), the most common commercial single door; Schneider drew 3'-6\" x 8'-0\". Every door is drawn with Schneider's 72 pt leaf, so 7'-0\" is 1:84 and the door reads a little narrower, and the 9'-0\" ceiling sits 20.6 pt over the head (Schneider: 18 pt), putting the floor 2.6 pt lower. Door size is an input from the door schedule; see the 42 x 96 crop, which lands on Schneider's lines.";
const LOCK = "Lock and hinge bubbles sit at 38\" (strike centreline of a standard hollow-metal frame prep, Black Mountain Door tech data), not level with the reader at 42\" as Schneider drew them.";
const FRAME = "Frame face is 2\" (the usual hollow-metal frame face); Schneider's is 3\". The job's frame schedule sets it.";
const READER = "A1's reader is the 4-terminal OSDP reader SE-011's own cable legend calls for (L1 = Card Reader (OSDP), 22 AWG 1 pair + 18 AWG 2 C), so its box is narrower than Schneider's 10-terminal block, and L1, L3, the junction box and the legend shift with it.";

export const REVIEW = [
  { ...A1, job: "a1", name: "a1-elevations", title: "A1 elevations (3'-0\" x 7'-0\" default door)", rect: [70, 40, 345, 182], ...ceiling,
    changed: "Captions on one line each: \"Entry (Unsecured Side)\", \"Exit (Secured Side)\". Door size is now an input (default 36 x 84). Junction box 18\" over the ceiling as SE-011. Lock 38\".",
    justified: [DOOR, FRAME, LOCK, RENDER] },
  { ...A1, job: "a1-42x96", name: "a1-elevations-42x96", title: "A1 elevations with Schneider's 3'-6\" x 8'-0\" door and 10'-0\" ceiling", rect: [70, 40, 345, 182], ...ceiling,
    changed: "New: the same typical with door size 42 x 96 and ceiling 120 in. Leaf, reader, dimension, junction box, conduits and callouts land on Schneider's.",
    justified: [FRAME, LOCK, RENDER] },
  { ...A1, job: "a1", name: "a1-key-list", title: "A1 key list", rect: [244, 84, 345, 142], s: [252, 93.37], ours: { tag: "keyList", at: "center" },
    changed: "No change; circles, digits, words and row spacing coincide.", justified: [RENDER] },
  { ...A1, job: "a1", name: "a1-home-runs-label-boxes", title: "A1 wiring: home runs and label boxes", rect: [58, 272, 336, 380], ...jb81,
    changed: "All four label boxes are one size (40.5 pt, set by the longest label, REX-D-xx-yy, plus 8 pt each end) and end 4.5 pt above the junction box; the REX box no longer runs into the dashed line. L4 comes down where Schneider's does (2.25 pt left of its first hinge pin).",
    justified: [READER, RENDER] },
  { ...A1, job: "a1", name: "a1-card-reader", title: "A1 wiring: card reader (OSDP)", rect: [80, 600, 172, 762], s: [91.13, 684], ours: { tag: "device:CR", at: "topLeft" },
    changed: "Terminals read RS-485 A, RS-485 B, +12 VDC, GND (component primer: HID Signo, Verkada AD34, Brivo). \"Card Reader\" stays on one line.",
    justified: [READER, "Schneider sets \"Card Reader\" in Arial (his reader block is pasted in, terminal names and all); the other three device names are Calibri, and Plot sets all four in Calibri.", RENDER] },
  { ...A1, job: "a1w", name: "a1w-card-reader", title: "A1 Wiegand variant: card reader (HID Signo terminals)", rect: [80, 600, 172, 762], s: [91.13, 684], ours: { tag: "device:CR", at: "topLeft" },
    changed: "The Wiegand reader is now HID Signo's real terminal strip (1 +VDC ... 10 Tamper 1) on a six-conductor L1 (Red, Black, White D1, Green D0, Orange green LED, Brown red LED). Schneider's 10-terminal block is not a Wiegand reader (it is RS-485) and is no longer copied.",
    justified: ["Not the same product as Schneider's block, on purpose: see the component primer."] },
  { ...A1, job: "a1", name: "a1-door-contact", title: "A1 wiring: door contact", rect: [165, 600, 215, 762], s: [180, 684], ours: { tag: "device:DC", at: "topLeft" },
    changed: "No change; form C contact explained in the primer (C-NO closed with the door shut).", justified: [RENDER] },
  { ...A1, job: "a1", name: "a1-lock-rex", title: "A1 wiring: lock and REX", rect: [225, 600, 300, 765], s: [238.72, 684], ours: { tag: "device:LK", at: "topLeft" },
    changed: "L4 and its tag follow the new column; under the hinge White is abbreviated \"W\" as SE-011 writes it.", justified: [RENDER] },
  { ...A1, job: "a1", name: "a1-hinge", title: "A1 wiring: power transfer hinge and breakout", rect: [215, 420, 305, 625], s: [247.5, 562.5], ours: { tag: "device:PTH", at: "topLeft" },
    changed: "L4 moved 2.25 pt left of hinge pin 1 (it was centred on the lock pins, about 2.5 pt right of Schneider's), so its Red and Black slant into the strip as SE-011 draws them. \"Wt\" is now \"W\".",
    justified: ["The strip sits 0.22 pt right of Schneider's: Schneider's L2 conductors jog 0.225 pt onto their pins; Plot drops them exactly straight.", RENDER] },
  { ...A1, job: "a1", name: "a1-whole", title: "Door Type A1, whole detail", rect: [58, 22, 336, 782], ...ceiling,
    changed: "Everything above; the junction box top now sits on SE-011's sheet line (338 pt under the column top), so the wiring lines up with Schneider's even though the 7'-0\" door ends 2.6 pt lower.",
    justified: [DOOR, READER, "Title is all Arial bold; Schneider's mixes Calibri (\"Door Type A1\") and Arial (\"Layout and Wiring\"), which also pushes his title 4 pt right of centre. Plot matches the N1 title.", RENDER] },
  { ...N1, job: "n1", name: "n1-recessed", title: "N1 recessed ceiling mounted", rect: [80, 45, 322, 155], s: [314.99, 34.51], ours: { tag: "title", at: "anchor" },
    changed: "Lifted from SE-011 by construction (scripts/typical-gen/lift-scene.py): every path and word of SEC-O01 in place, the slab hatch as vector line work at Schneider's pitch and phase; Axis's vector art (TP3202, P3265-LV) fitted to the ink bounds of his two rasters.",
    justified: ["Fonts: Liberation Sans for Arial (metric twin), so glyph edges differ by under a pixel at 300 dpi.", "Device art is Axis's line drawing in Schneider's box, not his raster."] },
  { ...N1, job: "n1", name: "n1-surface", title: "N1 surface ceiling mounted", rect: [318, 45, 560, 125], s: [314.99, 34.51], ours: { tag: "title", at: "anchor" },
    changed: "Lifted from SE-011 by construction (scripts/typical-gen/lift-scene.py): every path and word of SEC-O01 in place, the slab hatch as vector line work at Schneider's pitch and phase; Axis's vector art (TP3202, P3265-LV) fitted to the ink bounds of his two rasters.",
    justified: ["Fonts: Liberation Sans for Arial (metric twin), so glyph edges differ by under a pixel at 300 dpi.", "Device art is Axis's line drawing in Schneider's box, not his raster."] },
  { ...N1, job: "n1", name: "n1-wiring", title: "N1 wiring", rect: [200, 265, 460, 760], s: [314.99, 34.51], ours: { tag: "title", at: "anchor" },
    changed: "Lifted from SE-011 by construction (scripts/typical-gen/lift-scene.py): every path and word of SEC-O01 in place, the slab hatch as vector line work at Schneider's pitch and phase; Axis's vector art (TP3202, P3265-LV) fitted to the ink bounds of his two rasters.",
    justified: ["Fonts: Liberation Sans for Arial (metric twin), so glyph edges differ by under a pixel at 300 dpi.", "Device art is Axis's line drawing in Schneider's box, not his raster."] },
  { ...N1, job: "n1", name: "n1-whole", title: "Camera Type N1, whole detail", rect: [58, 22, 574, 782], s: [314.99, 34.51], ours: { tag: "title", at: "anchor" },
    changed: "Lifted from SE-011 by construction (scripts/typical-gen/lift-scene.py): every path and word of SEC-O01 in place, the slab hatch as vector line work at Schneider's pitch and phase; Axis's vector art (TP3202, P3265-LV) fitted to the ink bounds of his two rasters.",
    justified: ["Fonts: Liberation Sans for Arial (metric twin), so glyph edges differ by under a pixel at 300 dpi.", "Device art is Axis's line drawing in Schneider's box, not his raster."] },
];
