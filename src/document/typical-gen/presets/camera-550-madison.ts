import { cameraTypical, type CameraInput } from "../camera-typical.ts";
import type { CeilingView, TypicalSpec } from "../types.ts";

/**
 * 550 Madison (Security Shop Drawing Submittal Rev2, 2021-04-28, SEC-O01 to
 * SEC-O07, pages 66-72): all twenty camera typicals. 550 Madison writes the
 * key as "Maker, Model, What", titles the column "Camera Type N1: Interior
 * Fixed Dome Network Camera – Recessed Ceiling Mount", and heads the notes
 * "Mounting Details:". Family letters as this job uses them: N fixed domes,
 * O varifocal domes, P multi-directional, Q multi-sensor, R modular, S bullet,
 * E elevator.
 */

const NOTES = ["Refer to camera mounting instructions for additional information", "1. Final camera location to be coordinated with Schneider Electric and the G.C. All views to be free of obstructions."];
const k = (maker: string, model: string, what: string) => `${maker}, ${model}, ${what}`;

function t550(code: string, what: string, mountWords: string, camera: string, key: string, mounts: CameraInput["mounts"], view: CeilingView, more: Partial<CameraInput> = {}): TypicalSpec {
  return cameraTypical({
    code,
    scene: `550-${code.toLowerCase()}`,
    title: `Camera Type ${code}: ${what} – ${mountWords}`,
    camera,
    cameraKey: key,
    mounts,
    views: [view],
    enclosures: [],
    home: "To PoE Network Switch",
    label: "C-YY-ZZ",
    labelLegend: false,
    homeCallout: ["To Network Switch"],
    noteHeading: "Mounting Details:",
    notes: NOTES,
    ...more,
    chain: more.chain ?? [{ kind: "outlet", label: "8-pin Modular Jack", within: more.enclosures?.[0]?.id }, { kind: "camera", feed: "CAT6 Patch Cable" }],
  });
}

const JB = (label = "Junction Box (By Others)") => ({ enclosures: [{ id: "JB", label }] });
const AX = (model: string, what: string) => k("Axis", model, what);
const HW = (model: string, what: string) => k("Hanwha", model, what);
const DOME = "Interior Fixed Dome Network Camera";
const M3045 = AX("M3045-V", "Fixed Dome Network Camera");
const P3245 = AX("P3245-LVE", "Varifocal Fixed Dome Network Camera");

export const M550_N1 = t550("N1", DOME, "Recessed Ceiling Mount", "M3045-V", M3045, [{ id: "T94B05L", key: AX("T94B05L", "Recessed Mounting Hardware") }], { mount: "recessed", caption: "Recessed Ceiling Mount" });
export const M550_N2 = t550("N2", DOME, "Pendant Wall/Column Mount", "M3045-V", M3045, [{ id: "T94B02D", key: AX("T94B02D", "Pendant Kit") }, { id: "T91E61", key: AX("T91E61", "Wall Mounting Hardware") }], { mount: "wallArm", caption: "Pendant Wall/Column Mount", conduit: ["Cable Patch Cord in", "3/4\" Conduit"] }, JB());
export const M550_N3 = t550("N3", DOME, "Surface Wall/Column Back Box Mount", "M3045-V", M3045, [{ id: "T94B01P", key: AX("T94B01P", "Conduit Back Box") }], { mount: "surfaceWall", caption: "Surface Wall/Column Back Box Mount", substrate: "concrete", conduit: ["3/4\" Conduit"] }, JB("Junction Box"));
export const M550_N4 = t550("N4", "Exterior Fixed Dome Network Camera", "Surface Wall Mount", "M3045-V", M3045, [{ id: "T94B02M", key: AX("T94B02M", "J-Box Adapter Plate") }], { mount: "surfaceWall", caption: "Surface Wall Mount", exterior: true, conduit: ["3/4\" Exterior Rated Conduit", "and Penetration (By Others)"] }, JB());
export const M550_N5 = t550("N5", DOME, "Surface Wall/Column Mount", "M3045-V", M3045, [{ id: "T94B02M", key: AX("T94B02M", "J-Box Adapter Plate") }], { mount: "surfaceWall", caption: "Surface Wall/Column Mount", conduit: ["Cable Patch Cord in", "3/4\" Conduit"] }, JB());
export const M550_O1 = t550("O1", "Interior Varifocal Fixed Dome Network Camera", "Recessed Ceiling Mount", "P3245-LVE", P3245, [{ id: "T94M02L", key: AX("T94M02L", "Recessed Mounting Hardware") }], { mount: "recessed", caption: "Recessed Ceiling Mount" });
export const M550_O2 = t550("O2", "Interior Varifocal Fixed Dome Network Camera", "Surface Wall/Column Back Box Mount", "P3245-LVE", P3245, [{ id: "T94S01P", key: AX("T94S01P", "Conduit Back Box") }], { mount: "surfaceWall", caption: "Surface Wall/Column Back Box Mount", substrate: "concrete", conduit: ["3/4\" Conduit"] }, JB("Junction Box"));
export const M550_O3 = t550("O3", "Exterior Varifocal Fixed Dome Network Camera", "Pendant Wall Mount", "P3245-LVE", P3245, [{ id: "T94T01D", key: AX("T94T01D", "Pendant Kit") }, { id: "T91H61", key: AX("T91H61", "Wall Mounting Hardware") }], { mount: "wallArm", caption: "Pendant Wall Mount", exterior: true, conduit: ["3/4\" Conduit"] }, JB());
export const M550_O4 = t550("O4", "Interior Varifocal Fixed Dome Network Camera", "Pendant Wall/Column Mount", "P3245-LVE", P3245, [{ id: "T94T01D", key: AX("T94T01D", "Pendant Kit") }, { id: "T91H61", key: AX("T91H61", "Wall Mounting Hardware") }], { mount: "wallArm", caption: "Pendant Wall/Column Mount", conduit: ["Cable Patch Cord", "in 3/4\" Conduit"] }, JB());
// P2, Q1 and Q3 (Q1's camera, cap and arm) draw with Verkada's CY53-E / CH53-E side views on Verkada's arm and caps (Isaiah, 2026-10-01): the swap
// drops Schneider's traced pictures and fits that art to his outline boxes.
const PNM7 = HW("PNM-7000VD", "Multi-Directional Fixed Dome Network Camera");
const LENS = { id: "SLA-2M6000D", key: HW("SLA-2M6000D", "Camera Lenses") };
export const M550_P1 = t550("P1", "Interior Multi-Directional Fixed Dome Network Camera", "Surface Ceiling Mount", "PNM-7000VD", PNM7, [LENS], { mount: "surface", caption: "Surface Ceiling Mount" }, {
  ...JB("Double Gang Junction Box (By Others)"),
  notes: [...NOTES, "Note: The consultant drawings indicate a recessed ceiling mount application. However, Hanwha does not offer a recessed mounting kit for this camera part."],
});
export const M550_P2 = t550("P2", "Interior Multi-Directional Fixed Dome Network Camera", "Pendant Wall/Column Mount", "PNM-7000VD", PNM7, [LENS, { id: "SBP-300HM6", key: HW("SBP-300HM6", "Pendant Kit") }, { id: "SBP-300WM1", key: HW("SBP-300WM1", "Wall Mounting Hardware") }], { mount: "wallArm", caption: "Pendant Wall/Column Mount", conduit: ["Cable Patch Cord", "in 3/4\" Conduit"] }, { ...JB("Double Gang Junction Box (By Others)"), sceneSwap: ["CAM", "MK2", "MK3"] });
const PNM9 = HW("PNM-9080VQ", "Multi-Sensor Fixed Dome Network Camera");
export const M550_Q1 = t550("Q1", "Exterior Multi-Sensor Fixed Dome Network Camera", "Pendant Wall Mount", "PNM-9080VQ", PNM9, [{ id: "SBP-329HM", key: HW("SBP-329HM", "Outdoor Mounting Cap") }, { id: "SBP-300WM", key: HW("SBP-300WM", "Wall Mounting Hardware") }], { mount: "wallArm", caption: "Pendant Wall Mount", exterior: true, conduit: ["3/4\" Conduit", "(By Others)"] }, { ...JB("Double Gang Junction Box (By Others)"), sceneSwap: ["CAM", "MK1", "MK2"] });
export const M550_Q2 = t550("Q2", "Interior Multi-Sensor Fixed Dome Network Camera", "Slab Ceiling Surface Mount", "PNM-9080VQ", PNM9, [], { mount: "surface", caption: "Slab Ceiling Surface Mount" }, JB("Double Gang Junction Box (By Others)"));
export const M550_Q3 = t550("Q3", "Exterior Multi-Sensor Fixed Dome Network Camera", "Pendant Corner Mount", "PNM-9080VQ", PNM9, [{ id: "SBP-329HM", key: HW("SBP-329HM", "Outdoor Mounting Cap") }, { id: "SBP-300WM", key: HW("SBP-300WM", "Wall Mounting Hardware") }, { id: "SBP-300KM", key: HW("SBP-300KM", "Corner Mounting Hardware") }], { mount: "corner", caption: "Pendant Corner Mount", exterior: true, conduit: ["3/4\" Conduit", "(By Others)"] }, { ...JB("Double Gang Junction Box (By Others)"), sceneSwap: ["CAM", "MK1", "MK2"] });
export const M550_R1 = t550("R1", "Interior Fixed Modular Network Camera", "Pinhole Wall Mount", "FA1105", AX("FA1105", "Fixed Modular Sensor Network Camera"), [{ id: "FA-BRACKET", key: "Axis, Mounting Bracket (included with Camera)" }], { mount: "pinhole", caption: "Pinhole Wall Mount", callouts: [{ target: "camera", lines: ["See Note 3"] }] }, {
  chain: [{ kind: "unit", label: "Main Unit", key: AX("FA54", "Network Camera Main Unit"), art: "axisFA54", rank: 5 }, { kind: "camera", feed: "CAT6 Patch Cable" }],
  sides: [{ kind: "psu", label: "12VDC Power Supply Unit", cable: "Manufactured Cable", home: "Incoming 12VDC (By Others)" }],
  notes: [...NOTES, "2. Main camera unit requires 12VDC for power. Power circuit to be supplied and coordinated By Others. Power supply unit and cable included with camera.", "3. Exact mounting location of camera main unit and power supply unit to be field coordinated with Schneider Electric and the G.C."],
});
export const M550_S1 = t550("S1", "Interior Fixed Bullet Network Camera", "Door Top Surface Mount", "P1445-LE", AX("P1445-LE", "Fixed Bullet Network Camera"), [], { mount: "topSurface", caption: "Door Top Surface Mount", surfaceLabel: "Revolving Door", conduit: ["3/4\" Conduit"] });
const ALTRONIX = "Altronix Media Converter (IP over Travel Transceiver), eBridge100TM";
export const M550_E1 = t550("E1", "Elevator Fixed Modular Network Camera", "Recessed Door Mount", "F1035-E", AX("F1035-E", "Fixed Modular Sensor Network Camera"), [{ id: "F8212", key: AX("F8212", "Mounting Bracket") }], { mount: "pinhole", caption: "Recessed Door Mount", surfaceLabel: "Elevator Cab Maintenance Access Door" }, {
  enclosures: [{ id: "DOOR", label: "Elevator Cab Maintenance Access Door (By Others)" }],
  chain: [
    { kind: "converter", label: "M/C", within: "DOOR", key: ALTRONIX, connector: "bnc", ports: ["RG59"], rank: 30 },
    { kind: "unit", label: "Main Unit", within: "DOOR", feed: "CAT6 Patch Cable", key: AX("F41", "Network Camera Main Unit"), art: "axisF41", rank: 5 },
    { kind: "camera", feed: "CAT6 Patch Cable" },
  ],
  home: "To Elevator Panel in EMR",
  cableCode: "Travel Cable (By Others)",
  homeCallout: ["To Elevator Panel", "Travel Cable (By Others)"],
});
export const M550_E2 = t550("E2", "Elevator Fixed Vandal Resistant Network Camera", "Corner Mount", "Q8414-LVS", AX("Q8414-LVS", "Vandal Resistant Fixed Dome Network Camera"), [], { mount: "elevatorCorner", caption: "Corner Mount" }, {
  ...JB(),
  chain: [{ kind: "converter", label: "M/C", within: "JB", key: ALTRONIX, connector: "bnc", ports: ["RG59"] }, { kind: "camera", feed: "CAT6 Patch Cable" }],
  home: "To Elevator Panel in EMR",
  cableCode: "Travel Cable (By Others)",
  homeCallout: ["Travel Cable (By Others)", "To Elevator Panel"],
});
export const M550_N6 = t550("N6", DOME, "Slab Ceiling Surface Mount", "M3045-V", M3045, [], { mount: "surface", caption: "Slab Ceiling Surface Mount" }, JB("Double Gang Junction Box (By Others)"));
export const M550_N7 = t550("N7", DOME, "Recessed Wall Mount", "M3065-V", AX("M3065-V", "Fixed Dome Network Camera"), [{ id: "TM3201", key: AX("TM3201", "Recessed Mounting Hardware") }], { mount: "recessedWall", caption: "Recessed Wall Mount", conduit: ["Cable Patch Cord in", "3/4\" Conduit"] }, JB("Single Gang Junction Box"));

/** 550 Madison camera typicals in sheet order (SEC-O01 to SEC-O07). */
export const MADISON_550_CAMERAS: TypicalSpec[] = [M550_N1, M550_N2, M550_N3, M550_N4, M550_N5, M550_O1, M550_O2, M550_O3, M550_O4, M550_P1, M550_P2, M550_Q1, M550_Q2, M550_R1, M550_S1, M550_E1, M550_E2, M550_Q3, M550_N6, M550_N7];
