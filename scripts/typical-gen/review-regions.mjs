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
const FIX = "Rebuilt one to one with SE-011 after the independent door audit (audit/doors.md); every change is listed in audit/doors-fixes.md.";
const OPEN_CIRCLE = "Every terminal is the plain open circle (Isaiah's ruling, 2026-10-01); Schneider's screw terminals are slashed circles.";

export const REVIEW = [
  { ...A1, job: "a1", name: "a1-elevations", title: "A1 elevations (SE-011's 3'-6\" x 8'-0\" door, 10'-0\" ceiling)", rect: [70, 40, 345, 182], ...ceiling,
    changed: `${FIX} Schneider's door, 3" frame face, lock and hinge at 42", curly quotes, the 42" dimension broken around its words.`,
    justified: ["Captions on one line each, \"Entry (Unsecured Side)\" and \"Exit (Secured Side)\" (Isaiah's approved formatting).", RENDER] },
  { ...A1, job: "a1-42x96", name: "a1-elevations-42x96", title: "A1 elevations, door size given as 42 x 96 (now A1's own)", rect: [70, 40, 345, 182], ...ceiling,
    changed: `${FIX} The same as A1: Schneider's door is A1's default now.`,
    justified: [RENDER] },
  { ...A1, job: "a1", name: "a1-key-list", title: "A1 key list", rect: [244, 84, 345, 142], s: [252, 93.37], ours: { tag: "keyList", at: "center" },
    changed: "No change; circles, digits, words and row spacing coincide.", justified: [RENDER] },
  { ...A1, job: "a1", name: "a1-home-runs-label-boxes", title: "A1 wiring: home runs and label boxes", rect: [58, 272, 336, 380], ...jb81,
    changed: `${FIX} Columns back at Schneider's x with his reader; label words start 4 pt above the box end, as his.`,
    justified: [RENDER] },
  { ...A1, job: "a1", name: "a1-card-reader", title: "A1 wiring: card reader (SE-011's block)", rect: [80, 600, 172, 762], s: [91.13, 684], ours: { tag: "device:CR", at: "topLeft" },
    changed: `${FIX} SE-011's ten-terminal block word for word (+24 VDC, typos kept), 69.75 pt box, White and Green to the far left, Red and Black to the far right, "Card Reader" in Arial.`,
    justified: [OPEN_CIRCLE, RENDER] },
  { ...A1, job: "a1w", name: "a1w-card-reader", title: "A1 Wiegand variant (library A2): card reader (HID Signo terminals)", rect: [80, 600, 172, 762], s: [91.13, 684], ours: { tag: "device:CR", at: "topLeft" },
    changed: "EDC library variant with the device swapped: HID Signo's terminal strip on a six-conductor L1. \"Card Reader\" in Arial, as Schneider's.",
    justified: ["Device swap, allowed in an EDC library typical."] },
  { ...A1, job: "a1", name: "a1-door-contact", title: "A1 wiring: door contact", rect: [165, 600, 215, 762], s: [180, 684], ours: { tag: "device:DC", at: "topLeft" },
    changed: `${FIX} The column follows Schneider's reader back to his x.`, justified: [RENDER] },
  { ...A1, job: "a1", name: "a1-lock-rex", title: "A1 wiring: lock and REX", rect: [225, 600, 300, 765], s: [238.72, 684], ours: { tag: "device:LK", at: "topLeft" },
    changed: `${FIX} The column follows Schneider's reader back to his x.`, justified: [RENDER] },
  { ...A1, job: "a1", name: "a1-hinge", title: "A1 wiring: power transfer hinge and breakout", rect: [215, 420, 305, 625], s: [247.5, 562.5], ours: { tag: "device:PTH", at: "topLeft" },
    changed: `${FIX} "Wt" under the hinge, as SE-011's text layer reads; the eight pass-through lines in the hinge box.`,
    justified: [RENDER] },
  { ...A1, job: "a1", name: "a1-whole", title: "Door Type A1, whole detail", rect: [58, 22, 336, 782], ...ceiling,
    changed: `${FIX} Title in Calibri Bold and Arial Bold at Schneider's start.`,
    justified: ["Captions on one line each (Isaiah's approved formatting).", OPEN_CIRCLE, RENDER] },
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
