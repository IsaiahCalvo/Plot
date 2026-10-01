import { cameraTypical, type CameraInput } from "../camera-typical.ts";
import type { CeilingView, TypicalSpec } from "../types.ts";

/**
 * EDC's camera typical library: the forms and mounts Schneider's four jobs do
 * not cover, built from the lines EDC sells (Verkada, i-PRO, Hanwha) with each
 * maker's own mount accessories (docs/reference/products/). Family letters
 * follow Schneider's camera families (N to R):
 *   N  fixed and mini domes, interior and exterior
 *   O  elevator and split (modular) cameras
 *   P  fisheye and panoramic
 *   Q  bullets
 *   R  multi-sensor and dual-lens
 * Heights: 2010 ADA 307.2 / 307.4 (docs/reference/products/ada-and-heights.md).
 */

const WALL_NOTE = "Mount the camera centre at 8'-0\" AFF unless the camera schedule says otherwise. Keep its lowest point at 80\" AFF or higher (2010 ADA 307.4); anything that sticks out more than 4\" from the wall stays above 80\" (307.2).";
const CEIL_NOTE = "Keep the bottom of the camera at 80\" AFF or higher (2010 ADA 307.4). Coordinate the location with lights, sprinklers and diffusers.";
const POLE_NOTE = "Mount the camera centre at 12'-0\" above grade unless the camera schedule says otherwise. Bond the pole and ground the surge protector at the building entry.";

function edc(code: string, title: string, camera: string, views: CeilingView[], more: Partial<CameraInput> = {}): TypicalSpec {
  const wall = views.every((v) => !["recessed", "surface", "pendant", "elevatorCab", "elevatorCorner"].includes(v.mount));
  return cameraTypical({
    code,
    title: `Camera Type ${code}: ${title}`,
    camera,
    views,
    notes: [wall ? WALL_NOTE : CEIL_NOTE],
    ...more,
  });
}

const ext = (v: CeilingView): CeilingView => ({ ...v, exterior: true });

// N: domes.
export const EDC_N1 = edc("N1", "Verkada Fixed Dome – Recessed or Surface Ceiling", "CD43", [{ mount: "recessed", caption: "Recessed Ceiling Mounted - Interior" }, { mount: "surface", caption: "Surface Ceiling Mounted - Interior" }], { mounts: ["ACC-MNT-REC-2"] });
export const EDC_N2 = edc("N2", "Verkada Fixed Dome – Pendant", "CD43", [{ mount: "pendant", caption: "Pendant Mounted - Interior", finishedCeiling: true }], { mounts: ["ACC-MNT-PEND-1"], dropIn: 18 });
export const EDC_N3 = edc("N3", "Verkada Fixed Dome – Wall", "CD43", [{ mount: "recessedWall", caption: "Recessed Wall Mounted - Interior" }, { mount: "surfaceWall", caption: "Concrete Surface Wall Mounted - Interior", substrate: "concrete", conduit: ["3/4\" Conduit"] }]);
export const EDC_N4 = edc("N4", "Verkada Outdoor Dome – Wall Arm", "CD63-E", [ext({ mount: "wallArm", caption: "Wall Arm Mounted - Exterior" })], { mounts: ["ACC-MNT-ARM-1"] });
export const EDC_N5 = edc("N5", "Verkada Outdoor Dome – Corner", "CD63-E", [ext({ mount: "corner", caption: "Corner Mounted - Exterior" })], { mounts: ["ACC-MNT-ARM-1", "ACC-MNT-CORNER-1"] });
export const EDC_N6 = edc("N6", "Verkada Outdoor Dome – Pole", "CD63-E", [ext({ mount: "pole", caption: "Pole Mounted - Exterior" })], { mounts: ["ACC-MNT-ARM-1", "ACC-MNT-POLE-1"], mountHeightIn: 144, notes: [POLE_NOTE] });
export const EDC_N7 = edc("N7", "Verkada Mini Dome – Surface Ceiling", "CM42", [{ mount: "surface", caption: "Surface Ceiling Mounted - Interior", finishedCeiling: true }]);
export const EDC_N8 = edc("N8", "i-PRO Indoor Dome – Recessed Ceiling", "WV-S22500-V3L", [{ mount: "recessed", caption: "Recessed Ceiling Mounted - Interior" }], { mounts: ["WV-QEM500-W"] });
export const EDC_N9 = edc("N9", "i-PRO Outdoor Dome – Wall Arm", "WV-S25500-V3LN", [ext({ mount: "wallArm", caption: "Wall Mounted - Exterior" })], { mounts: ["WV-QWL500-W"] });
export const EDC_N10 = edc("N10", "i-PRO Compact Dome – Junction Box", "WV-S35402-F2L", [ext({ mount: "surfaceWall", caption: "Surface Wall Mounted - Exterior", conduit: ["3/4\" Exterior Rated Conduit"] })], { mounts: ["WV-QJB500-W"] });
export const EDC_N11 = edc("N11", "Hanwha Indoor Dome – Surface Ceiling", "XND-C6083RV", [{ mount: "surface", caption: "Surface Ceiling Mounted - Interior" }]);

// O: elevator and split cameras.
export const EDC_O1 = edc("O1", "Verkada Split Camera – Elevator Cab", "CM42-S", [{ mount: "elevatorCab", caption: "Elevator Cab - Interior" }], {
  enclosures: [],
  chain: [{ kind: "converter", label: "Media Converter (by elevator vendor)", connector: "bnc", ports: ["Coax"] }, { kind: "unit", label: "CM42-S Main Unit", feed: "CAT6 Patch Cord", key: "Verkada, Split Camera Main Unit, CM42-S", rank: 5 }],
  sensorOnUnit: { cable: "USB-C Cable (with camera)", label: "Sensor Unit" },
  cableCode: "Coax (part of Travel Cable)(by others)",
  home: "To Elevator Machine Room",
  label: "",
  labelLegend: false,
  homeCallout: ["To Elevator Travel Cable"],
  notes: ["Coordinate the main unit and media converter location on the cab roof with the elevator vendor.", CEIL_NOTE],
});

// P: fisheye and panoramic.
export const EDC_P1 = edc("P1", "Verkada Fisheye – Surface Ceiling", "CF83-E", [{ mount: "surface", caption: "Surface Ceiling Mounted - Interior" }]);
export const EDC_P2 = edc("P2", "i-PRO 360 Fisheye – Surface Ceiling, Exterior", "WV-S4556L", [ext({ mount: "surface", caption: "Soffit Surface Mounted - Exterior", surfaceLabel: "Soffit" })], { home: "To Surge Protector in IT Room" });

// Q: bullets.
export const EDC_Q1 = edc("Q1", "Verkada Bullet – Wall Junction Box", "CB53-E", [ext({ mount: "surfaceWall", caption: "Wall Mounted - Exterior", conduit: ["3/4\" Exterior Rated Conduit"] })], { mounts: ["ACC-MNT-SJBOX-1"] });
export const EDC_Q2 = edc("Q2", "i-PRO Outdoor Bullet – Wall", "WV-S15500-V3LN", [ext({ mount: "surfaceWall", caption: "Wall Mounted - Exterior", substrate: "stone", conduit: ["3/4\" Exterior Rated Conduit"] })], { mounts: ["WV-QJB500-W"] });

// R: multi-sensor and dual-lens.
export const EDC_R1 = edc("R1", "Verkada Multisensor – Pendant", "CH53-E", [{ mount: "pendant", caption: "Pendant Mounted - Interior" }], { mounts: ["ACC-MNT-HPEND-1"] });
export const EDC_R2 = edc("R2", "Verkada Dual-Sensor – Wall Arm", "CY53-E", [ext({ mount: "wallArm", caption: "Wall Arm Mounted - Exterior" })], { mounts: ["ACC-MNT-ARM-1"] });
export const EDC_R3 = edc("R3", "i-PRO Multi-Sensor – Pole", "WV-S8544L", [ext({ mount: "pole", caption: "Pole Mounted - Exterior" })], { mounts: ["WV-QPL500-W"], mountHeightIn: 168, notes: [POLE_NOTE] });
export const EDC_R4 = edc("R4", "Hanwha Multi-Directional – Surface Ceiling", "PNM-7000VD", [{ mount: "surface", caption: "Surface Ceiling Mounted - Interior", finishedCeiling: true }], { mounts: [{ id: "SLA-2M6000D", key: "Hanwha, Camera Lenses, SLA-2M6000D" }] });

/** The EDC library camera typicals. */
export const EDC_CAMERAS: TypicalSpec[] = [EDC_N1, EDC_N2, EDC_N3, EDC_N4, EDC_N5, EDC_N6, EDC_N7, EDC_N8, EDC_N9, EDC_N10, EDC_N11, EDC_O1, EDC_P1, EDC_P2, EDC_Q1, EDC_Q2, EDC_R1, EDC_R2, EDC_R3, EDC_R4];
