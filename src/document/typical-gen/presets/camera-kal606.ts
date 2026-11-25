import { cameraTypical } from "../camera-typical.ts";
import type { TypicalSpec } from "../types.ts";
import { RC_N3, RC_Q2, RC_R1 } from "./camera-rock-center.ts";
import { swapDevices } from "./camera-swap.ts";
import { COL_O2 } from "./camera-columbia.ts";
import { EDC_R17, outdoorHomeRun, SHORT_COPPER_POLE } from "./camera-pole-ptz-lpr.ts";

/**
 * Camera mounts from the KAL-606 hand-fix thread (ClickUp rebuilds, Nov 16). Each one is a mount EDC's own scope or
 * design bought that no library Typical drew.
 */

const withNote = (spec: TypicalSpec, words: string): TypicalSpec["notes"] =>
  spec.notes ? { heading: spec.notes.heading, paragraphs: [...spec.notes.paragraphs, words] } : { heading: "Notes", paragraphs: [words] };

/**
 * R25: the CH52-E on a pole (Marine Park, hub job 166 gap 2): EDC's SOW buys the ACC-MNT-8 pendant cap, the large arm
 * and the pole mount for each CH52-E. R17's stack with the ACC-MNT-8 cap in place of the four-camera HPEND-1, the way
 * R15 hangs the CH52-E on a wall (Kent Place's order). With IR on the CH52-E needs 802.3bt (R12's note).
 */
const R25_BASE = outdoorHomeRun(swapDevices(COL_O2, "R25", "Verkada CH52-E Multisensor – Pole, ACC-MNT-8 Cap", { CAM: "CH52-E", MK1: "ACC-MNT-8", MK2: "ACC-MNT-XLARM-1", MK3: "ACC-MNT-POLE-1" }));
export const EDC_R25: TypicalSpec = {
  ...R25_BASE,
  sceneStack: EDC_R17.sceneStack!,
  sceneDrop: EDC_R17.sceneDrop!,
  sceneMove: EDC_R17.sceneMove!,
  notes: withNote({ ...R25_BASE, notes: withNote(R25_BASE, "With IR on, the camera needs an 802.3bt (PoE++) port: 27.7 W, 38.7 W in extended temperature.") }, SHORT_COPPER_POLE),
  sceneNotesAt: EDC_R17.sceneNotesAt!,
};

/**
 * R26: the CH63-E pendant hung from an I-beam (Rocket arena, hub job 146 gap 7): EDC's design buys Verkada's four-camera
 * pendant cap (ACC-MNT-HPEND-1) and a VMP IBA1 I-beam adapter for each one. R5's pendant drawing; the cap and the
 * adapter print as key rows past the drawn parts (typicals-builtin-cameras.ts). VMP's IBA1 clamps flanges 2.3 to 12 in
 * wide and takes 1.5 in NPT pipe, the same thread as the cap (VMP product sheet; HPEND-1 install guide p.8).
 */
const R26_BASE = swapDevices(RC_N3, "R26", "Verkada CH63-E Multisensor – Pendant, I-Beam", { CAM: "CH63-E" });
export const EDC_R26: TypicalSpec = {
  ...R26_BASE,
  notes: withNote(R26_BASE, "Clamp the I-beam adapter on the beam's lower flange and thread the 1.5 in NPT pendant pipe into it. The adapter is for indoor use."),
};

/**
 * P8: the CF83-E fisheye on a wall (Paterson, hub job 164 gap 4: EDC's calculator buys ACC-MNT-ANGLE-1 for its wall
 * mounted panoramic; Riverton 56 and Englewood 13 built the same by hand). Drawn on the wall face over its outlet box,
 * as a wall dome. The generator draws no tilted wedge, so the angle mount prints as a key row past the drawn parts
 * (typicals-builtin-cameras.ts), as the SJBOX does under an L-bracket.
 */
export const EDC_P8: TypicalSpec = cameraTypical({
  code: "P8",
  title: "Camera Type P8: Verkada CF83-E Fisheye – Wall, Angle Mount",
  camera: "CF83-E",
  views: [{ mount: "surfaceWall", caption: "Surface Wall Mounted", conduit: ["3/4\" Conduit"] }],
  notes: ["Mount the camera on its angle mount over the outlet box, tilted toward the area it covers."],
});

/**
 * P9 and Q14: a fisheye on the ceiling and a bullet on an outside wall with no maker yet, the generic C's kind (Arbor
 * Terrace, hub job 165 gap 2: Eagle Eye's DF04 fisheyes and DX01 bullet typed on the C printed "Interior Fixed
 * Mini-Dome"). The camera row names no maker or part, so a typed model is the one bought. P1's and Q1's drawings.
 */
export const EDC_P9: TypicalSpec = swapDevices(RC_R1, "P9", "Fisheye Camera – Surface Ceiling", { CAM: "FISHEYE" }, { CAM: "Fisheye Camera" });
export const EDC_Q14: TypicalSpec = swapDevices(RC_Q2, "Q14", "Bullet Camera – Exterior Wall", { CAM: "BULLET" }, { CAM: "Bullet Camera" });

/** The KAL-606 camera Typicals, in library order. */
export const EDC_KAL606_CAMERAS: TypicalSpec[] = [EDC_R25, EDC_R26, EDC_P8];
