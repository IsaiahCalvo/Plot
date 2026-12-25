import { cameraTypical } from "../camera-typical.ts";
import type { TypicalSpec } from "../types.ts";

/**
 * Rock Center Hotel (SE-011 Rev2, SEC-O01 to SEC-O05, pages 95-99): every
 * camera typical after N1 (presets/camera-n1.ts), as Schneider drew them:
 * the same cameras, mounts, views, words and notes. Family letters as
 * Schneider uses them on this job: N fixed domes, P 180 degree, Q exterior,
 * R dual sensor, O elevator.
 */

const SEC_N = ["Reference to SEC-N series drawings for mounting type."];
const OUTDOOR_NOTES = (what: string) => [`1. Coordinate the ${what} with other vendors.`, "2. Install Junction box to the nearest accessible location."];
const IT_ROOM = "To Ditek Surge Protector in IT Room";

export const RC_N2: TypicalSpec = cameraTypical({
  code: "N2",
  scene: "rc-n2",
  title: "Camera Type N2 Detail",
  camera: "P3265-LV",
  views: [
    { mount: "recessedWall", caption: "Recessed Wall Mounted - Interior" },
    { mount: "surfaceWall", caption: "Concrete Surface Wall Mounted - Interior", substrate: "concrete", conduit: ["3/4\" Conduit"] },
  ],
  notes: SEC_N,
});

export const RC_N3: TypicalSpec = cameraTypical({
  code: "N3",
  scene: "rc-n3",
  title: "Camera Type N3 Detail",
  camera: "P3265-LV",
  views: [{ mount: "pendant", caption: "Pendant Mounted - Interior" }],
  notes: ["Coordinate the mounting elevation with GC."],
});

export const RC_P1: TypicalSpec = cameraTypical({
  code: "P1",
  scene: "rc-p1",
  title: "Camera Type P1 Detail",
  camera: "P3807-PVE",
  mounts: ["TQ3201-E"],
  views: [
    { mount: "recessed", caption: "Recessed Ceiling Mounted - Interior" },
    { mount: "surface", caption: "Surface Ceiling Mounted - Interior" },
  ],
  notes: SEC_N,
});

export const RC_P2: TypicalSpec = cameraTypical({
  code: "P2",
  scene: "rc-p2",
  title: "Camera Type P2 Detail",
  camera: "P3807-PVE",
  views: [
    { mount: "recessedWall", caption: "Recessed Wall Mounted - Interior" },
    { mount: "surfaceWall", caption: "Concrete Surface Wall Mounted - Interior", substrate: "concrete", conduit: ["3/4\" Conduit"] },
  ],
  notes: SEC_N,
});

export const RC_P3: TypicalSpec = cameraTypical({
  code: "P3",
  scene: "rc-p3",
  title: "Camera Type P3 Detail",
  camera: "P3807-PVE",
  cameraKey: "Axis, Fixed Camera, P3807-PVE",
  mounts: ["TQ3101-E", "TQ5001-E"],
  enclosures: [{ id: "JB", label: "Junction Box (See Note 2)", key: "Junction Box (See Note 2)" }],
  views: [{ mount: "wallArm", caption: "Wall Mounted – Exterior (Podium)", exterior: true, substrate: "stone", surfaceLabel: "Stone Wall", callouts: [{ target: "surface", lines: ["See Note 1"] }] }],
  home: IT_ROOM,
  notes: OUTDOOR_NOTES("wall cutout and penetration"),
});

export const RC_P4: TypicalSpec = cameraTypical({
  code: "P4",
  scene: "rc-p4",
  title: "Camera Type P4 Detail",
  camera: "P3807-PVE",
  mounts: ["TQ3201-E"],
  enclosures: [{ id: "JB", label: "Junction Box (See Note 2)", key: "Junction Box (See Note 2)" }],
  views: [{ mount: "recessed", caption: "Recessed Ceiling Mounted - Exterior", exterior: true, surfaceLabel: "Outdoor Panel", callouts: [{ target: "camera", lines: ["See Note 1"] }] }],
  home: IT_ROOM,
  notes: OUTDOOR_NOTES("ceiling cutout and mounting installation"),
});

export const RC_Q1: TypicalSpec = cameraTypical({
  code: "Q1",
  scene: "rc-q1",
  title: "Camera Type Q1 Detail",
  camera: "P3265-LVE",
  cameraKey: "Axis, Fixed degree Camera, P3265-LVE",
  mounts: ["TP3201"],
  enclosures: [{ id: "JB", label: "Junction Box (See Note 2)", key: "Junction Box (See Note 2)" }],
  views: [{ mount: "recessed", caption: "Recessed Ceiling Mounted - Exterior", exterior: true, surfaceLabel: "Outdoor Panel", callouts: [{ target: "camera", lines: ["See Note 1"] }] }],
  home: "To Ditek Surge Protector",
  notes: OUTDOOR_NOTES("ceiling cutout and mounting installation"),
});

export const RC_Q2: TypicalSpec = cameraTypical({
  code: "Q2",
  scene: "rc-q2",
  title: "Camera Type Q2 Detail",
  camera: "P3265-LVE",
  enclosures: [{ id: "JB1", label: "Junction Box" }, { id: "JB2", label: "Junction Box" }],
  chain: [
    { kind: "surge", label: "Surge Suppressor (See note 1)", within: "JB1", key: "Ditek, Surge Protector, DTK-MRJPOES", ports: ["OUT", "IN"], ground: { wire: "Ground Wire (Min. 14AWG) See note 1", to: "To Ground (Max Resistance 25 Ohms)" } },
    { kind: "outlet", within: "JB2", feed: "A1" },
    { kind: "camera", feed: "Cat6 Patch Cord" },
  ],
  views: [{ mount: "surfaceWall", caption: "Wall Mounted - Exterior", exterior: true, substrate: "concrete", conduit: ["3/4\" Conduit"] }],
  label: "310-Fyy-Czz",
  notes: ["1. Install the Surge Suppressor and terminate the grounding inside a indoor Junction Box."],
});

export const RC_O1: TypicalSpec = cameraTypical({
  code: "O1",
  scene: "rc-o1",
  title: "Camera Type O1 Detail",
  camera: "F2105-RE",
  cameraKey: "Axis, Sensor Unit, F2105-RE w/Axis TF1901 Swivel Mount",
  enclosures: [{ id: "JB", label: "Junction Box at accessible location" }],
  chain: [
    { kind: "converter", label: "Ethernet-over-Coax Extender", key: "Comnet, Media Converter, CLF1EOC", connector: "bnc", rank: 70, ports: ["BNC"] },
    { kind: "unit", label: "Main unit", feed: "Network Patch Cord", key: "Axis, Main Unit, F9111", art: "axisF9111", rank: 65 },
  ],
  sensorOnUnit: { cable: "TU6005 Plenum Cable", label: "Lens" },
  sides: [{ kind: "psu", label: "Power Supply", cable: "Prefabricated Cable", key: "Axis, 24VDC Power Supply, T8007", home: "120V (by others)", rank: 80 }],
  views: [{ mount: "elevatorCab", caption: "Elevator Cab - Interior" }],
  home: "To EMR",
  cableCode: "Coax (part of Travel Cable)(by others)",
  label: "",
  labelLegend: false,
  homeCallout: ["To Elevator Travel Cable"],
  notes: ["1. Coordinate the Camera Main Unit and Media Converter location with the elevator vendor.", "2. Refer to SKC-135 for camera sensor unit and Swivel mounting detail and elevation."],
});

export const RC_P5: TypicalSpec = cameraTypical({
  code: "P5",
  scene: "rc-p5",
  title: "Camera Type P5 Detail",
  camera: "P3827-PVE",
  views: [{ mount: "recessedWall", caption: "Recessed Wall Mounted - Interior" }],
});

export const RC_R1: TypicalSpec = cameraTypical({
  code: "R1",
  scene: "rc-r1",
  title: "Camera Type R1 Detail",
  camera: "P4705-PLVE",
  cameraKey: "Axis, Fixed Camera, P4705-PLVE",
  views: [{ mount: "surface", caption: "Surface Ceiling Mounted - Interior", finishedCeiling: true }],
});

/** Rock Center camera typicals after N1, in sheet order. */
export const ROCK_CENTER_CAMERAS: TypicalSpec[] = [RC_N2, RC_N3, RC_P1, RC_P2, RC_P3, RC_P4, RC_Q1, RC_Q2, RC_O1, RC_P5, RC_R1];
