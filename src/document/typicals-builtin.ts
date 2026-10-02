import { cableTypeIdFor, defaultCableTypes } from "./cable-types.ts";
import type { CableSpec } from "./device-links.ts";
import { SE011_A1_IMAGE, SE011_N1_IMAGE } from "./typical-seed-images.ts";
import { TYPICALS_LIBRARY_KIND, type TypicalsLibrary } from "./typicals-library.ts";
import { emptyOperation, type Typical, type TypicalPart } from "./typicals.ts";
import { BUILTIN_A2, BUILTIN_A3, BUILTIN_A5, builtinLibraryParts } from "./typicals-builtin-wiring.ts";
import { DOOR_A1 } from "./typical-gen/presets/door-a1.ts";
import { CAMERA_N1 } from "./typical-gen/presets/camera-n1.ts";
import { BUILTIN_AV } from "./typicals-builtin-av.ts";
import { BUILTIN_VERKADA_DOORS } from "./typicals-builtin-verkada.ts";
import { BUILTIN_NETWORK } from "./typicals-builtin-network.ts";
import { BUILTIN_SENSORS } from "./typicals-builtin-sensors.ts";
import { BUILTIN_ALARM_CELLULAR } from "./typicals-builtin-alarm.ts";
import { BUILTIN_RADIOS } from "./typicals-builtin-radio.ts";
import { BUILTIN_CLOCK, BUILTIN_LENS } from "./typicals-builtin-systems.ts";

/**
 * The Typicals Plot ships, like the built-in Blocks: Schneider's Rock Center
 * (SE-011) door A1 and camera N1 with their interim pictures, and the two
 * wireless typicals that carry most of that job's bubbles (C1, M4), as forms
 * waiting for a drawing. Isaiah's saved library adds to and overrides these.
 */

function cables(...codes: string[]): CableSpec {
  return { kind: "list", items: codes.map((code) => ({ cableTypeId: cableTypeIdFor(code), count: 1 })) };
}

function part(key: number, description: string, maker = "", partNumber = "", byOthers = false): TypicalPart {
  return { key, description, maker, partNumber, byOthers };
}

export const BUILTIN_A1: Typical = {
  id: "lib-door-a1",
  kind: "door",
  family: "A",
  number: 1,
  title: "Layout and Wiring",
  subtitle: "Card Reader Door, Electrified Mortise Lock",
  drawing: SE011_A1_IMAGE,
  parts: [
    part(1, "Door Contact"),
    part(2, "Card Reader"),
    part(3, "Electrified Mortise Lock with REX Switch", "", "", true),
    part(4, "Electrified Power Transfer Hinge", "", "", true),
    part(5, "Junction Box", "", "", true),
  ],
  operation: {
    ingress: "Valid card read releases electric lock and allows ingress.",
    egress: "Free egress at all times. Request-to-exit switch in electric lock provides request-to-exit signal to security system.",
    fireAlarm: "In the event of fire alarm, fail-safe lock allows free ingress and egress. Fail-secure lock allows free egress and no ingress.",
  },
  notes: ["Cable Label: xx-Floor Number, yy-Device Number."],
  defaultCable: cables("L"),
  cableLabelRule: "CR-D-xx-yy",
  pinned: false,
  library: { id: "lib-door-a1", version: 1 },
  wiring: DOOR_A1,
};

export const BUILTIN_N1: Typical = {
  id: "lib-camera-n1",
  kind: "camera",
  family: "N",
  number: 1,
  title: "Detail",
  subtitle: "Interior Fixed Mini-Dome",
  drawing: SE011_N1_IMAGE,
  parts: [part(1, "Fixed Camera", "Axis", "P3265-LV"), part(2, "Recessed Mount Kit", "Axis", "TP3202")],
  operation: emptyOperation(),
  notes: ["Reference to SEC-N series drawings for mounting type."],
  defaultCable: cables("A1"),
  cableLabelRule: "C-yy-zz",
  pinned: false,
  library: { id: "lib-camera-n1", version: 1 },
  wiring: CAMERA_N1,
};

const BUILTIN_C1: Typical = {
  id: "lib-door-c1",
  kind: "door",
  family: "C",
  number: 1,
  title: "Layout and Wiring",
  subtitle: "Wireless Lockset with Card Reader",
  drawing: { kind: "none" },
  parts: [part(1, "Wireless Lockset with Card Reader", "Assa Abloy", "", true)],
  operation: { ingress: "Valid card read unlocks the lockset.", egress: "Free egress at all times.", fireAlarm: "" },
  notes: [],
  defaultCable: { kind: "none" },
  cableLabelRule: "",
  pinned: false,
  library: { id: "lib-door-c1", version: 1 },
};

const BUILTIN_M4: Typical = {
  id: "lib-misc-m4",
  kind: "misc",
  family: "M",
  number: 4,
  title: "Layout and Wiring",
  subtitle: "Wireless Lock Gateway",
  drawing: { kind: "none" },
  parts: [part(1, "Zigbee Gateway", "Assa Abloy"), part(2, "Telecom Outlet")],
  operation: emptyOperation(),
  notes: ["Locate the Gateway near to the access panel."],
  defaultCable: cables("A1"),
  cableLabelRule: "WG-yy-zz",
  pinned: false,
  library: { id: "lib-misc-m4", version: 1 },
};

export function builtinTypicalsLibrary(): TypicalsLibrary {
  return {
    kind: TYPICALS_LIBRARY_KIND,
    version: 1,
    typicals: [BUILTIN_A1, BUILTIN_A2, BUILTIN_A3, BUILTIN_A5, ...BUILTIN_VERKADA_DOORS, BUILTIN_C1, BUILTIN_M4, ...BUILTIN_SENSORS, ...BUILTIN_ALARM_CELLULAR, ...BUILTIN_RADIOS, BUILTIN_N1, ...BUILTIN_AV, ...BUILTIN_NETWORK, ...BUILTIN_LENS, ...BUILTIN_CLOCK],
    parts: builtinLibraryParts(),
    cableTypes: defaultCableTypes(),
    updatedAt: "",
  };
}
