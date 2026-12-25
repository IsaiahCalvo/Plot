import { cameraTypical, type CameraInput, type Step } from "../camera-typical.ts";
import type { CeilingView, TypicalSpec } from "../types.ts";

/**
 * Project Galaxy, 310 Hudson (Core and Shell Rev3, 2023-04-26, SEC-O01 to
 * SEC-O06, pages 146-151): camera types N1-N14, N16, N17 and O1 (there is no
 * N15). Galaxy runs CAT6A by others to a telecom outlet in a common pathway;
 * exterior cameras go through a Ditek surge suppressor in a 4" square box
 * near building steel for its ground.
 */

const DITEK = "Ditek, Surge Suppressor, DTK-MRJPOE";
const POT = ["CAT6A Patch Cord", "To Common Pathway", "thru J-hooks or 3/4\" conduit"];
const STEEL = ["Installing 4\" Sq. Box near", "building steel for", "Surge Suppressor grounding"];
const COLOR = ["1. Finish color to match AL06 [Chocolate Bronze], (Duranar XL, 3-coat system metallic, Part# UC106709XL)"];

function gx(code: string, camera: string, views: CeilingView[], more: Partial<CameraInput> = {}): TypicalSpec {
  return cameraTypical({
    code,
    scene: `gx-${code.toLowerCase()}`,
    title: `Camera Type ${code} Detail`,
    camera,
    views,
    enclosures: [{ id: "CP", label: "Common Pathway (By Others)" }],
    home: "To PoE Switch (By Others)",
    label: "310-Fyy-Czz",
    cableCode: "CAT6A Cables (By Others)",
    homeCallout: POT,
    chain: [{ kind: "outlet", label: "Telecom Outlet (By others)", within: "CP" }, { kind: "camera", feed: "CAT6A Patch Cord" }],
    ...more,
  });
}

/** Outlet (on the pathway), patch cord, surge suppressor in a box near steel, patch cord, camera. */
const surge = (rank?: number): Partial<CameraInput> => ({
  enclosures: [{ id: "JB", label: "Junction Box" }],
  chain: [
    { kind: "outlet", label: "Telecom Outlet (By others)" },
    { kind: "surge", label: "Surge Suppressor", within: "JB", feed: "Cat6A Patch Cord", key: DITEK, ports: ["OUT", "IN"], ground: { wire: "Ground Wire (Min. 14AWG)", to: "To Ground (Max Resistance 25 Ohms)" }, rank },
    { kind: "camera", feed: "Cat6A Patch Cord" },
  ] as Step[],
});

const soffit = (caption: string, substrate: "glass" | "metal"): CeilingView => ({
  mount: "soffit",
  caption,
  exterior: true,
  substrate,
  surfaceLabel: substrate === "glass" ? "Glass Wall" : "Metal Wall",
  conduit: ["3/4\" Conduit (By others)"],
  callouts: [{ target: "box", lines: STEEL }, { target: "camera", lines: ["Custom Mounting Plate", "(By others)"] }],
});

export const GX_N1 = gx("N1", "P3245-LV", [{ mount: "recessed", caption: "Recessed Ceiling Mounted - Interior" }, { mount: "surface", caption: "Surface Ceiling Mounted - Interior" }], { mounts: ["TP3202"] });
export const GX_N2 = gx("N2", "P3245-LV", [
  { mount: "recessedWall", caption: "Recessed Wall Mounted - Interior" },
  { mount: "surfaceWall", caption: "Concrete Surface Wall Mounted - Interior", substrate: "concrete" },
]);
export const GX_N3 = gx("N3", "M3068-P", [{ mount: "surface", caption: "Surface Ceiling Mounted - Interior", conduit: ["3/4\" Conduit to", "above finished ceiling"] }], { mounts: [{ id: "T94B02M", key: "Axis, Gang Box Plate, T94B02M" }] });
export const GX_N4 = gx("N4", "P3245-LVE", [{ mount: "surface", caption: "Surface Ceiling Mounted" }]);
export const GX_N5 = gx("N5", "P3245-LVE", [{ mount: "surfaceWall", caption: "Surface Wall Mounted", substrate: "concrete" }]);
export const GX_N6 = gx("N6", "P3247-LVE", [soffit("Soffit Mounted - Exterior", "glass")], surge());
export const GX_N7 = gx("N7", "P3807-PVE", [soffit("Soffit Mounted - Exterior", "glass")], { ...surge(), cameraKey: "Axis, Fixed 180 degree Camera, P3807-PVE" });
export const GX_N8 = gx("N8", "P3247-LVE", [soffit("Soffit Mounted - Exterior", "metal")], surge());
export const GX_N9 = gx("N9", "P3807-PVE", [{ mount: "surfaceWall", caption: "Wall Mounted - Exterior", exterior: true, substrate: "concrete", conduit: ["3/4\" Conduit to", "above finished ceiling"] }], { ...surge(), cameraKey: "Axis, Fixed 180 degree Camera, P3807-PVE" });
export const GX_N10 = gx("N10", "P3245-LVE", [soffit("Soffit Mounted - Exterior", "glass")], surge());
export const GX_N11 = gx("N11", "P3807-PVE", [{ mount: "surface", caption: "Surface Ceiling Mounted", conduit: ["3/4\" Conduit to", "above finished ceiling"] }], { cameraKey: "Axis, Fixed 180 degree Camera, P3807-PVE" });
const arm = (caption: string): CeilingView => ({ mount: "wallArm", caption, exterior: true, substrate: "glass", surfaceLabel: "Glass Wall", conduit: ["CAT6A Patch Cord", "To Common Pathway", "thru 1-1/4\" EMT conduits"], callouts: [{ target: "box", lines: STEEL }] });
export const GX_N12 = gx("N12", "P3247-LVE", [arm("Wall Mounted - Exterior")], {
  ...surge(11.5),
  cameraKey: "Axis, Fixed Camera, P3247-LVE (see note 1)",
  mounts: [{ id: "T94T01D", key: "Axis, Pendant Kit, T94T01D (see note 1)" }, { id: "T91H61", key: "Axis, Wall Mount Kit, T91H61 (see note 1)" }],
  noteHeading: "Note:",
  notes: COLOR,
});
export const GX_N13 = gx("N13", "P3807-PVE", [arm("Wall Mounted - Exterior")], {
  ...surge(11.5),
  cameraKey: "Axis, Fixed Camera, P3807-PVE (see note 1)",
  mounts: [{ id: "T94V02D", key: "Axis, Pendant Kit, T94V02D (see note 1)" }, { id: "T91H61", key: "Axis, Wall Mount Kit, T91H61 (see note 1)" }],
  notes: COLOR,
});
export const GX_N14 = gx("N14", "P3727-PLE", [{ ...arm("Corner Mounted - Exterior"), mount: "corner", surfaceLabel: "Wall" }], {
  ...surge(11.5),
  cameraKey: "Axis, Fixed Camera, P3727-PLE (see note 1)",
  mounts: [{ id: "T94N01D", key: "Axis, Pendant Kit, T94N01D (see note 1)" }, { id: "T91D61", key: "Axis, Wall Mount Kit, T91D61 (see note 1)" }, { id: "T91A64", key: "Axis, Corner Kit, T91A64 (see note 1)" }],
  notes: COLOR,
});
export const GX_O1 = gx("O1", "F1035-E", [{ mount: "elevatorCab", caption: "Elevator Cab - Interior", surfaceLabel: "Cab Roof" }], {
  cameraKey: "Axis, Fisheye Sensor Unit, F1035-E",
  mounts: [{ id: "F8235", key: "Axis, Fisheye Accessory, F8235" }],
  enclosures: [],
  chain: [{ kind: "switch", label: "Ethernet Switch (By Others)" }, { kind: "unit", label: "Main unit", feed: "CAT6A Patch Cord", key: "Axis, Main Unit, F41", art: "axisF41", ports: ["Network", "Cam"] }],
  sensorOnUnit: { cable: "Prefabricated Cable", label: "Sensor Unit" },
  cableCode: "Fibers in Travel Cable (By Others)",
  label: "",
  labelLegend: false,
  homeCallout: ["Fibers (By others)", "To Elevator Travel Cable"],
});
export const GX_N16 = gx("N16", "P3807-PVE", [soffit("Soffit Mounted - Exterior", "metal")], { ...surge(), cameraKey: "Axis, Fixed Camera, P3807-PVE" });
export const GX_N17 = gx("N17", "P3245-LV", [{ mount: "pendant", caption: "Pendant Mounted - Interior", finishedCeiling: true, conduit: ["1.5\" Threaded Pipe", "Adjust length to align camera bottom", "with 12'-4\" AFF light fixture"] }], {
  mounts: [{ id: "T91B50", key: "Axis, Telescopic Ceiling Mount, T91B50" }, { id: "T91B50", key: "Axis, Extension Pipe, T91B50" }, { id: "T94K01D", key: "Axis, Pendant Kit, T94K01D" }],
  // Camera bottom at 12'-4" AFF (148 in) under a 15'-0" ceiling, as the note says.
  ceilingIn: 180,
  dropIn: 28,
});

/** Galaxy Core and Shell camera typicals in sheet order. */
export const GALAXY_CAMERAS: TypicalSpec[] = [GX_N1, GX_N2, GX_N3, GX_N4, GX_N5, GX_N6, GX_N7, GX_N8, GX_N9, GX_N10, GX_N11, GX_N12, GX_N13, GX_N14, GX_O1, GX_N16, GX_N17];
