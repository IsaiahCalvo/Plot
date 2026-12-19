import type { TypicalSpec } from "../types.ts";
import { RC_Q2, RC_R1 } from "./camera-rock-center.ts";
import { swapDevices } from "./camera-swap.ts";
import { EDC_R10, EDC_R2 } from "./camera-library.ts";

/**
 * Avigilon cameras in Plot's library (KAL-612 blind test 7, fixes 111): the models the St. Joseph Public Schools bid
 * names for its camera types CM1 to CM9 (spec, unit prices 6 to 8: CM1 4.0C-H6A-D1, CM2 6.0C-H6A-DO1-IR, CM3
 * 6.0C-H5DH-DO1-IR, CM4 10.0C-H5DH-DO1-IR, CM5 9.0C-H5A-3MH, CM6 15.0C-H5A-3MH, CM7 12C-H5A-4MH, CM8 20C-H5A-4MH, CM9
 * 8.0C-H5A-FE-DO1). The bid hangs interior cameras on the ceiling and exterior ones on the wall at 144 in. AFF (T401
 * camera legend). Each sits on the closest detail Plot already draws, with only the devices swapped, as the Axis and
 * Hanwha lines do (camera-axis.ts). Mounts are the ones each Avigilon datasheet names (read 2026-12-01).
 */

/** A wall detail whose scene moves stay its base's (recam in camera-library.ts), with its mounts swapped too. */
const onWall = (base: TypicalSpec, code: string, title: string, swaps: Record<string, string>): TypicalSpec => ({
  ...swapDevices(base, code, title, swaps),
  ...(base.sceneSwap ? { sceneSwap: base.sceneSwap } : {}),
});

// CM1: the H6A indoor dome on the ceiling, its own surface mount (H6A datasheet: "Surface: the camera itself").
export const AVIGILON_N60 = swapDevices(RC_R1, "N60", "Avigilon H6A Indoor Dome – Surface Ceiling", { CAM: "4.0C-H6A-D1" });
// CM2: the H6A outdoor IR dome on an exterior wall, with the Ditek surge protector indoors, as N9 hangs i-PRO's.
export const AVIGILON_N61 = swapDevices(RC_Q2, "N61", "Avigilon H6A Outdoor Dome – Exterior Wall", { CAM: "6.0C-H6A-DO1-IR" });
// CM3: the H5A dual head on the ceiling, by its direct surface mount (H5DH datasheet).
export const AVIGILON_R40 = swapDevices(RC_R1, "R40", "Avigilon H5A Dual Head – Surface Ceiling", { CAM: "6.0C-H5DH-DO1-IR" });
// CM4: the dual head on an exterior wall: its H5DH-MT-NPTA1 pendant adapter on the CM-MT-WALL1 arm, laid out as R2.
export const AVIGILON_R41 = onWall(EDC_R2, "R41", "Avigilon H5A Dual Head – Exterior Wall", { CAM: "10.0C-H5DH-DO1-IR", MK1: "H5DH-MT-NPTA1", MK2: "CM-MT-WALL1" });
// CM5 and CM7: the H5A multisensor on the ceiling. It ships as the camera only: its surface adapter and dome cover are rows of their own.
export const AVIGILON_R42 = swapDevices(RC_R1, "R42", "Avigilon H5A 3-Sensor – Surface Ceiling", { CAM: "9.0C-H5A-3MH" });
export const AVIGILON_R44 = swapDevices(RC_R1, "R44", "Avigilon H5A 4-Sensor – Surface Ceiling", { CAM: "12C-H5A-4MH" });
// CM6 and CM8: the multisensor on an exterior wall: its H5AMH-AD-PEND1 pendant adapter on the WLMT-1001 arm, laid out as R10.
export const AVIGILON_R43 = onWall(EDC_R10, "R43", "Avigilon H5A 3-Sensor – Exterior Wall", { CAM: "15.0C-H5A-3MH", MK1: "H5AMH-AD-PEND1", MK2: "WLMT-1001" });
export const AVIGILON_R45 = onWall(EDC_R10, "R45", "Avigilon H5A 4-Sensor – Exterior Wall", { CAM: "20C-H5A-4MH", MK1: "H5AMH-AD-PEND1", MK2: "WLMT-1001" });
// CM9: the H5A fisheye on the ceiling, its built-in mounting plate (H5A fisheye datasheet).
export const AVIGILON_P30 = swapDevices(RC_R1, "P30", "Avigilon H5A Fisheye – Surface Ceiling", { CAM: "8.0C-H5A-FE-DO1" });

/**
 * CM6 and CM8 indoors, on the ceiling (KAL-612 fixes 120; blind test set 7 job 04 round 2: the library hung the 15 MP
 * and 20 MP multisensors only on an exterior wall, so the commons, gym and pool ceilings copied R42 and R44 and swapped
 * the camera by hand). The H5A multisensor datasheet gives one housing and one set of mounts for the 9 to 20 MP models,
 * so these hang as R42 and R44 do; the lens figures (camera-lens.ts) draw each head's cone.
 */
export const AVIGILON_R46 = swapDevices(RC_R1, "R46", "Avigilon H5A 3-Sensor 15 MP – Surface Ceiling", { CAM: "15.0C-H5A-3MH" });
export const AVIGILON_R47 = swapDevices(RC_R1, "R47", "Avigilon H5A 4-Sensor 20 MP – Surface Ceiling", { CAM: "20C-H5A-4MH" });
/**
 * CM4, the 10 MP dual head, indoors on the ceiling (KAL-612 fixes 122; blind test set 7 job 04 round 3: the corridor hint
 * offered it with only R41, its exterior wall mount). The H5DH datasheet gives one housing and one direct surface mount for
 * the 6 MP and 10 MP models, so it hangs as R40 does.
 */
export const AVIGILON_R48 = swapDevices(RC_R1, "R48", "Avigilon H5A Dual Head 10 MP – Surface Ceiling", { CAM: "10.0C-H5DH-DO1-IR" });
/** The ceiling copies of models the library already holds on a wall: their own library ids, beside AVIGILON_CAMERAS. */
export const AVIGILON_CEILING_MULTISENSORS: readonly TypicalSpec[] = [AVIGILON_R46, AVIGILON_R47, AVIGILON_R48];

/** The Avigilon camera Typicals in Plot's library. */
export const AVIGILON_CAMERAS: readonly TypicalSpec[] = [AVIGILON_N60, AVIGILON_N61, AVIGILON_R40, AVIGILON_R41, AVIGILON_R42, AVIGILON_R43, AVIGILON_R44, AVIGILON_R45, AVIGILON_P30];

/**
 * Rows a Typical buys that its drawing does not show, keyed past the drawn parts (KAL-612 fixes 159, owner OK 2026-12-02):
 * the H5A multisensor is "Camera Only" and takes an adapter and a dome cover (H5A multisensor datasheet: H5AMH-AD-DOME1
 * outdoor surface adapter, H5AMH-DO-COVR1 clear dome cover; the pendant adapter takes the same cover). R46 and R47 are
 * the same camera on the same surface ceiling.
 */
const COVER = { description: "Dome Cover, Clear", maker: "Avigilon", partNumber: "H5AMH-DO-COVR1" };
const SURFACE = { description: "Outdoor Surface Adapter", maker: "Avigilon", partNumber: "H5AMH-AD-DOME1" };
export const AVIGILON_EXTRA_ROWS: Readonly<Record<string, readonly (typeof COVER)[]>> = {
  R42: [SURFACE, COVER],
  R44: [SURFACE, COVER],
  R43: [COVER],
  R45: [COVER],
  R46: [SURFACE, COVER],
  R47: [SURFACE, COVER],
};

/** A Typical's parts with its keyed extra rows (AVIGILON_EXTRA_ROWS) after the drawn ones. */
export function withAvigilonExtras<T extends { readonly key: number; readonly partNumber: string }>(code: string, parts: readonly T[]): (T | (typeof COVER & { key: number; byOthers: false }))[] {
  let rows: (T | (typeof COVER & { key: number; byOthers: false }))[] = [...parts];
  for (const add of AVIGILON_EXTRA_ROWS[code] ?? []) {
    if (!rows.some((row) => row.partNumber === add.partNumber)) rows = [...rows, { key: Math.max(0, ...rows.map((row) => row.key)) + 1, ...add, byOthers: false }];
  }
  return rows;
}
