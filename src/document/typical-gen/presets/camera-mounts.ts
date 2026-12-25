import type { TypicalSpec } from "../types.ts";
import { RC_P3 } from "./camera-rock-center.ts";
import { swapDevices } from "./camera-swap.ts";
import { KEY_STEP, onP3Wall, P3_CORNER, P3_ITEMS, p3OneMount } from "./camera-p3-wall.ts";
import { CAMERA_N1 } from "./camera-n1.ts";

/**
 * The mounts EDC buys for its outdoor Verkada cameras on a wall (Davion plant
 * BOM, 2026-11-02), each on Rock Center P3's exterior wall with only the
 * devices swapped, at one scale (0.08 paper in per inch, N5's and S2's).
 * Every part is named as Verkada names it (accessories catalog, docs.verkada.com,
 * read 2026-11-02); sizes and how each part joins the next come from Verkada's
 * catalog pages and install guides, cited on each Typical. Verkada publishes no
 * mounting height for these mounts, so none is printed.
 */

const K = 0.08;
/** The first part's box: its right edge on P3's wall face (x 1.8125 in), `w` x `h` real inches, centered at `cy`. */
const onWallFace = (w: number, h: number, cy: number): [number, number, number, number] => [1.8125 - w * K, cy - (h * K) / 2, w * K, h * K];
const note = (base: TypicalSpec, words: string): TypicalSpec["notes"] => ({ heading: base.notes!.heading, paragraphs: [...base.notes!.paragraphs, `3. ${words}`] });
const withArt = (spec: TypicalSpec, id: string, art: string): TypicalSpec => ({ ...spec, parts: spec.parts.map((p) => (p.id === id ? { ...p, art } : p)) });

/**
 * N16: CD43-E on ACC-MNT-LBRAC-1, the L-bracket's 128 mm plate on the wall and
 * the dome under its 190.5 mm arm (catalog p.20; Verkada's A&E drawing). The
 * camera goes on without its mount plate, so it is 4.11 in tall, not 4.39
 * (LBRAC-1 install guide p.5; CD43-E datasheet p.3). One mount: P3's pendant
 * row goes and the key reads 1 camera, 2 bracket, 3 junction box.
 */
const N16_BASE = withArt(swapDevices(RC_P3, "N16", "Verkada CD43-E Outdoor Dome – L-Bracket", { CAM: "CD43-E", MK2: "ACC-MNT-LBRAC-1" }), "CAM", "vkCD43Ebare");
const N16_ONE = p3OneMount(N16_BASE, [0.06, -0.3]);
export const EDC_N16 = onP3Wall({ ...N16_BASE, parts: N16_ONE.parts }, ["MK2", "CAM"], [{ items: [...P3_ITEMS.bubbleCam], by: [0.31, -0.6] }, N16_ONE.notesUp], onWallFace(7.5, 5.04, 1.24), {
  sceneDrop: [54, 55, 59, ...N16_ONE.sceneDrop],
  sceneCopy: N16_ONE.sceneCopy,
  notes: note(RC_P3, "Mount the camera on the L-bracket without its mount plate."),
});

/**
 * N18: CD63-E on ACC-MNT-LBRAC-1, as N16 hangs the CD43-E (Noor-Ul-Iman gap 1). The CD63-E is the CD43-E's
 * housing with the 4K sensor: the same Ø 6.10 x 4.39 in outline with its plate (both datasheets), so it hangs
 * on the L-bracket's arm the same way, without its plate. EDC bought LBRAC-1 for the CD63-E on Maria Varisco
 * (calc, 2026). One mount: the key reads 1 camera, 2 bracket, 3 junction box.
 */
const N18_BASE = withArt(swapDevices(RC_P3, "N18", "Verkada CD63-E Outdoor Dome – L-Bracket", { CAM: "CD63-E", MK2: "ACC-MNT-LBRAC-1" }), "CAM", "vkCD63Ebare");
const N18_ONE = p3OneMount(N18_BASE, [0.06, -0.3]);
export const EDC_N18 = onP3Wall({ ...N18_BASE, parts: N18_ONE.parts }, ["MK2", "CAM"], [{ items: [...P3_ITEMS.bubbleCam], by: [0.31, -0.6] }, N18_ONE.notesUp], onWallFace(7.5, 5.04, 1.24), {
  sceneDrop: [54, 55, 59, ...N18_ONE.sceneDrop],
  sceneCopy: N18_ONE.sceneCopy,
  notes: note(RC_P3, "Mount the camera on the L-bracket without its mount plate."),
});

/**
 * N25: CD53-E on ACC-MNT-LBRAC-1, as N16 hangs the CD43-E (Hopatcong PD HQ, hub job 67: eight CD53-E on L-brackets).
 * The CD53-E is the CD43-E's housing (Ø 6.10 x 4.39 in with its plate), so it hangs on the arm without its plate.
 */
const N25_BASE = withArt(swapDevices(RC_P3, "N25", "Verkada CD53-E Outdoor Dome – L-Bracket", { CAM: "CD53-E", MK2: "ACC-MNT-LBRAC-1" }), "CAM", "vkCD43Ebare");
const N25_ONE = p3OneMount(N25_BASE, [0.06, -0.3]);
export const EDC_N25 = onP3Wall({ ...N25_BASE, parts: N25_ONE.parts }, ["MK2", "CAM"], [{ items: [...P3_ITEMS.bubbleCam], by: [0.31, -0.6] }, N25_ONE.notesUp], onWallFace(7.5, 5.04, 1.24), {
  sceneDrop: [54, 55, 59, ...N25_ONE.sceneDrop],
  sceneCopy: N25_ONE.sceneCopy,
  notes: note(RC_P3, "Mount the camera on the L-bracket without its mount plate."),
});

/**
 * R7: CY53-E on ACC-MNT-YJBOX-1, Verkada's own wall junction box for it: the
 * box on the wall with its long side level, the camera's base on the box's
 * face 1.8 in off the wall, its lenses facing out (catalog p.22; YJBOX-1
 * install guide p.4-8). Drawn end on, as P3's section sees it: the box's end
 * view lifted from catalog p.22, the camera's from Verkada's A&E drawing.
 */
// Verkada's name, "Two-Camera Multisensor Junction Box Mount", runs past the key's width; R2 shortens its cap the same way.
const YJBOX_KEY = "Verkada, Junction Box Mount, ACC-MNT-YJBOX-1";
const R7_BASE = withArt(swapDevices(RC_P3, "R7", "Verkada Dual-Sensor – Exterior Junction Box", { CAM: "CY53-E", MK2: "ACC-MNT-YJBOX-1" }, { MK2: YJBOX_KEY }), "CAM", "vkCY53Ewall");
const R7_ONE = p3OneMount(R7_BASE, [0.3, -0.25]);
export const EDC_R7 = onP3Wall({ ...R7_BASE, parts: R7_ONE.parts }, ["MK2", "CAM"], [{ items: [...P3_ITEMS.bubbleCam], by: [0.33, -0.6] }, R7_ONE.notesUp], onWallFace(2.562, 5.6, 1.27), {
  sceneDrop: [54, 55, 59, ...R7_ONE.sceneDrop],
  sceneCopy: R7_ONE.sceneCopy,
  notes: note(RC_P3, "Set the junction box with its long side level, using its built-in level."),
});

/**
 * R8: CY53-E on an outside corner, as N5 is for the dome: ACC-MNT-CORNER-1,
 * ACC-MNT-ARM-1 on its face plate and ACC-MNT-YPEND-1 on the arm's 1.5 in NPT
 * (CORNER-1 lists ARM-1, catalog p.14; ARM-1 lists CORNER-1, p.6; YPEND-1
 * lists ARM-1, p.23; the CY53-E datasheet p.6 lists all three).
 */
export const EDC_R8 = onP3Wall(
  swapDevices(P3_CORNER, "R8", "Verkada CY53-E Dual-Sensor – Exterior Corner", { CAM: "CY53-E", MK1: "ACC-MNT-YPEND-1", MK2: "ACC-MNT-ARM-1", MK3: "ACC-MNT-CORNER-1" }, { MK1: "Verkada, Pendant Cap, ACC-MNT-YPEND-1" }),
  ["MK3", "MK2", "MK1", "CAM"],
  [
    { items: [91, 92, 93, 94], by: [0, KEY_STEP] },
    { items: [57, 58], by: [-0.4845, -0.36] },
    { items: [81, 82], by: [-0.4845, -0.15] },
    { items: [83, 84], by: [-0.606, -0.05] },
  ],
  [1.1785, 0.972, 0.634, 0.6015],
  { sceneCopy: [{ items: [88, 89, 90], by: [0, KEY_STEP], text: { 90: "5" }, bind: { 89: "key:MK3" } }, { items: [83, 84], by: [0, 0], text: { 84: "5" } }] },
);

/**
 * R9: CH53-E on ACC-MNT-XLARM-1 with ACC-MNT-HPEND-1, as S2 hangs the PTZ:
 * the cap's male 1.5 in NPT screws onto the large arm and the camera, on its
 * own mount plate, onto the cap (HPEND-1 install guide p.6 and p.8; catalog
 * p.13 and p.24). The CH53-E takes 802.3bt Type 3 power, 35 W with IR and 51 W
 * in extended temperature (CH53-E datasheet p.2).
 */
const R9_BASE = swapDevices(RC_P3, "R9", "Verkada CH53-E Multisensor – Exterior Large Arm", { CAM: "CH53-E", MK1: "ACC-MNT-HPEND-1", MK2: "ACC-MNT-XLARM-1" }, { MK1: "Verkada, Pendant Cap, ACC-MNT-HPEND-1" });
export const EDC_R9 = onP3Wall(R9_BASE, ["MK2", "MK1", "CAM"], [
  { items: [83, 84], by: [0.044, -0.162] },
  { items: [81, 82], by: [0.1575, -0.2] },
  { items: [57, 58], by: [0.1575, -0.33] },
], [0.85, 0.9807, 0.9625, 0.5837], { notes: note(R9_BASE, "The camera needs an 802.3bt (PoE++) switch port: 51 W in extended temperature.") });

/**
 * R13 and R14: the four-head multisensor on an outside corner, as EDC buys it
 * (YMCA Camp Mason's survey and Varisco's calculator, 2026-11-03):
 * ACC-MNT-CORNER-1, ACC-MNT-XLARM-1 on its face plate and ACC-MNT-HPEND-1 on
 * the arm's 1.5 in NPT. Verkada's mount matrix lists XLARM-1 on CORNER-1 and
 * HPEND-1 on XLARM-1 (help.verkada.com camera mount matrix, read 2026-11-03).
 * Both cameras take 802.3bt Type 3 with IR and hang outside, so the closet gets
 * Verkada's 60 W high-surge injector for each (wall-fields/poe-injectors.ts
 * injectorFor), and the note names that one: it named the 90 W while the closet
 * bought the 60WHS (blind test 2, job 03 bug 4).
 */
export const BT_NOTE = "The camera needs an 802.3bt (PoE++) port: Verkada's ACC-POE-60WHS-NA injector in the closet feeds it.";
const cornerArm = (code: string, title: string, camera: string): TypicalSpec =>
  onP3Wall(
    swapDevices(P3_CORNER, code, title, { CAM: camera, MK1: "ACC-MNT-HPEND-1", MK2: "ACC-MNT-XLARM-1", MK3: "ACC-MNT-CORNER-1" }, { MK1: "Verkada, Pendant Cap, ACC-MNT-HPEND-1" }),
    ["MK3", "MK2", "MK1", "CAM"],
    [
      { items: [91, 92, 93, 94], by: [0, KEY_STEP] },
      { items: [57, 58], by: [-0.4845, -0.36] },
      { items: [81, 82], by: [-0.4845, -0.15] },
      { items: [83, 84], by: [-0.606, -0.05] },
    ],
    [1.1785, 0.972, 0.634, 0.6015],
    { sceneCopy: [{ items: [88, 89, 90], by: [0, KEY_STEP], text: { 90: "5" }, bind: { 89: "key:MK3" } }, { items: [83, 84], by: [0, 0], text: { 84: "5" } }], notes: note(P3_CORNER, BT_NOTE) },
  );
export const EDC_R13 = cornerArm("R13", "Verkada CH53-E Multisensor – Exterior Corner, Large Arm", "CH53-E");
export const EDC_R14 = cornerArm("R14", "Verkada CH63-E Multisensor – Exterior Corner, Large Arm", "CH63-E");

/**
 * N21 and N19: a Verkada dome on ACC-MNT-CJBOX-1, the circle junction box,
 * on a ceiling or an outdoor soffit (Varisco's gym and canopy domes). N1's
 * surface view already hangs the dome under a junction box, so it is the
 * drawing: the recessed view goes (the items Varisco's job dropped), the box
 * is keyed 2, and N19's caption says soffit. Verkada lists CJBOX-1 for its
 * Dome Series (camera mount matrix; CD53-E page, read 2026-11-03).
 */
const N1_RECESSED = [0, 1, 6, 7, 8, 9, 14, 15, 22, 23, 64, 71, 72, 73, 74, 79, 85, 86, 87, 88, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100];
const onCjbox = (code: string, title: string, camera: string, caption?: string, box = "ACC-MNT-CJBOX-1"): TypicalSpec => {
  const spec = swapDevices(CAMERA_N1, code, title, { CAM: camera, MK: box });
  const view = { mount: "surface" as const, caption: caption ?? "Surface Ceiling Mounted - Interior", ...(caption ? { exterior: true } : {}) };
  return {
    ...spec,
    context: { ...spec.context, caption: view.caption, views: [view] } as TypicalSpec["context"],
    sceneSwap: ["CAM"],
    // Bubble 2 takes the "Junction Box" words' place at the end of their leader: the box is the CJBOX-1.
    sceneDrop: [...N1_RECESSED, 70, ...(caption ? [65] : [])],
    sceneCopy: [{ items: [22, 23], by: [2.614, -0.563] }, ...(caption ? [{ items: [65], by: [0, 0] as [number, number], text: { 65: caption } }] : [])],
  };
};
export const EDC_N21 = onCjbox("N21", "Verkada CD53 Fixed Dome – Junction Box, Surface Ceiling", "CD53");
/**
 * N22: the CM42 mini dome on its own junction box, ACC-MNT-MJBOX-1. Verkada's
 * mount matrix lists MJBOX-1, not CJBOX-1 or SJBOX-1, for its Mini Series
 * (read 2026-11-03), though Cape May's calculator bought CJBOX and SJBOX.
 */
export const EDC_N22 = onCjbox("N22", "Verkada CM42 Mini Dome – Junction Box, Surface Ceiling", "CM42", undefined, "ACC-MNT-MJBOX-1");
export const EDC_N19 = onCjbox("N19", "Verkada CD53-E Outdoor Dome – Junction Box, Soffit", "CD53-E", "Surface Soffit Mounted - Exterior");

/**
 * The home run's words. P3 came from Rock Center, whose outdoor cameras landed on a Ditek surge protector in
 * the IT room; EDC's Verkada jobs buy none (no Ditek on any ClickUp calc, Davion's plant BOM included), so
 * the words named a part no wall layout or Bill of Materials has (Noor-Ul-Iman gap 10).
 */
const toSwitch = (spec: TypicalSpec): TypicalSpec => ({
  ...spec,
  cables: spec.cables.map((cable) => (cable.home && /ditek/i.test(cable.home) ? { ...cable, home: "To PoE Network Switch" } : cable)),
});

/** The mount Typicals, in library order. */
/**
 * R18: the CY53-E on its YJBOX-1 on an inside wall (Hawthorne Library, hub job 84: three wall cameras inside, and
 * the library had only the exterior corner R8). R7's drawing with the inside words: the wall, the view's caption
 * and the ceiling over it.
 */
export const EDC_R18: TypicalSpec = {
  ...EDC_R7,
  code: "R18",
  title: "Camera Type R18: Verkada CY53-E Dual-Sensor – Interior Wall, Junction Box",
  sceneDrop: [...EDC_R7.sceneDrop!, 62, 73, 98],
  sceneCopy: [...EDC_R7.sceneCopy!, { items: [62, 73, 98], by: [0, 0], text: { 62: "Interior Wall", 73: "Wall Mounted – Interior", 98: "Ceiling" } }],
};

/**
 * KAL-606, Paterson (hub job 164 gap 4) and Marine Park (166 gap 4): the mounts EDC's calculators buy for the
 * CY63-E and the CD63-E. The CY63-E is the CY53-E's housing with the 4K sensors (same 9.96 x 5.63 x 4.53 in
 * outline, both datasheets), so it hangs on the CY53-E's YJBOX-1 (R7's drawing) and corner set (R8's). The
 * CD63-E is the CD43-E's housing, so it takes CJBOX-1 like the CD53-E (N19) and the ARM-1 with the ACC-MNT-8
 * cap like the CD52-E (N24). Each keeps its base's drawing; only the camera changes.
 */
export const EDC_R22: TypicalSpec = { ...EDC_R7, ...withArt(swapDevices(EDC_R7, "R22", "Verkada CY63-E Dual-Sensor – Exterior Junction Box", { CAM: "CY63-E" }), "CAM", "vkCY53Ewall"), sceneSwap: EDC_R7.sceneSwap! };
export const EDC_R23: TypicalSpec = { ...EDC_R8, ...swapDevices(EDC_R8, "R23", "Verkada CY63-E Dual-Sensor – Exterior Corner", { CAM: "CY63-E" }), sceneSwap: EDC_R8.sceneSwap! };
export const EDC_N38 = onCjbox("N38", "Verkada CD63-E Outdoor Dome – Junction Box, Soffit", "CD63-E", "Surface Soffit Mounted - Exterior");

/**
 * N40: i-PRO's indoor compact dome WV-S32402-F2L on its WV-QJB502A-W base bracket, under an office or hallway ceiling
 * (Del Campo Foods, blind test 03: EDC's calculator sells "4MP INDOOR VANDAL DOME" with one QJB502A-W each, and the
 * scope puts the three in drop ceilings). N21's drawing with the bracket keyed 2. Indoors, so no surge protector.
 */
export const EDC_N40 = onCjbox("N40", "i-PRO S32402 Indoor Compact Dome – Base Bracket, Surface Ceiling", "WV-S32402-F2L", undefined, "WV-QJB502A-W");

/**
 * N41 (KAL-695): i-PRO's WV-S25500-V3LN dome hung inside, under a ceiling or a wood truss, on its WV-QJB501-W base
 * bracket. Del Campo Foods (blind test 03): EDC's Scope puts CAM-01 to CAM-08 "inside warehouse" (the layout notes
 * "On Wood Truss"), runs them in EMT, and the calculator buys WV-QJB501-W base brackets and no surge protector. The
 * base bracket is i-PRO's for a dome whose cable comes in by conduit (WV-QJB501 operating instructions, C0501). N40's
 * drawing with that bracket keyed 2. Indoors, so no surge protector. A camera whose Location reads indoors takes it
 * in place of N9's outdoor wall mount (camera-indoor-twin.ts).
 */
export const EDC_N41 = onCjbox("N41", "i-PRO S25500 Dome – Base Bracket, Surface Ceiling", "WV-S25500-V3LN", undefined, "WV-QJB501-W");

/**
 * N42 (KAL-738): i-PRO's WV-S25500-V3LN dome on an outside wall the way i-PRO and EDC hang it: the WV-QJB500-W adapter
 * box on the wall (it takes a 3/4 in conduit and carries a wall mount bracket: WV-QJB500 operating instructions,
 * avs1222-0, control nos. C0501 and C0502), the WV-QWL500-W wall mount bracket on it (WV-QWL500-W operating
 * instructions, Fs0320-1042: for the outdoor dome WV-S25xx series) and the camera on the bracket. Del Campo Foods
 * (blind test 03): EDC's i-PRO calculator (2025-06-23) buys seven WV-QWL500-W and seven WV-QJB500-W for its wall
 * cameras, and no surge protector; Plot's N9 bought a Ditek DTK-MRJPOES and no bracket. N26's drawing, P3's outside wall,
 * with these two mounts, its home run to the switch (no Ditek in the IT room).
 */
export const EDC_N42 = toSwitch(onP3Wall(swapDevices(RC_P3, "N42", "i-PRO S25500 Outdoor Dome – Wall Mount Bracket, Adapter Box", { CAM: "WV-S25500-V3LN", MK1: "WV-QWL500-W", MK2: "WV-QJB500-W" }), ["MK2", "MK1", "CAM"], [
  { items: [57, 58], by: [0.257, -0.533] },
  // Bubble 2 over the bracket's arm, bubble 3 over the adapter box on the wall face.
  { items: [81, 82], by: [0.512, -0.49] },
  { items: [83, 84], by: [0.407, -0.27] },
]));

/**
 * R24: CY53-E flat to an exterior wall on its own mounting plate, with no mount box (Manasquan DPW, hub job 77 gap 1:
 * EDC's SOW says "included hardware, no junction box" for the camera). Verkada's CY53-E install guide: the mounting
 * plate is the drilling template, four 25 mm wall screws and anchors come in the box, and the Ethernet cable passes
 * through the plate's opening from the wall behind it. Drawn as R7 with the YJBOX taken out: the camera's end view
 * (W 5.63, H 4.53 in, datasheet p.3) on P3's wall face. P3's junction box is the telecom outlet's box at an accessible
 * spot (its note 2), not a camera mount, so it stays: the key reads 1 camera, 2 junction box.
 */
const I = P3_ITEMS;
const R24_BASE = withArt(swapDevices(RC_P3, "R24", "Verkada Dual-Sensor – Flat to Exterior Wall", { CAM: "CY53-E" }), "CAM", "vkCY53Ewall");
export const EDC_R24 = onP3Wall({ ...R24_BASE, parts: R24_BASE.parts.filter((p) => p.id !== "MK1" && p.id !== "MK2") }, ["CAM"], [
  { items: [...I.bubbleCam], by: [0.47, -0.52] },
  { items: [...I.notes], by: [0, -2 * KEY_STEP] },
], onWallFace(4.53, 5.63, 1.27), {
  sceneDrop: [54, 55, 59, ...I.keyMk1, ...I.bubbleMk1, ...I.keyMk2, ...I.bubbleMk2, ...I.keyJb, ...I.bubbleJb],
  sceneCopy: [
    { items: [...I.keyJb], by: [0, -2 * KEY_STEP], text: { 90: "2" }, bind: { 89: "key:JB" } },
    { items: [...I.bubbleJb], by: [0, 0], text: { 87: "2" } },
  ],
  notes: note(RC_P3, "Mount the camera flat to the wall on its own mounting plate, with no mount box. Bring the cable through the wall behind the plate's opening."),
});

export const EDC_MOUNT_CAMERAS: TypicalSpec[] = [EDC_N16, EDC_N18, EDC_R7, EDC_R8, EDC_R9, EDC_R13, EDC_R14, EDC_N21, EDC_N22, EDC_N25, EDC_R18, EDC_R22, EDC_R23, EDC_N38, EDC_R24].map(toSwitch);
