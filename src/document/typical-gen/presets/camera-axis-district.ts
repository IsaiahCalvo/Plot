import type { TypicalSpec } from "../types.ts";
import { RC_P3, RC_Q2, RC_R1 } from "./camera-rock-center.ts";
import { COL_N2 } from "./camera-columbia.ts";
import { swapDevices } from "./camera-swap.ts";
import { KEY_STEP, onP3Wall, P3_CORNER } from "./camera-p3-wall.ts";

/**
 * The Worcester school district's Axis cameras (KAL-612 fixes 173; blind test set 11 jobs 01 and 04), in the library
 * only, as the other Axis Typicals: `block find <job> M3086-V` gives the `block add` line that makes the Block.
 *
 * - NCC bid 8734-M7, Addendum 1 bill of materials (p.10-11): AXIS M3086-V x7, P3277-LV x6, P3287-LVE x1, P3748-PLVE x2,
 *   P4707-PLVE x2, Q1808-LE x2, Q4809-PVE x2, and the mounts TP3108-E x2 ("TP31018-E" in the bid), T91H61 x2, T91A64 x2,
 *   T91E61 x1, T94K01D x1. Its maps put the domes, mini domes and dual-lens cameras inside (p.12) and the rest outside
 *   (p.13): the mounts' counts are the P3748-PLVE pair on outside corners (pendant kit, wall mount, corner bracket each)
 *   and the P3287-LVE on a wall (T91E61 wall mount with its T94K01D pendant kit).
 * - DLMS bid 8589-M6 (p.3 location list, p.5 aerial): P3737-PLE on the outside corners, P3818-PVE with an IR illuminator
 *   at the play areas, garden and driveway.
 *
 * Mounts are the ones the bid buys or the camera's Axis datasheet and accessory pages name (read 2026-12-08): the
 * T91H61 lists the TP3108-E and T94N01D pendant kits and recommends the T91A64 corner bracket; the T91E61 lists the
 * T94K01D. The P3737-PLE's page lists the T94N01D pendant kit and the T91H61 wall mount; on a corner it takes the
 * T91A64 under them, the district's own corner kit. Every other camera's bracket comes in its box.
 */

// Inside, on the ceiling, on the bracket in the box: as N54 and N55 hang Axis's small domes.
export const AXIS_N56 = swapDevices(COL_N2, "N56", "Axis M3086-V Mini Dome – Surface Ceiling", { CAM: "M3086-V" });
export const AXIS_N57 = swapDevices(COL_N2, "N57", "Axis P3277-LV Dome – Surface Ceiling", { CAM: "P3277-LV" });

/** N58: the P3287-LVE on an outside wall, its T94K01D pendant kit on the T91E61 wall mount, laid out as N4 (P3's arm). */
export const AXIS_N58 = onP3Wall(swapDevices(RC_P3, "N58", "Axis P3287-LVE Outdoor Dome – Exterior Wall Arm", { CAM: "P3287-LVE", MK1: "T94K01D", MK2: "T91E61" }), ["MK2", "MK1", "CAM"], [
  { items: [57, 58], by: [0.257, -0.45] },
  { items: [81, 82], by: [0.257, -0.233] },
  { items: [83, 84], by: [0.127, -0.09] },
]);

// The two-lens P4707-PLVE on a ceiling, as R51 hangs the P4705-PLVE (the same housing).
export const AXIS_R54 = swapDevices(RC_R1, "R54", "Axis P4707-PLVE Two-Lens – Surface Ceiling", { CAM: "P4707-PLVE" });

/** A four-head camera on an outside corner: pendant kit on the wall mount on the corner bracket, laid out as N5. */
const axisCorner = (code: string, title: string, camera: string, pendant: string): TypicalSpec =>
  onP3Wall(
    // Axis's own names for the mounts (product pages, read 2026-12-08): "AXIS T91H61 Wall Mount" and "AXIS T91A64 Corner
    // Bracket", "for mounting ... on an external corner" (blind test set 11 job 04, round 3 nit).
    swapDevices(P3_CORNER, code, title, { CAM: camera, MK1: pendant, MK2: "T91H61", MK3: "T91A64" }, { MK2: "Axis, Wall Mount, T91H61", MK3: "Axis, Corner Bracket, T91A64" }),
    ["MK3", "MK2", "MK1", "CAM"],
    [
      { items: [91, 92, 93, 94], by: [0, KEY_STEP] },
      { items: [57, 58], by: [-0.4845, -0.315] },
      { items: [81, 82], by: [-0.4845, -0.132] },
      { items: [83, 84], by: [-0.606, -0.125] },
    ],
    // The T91H61 arm is 16 in long, twice Verkada's: the corner kit draws smaller so the arm and camera stay on the page.
    [1.38, 0.99, 0.43, 0.444],
    {
      sceneCopy: [{ items: [88, 89, 90], by: [0, KEY_STEP], text: { 90: "5" }, bind: { 89: "key:MK3" } }, { items: [83, 84], by: [0, 0], text: { 84: "5" } }],
      // It hangs on the corner bracket, so the caption names the corner, as Schneider's Galaxy N14 does for the
      // P3727-PLE on its corner kit ("Corner Mounted - Exterior"; camera-galaxy.ts). DLMS 8589-M6 p.3 lists these spots as
      // "Exterior Corner"; P3's words read "Wall Mounted - Exterior" (blind test set 11 job 04, nit).
      sceneWords: { "Wall Mounted \u2013 Exterior (Podium)": "Corner Mounted - Exterior" },
      // No soffit over a corner bracket: P3's overhang word (item 98, "Outdoor Panel", EDC's "Exterior Soffit") goes, as
      // Schneider's own corner detail, Galaxy N14, labels the wall alone. P3's own drops (54, 55, 59) stay.
      sceneDrop: [54, 55, 59, 98],
    },
  );
export const AXIS_R55 = axisCorner("R55", "Axis P3748-PLVE Four-Lens – Exterior Corner", "P3748-PLVE", "TP3108-E");
export const AXIS_R56 = axisCorner("R56", "Axis P3737-PLE Four-Lens – Exterior Corner", "P3737-PLE", "T94N01D");

// Outside, on a wall, on the bracket in the box, in Rock Center's Q2 with its surge protector, as Q20 hangs the P1445-LE.
export const AXIS_P22 = swapDevices(RC_Q2, "P22", "Axis Q4809-PVE Panoramic – Exterior Wall", { CAM: "Q4809-PVE" });
export const AXIS_P23 = swapDevices(RC_Q2, "P23", "Axis P3818-PVE Panoramic – Exterior Wall", { CAM: "P3818-PVE" });
export const AXIS_Q24 = swapDevices(RC_Q2, "Q24", "Axis Q1808-LE Bullet – Exterior Wall", { CAM: "Q1808-LE" });

/**
 * Q25: an IR illuminator beside an outside camera, on the same wall bracket and box as Q2's camera, on its own PoE run.
 * The design adds "PoE IR-LED Illuminators" to the exterior panoramic cameras and names no model (DLMS 8589-M6 p.3);
 * Axis's own is the T90D20 PoE IR-LED (datasheet T10116709: 802.3at Class 4, 20 W max, IP66, 100 x 135 x 66 mm,
 * 850 nm, its bracket on the unit). It is no camera: its part is kind "illuminator", so it draws no cone, buys no
 * licence and the riser and System Diagram list it apart.
 */
const q25 = swapDevices(RC_Q2, "Q25", "Axis T90D20 – Exterior Wall", { CAM: "T90D20" });
export const AXIS_Q25: TypicalSpec = {
  ...q25,
  title: "IR Illuminator Type Q25: Axis T90D20 – Exterior Wall",
  parts: q25.parts.map((part) => (part.id === "CAM" ? { ...part, kind: "illuminator", label: "IR Illuminator" } : part)),
};

/** The district's Axis Typicals, in code order. */
export const AXIS_DISTRICT_CAMERAS: readonly TypicalSpec[] = [AXIS_N56, AXIS_N57, AXIS_N58, AXIS_P22, AXIS_P23, AXIS_Q24, AXIS_Q25, AXIS_R54, AXIS_R55, AXIS_R56];
