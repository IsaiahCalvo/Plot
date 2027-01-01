import type { TypicalSpec } from "../types.ts";
import { CAMERA_N1 } from "./camera-n1.ts";
import { RC_N2, RC_N3, RC_O1, RC_P1, RC_P3, RC_P4, RC_Q2, RC_R1 } from "./camera-rock-center.ts";
import { COL_N2, COL_N3, COL_O2 } from "./camera-columbia.ts";
import { GX_N17 } from "./camera-galaxy.ts";
import { swapDevices } from "./camera-swap.ts";
import { EDC_POLE_PTZ_LPR } from "./camera-pole-ptz-lpr.ts";
import { KEY_STEP, onP3Wall, P3_CORNER } from "./camera-p3-wall.ts";
import { p3SurgeColumn, withSurgeInBox } from "./camera-surge-box.ts";
import { EDC_MOUNT_CAMERAS, EDC_N19, EDC_N40, EDC_N41, EDC_N42 } from "./camera-mounts.ts";

/**
 * EDC's camera typical library: the lines EDC sells (Verkada, i-PRO, Hanwha)
 * on Schneider's own construction. Each one is the closest Schneider detail
 * (its lifted scene, presets/camera-rock-center.ts and camera-columbia.ts)
 * with only the devices swapped: the camera, and a mount where the maker sells
 * its own, take the new product's crisp art in Schneider's device box, its key
 * words and its terminals. Walls, ceilings, conduit, boxes, callouts, notes and
 * the wiring column stay Schneider's. Family letters follow Schneider's camera
 * families: N domes, O elevator and split, P fisheye and panoramic, Q bullets,
 * R multi-sensor and dual-lens; S pan-tilt-zoom. Pole runs and license-plate
 * cameras: presets/camera-pole-ptz-lpr.ts. Wall, corner and junction box
 * mounts EDC buys for its outdoor Verkada cameras: presets/camera-mounts.ts.
 */

export { swapDevices };

/**
 * Columbia O2 with its devices swapped, drawn as one joined stack (as S1):
 * the pole mount ends at the pole's face, the arm fixes to it, and the cap
 * (where there is one) and the camera hang from the arm's thread, all at the
 * maker's sizes. O2's arm underside (135, 139) and pendant canopy (427 to
 * 445) go with the Axis parts they drew; O2's surge protector bubble "2"
 * (50, 51) named his pendant kit, so it goes, as on S1. `move`: bubbles
 * that follow their new parts.
 */
const O2_DROP = [135, 139, 427, 430, 431, 432, 442, 443, 444, 445, 50, 51];

function onO2Pole(spec: TypicalSpec, parts: string[], move: NonNullable<TypicalSpec["sceneMove"]>, more: Partial<TypicalSpec> = {}): TypicalSpec {
  return { ...spec, sceneStack: { parts, box: [1.82, 1.4722, 0.2644, 0.5278] }, sceneDrop: O2_DROP, sceneMove: move, ...more };
}

// N: domes.
export const EDC_N1 = swapDevices(CAMERA_N1, "N1", "Verkada CD43 Fixed Dome – Recessed or Surface Ceiling", { CAM: "CD43", MK: "ACC-MNT-REC-2" });
export const EDC_N2 = swapDevices(RC_N3, "N2", "Verkada CD43 Fixed Dome – Pendant", { CAM: "CD43" });
export const EDC_N3 = swapDevices(RC_N2, "N3", "Verkada CD43 Fixed Dome – Wall", { CAM: "CD43" });
export const EDC_N4 = onP3Wall(swapDevices(RC_P3, "N4", "Verkada Outdoor Dome – Wall Arm", { CAM: "CD63-E", MK1: "ACC-MNT-PEND-1", MK2: "ACC-MNT-ARM-1" }), ["MK2", "MK1", "CAM"], [
  { items: [57, 58], by: [0.257, -0.45] },
  { items: [81, 82], by: [0.257, -0.233] },
  { items: [83, 84], by: [0.127, -0.09] },
]);
/**
 * N5: Verkada's dome on an outside corner takes three mounts: the corner
 * mount, the arm on its face plate, and the pendant cap on the arm (ARM-1
 * lists CORNER-1 and PEND-1 as its mounts, accessories catalog p.6; CORNER-1
 * p.14; PEND-1 p.16). P3 keys two, so the corner mount takes a fifth key line
 * and bubble, copied from P3's own, and the notes move down one line.
 */
export const EDC_N5 = onP3Wall(
  swapDevices(P3_CORNER, "N5", "Verkada Outdoor Dome – Corner", { CAM: "CD63-E", MK1: "ACC-MNT-PEND-1", MK2: "ACC-MNT-ARM-1", MK3: "ACC-MNT-CORNER-1" }),
  ["MK3", "MK2", "MK1", "CAM"],
  [
    { items: [91, 92, 93, 94], by: [0, KEY_STEP] },
    { items: [57, 58], by: [-0.4845, -0.315] },
    { items: [81, 82], by: [-0.4845, -0.132] },
    { items: [83, 84], by: [-0.606, -0.05] },
  ],
  [1.1785, 0.972, 0.634, 0.6015],
  { sceneCopy: [{ items: [88, 89, 90], by: [0, KEY_STEP], text: { 90: "5" }, bind: { 89: "key:MK3" } }, { items: [83, 84], by: [0, 0], text: { 84: "5" } }] },
);
export const EDC_N6 = onO2Pole(swapDevices(COL_O2, "N6", "Verkada Outdoor Dome – Pole", { CAM: "CD63-E", MK1: "ACC-MNT-PEND-1", MK2: "ACC-MNT-ARM-1", MK3: "ACC-MNT-POLE-1" }), ["MK3", "MK2", "MK1", "CAM"], [
  { items: [241, 242], by: [0.176, 0.026] },
  { items: [448, 449], by: [0.165, 0.118] },
  { items: [245, 246], by: [-0.1, 0.15] },
]);
export const EDC_N7 = swapDevices(COL_N2, "N7", "Verkada Mini Dome – Surface Ceiling", { CAM: "CM42" });
export const EDC_N8 = swapDevices(RC_P1, "N8", "i-PRO Indoor Dome – Recessed Ceiling", { CAM: "WV-S22500-V3L", MK1: "WV-QEM500-W" });
export const EDC_N9 = swapDevices(RC_Q2, "N9", "i-PRO Outdoor Dome – Wall", { CAM: "WV-S25500-V3LN" });
export const EDC_N10 = swapDevices(COL_N3, "N10", "i-PRO Compact Dome – Exterior Wall", { CAM: "WV-S35402-F2L" });
export const EDC_N11 = swapDevices(RC_R1, "N11", "Hanwha Indoor Dome – Surface Ceiling", { CAM: "XND-C6083RV" });
// i-PRO's U line (OneKey Omega, hub job 85): the compact dome on the ceiling, as N7; the outdoor dome on a wall, as N10;
// the two-sensor dome on the ceiling, as R4; the S1536LA bullet for plates on a wall, as Q2.
export const EDC_N31 = swapDevices(COL_N2, "N31", "i-PRO WV-U31401 Dome – Surface Ceiling", { CAM: "WV-U31401-F2L" });
export const EDC_N32 = swapDevices(COL_N3, "N32", "i-PRO WV-U2540LA Outdoor Dome – Exterior Wall", { CAM: "WV-U2540LA" });
export const EDC_R19 = swapDevices(RC_R1, "R19", "i-PRO WV-U85402-V2L Two-Sensor – Surface Ceiling", { CAM: "WV-U85402-V2L" });
export const EDC_Q8 = swapDevices(RC_Q2, "Q8", "i-PRO WV-S1536LA License Plate Bullet – Exterior Wall", { CAM: "WV-S1536LA" });
// OneKey Highland (hub job 133 gap 1): the 4K indoor dome and the 10x LPR bullet.
export const EDC_N35 = swapDevices(COL_N2, "N35", "i-PRO WV-U22750 4K Dome – Surface Ceiling", { CAM: "WV-U22750-F3L" });
export const EDC_Q13 = swapDevices(RC_Q2, "Q13", "i-PRO WV-X15302-Z1L License Plate Bullet – Exterior Wall", { CAM: "WV-X15302-Z1L" });

// Drinq Linq (blind test 2, job 04 gap 3): the U line EDC's i-PRO calculator buys. The calculator buys no mount for the
// domes or the bullet, as N31, N32 and Q2 draw theirs.
export const EDC_N43 = swapDevices(COL_N2, "N43", "i-PRO WV-U2140LA Indoor Dome – Surface Ceiling", { CAM: "WV-U2140LA" });
export const EDC_N44 = swapDevices(COL_N3, "N44", "i-PRO WV-U25501-F3L Dome – Exterior Wall", { CAM: "WV-U25501-F3L" });
export const EDC_Q15 = swapDevices(RC_Q2, "Q15", "i-PRO WV-U15501-V3L Outdoor Bullet – Exterior Wall", { CAM: "WV-U15501-V3L" });

// R27: the U85402-V2L hung from the ceiling on a drop pipe (blind test 2, job 04 gap 4), in Schneider's pendant section
// with its own mount parts (Galaxy N17: ceiling mount, extension pipe, pendant kit). EDC's i-PRO calculator buys the
// WV-QCL101-W pendant bracket, the WV-QSR507F1-W shroud and a drop pipe a camera (Drinq Linq, Parts Calculator rows 12,
// 13, 44); i-PRO lists both brackets for the camera (WV-U85402-V2L data sheet), and the QCL101-W takes a 1-1/2" NPT pipe
// up to 1.5 m, indoors only (i-PRO, "Installation method for WV-QCL100-W / WV-QCL101-W"). The pipe has no maker part.
const R27_PIPE = "Drop Pipe, 1-1/2\" NPT, cut to length on site, 1.5 m (59\") max";
const R27_BASE = swapDevices(GX_N17, "R27", "i-PRO WV-U85402-V2L Two-Sensor – Pendant, Interior", { CAM: "WV-U85402-V2L", MK1: "WV-QCL101-W", MK3: "WV-QSR507F1-W" }, { MK2: R27_PIPE });
// gx-n17's items 90 and 91 set Galaxy's pipe to a 12'-4" light fixture; R27 says the QCL101-W's limit instead.
// Galaxy's cable words are Galaxy's (CAT6A by others, 310-Fyy-Czz, the common pathway): R27 takes the EDC library's
// camera cable, as R1 on rc-n3 does (A1 CAT6, C-yy-zz, CAT6 patch cord, junction box and telecom outlet). gx-n17's
// items 26 and 27 ("CAT6A Cables (By Others)") become the A1 code, 32 the junction box and 72 the patch cord.
const R27_CABLE: Record<string, Partial<TypicalSpec["cables"][number]>> = { A1: { code: "A1", label: "C-yy-zz" }, C1: { tickText: "CAT6 Patch Cord" } };
const R27_LABEL: Record<string, string> = { CP: "Junction Box", S1: "Telecom Outlet" };
export const EDC_R27: TypicalSpec = {
  ...R27_BASE,
  context: R27_BASE.context.kind === "ceiling" ? { ...R27_BASE.context, homeCallout: ["CAT6 Patch Cord", "To Common Pathway", "thru J-hooks or 3/4\" conduit"], views: R27_BASE.context.views?.map((view) => ({ ...view, conduit: ["1.5\" Threaded Pipe", "Cut to length on site,", "1.5 m (59\") max, indoors only"] })) } : R27_BASE.context,
  cables: R27_BASE.cables.map((cable) => ({ ...cable, ...R27_CABLE[cable.id] }) as TypicalSpec["cables"][number]),
  parts: R27_BASE.parts.map((part) => (part.id === "MK2" ? { ...part, productId: "", label: "Drop Pipe" } : R27_LABEL[part.id] ? { ...part, label: R27_LABEL[part.id]! } : part)),
  sceneDrop: [...(R27_BASE.sceneDrop ?? []), 26, 27, 32, 72, 90, 91],
  sceneCopy: [...(R27_BASE.sceneCopy ?? []), { items: [26, 32, 72, 90, 91], by: [0, 0], text: { 26: "A1", 32: "Junction Box", 72: "CAT6 Patch Cord", 90: "Cut to length on site,", 91: "1.5 m (59\") max, indoors only" } }],
};

// R29: the WV-S8544L multi-sensor hung from the slab on a drop pipe, over a covered parking deck's aisles (fixes 110,
// blind test 6 job 01). The engineer's garage design hangs its WV-S8544LGs from the concrete deck between the beams:
// "CUT PIPE TO DESIRED LENGTH", "CAMERA HEIGHT TO BE VERIFIED IN FIELD", the lens "NOT LOWER THAN THE CONCRETE BEAMS, BUT
// AS LOW AS POSSIBLE" (MTA Battery Parking Garage, detail C-1, p14). i-PRO lists the WV-QCL101-W pendant mount bracket
// and the WV-QSR503F1-W mount bracket (1-1/2 in. ANSI female thread) for the camera (WV-S8544L page, read 2026-12-01),
// the same pendant R27 draws, with the QCL101-W's 1-1/2 in. NPT pipe up to 1.5 m. No pole, so no pole climb.
const R29_SPEC = swapDevices(EDC_R27, "R29", "i-PRO Multi-Sensor – Pendant", { CAM: "WV-S8544L", MK1: "WV-QCL101-W", MK3: "WV-QSR503F1-W" });
const R29_PIPE_WORDS = ["1.5\" Threaded Pipe", "Cut to length on site,", "1.5 m (59\") max"];
// Under a deck, not an inside ceiling: a deck has no finished ceiling, so that line goes unnamed.
const R29_CAPTION = "Pendant Mounted - Under Deck";
export const EDC_R29: TypicalSpec = {
  ...R29_SPEC,
  context: R29_SPEC.context.kind === "ceiling" ? { ...R29_SPEC.context, caption: R29_CAPTION, views: R29_SPEC.context.views?.map((view) => ({ ...view, caption: R29_CAPTION, conduit: R29_PIPE_WORDS })) } : R29_SPEC.context,
  sceneWords: { "Pendant Mounted - Interior": R29_CAPTION, "Ceiling Slab": "Concrete Deck Above", "Finished Ceiling": "" },
  sceneCopy: (R29_SPEC.sceneCopy ?? []).map((copy) => (copy.text?.[91] ? { ...copy, text: { ...copy.text, 91: "1.5 m (59\") max" } } : copy)),
};

/** Another camera in a library Typical's place: its mounts and scene stay as the base draws them. */
const recam = (base: TypicalSpec, code: string, title: string, model: string): TypicalSpec => ({ ...swapDevices(base, code, title, { CAM: model }), ...(base.sceneSwap ? { sceneSwap: base.sceneSwap } : {}) });

/**
 * N33: a camera the owner furnishes, model unknown, on the ceiling: EDC pulls and terminates its cable (Schweid & Sons, hub
 * job 101 gap 1: Block C drew a CD43 and its mount). The camera is by others, so the Bill of Materials buys none of it.
 */
const ofe = swapDevices(COL_N2, "N33", "Owner-Furnished Camera – Ceiling", { CAM: "OFE" }, { CAM: "Camera, Owner Furnished, Model by Owner" });
export const EDC_N33: TypicalSpec = { ...ofe, parts: ofe.parts.map((part) => (part.id === "CAM" ? { ...part, byOthers: true } : part)) };

// O: elevator and split cameras.
export const EDC_O1 = swapDevices(RC_O1, "O1", "Verkada Split Camera – Elevator Cab", { CAM: "CM42-S" }, { S2: "Verkada, Split Camera Main Unit, CM42-S" });

// P: fisheye and panoramic.
export const EDC_P1 = swapDevices(RC_R1, "P1", "Verkada Fisheye – Surface Ceiling", { CAM: "CF83-E" });
export const EDC_P2 = swapDevices(RC_P4, "P2", "i-PRO 360 Fisheye – Recessed Ceiling, Exterior", { CAM: "WV-S4556L", MK1: "WV-QEM500-W" });

// Q: bullets.
export const EDC_Q1 = swapDevices(RC_Q2, "Q1", "Verkada Bullet – Exterior Wall", { CAM: "CB53-E" });
export const EDC_Q2 = swapDevices(RC_Q2, "Q2", "i-PRO Outdoor Bullet – Exterior Wall", { CAM: "WV-S15500-V3LN" });

// R: multi-sensor and dual-lens.
export const EDC_R1 = swapDevices(RC_N3, "R1", "Verkada Multisensor – Pendant", { CAM: "CH53-E" });
// The CY53-E takes its own two-camera pendant cap on the arm (accessories catalog p.23); ACC-MNT-PEND-1 fits domes (p.16).
export const EDC_R2 = onP3Wall(swapDevices(RC_P3, "R2", "Verkada Dual-Sensor – Wall Arm", { CAM: "CY53-E", MK1: "ACC-MNT-YPEND-1", MK2: "ACC-MNT-ARM-1" }, { MK1: "Verkada, Pendant Cap, ACC-MNT-YPEND-1" }), ["MK2", "MK1", "CAM"], [
  { items: [57, 58], by: [0.257, -0.533] },
  { items: [81, 82], by: [0.257, -0.213] },
  { items: [83, 84], by: [0.127, -0.09] },
]);
// i-PRO's camera fixes to the bracket by its own attachment plate (WV-QWL500-W operating instructions, step 5), not a pendant kit;
// the camera's published size includes that plate, so bubble 2 names the camera's top.
export const EDC_R3 = onO2Pole(swapDevices(COL_O2, "R3", "i-PRO Multi-Sensor – Pole", { CAM: "WV-S8544L", MK2: "WV-QWL500-W", MK3: "WV-QPL500-W" }, { MK1: "i-PRO, Attachment Plate (included with Camera)" }), ["MK3", "MK2", "CAM"], [
  { items: [241, 242], by: [0.56, -0.36] },
  { items: [448, 449], by: [0.093, 0] },
  { items: [245, 246], by: [-0.053, 0.213] },
], { sceneSwap: ["CAM", "MK1", "MK2", "MK3"], sceneDrop: [...O2_DROP, 275] });
/**
 * The S85 multi-sensor on a wall and on an outside corner (Calvary Old Bridge, 2026-11-03): the
 * QWL501 wall bracket, the camera's 4-screw shroud bracket on its end, and on a corner the QCN500
 * under both (QCN500 operating instructions, method A). Laid out as R2 and N5, the Verkada wall
 * arm and corner, with i-PRO's parts in their places.
 */
export const EDC_R10 = onP3Wall(swapDevices(RC_P3, "R10", "i-PRO Multi-Sensor – Wall", { CAM: "WV-S8543", MK1: "WV-QSR503-W", MK2: "WV-QWL501-W" }), ["MK2", "MK1", "CAM"], [
  { items: [57, 58], by: [0.257, -0.533] },
  { items: [81, 82], by: [0.257, -0.213] },
  { items: [83, 84], by: [0.127, -0.09] },
]);
export const EDC_R11 = onP3Wall(
  swapDevices(P3_CORNER, "R11", "i-PRO Multi-Sensor – Corner", { CAM: "WV-S8543", MK1: "WV-QSR503-W", MK2: "WV-QWL501-W", MK3: "WV-QCN500-W" }),
  ["MK3", "MK2", "MK1", "CAM"],
  [
    { items: [91, 92, 93, 94], by: [0, KEY_STEP] },
    { items: [57, 58], by: [-0.4845, -0.315] },
    { items: [81, 82], by: [-0.4845, -0.132] },
    { items: [83, 84], by: [-0.606, -0.05] },
  ],
  // The QCN500 is narrow (3 x 7 in): its box keeps N5's height and right edge on the wall, so it sits on the corner.
  [1.5547, 0.972, 0.258, 0.6015],
  { sceneCopy: [{ items: [88, 89, 90], by: [0, KEY_STEP], text: { 90: "5" }, bind: { 89: "key:MK3" } }, { items: [83, 84], by: [0.3, -0.05], text: { 84: "5" } }] },
);
/**
 * N62: the S25500 outdoor dome on an outside corner (KAL-612 set 10 job 01: the engineer's TY-501 detail 6 and TY-600
 * schedule hang five exterior cameras on "exterior corner mounting plates" at +10 ft; Plot had a corner Typical only for
 * Verkada and the i-PRO multi-sensors). i-PRO's parts: the WV-QWL500-W wall bracket takes the WV-S25xx outdoor domes on
 * their own attachment plate (WV-QWL500-W operating instructions PGQX2359YAC6, "Outdoor dome: WV-S25xx series"), and the
 * WV-QCN500-W corner bracket takes the QWL500 with the camera on it (WV-QCN500 operating instructions PGQX2393WAC1,
 * method B). Laid out as R11; the attachment plate comes with the camera, so its row buys nothing. Its surge protector,
 * key 6, sits in the junction box by the camera, as N9's does (camera-surge-box.ts, KAL-612 fix 168).
 */
const N62_SPEC = swapDevices(P3_CORNER, "N62", "i-PRO Outdoor Dome – Corner", { CAM: "WV-S25500-V3LN", MK2: "WV-QWL500-W", MK3: "WV-QCN500-W" }, { MK1: "i-PRO, Attachment Plate (included with Camera)" });
const N62_SURGE = p3SurgeColumn(3, "6");
const N62_WALL = onP3Wall(
  withSurgeInBox({ ...N62_SPEC, parts: N62_SPEC.parts.map((part) => (part.id === "MK1" ? { ...part, productId: "", label: "Attachment Plate" } : part)) }, "JB", 3),
  ["MK3", "MK2", "MK1", "CAM"],
  [
    { items: [91, 92, 93, 94], by: [0, 2 * KEY_STEP] },
    { items: [57, 58], by: [-0.4845, -0.315] },
    { items: [81, 82], by: [-0.4845, -0.132] },
    { items: [83, 84], by: [-0.606, -0.05] },
    ...N62_SURGE.moves,
  ],
  [1.5547, 0.972, 0.258, 0.6015],
  { sceneCopy: [{ items: [88, 89, 90], by: [0, KEY_STEP], text: { 90: "5" }, bind: { 89: "key:MK3" } }, { items: [83, 84], by: [0.3, -0.05], text: { 84: "5" } }, { items: [88, 89, 90], by: [0, 2 * KEY_STEP], text: { 90: "6" }, bind: { 89: "key:SP" } }, ...N62_SURGE.sceneCopy] },
);
export const EDC_N62: TypicalSpec = { ...N62_WALL, scenePaths: { ...N62_WALL.scenePaths, ...N62_SURGE.scenePaths } };
/**
 * Wildwood (hub job 71): EDC's calculator buys the S8544L on a corner as the QSR503 shroud bracket on a PWM40W wall
 * mount over a PACA4W corner adapter, laid out as R11; and the S25500-F3L dome on the PWM485W kit, laid out as R10
 * (its shroud on the PWM40W arm; the kit is bought as one row, so the arm reads as part of it).
 */
/** The PWM485W kit's own arm draws and keys, but the kit's row buys it: no part number of its own. */
function armInKit(spec: TypicalSpec): TypicalSpec {
  return { ...spec, parts: spec.parts.map((part) => (part.id === "MK2" ? { ...part, productId: "" } : part)) };
}
export const EDC_R16 = onP3Wall(
  swapDevices(P3_CORNER, "R16", "i-PRO 4-Sensor Multi-Sensor – Corner", { CAM: "WV-S8544L", MK1: "WV-QSR503-W", MK2: "PWM40W", MK3: "PACA4W" }),
  ["MK3", "MK2", "MK1", "CAM"],
  [
    { items: [91, 92, 93, 94], by: [0, KEY_STEP] },
    { items: [57, 58], by: [-0.4845, -0.315] },
    { items: [81, 82], by: [-0.4845, -0.132] },
    { items: [83, 84], by: [-0.606, -0.05] },
  ],
  [1.5547, 0.972, 0.258, 0.6015],
  { sceneCopy: [{ items: [88, 89, 90], by: [0, KEY_STEP], text: { 90: "5" }, bind: { 89: "key:MK3" } }, { items: [83, 84], by: [0.3, -0.05], text: { 84: "5" } }] },
);
export const EDC_N26 = onP3Wall(armInKit(swapDevices(RC_P3, "N26", "i-PRO Outdoor Dome – Wall Arm", { CAM: "WV-S25500-F3L", MK1: "PWM485W", MK2: "PWM40W" }, { MK2: "i-PRO, Wall Mount Bracket (included with PWM485W)" })), ["MK2", "MK1", "CAM"], [
  { items: [57, 58], by: [0.257, -0.533] },
  { items: [81, 82], by: [0.257, -0.213] },
  { items: [83, 84], by: [0.127, -0.09] },
]);
// The F3L dome sits on the ceiling on its own base, as Hanwha's N11 (no mount bought; Calvary's calculator).
export const EDC_P3 = swapDevices(RC_R1, "P3", "i-PRO 12MP Fisheye – Surface Ceiling", { CAM: "WV-S4176A" });
const P4_INSIDE = swapDevices(RC_R1, "P4", "i-PRO 12MP Outdoor Fisheye – Surface Ceiling", { CAM: "WV-S4576L" });
/**
 * KAL-738, Del Campo Foods (blind test 03, gap 8): the outdoor fisheye printed Schneider's R1, "Surface Ceiling Mounted -
 * Interior" over a finished ceiling, for a camera at the loading dock canopy. An outdoor fisheye hangs under an outside
 * soffit (a canopy or an overhang): the same section, in N19's words, "Surface Soffit Mounted - Exterior", the lower face
 * an exterior soffit, not a finished ceiling. A camera whose Location reads indoors takes P11 or P12, the inside drawing
 * (camera-indoor-twin.ts). What it buys does not change: R1 buys the camera alone.
 */
const SOFFIT_CAPTION = "Surface Soffit Mounted - Exterior";
function underSoffit(spec: TypicalSpec): TypicalSpec {
  const view = { mount: "surface" as const, caption: SOFFIT_CAPTION, exterior: true, finishedCeiling: false, surfaceLabel: "Exterior Soffit" };
  return {
    ...spec,
    context: { ...spec.context, caption: SOFFIT_CAPTION, views: [view] } as TypicalSpec["context"],
    // R1's scene items: 4 "Finished Ceiling", 43 the view's caption; written again in place with the outside words.
    sceneDrop: [...(spec.sceneDrop ?? []), 4, 43],
    sceneCopy: [...(spec.sceneCopy ?? []), { items: [4, 43], by: [0, 0], text: { 4: "Exterior Soffit", 43: SOFFIT_CAPTION } }],
  };
}
export const EDC_P4 = underSoffit(P4_INSIDE);
export const EDC_P12 = recam(P4_INSIDE, "P12", "i-PRO S4576L 12MP Fisheye – Surface Ceiling, Interior", "WV-S4576L");
export const EDC_N17 = swapDevices(RC_R1, "N17", "i-PRO Indoor Dome – Surface Ceiling", { CAM: "WV-S22500-F3L" });
/** Hanwha cameras EDC buys (Luxfer job 47, Lake Parsippany FD job 80), each on the surface ceiling mount; a wall or pole job swaps the mount. */
export const EDC_N27 = swapDevices(RC_R1, "N27", "Hanwha QNV-C8011R Mini Dome – Surface Ceiling", { CAM: "QNV-C8011R" });
export const EDC_N28 = swapDevices(RC_R1, "N28", "Hanwha QNV-C9011R Mini Dome – Surface Ceiling", { CAM: "QNV-C9011R" });
export const EDC_N29 = swapDevices(RC_R1, "N29", "Hanwha QNV-6082R1 Dome – Surface Ceiling", { CAM: "QNV-6082R1" });
export const EDC_N30 = swapDevices(RC_R1, "N30", "Hanwha QNV-C8083R Dome – Surface Ceiling", { CAM: "QNV-C8083R" });
export const EDC_P6 = swapDevices(RC_R1, "P6", "Hanwha QNF-C9010 Fisheye – Surface Ceiling", { CAM: "QNF-C9010" });
export const EDC_R4 = swapDevices(RC_R1, "R4", "Hanwha Multi-Directional – Surface Ceiling", { CAM: "PNM-7000VD" });

// The rest of EDC's Verkada line, one Typical per camera Block (2026-10-03): each is its sibling's detail with the camera swapped.
export const EDC_N14 = swapDevices(CAMERA_N1, "N14", "Verkada CD53 Fixed Dome – Recessed or Surface Ceiling", { CAM: "CD53", MK: "ACC-MNT-REC-2" });
export const EDC_N15 = swapDevices(CAMERA_N1, "N15", "Verkada CD63 Fixed Dome – Recessed or Surface Ceiling", { CAM: "CD63", MK: "ACC-MNT-REC-2" });
export const EDC_Q4 = swapDevices(RC_Q2, "Q4", "Verkada CB63-E Bullet – Exterior Wall", { CAM: "CB63-E" });
export const EDC_R5 = swapDevices(RC_N3, "R5", "Verkada CH63-E Multisensor – Pendant", { CAM: "CH63-E" });
export const EDC_R6 = onP3Wall(swapDevices(RC_P3, "R6", "Verkada CY63-E Dual-Sensor – Wall Arm", { CAM: "CY63-E", MK1: "ACC-MNT-YPEND-1", MK2: "ACC-MNT-ARM-1" }, { MK1: "Verkada, Pendant Cap, ACC-MNT-YPEND-1" }), ["MK2", "MK1", "CAM"], [
  { items: [57, 58], by: [0.257, -0.533] },
  { items: [81, 82], by: [0.257, -0.213] },
  { items: [83, 84], by: [0.127, -0.09] },
]);

/**
 * Older and newer Verkada cameras the ClickUp rebuilds met with no Block (2026-11-03). The CB62-E is the
 * CB63-E's wall bullet (Camp Mason). The CH52-E hangs on the large arm by Verkada's dome pendant cap,
 * ACC-MNT-PEND-1, not the CH53-E's HPEND-1 (Verkada camera mount matrix and CH52-E page, read 2026-11-03),
 * on the wall as R9 hangs the CH53-E (Saint James built its five that way).
 */
/** N20: Kent Place's 21 CD52-E on ACC-MNT-ARM-1 with the pendant cap, as N4 hangs the CD63-E. */
export const EDC_N20 = onP3Wall(swapDevices(RC_P3, "N20", "Verkada CD52-E Outdoor Dome – Wall Arm", { CAM: "CD52-E", MK1: "ACC-MNT-PEND-1", MK2: "ACC-MNT-ARM-1" }), ["MK2", "MK1", "CAM"], [
  { items: [57, 58], by: [0.257, -0.45] },
  { items: [81, 82], by: [0.257, -0.233] },
  { items: [83, 84], by: [0.127, -0.09] },
]);
/** N23: Cape May's outdoor mini dome, on the ceiling as N7 hangs the CM42. */
export const EDC_N23 = swapDevices(COL_N2, "N23", "Verkada CM41-E Mini Dome – Surface Ceiling", { CAM: "CM41-E" });
export const EDC_Q5 = swapDevices(RC_Q2, "Q5", "Verkada CB62-E Bullet – Exterior Wall", { CAM: "CB62-E" });
/** Q6: the older 5MP CB52-E on the wall, as Q5 hangs the CB62-E (Montgomery DPW, hub job 53). */
// The CB62-TE telephoto bullet on the wall, as Q5 (Perth Amboy Marina, hub job 79).
export const EDC_Q7 = swapDevices(RC_Q2, "Q7", "Verkada CB62-TE Telephoto Bullet – Exterior Wall", { CAM: "CB62-TE" });
export const EDC_Q6 = swapDevices(RC_Q2, "Q6", "Verkada CB52-E Bullet – Exterior Wall", { CAM: "CB52-E" });
/**
 * Q18: the CB63-TE telephoto bullet on the wall, as Q7 hangs the CB62-TE. Verkada names the CB63-TE in the CB62-TE's
 * place (end-of-sale notice "CB62", final orders August 5, 2026), and EDC's Kuhl Corporation design puts one on the
 * Main Building, aimed down the drive for plates (blind test 4 job 03, design PDF C-1-01).
 */
export const EDC_Q18 = swapDevices(RC_Q2, "Q18", "Verkada CB63-TE Telephoto Bullet – Exterior Wall", { CAM: "CB63-TE" });
export const EDC_R12 = onP3Wall(swapDevices(RC_P3, "R12", "Verkada CH52-E Multisensor – Exterior Large Arm", { CAM: "CH52-E", MK1: "ACC-MNT-PEND-1", MK2: "ACC-MNT-XLARM-1" }), ["MK2", "MK1", "CAM"], [
  { items: [83, 84], by: [0.044, -0.162] },
  { items: [81, 82], by: [0.1575, -0.2] },
  { items: [57, 58], by: [0.1575, -0.33] },
], [0.85, 0.9807, 0.9625, 0.5837], { notes: { heading: RC_P3.notes!.heading, paragraphs: [...RC_P3.notes!.paragraphs, "3. With IR on, the camera needs an 802.3bt (PoE++) port: 27.7 W, 38.7 W in extended temperature."] } });

/**
 * The same two on the pendant cap Verkada sold before ACC-MNT-PEND-1 (Kent Place, Nov 10 content check): EDC's order
 * buys 26 ACC-MNT-8, one for each of its 21 CD52-E arms and 5 CH52-E large arms. Verkada's ACC-MNT-8 sheet lists the
 * dome and fisheye series; the CH52-E on it is EDC's order, not Verkada's sheet.
 */
export const EDC_N24 = onP3Wall(swapDevices(RC_P3, "N24", "Verkada CD52-E Outdoor Dome – Wall Arm, ACC-MNT-8 Cap", { CAM: "CD52-E", MK1: "ACC-MNT-8", MK2: "ACC-MNT-ARM-1" }), ["MK2", "MK1", "CAM"], [
  { items: [57, 58], by: [0.257, -0.45] },
  { items: [81, 82], by: [0.257, -0.233] },
  { items: [83, 84], by: [0.127, -0.09] },
]);
export const EDC_R15 = onP3Wall(swapDevices(RC_P3, "R15", "Verkada CH52-E Multisensor – Exterior Large Arm, ACC-MNT-8 Cap", { CAM: "CH52-E", MK1: "ACC-MNT-8", MK2: "ACC-MNT-XLARM-1" }), ["MK2", "MK1", "CAM"], [
  { items: [83, 84], by: [0.044, -0.162] },
  { items: [81, 82], by: [0.1575, -0.2] },
  { items: [57, 58], by: [0.1575, -0.33] },
], [0.85, 0.9807, 0.9625, 0.5837], { notes: EDC_R12.notes });

/** The EDC library camera typicals. */
// The 2026 i-PRO 4K line (North Plainfield DPW, hub job 102): each in its older sibling's place, mounts and all.
export const EDC_N34 = recam(EDC_N9, "N34", "i-PRO S25700 4K Dome – Wall", "WV-S25700-V2LN");
export const EDC_Q11 = recam(EDC_Q2, "Q11", "i-PRO S15700 4K Bullet – Exterior Wall", "WV-S15700-V2LN");
export const EDC_Q12 = recam(EDC_Q2, "Q12", "i-PRO S15701 30x Bullet – Exterior Wall", "WV-S15701-Z3L");
export const EDC_R20 = recam(EDC_R10, "R20", "i-PRO S8574L Multi-Sensor – Wall", "WV-S8574L");
// KAL-606 gap 159-1: the 2MP domes and the AI fisheye in the bodies of N8, N9 and P2.
export const EDC_N36 = recam(EDC_N8, "N36", "i-PRO S2236LA 2MP Indoor Dome – Recessed Ceiling", "WV-S2236LA");
export const EDC_N37 = recam(EDC_N9, "N37", "i-PRO S2536LNA 2MP Outdoor Dome – Wall", "WV-S2536LNA");
// KAL-612 fixes 136 (blind test set 8 job 03): the WV-S2552L, the 5MP outdoor dome the Harrison spec names (28 00 00
// part 2 item 1), in N9's body. i-PRO WV-S2552L US data sheet R3 (2024-07-12): the S25500's Ø154 x 103 mm attachment
// plate, the same PWM485W wall mount, 2.9-9 mm, 103° to 33°, 802.3af Class 0, 12.5 W, IP66, IK10.
export const EDC_N45 = recam(EDC_N9, "N45", "i-PRO S2552L 5MP Outdoor Dome – Wall", "WV-S2552L");
export const EDC_P7 = recam(EDC_P2, "P7", "i-PRO S4556LA 360 Fisheye with AI – Recessed Ceiling, Exterior", "WV-S4556LA");
// KAL-670, Del Campo Foods (blind test 03): the S4576LA, the S4576L with the AI engine, in P4's place.
export const EDC_P10 = underSoffit(recam(P4_INSIDE, "P10", "i-PRO S4576LA 12MP Outdoor Fisheye with AI – Surface Soffit, Exterior", "WV-S4576LA"));
export const EDC_P11 = recam(P4_INSIDE, "P11", "i-PRO S4576LA 12MP Fisheye with AI – Surface Ceiling, Interior", "WV-S4576LA");
/**
 * P13, P14: the S4556L and S4556LA hung inside (blind test 2, job 04 bug 1: Drinq Linq's retail floor printed P2,
 * "Recessed Ceiling, Exterior"). The same WV-QEM500-W recessed bracket P2 buys, in Schneider's interior recessed
 * ceiling section (SE-011 P1), as P11 and P12 are P10 and P4 inside (camera-indoor-twin.ts).
 */
export const EDC_P13 = swapDevices(RC_P1, "P13", "i-PRO 360 Fisheye – Recessed Ceiling, Interior", { CAM: "WV-S4556L", MK1: "WV-QEM500-W" });
export const EDC_P14 = recam(EDC_P13, "P14", "i-PRO S4556LA 360 Fisheye with AI – Recessed Ceiling, Interior", "WV-S4556LA");
// KAL-606, Marine Park (hub job 166 gap 4): the CD63-E on the ARM-1 with the ACC-MNT-8 cap, as N24 hangs the CD52-E.
export const EDC_N39: TypicalSpec = { ...swapDevices(EDC_N24, "N39", "Verkada CD63-E Outdoor Dome – Wall Arm, ACC-MNT-8 Cap", { CAM: "CD63-E" }), sceneSwap: EDC_N24.sceneSwap! };

export const EDC_CAMERAS: TypicalSpec[] = [EDC_N1, EDC_N33, EDC_N34, EDC_Q11, EDC_Q12, EDC_R20, EDC_N36, EDC_N37, EDC_N45, EDC_P7, EDC_P10, EDC_P11, EDC_P12, EDC_N40, EDC_N41, EDC_N42, EDC_N39, EDC_N2, EDC_N3, EDC_N4, EDC_N5, EDC_N6, EDC_N7, EDC_N8, EDC_N9, EDC_N10, EDC_N11, EDC_N31, EDC_N32, EDC_R19, EDC_Q8, EDC_N35, EDC_Q13, EDC_N27, EDC_N28, EDC_N29, EDC_N30, EDC_P6, EDC_O1, EDC_P1, EDC_P2, EDC_Q1, EDC_Q2, EDC_R1, EDC_R2, EDC_R3, EDC_R4, ...EDC_POLE_PTZ_LPR, EDC_N14, EDC_N15, EDC_Q4, EDC_R5, EDC_R6, ...EDC_MOUNT_CAMERAS, EDC_R10, EDC_R11, EDC_N62, EDC_R16, EDC_N26, EDC_N17, EDC_P3, EDC_P4, EDC_Q5, EDC_Q7, EDC_R12, EDC_N19, EDC_N20, EDC_N23, EDC_N24, EDC_R15, EDC_P13, EDC_P14, EDC_N43, EDC_N44, EDC_Q15, EDC_R27, EDC_Q18];
