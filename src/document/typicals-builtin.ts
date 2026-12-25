import { BUILTIN_AV_ROOM, BUILTIN_FOLLOWUP_DETAILS, BUILTIN_MEDIA, BUILTIN_OUTDOOR_AP } from "./typicals-builtin-media.ts";
import { cableTypeIdFor, defaultCableTypes, onDemandCableTypes } from "./cable-types.ts";
import type { CableSpec } from "./device-links.ts";
import { TYPICALS_LIBRARY_KIND, type TypicalsLibrary } from "./typicals-library.ts";
import { emptyOperation, type Typical, type TypicalPart } from "./typicals.ts";
import { BUILTIN_A2, BUILTIN_A3, BUILTIN_A5, BUILTIN_A33, BUILTIN_A37, BUILTIN_A38, BUILTIN_B6, BUILTIN_B7, builtinLibraryParts } from "./typicals-builtin-wiring.ts";
import { DOOR_A1 } from "./typical-gen/presets/door-a1.ts";
import { CAMERA_N1 } from "./typical-gen/presets/camera-n1.ts";
import { BUILTIN_AV, BUILTIN_PAGING_MUTE } from "./typicals-builtin-av.ts";
import { BUILTIN_VERKADA_DOORS } from "./typicals-builtin-verkada.ts";
import { BUILTIN_KEPT_AND_MERCURY_DOORS } from "./typicals-builtin-kept.ts";
import { BUILTIN_550_CAMERAS, BUILTIN_GENERIC_CAMERAS, BUILTIN_AXIS_CAMERAS, BUILTIN_AVIGILON_CAMERAS, BUILTIN_AVIGILON_CEILING_CAMERAS, BUILTIN_PELCO_CAMERAS, BUILTIN_HANWHA_CAMERAS, BUILTIN_IPRO_CAMERAS, BUILTIN_OFE_CAMERA, BUILTIN_VERKADA_CAMERAS } from "./typicals-builtin-cameras.ts";
import { BUILTIN_INTERCOM, BUILTIN_NETWORK } from "./typicals-builtin-network.ts";
import { BUILTIN_K2, BUILTIN_PLAIN_DOORS } from "./typicals-builtin-plain.ts";
import { BUILTIN_SENSORS } from "./typicals-builtin-sensors.ts";
import { BUILTIN_ALARM_CELLULAR } from "./typicals-builtin-alarm.ts";
import { BUILTIN_RADIOS } from "./typicals-builtin-radio.ts";
import { BUILTIN_SOLAR } from "./typicals-builtin-solar.ts";
import { BUILTIN_CLOCK, BUILTIN_LENS, systemTypical } from "./typicals-builtin-systems.ts";
import { BUILTIN_INTRUSION } from "./typicals-builtin-intrusion.ts";
import { BUILTIN_F129 } from "./typicals-builtin-f129.ts";
import { BUILTIN_F142 } from "./typicals-builtin-f142.ts";
import { BUILTIN_F163 } from "./typicals-builtin-f163.ts";
import { BUILTIN_AXIS_DOORS } from "./typicals-builtin-axis-doors.ts";
import { DOOR_WIRELESS_C1 } from "./typical-gen/presets/door-wireless-c1.ts";
import { GATEWAY_M4, GATEWAY_M18 } from "./typical-gen/presets/gateway-pim.ts";
import { GATEWAY_M10, GATEWAY_M17 } from "./typical-gen/presets/gateway-gwe.ts";
import { GATEWAY_M19 } from "./typical-gen/presets/gateway-aperio.ts";
import { DOOR_WIRELESS_C4, GATEWAY_M16 } from "./typical-gen/presets/door-wireless-al54.ts";
import { GATEWAY_M12 } from "./typical-gen/presets/gateway-pim1501.ts";
import { SERVER_M13 } from "./typical-gen/presets/server-shelf.ts";
import { DOOR_WIRELESS_C3 } from "./typical-gen/presets/door-wireless-le.ts";
import { DOOR_WIRELESS_C5, DOOR_WIRELESS_C6, DOOR_WIRELESS_C7, DOOR_WIRELESS_C8 } from "./typical-gen/presets/door-wireless-schlage-more.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";
import { DOOR_MONITOR_E1, DOOR_MONITOR_E2 } from "./typical-gen/presets/door-monitor-e1.ts";
import { LOCKDOWN_INPUT_E3 } from "./typical-gen/presets/lockdown-input.ts";

/**
 * The Typicals Plot ships, like the built-in Blocks: Schneider's Rock Center
 * (SE-011) door A1 and camera N1, drawn from their wiring like the rest
 * since 2026-10-04 (their interim SE-011 pictures are gone), and the two
 * wireless typicals that carry most of that job's bubbles: the wireless lock
 * (C1) and its gateway (M4), drawn since 2026-10-03 (Schlage AD-400 and
 * PIM400-485). Isaiah's saved library adds to and overrides these.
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
  drawing: { kind: "generated", generator: "typical-gen", spec: null },
  parts: [
    part(1, "Door Contact", "GRI", "4460A"),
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

/**
 * Schneider's Axis mini-dome, the stock C Block's. It is N2 in the library
 * (bughunt 26): EDC's Verkada CD43 dome is N1, and two library Typicals never
 * share a code, so each keeps its library number in a job.
 */
export const BUILTIN_N1: Typical = {
  id: "lib-camera-n1",
  kind: "camera",
  family: "N",
  number: 2,
  title: "Detail",
  subtitle: "Interior Fixed Mini-Dome",
  drawing: { kind: "generated", generator: "typical-gen", spec: null },
  parts: [part(1, "Fixed Camera", "Axis", "P3265-LV"), part(2, "Recessed Mount Kit", "Axis", "TP3202")],
  operation: emptyOperation(),
  notes: ["Reference to SEC-N series drawings for mounting type."],
  defaultCable: cables("A1"),
  cableLabelRule: "C-yy-zz",
  pinned: false,
  library: { id: "lib-camera-n1", version: 1 },
  wiring: CAMERA_N1,
};

/** C1: the Schlage AD-400 wireless lock alone at the door, linked by radio to its gateway (M4). No cable. */
const BUILTIN_C1: Typical = {
  id: "lib-door-c1",
  kind: "door",
  family: "C",
  number: 1,
  title: "Layout and Wiring",
  subtitle: "Wireless Lock on its Gateway (Schlage AD-400, Type M4)",
  drawing: { kind: "generated", generator: "typical-gen", spec: null },
  parts: [
    // The lock's own DPS: keyed "(part of the lock)", never bought apart (Manchester Phase 3, ClickUp job 32 gap 18).
    { ...part(1, "Door Position Switch, lock option DPS"), partOfLock: true },
    part(2, "Wireless Lock with Card Reader, REX and Door Position Switch, 4 AA Batteries (6 VDC)", "Schlage", "AD-400-CY-70-MT"),
  ],
  operation: {
    ingress: "The lock reads the card and sends it by radio to its gateway (PIM400-485, Type M4), which passes it to the access control panel over RS-485. A valid card unlocks the outside lever.",
    egress: "Free egress at all times by the inside lever. The lock's built-in REX switch and door position switch report by radio.",
    fireAlarm: "Battery lock, no wire to cut. It stays as it is (Schlage's default, fail as-is); the inside lever always lets people out.",
  },
  notes: DOOR_WIRELESS_C1.notes?.paragraphs.slice(3) ?? [],
  defaultCable: { kind: "none" },
  cableLabelRule: "",
  pinned: false,
  library: { id: "lib-door-c1", version: 1 },
  wiring: DOOR_WIRELESS_C1,
};

/** M4: the wireless lock gateway, a Schlage PIM400-485 on the wall near the panel, one L6 to the panel. */
const BUILTIN_M4: Typical = systemTypical(GATEWAY_M4, "misc", "Wireless Lock Gateway (Schlage PIM400-485)", ["Schlage"]);

/**
 * C3: the Schlage LE wireless mortise lock alone at the door, linked by Bluetooth to its ENGAGE gateway (M10). No cable.
 * EDC buys the lock (South River ES calculator, blind test set 5 job 02: 65 LEBMB-GRW-BD-06-626-A-RH-10-136-1 3/4";
 * Somers Point, hub job 148: 124 LEBMB; Avon, hub job 05: LEBMS), so it is no longer by others: a kept or owner's lock
 * says so with device status --keep lock or a Lock Model that says by others. C5's NDEB the same (Norwood, hub job 113;
 * Montgomery, hub job 81; Manchester, hub job 32: NDEBBD).
 */
const BUILTIN_C3: Typical = {
  id: "lib-door-c3",
  kind: "door",
  family: "C",
  number: 3,
  title: "Layout and Wiring",
  subtitle: "Wireless Lock on its Gateway (Schlage LE ENGAGE, Type M10)",
  drawing: { kind: "generated", generator: "typical-gen", spec: null },
  parts: [
    { ...part(1, "Door Position Sensor, built into the LE lock"), partOfLock: true },
    part(2, "Wireless Lock, LE Mortise with ENGAGE, Card Reader, REX and Door Position Sensor, 4 AA Batteries (Function and Trim per Door Hardware Schedule)", "Schlage", "LEBMB"),
  ],
  operation: {
    ingress: "The lock reads the card and sends it by Bluetooth to its gateway (Schlage GWE, Type M10), which passes it to the access control panel over RS-485. A valid card unlocks the outside lever.",
    egress: "Free egress at all times by the inside lever. The lock's built-in REX switch and door position sensor report through the gateway.",
    fireAlarm: "Battery lock, no wire to cut. It stays as it is (fail as-is); the inside lever always lets people out.",
  },
  notes: DOOR_WIRELESS_C3.notes?.paragraphs.slice(3) ?? [],
  defaultCable: { kind: "none" },
  cableLabelRule: "",
  pinned: false,
  library: { id: "lib-door-c3", version: 1 },
  wiring: DOOR_WIRELESS_C3,
};

/** M10: the ENGAGE gateway, a Schlage GWE near the locks, one L6 on the panel's RS-485 gateway bus. */
const BUILTIN_M10: Typical = systemTypical(GATEWAY_M10, "misc", "Wireless Lock Gateway (Schlage ENGAGE GWE)", ["Schlage"]);

/** C4: Verkada's AL54 wireless lock alone at the door, on its WH32 hub (M16) by vLink. No cable (Plumsted MUA, hub job 75). */
const BUILTIN_C4: Typical = {
  id: "lib-door-c4",
  kind: "door",
  family: "C",
  number: 4,
  title: "Layout and Wiring",
  subtitle: "Wireless Lock on its Hub (Verkada AL54, Type M16)",
  drawing: { kind: "generated", generator: "typical-gen", spec: null },
  parts: [
    { ...part(1, "Door Position, built into the AL54 lock"), partOfLock: true },
    part(2, "Wireless Lock, AL54 Cylindrical, Card Reader, REX and Door Position in the Lock, vLink 915 MHz, 8 AA Batteries", "Verkada", "AL54-CY-CC-01-26-HW"),
  ],
  operation: {
    ingress: "The lock reads the card and sends it by vLink radio to its hub (Verkada WH32, Type M16), which passes it to the AC12 over RS-485. A valid card unlocks the outside lever.",
    egress: "Free egress at all times by the inside lever. The lock reports door position, held open and forced open through the hub.",
    fireAlarm: "Battery lock, no wire to cut. It stays as it is; the inside lever always lets people out.",
  },
  notes: DOOR_WIRELESS_C4.notes?.paragraphs.slice(3) ?? [],
  defaultCable: { kind: "none" },
  cableLabelRule: "",
  pinned: false,
  library: { id: "lib-door-c4", version: 1 },
  wiring: DOOR_WIRELESS_C4,
};

/** A battery lock door with no cable: operation from the spec's first three notes, the rest as notes (as C1 and C3). */
function wirelessDoor(number: number, subtitle: string, parts: TypicalPart[], spec: TypicalSpec): Typical {
  const [ingress = "", egress = "", fireAlarm = ""] = (spec.notes?.paragraphs ?? []).map((p) => p.replace(/^[A-Za-z ]+: /, ""));
  const id = `lib-door-c${number}`;
  return {
    id, kind: "door", family: "C", number, title: "Layout and Wiring", subtitle,
    drawing: { kind: "generated", generator: "typical-gen", spec: null },
    parts, operation: { ingress, egress, fireAlarm },
    notes: (spec.notes?.paragraphs ?? []).slice(3),
    defaultCable: { kind: "none" }, cableLabelRule: "", pinned: false,
    library: { id, version: 1 }, wiring: spec,
  };
}

const TRIM_ROWS = [
  part(1, "Door Position Switch, lock option DPS, wired to the trim"),
  part(2, "Wireless Exit Trim with Card Reader for an Exit Device, 4 AA Batteries (6 VDC) (993S on surface vertical rods, 993M on mortise)", "Schlage", "AD-400-993R-70-MT"),
  part(3, "Exit Device with Low-Current REX Switch (RX-LC)", "Von Duprin", "98/99 with RX-LC", true),
];

/** C5 to C8: the Schlage wireless doors jobs 05, 32 and 81 built by hand (KAL-622; sources in door-wireless-schlage-more.ts). */
const BUILTIN_SCHLAGE_MORE: readonly Typical[] = [
  wirelessDoor(5, "Wireless Lock on its Gateway (Schlage NDE ENGAGE Cylindrical, Type M10)", [
    part(1, "Door Position Sensor, built into the NDE lock"),
    part(2, "Wireless Lock, NDE Cylindrical with ENGAGE, Card Reader, REX and Door Position Sensor, 4 AA Batteries (Function and Lever per Door Hardware Schedule)", "Schlage", "NDEB"),
  ], DOOR_WIRELESS_C5),
  wirelessDoor(6, "Wireless Exit Trim on an Exit Device (Schlage AD-400-993, Type M4)", TRIM_ROWS, DOOR_WIRELESS_C6),
  wirelessDoor(7, "Wireless Exit Trim on a Pair of Doors (Schlage AD-400-993, Type M4)", TRIM_ROWS, DOOR_WIRELESS_C7),
  wirelessDoor(8, "Wireless Lock on its Hub with Controller (Schlage AD-400, PIM400-1501, Type M12)", [
    part(1, "Door Position Switch, lock option DPS"),
    part(2, "Wireless Lock with Card Reader, REX and Door Position Switch, 4 AA Batteries (6 VDC)", "Schlage", "AD-400-CY-70-MT"),
  ], DOOR_WIRELESS_C8),
];

/** M16: the WH32 hub for AL54 locks, on the ceiling or wall near them, one L6 to the AC12's reader port. */
const BUILTIN_M16: Typical = systemTypical(GATEWAY_M16, "misc", "Wireless Lock Gateway (Verkada WH32 Hub for AL54 Locks)", ["Verkada"]);

/** M17 and M18: Verkada's own ENGAGE and PIM hubs (ACCX-HUB-GWE, ACCX-HUB-PIM) on an AC12's RS-485 bus (Norwood, hub job 113). */
const BUILTIN_M17: Typical = systemTypical(GATEWAY_M17, "misc", "Wireless Lock Hub (Verkada ACCX-HUB-GWE for ENGAGE Locks)", ["Verkada"]);
const BUILTIN_M18: Typical = systemTypical(GATEWAY_M18, "misc", "Wireless Lock Hub (Verkada ACCX-HUB-PIM for AD-400 Locks)", ["Verkada"]);
/** M19: an Aperio AH30 RS-485 hub for Aperio locks on a Verkada AC42 (South River HS, hub job 115). */
const BUILTIN_M19: Typical = systemTypical(GATEWAY_M19, "misc", "Wireless Lock Hub (ASSA ABLOY Aperio AH30)", ["ASSA ABLOY"]);

/** M12: the AD-400 hub that is its own controller, a Schlage PIM400-1501 on PoE, one CAT6 to the switch. */
const BUILTIN_M12: Typical = systemTypical(GATEWAY_M12, "misc", "Wireless Lock Hub with Controller (Schlage PIM400-1501, PoE)", ["Schlage"]);

/** M13: an on-premises server on the MDF's rack shelf, one CAT6 to the switch and its cord to the UPS. */
const BUILTIN_M13: Typical = systemTypical(SERVER_M13, "misc", "Access Control Server on a Rack Shelf (i-PRO MonitorCast)", ["i-PRO"]);

/** E1: a door-ajar (monitor-only) point, its contact home run to an MR16IN input. No reader, no lock. */
const BUILTIN_E1: Typical = {
  id: "lib-door-e1",
  kind: "door",
  family: "E",
  number: 1,
  title: "Layout and Wiring",
  subtitle: "Door Monitor Point, Door Contact on an Input Monitor Module (Mercury MR16IN)",
  drawing: { kind: "generated", generator: "typical-gen", spec: null },
  parts: [part(1, "Door Contact", "GRI", "4460A"), part(2, "Junction Box", "", "", true)],
  operation: {
    ingress: "No card reader: the door is not access controlled.",
    egress: "Free egress at all times. The door contact reports door open, held open and forced open to the access control system.",
    fireAlarm: "No lock; a fire alarm changes nothing at this door.",
  },
  notes: [...(DOOR_MONITOR_E1.notes?.paragraphs.slice(1, 3) ?? []), "Cable Label: xx-Floor Number, yy-Device Number."],
  defaultCable: cables("L3"),
  cableLabelRule: "DC-D-xx-yy",
  pinned: false,
  library: { id: "lib-door-e1", version: 1 },
  wiring: DOOR_MONITOR_E1,
};

/** E2: E1 on a Verkada panel, the contact on the controller's AUX input: no door port, no door license (hub job 138 gap 1). */
const BUILTIN_E2: Typical = {
  ...BUILTIN_E1,
  id: "lib-door-e2",
  number: 2,
  subtitle: "Door Monitor Point, Door Contact on the Verkada Controller's AUX Input",
  // The contact every Verkada door Typical buys (Meadowbrook, hub job 167 gap 3: E2 printed TBD, TBD).
  parts: [part(1, "Door Contact", "GRI", "4460A"), part(2, "Junction Box", "", "", true)],
  operation: { ...BUILTIN_E1.operation, egress: "Free egress at all times. The door contact reports door open and held open to Verkada Command." },
  notes: [...(DOOR_MONITOR_E2.notes?.paragraphs.slice(1, 3) ?? []), "Cable Label: xx-Floor Number, yy-Device Number."],
  library: { id: "lib-door-e2", version: 1 },
  wiring: DOOR_MONITOR_E2,
};

/**
 * E3: an outside lockdown system's dry contact on a Verkada controller's AUX input, set as a Scenario Trigger in
 * Command (Nyack schools, hub job 162 gap 2: a home-grown lockdown system ties in by contact closure).
 */
const BUILTIN_E3: Typical = {
  ...BUILTIN_E2,
  id: "lib-door-e3",
  number: 3,
  subtitle: "Outside Lockdown System Contact on the Verkada Controller's AUX Input, Scenario Trigger",
  parts: [part(1, "Lockdown System Output Relay, dry contact, closes on a lockdown, in the lockdown system's box", "", "", true)],
  operation: {
    ingress: "No card reader: the input starts the site's lockdown scenario in Verkada Command.",
    egress: "No lock at this point. The scenario locks the doors it names.",
    fireAlarm: "No lock; a fire alarm changes nothing at this point.",
  },
  notes: [...(LOCKDOWN_INPUT_E3.notes?.paragraphs.slice(1, 4).map((note) => note.replace(/^\d+\.\s*/, "")) ?? []), "Cable Label: xx-Floor Number, yy-Device Number."],
  defaultCable: cables("E2"),
  cableLabelRule: "LD-xx-yy",
  library: { id: "lib-door-e3", version: 1 },
  wiring: LOCKDOWN_INPUT_E3,
};

export function builtinTypicalsLibrary(): TypicalsLibrary {
  return {
    kind: TYPICALS_LIBRARY_KIND,
    version: 1,
    typicals: [BUILTIN_A1, BUILTIN_A2, BUILTIN_A3, BUILTIN_A5, BUILTIN_A33, BUILTIN_A37, BUILTIN_A38, BUILTIN_B6, BUILTIN_B7, ...BUILTIN_VERKADA_DOORS, ...BUILTIN_KEPT_AND_MERCURY_DOORS, ...BUILTIN_PLAIN_DOORS, BUILTIN_C1, BUILTIN_C3, BUILTIN_C4, ...BUILTIN_SCHLAGE_MORE, BUILTIN_E1, BUILTIN_E2, BUILTIN_E3, BUILTIN_M4, BUILTIN_M10, BUILTIN_M16, BUILTIN_M17, BUILTIN_M18, BUILTIN_M19, BUILTIN_M12, BUILTIN_M13, ...BUILTIN_SENSORS, ...BUILTIN_ALARM_CELLULAR, ...BUILTIN_RADIOS, ...BUILTIN_MEDIA, ...BUILTIN_SOLAR, BUILTIN_N1, ...BUILTIN_VERKADA_CAMERAS, ...BUILTIN_IPRO_CAMERAS, ...BUILTIN_HANWHA_CAMERAS, ...BUILTIN_AXIS_CAMERAS, ...BUILTIN_AVIGILON_CAMERAS, ...BUILTIN_AVIGILON_CEILING_CAMERAS, ...BUILTIN_PELCO_CAMERAS, ...BUILTIN_550_CAMERAS, BUILTIN_OFE_CAMERA, ...BUILTIN_GENERIC_CAMERAS, ...BUILTIN_AV, BUILTIN_AV_ROOM, BUILTIN_PAGING_MUTE, ...BUILTIN_NETWORK, BUILTIN_OUTDOOR_AP, ...BUILTIN_INTERCOM, BUILTIN_K2, ...BUILTIN_LENS, ...BUILTIN_CLOCK, ...BUILTIN_INTRUSION, ...BUILTIN_F129, ...BUILTIN_F142, ...BUILTIN_F163, ...BUILTIN_FOLLOWUP_DETAILS, ...BUILTIN_AXIS_DOORS],
    parts: builtinLibraryParts(),
    // The on-demand codes a library Typical draws (M18's L7) come into the job with it.
    cableTypes: [...defaultCableTypes(), ...onDemandCableTypes()],
    updatedAt: "",
  };
}
