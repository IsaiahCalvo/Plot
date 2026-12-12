import { cameraTypical, type CameraInput, type Step } from "../camera-typical.ts";
import type { CeilingView, TypicalSpec } from "../types.ts";

/**
 * Columbia University Site O (Security Shop Drawings Rev4, 2024-03-01,
 * SEC-O01 and SEC-O02, pages 67-68): camera types N1-N3, O1, O2. Columbia
 * writes "Data Outlet (by others)", "Patch Cable (by others)" and "Camera",
 * and puts a Ditek PoE surge protector in the box for exterior cameras.
 */

const MOUNTING = ["Refer to camera mounting instructions for additional information"];
const DITEK = "Ditek, PoE Surge Protector, DTK-MRJPOE";

function col(code: string, what: string, camera: string, view: CeilingView, more: Partial<CameraInput> = {}): TypicalSpec {
  return cameraTypical({
    code,
    scene: `col-${code.toLowerCase()}`,
    title: `Camera Type ${code}: ${what}`,
    camera,
    cameraLabel: "Camera",
    views: [view],
    enclosures: [{ id: "JB", label: "Junction Box (by others)" }],
    home: "To PoE Network Switch",
    label: "C-YY-ZZ",
    labelLegend: false,
    homeCallout: ["To Network Switch", "(by others)"],
    noteHeading: "Mounting Details:",
    notes: MOUNTING,
    chain: [{ kind: "outlet", label: "Data Outlet (by others)", within: "JB" }, { kind: "camera", feed: "Patch Cable (by others)" }],
    ...more,
  });
}

/** Outlet, surge protector, camera: Columbia N3 and O2. */
const SURGE_CHAIN: Step[] = [
  { kind: "outlet", label: "Data Outlet (by others)", within: "JB" },
  { kind: "surge", label: "Surge Protector", within: "JB", feed: "Patch Cable (by Others)", key: DITEK, ports: ["OUT", "IN"], ground: { wire: "Ground Wire 14 AWG Min, Max. 25 Ohms", to: "To Ground" }, rank: 20 },
  { kind: "camera", feed: "Patch Cable (3' Length Minimum, by Others)" },
];

export const COL_N1 = col("N1", "Interior Fixed Dome Camera", "P3245-V", { mount: "surfaceWall", caption: "Wall Mounted - Interior", conduit: ["3/4\" Conduit", "(by others)"], callouts: [{ target: "box", lines: ["Camera Back Box"] }] });
export const COL_N2 = col("N2", "Interior Fixed Dome Camera", "P3245-V", { mount: "surface", caption: "Ceiling Mounted - Interior", finishedCeiling: true, callouts: [{ target: "box", lines: ["Camera Back Box"] }] });
export const COL_N3 = col("N3", "Exterior Fixed Dome Camera", "P3245-LVE", { mount: "surfaceWall", caption: "Wall Mounted - Exterior", exterior: true, substrate: "concrete", conduit: ["1\" EMT", "(by others)"], callouts: [{ target: "camera", lines: ["Waterproof Sealant", "(by others)"] }] }, {
  cameraKey: "Axis, Fixed Mini Dome Network Camera, P3245-LVE",
  chain: SURGE_CHAIN,
});
export const COL_O1 = col("O1", "Interior Fixed Dome Elevator Camera", "M3075-V", { mount: "elevatorCab", caption: "Elevator Cab Ceiling", surfaceLabel: "Cab Roof" }, {
  cameraKey: "Axis, Elevator Camera, M3075",
  enclosures: [{ id: "EMR", label: "EMR" }, { id: "CAB", label: "Elevator Cab" }],
  chain: [
    { kind: "converter", label: "M/C", within: "EMR", key: "Axis, Media Converter Device Unit, T8642", ports: ["R"] },
    { kind: "converter", label: "M/C", within: "CAB", feed: "RG59/U Coaxial Traveling Cable (By Others)", connector: "bnc", ports: ["T"] },
    { kind: "camera", within: "CAB", feed: "Patch Cable (by others)" },
  ],
  homeCallout: ["To EMR"],
});
export const COL_O2 = col("O2", "Exterior Fixed Dome Pole Camera", "P3245-LVE", { mount: "pole", caption: "Pole Mounted - Exterior", exterior: true, conduit: ["Network Cable", "To Surge Suppressor", "At Building Entry"] }, {
  cameraKey: "Axis, Fixed Mini Dome Network Camera, P3245-LVE",
  mounts: [{ id: "TP3103-E", key: "Axis, Pendant Kit, TP3103-E" }, { id: "T91E61", key: "Axis, Wall Mount, T91E61" }, { id: "TQ1601-E", key: "Axis, Back Box, TQ1601" }],
  // Schneider lists four parts here; the surge protector is in the box but not in the key list.
  chain: SURGE_CHAIN.map((s) => (s.kind === "surge" ? { ...s, key: undefined } : s)),
});

/** Columbia Site O camera typicals in sheet order. */
export const COLUMBIA_CAMERAS: TypicalSpec[] = [COL_N1, COL_N2, COL_N3, COL_O1, COL_O2];
