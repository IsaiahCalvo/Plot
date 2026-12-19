import type { TypicalSpec } from "../types.ts";
import { CAMERA_N1 } from "./camera-n1.ts";
import { LIB_Q23 } from "./camera-550-library.ts";
import { swapDevices } from "./camera-swap.ts";

/**
 * Pelco cameras in Plot's library (KAL-612 fixes 130; blind test 8 job 04: the DEP Waterfowl bid buys Pelco Optera 270
 * cameras for its four building corners, one IMM12027-1EI in-ceiling and three IMM12027-1EP pendants, and names WMVE-SR
 * for the pendants and IMM-DF5 for the ceiling camera, spec 16852 2.03 and 2.04 A.5). Each sits on the closest detail Plot
 * already draws, with only the devices swapped, as the Axis and Avigilon lines do. Pelco's facts: spec sheet C4015
 * (rev. 8-07-18) and docs/reference/products/pelco.md.
 */

/**
 * R52: the 1EP pendant on a building corner. Pelco's sheet hangs an environmental pendant on WMVE-SR, its wall mount, and
 * puts IMM-CM, its outer corner mount, under WMVE-SR on a corner. The pendant's top is its own back box, IMMBB0-EP (the
 * sheet sells it alone as well), so 550 Madison's mounting cap (Q23's MK1) is keyed as that box, in the camera's box and
 * not bought again.
 */
export const PELCO_R52 = swapDevices(LIB_Q23, "R52", "Pelco Optera 270 Pendant – Exterior Corner", { CAM: "IMM12027-1EP", MK1: "IMMBB0-EP", MK2: "WMVE-SR", MK3: "IMM-CM" });

/**
 * R53: the 1EI in a ceiling or an outdoor soffit, on N1's recessed detail (a soffit Location prints Outdoor), with the IMM-DF5 kit the bid names for ceiling cameras.
 * Pelco's sheet says the DF5 kit seats the camera in an existing DF5 enclosure; that split is an owner's call in
 * docs/research/rule-evidence-audit.md.
 */
export const PELCO_R53 = swapDevices(CAMERA_N1, "R53", "Pelco Optera 270 In-Ceiling – Recessed Ceiling or Soffit", { CAM: "IMM12027-1EI", MK: "IMM-DF5" });

/** The Pelco camera Typicals in Plot's library. */
export const PELCO_CAMERAS: readonly TypicalSpec[] = [PELCO_R52, PELCO_R53];
