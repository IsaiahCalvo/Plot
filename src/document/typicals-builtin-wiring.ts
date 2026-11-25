import { AL54_LOCK, WH32 } from "./typical-gen/presets/door-wireless-al54.ts";
import { DOOR_MAGLOCK_SUPPLY, DOOR_MAGLOCK_SUPPLY_PAIR } from "./typical-gen/presets/door-verkada-maglock.ts";
import { ALARM_CONTROLS_TS14 } from "./typical-gen/presets/hardware-devices.ts";
import { TAP_7DB } from "./typical-gen/presets/cellular-parts.ts";
import { FIELD_AMP, FIELD_BTR, FIELD_DSP, FIELD_MIX, FIELD_RX } from "./typical-gen/presets/av-field.ts";
import { AIPHONE_IX_RS_W, AIPHONE_IX_SSA, AIPHONE_SBX_IDVF, BOSCH_DS150I, BRIVO_BSPM, BRIVO_BSPS, GRI_4400A, SCHLAGE_MT11, UNIFI_U6_PRO, UNIFI_U7_LR, VERKADA_AD34, VERKADA_AD64 } from "./typical-gen/presets/library-parts-nov14.ts";
import { AIPHONE_IX_DV, AIPHONE_IX_SS_2G, AIPHONE_IXG_DM7_HIDA, AIPHONE_IXGW_TGW } from "./typical-gen/presets/door-aiphone.ts";
import { AIPHONE_IXG_2C7 } from "./typical-gen/presets/net-outlet.ts";
import { cableTypeIdFor } from "./cable-types.ts";
import { CARD_READER_WIEGAND, DOOR_A1, DOOR_A1_OSDP, DOOR_CONTACT, withWiegandReader } from "./typical-gen/presets/door-a1.ts";
import { DOOR_STRIKE } from "./typical-gen/presets/door-strike.ts";
import { DOOR_RIM_STRIKE } from "./typical-gen/presets/door-rim-exit.ts";
import { DOOR_RIM_OPERATOR } from "./typical-gen/presets/door-rim-operator.ts";
import { DOOR_MERCURY_GATE } from "./typical-gen/presets/door-mercury-gate.ts";
import { EDC_Q5, EDC_Q6 } from "./typical-gen/presets/camera-library.ts";
import { EDC_S3 } from "./typical-gen/presets/camera-pole-ptz-lpr.ts";
import { swapDevices } from "./typical-gen/presets/camera-swap.ts";
import { RC_Q2 } from "./typical-gen/presets/camera-rock-center.ts";
import { VERKADA_TD63, VERKADA_TK74, VERKADA_TS12 } from "./typical-gen/presets/door-verkada-intercom.ts";
import { EDC_N16, EDC_N21, EDC_N22, EDC_R7 } from "./typical-gen/presets/camera-mounts.ts";
import { VERKADA_SV21, VERKADA_SV23, VERKADA_SV25 } from "./typical-gen/presets/sensor-vape.ts";
import { LOCKNETICS_MG600DT } from "./typical-gen/presets/door-verkada-maglock-pb.ts";
import { BP42, BP52, QM11_R } from "./typical-gen/presets/verkada-alarm-parts.ts";
import { SCHLAGE_623RD_EX, SCHLAGE_M420P, SCHLAGE_SCAN_II } from "./typical-gen/presets/schlage-door-parts.ts";
import { DOOR_VERKADA_TD33 } from "./typical-gen/presets/door-verkada-td33.ts";
import { VERKADA_TD52 } from "./typical-gen/presets/door-verkada-td52.ts";
import { NQ_WALL_CLOCK } from "./typical-gen/presets/av-ip.ts";
import { GRIDLESS_5G_ADDON, GRIDLESS_SENTRY0_5G } from "./typical-gen/presets/solar-pole.ts";
import type { PartSpec, TypicalSpec } from "./typical-gen/types.ts";
import type { LibraryPart } from "./typicals-library-parts.ts";
import type { Typical, TypicalPart } from "./typicals.ts";

/**
 * Built-in Typicals that carry their wiring as data, and the built-in library
 * parts. A2 is A1 with a Wiegand reader (HID Signo terminals 1 to 10) and the
 * six-conductor L5 (its composite door cable is LW, not L); A5 is the strike door with a REX motion sensor wired by
 * its relay only, its L2 red and black left spare. Both are starting points
 * the terminal editor turns into what a job needs.
 */

function part(key: number, description: string, byOthers = false): TypicalPart {
  return { key, description, maker: "", partNumber: "", byOthers };
}

/** The maglock doors' form Z push button (hub job 137 gap 3: it printed TBD maker). */
const PUSH_BUTTON = (key: number): TypicalPart => ({ key, description: "Request-to-exit Push Button, Pneumatic Time Delay, Form Z", maker: "Alarm Controls", partNumber: "TS-14", byOthers: false });

/**
 * A REX motion sensor wired by its relay only, the way SE-011 leaves L2's red
 * and black spare. Its printed terminal words are not confirmed (component
 * primer), so the terminals are named by function.
 */
export const REX_MOTION_RELAY: PartSpec = {
  ...DOOR_STRIKE.parts.find((p) => p.id === "REX")!,
  productId: "PIR request-to-exit sensor, relay only",
  terminals: [{ name: "Relay 1 NO", role: "relayNO", contact: "Relay 1" }, { name: "Relay 1 C", role: "relayC", contact: "Relay 1" }],
};

const A5_WIRING: TypicalSpec = {
  ...DOOR_STRIKE,
  parts: DOOR_STRIKE.parts.map((p) => (p.id === "REX" ? REX_MOTION_RELAY : p)),
  cables: DOOR_STRIKE.cables.map((c) =>
    c.id !== "L2" ? c : { ...c, conductors: c.conductors.map((k) => (k.color === "Red" || k.color === "Black" ? { color: k.color, to: [], spare: true } : k)) },
  ),
};

const DOOR_OPERATION = {
  ingress: "Valid card read releases electric lock and allows ingress.",
  egress: "Free egress at all times. Request-to-exit switch in electric lock provides request-to-exit signal to security system.",
  fireAlarm: "In the event of fire alarm, fail-safe lock allows free ingress and egress. Fail-secure lock allows free egress and no ingress.",
};

export const BUILTIN_A2: Typical = {
  id: "lib-door-a2",
  kind: "door",
  family: "A",
  number: 2,
  title: "Layout and Wiring",
  subtitle: "Card Reader Door, Wiegand Reader",
  drawing: { kind: "generated", generator: "typical-gen", spec: null },
  parts: [
    { ...part(1, "Door Contact"), maker: "GRI", partNumber: "4460A" },
    part(2, "Card Reader, Wiegand"),
    part(3, "Electrified Mortise Lock with REX Switch", true),
    part(4, "Electrified Power Transfer Hinge", true),
    part(5, "Junction Box", true),
  ],
  operation: DOOR_OPERATION,
  notes: ["Cable Label: xx-Floor Number, yy-Device Number."],
  defaultCable: { kind: "list", items: [{ cableTypeId: cableTypeIdFor("LW"), count: 1 }] },
  cableLabelRule: "CR-D-xx-yy",
  pinned: false,
  library: { id: "lib-door-a2", version: 1 },
  wiring: { ...withWiegandReader(DOOR_A1), code: "A2", title: "Door Type A2 Layout and Wiring" },
};

/**
 * EDC's copy of A1 with the 4-wire OSDP reader (HID Signo, Verkada AD34) and
 * EDC's 3'-0" x 7'-0" door: the SE-011 reproduction with only the device
 * swapped (Isaiah's ruling, 2026-10-01). The generator calls it A1-OSDP.
 */
export const BUILTIN_A3: Typical = {
  id: "lib-door-a3",
  kind: "door",
  family: "A",
  number: 3,
  title: "Layout and Wiring",
  subtitle: "Card Reader Door, OSDP Reader (A1 with EDC's reader)",
  drawing: { kind: "generated", generator: "typical-gen", spec: null },
  parts: [
    { ...part(1, "Door Contact"), maker: "GRI", partNumber: "4460A" },
    part(2, "Card Reader, OSDP"),
    part(3, "Electrified Mortise Lock with REX Switch", true),
    part(4, "Electrified Power Transfer Hinge", true),
    part(5, "Junction Box", true),
  ],
  operation: DOOR_OPERATION,
  notes: ["Cable Label: xx-Floor Number, yy-Device Number."],
  defaultCable: { kind: "list", items: [{ cableTypeId: cableTypeIdFor("L"), count: 1 }] },
  cableLabelRule: "CR-D-xx-yy",
  pinned: false,
  library: { id: "lib-door-a3", version: 1 },
  wiring: { ...DOOR_A1_OSDP, code: "A3", title: "Door Type A3 Layout and Wiring" },
};

export const BUILTIN_A5: Typical = {
  id: "lib-door-a5",
  kind: "door",
  family: "A",
  number: 5,
  title: "Layout and Wiring",
  subtitle: "Card Reader Door, Electric Strike, REX Motion Sensor",
  drawing: { kind: "generated", generator: "typical-gen", spec: null },
  parts: [{ ...part(1, "Door Contact"), maker: "GRI", partNumber: "4460A" }, part(2, "Card Reader"), { ...part(3, "REX Motion Sensor"), maker: "Bosch", partNumber: "DS160" }, part(4, "Electric Strike", true), part(5, "Junction Box", true)],
  operation: {
    ingress: "Valid card read releases electric strike and allows ingress.",
    egress: "Free egress at all times by mechanical hardware. REX motion sensor shunts the door contact.",
    fireAlarm: "Fail-secure strike stays locked from the entry side; people can always leave from the inside.",
  },
  notes: [],
  defaultCable: { kind: "list", items: [{ cableTypeId: cableTypeIdFor("L"), count: 1 }] },
  cableLabelRule: "CR-D-xx-yy",
  pinned: false,
  library: { id: "lib-door-a5", version: 1 },
  wiring: A5_WIRING,
};

/**
 * A33: a dry-relay panel door (Mercury, i-PRO MonitorCast) with a rim exit device and an HES 9500, no REX motion
 * (OCVTS Jackson, hub job 168 gaps 1 and 2): the Schlage MT11 reader and GRI 4400A contact EDC lists, the bar's RX switch
 * through an EPT-2.
 */
export const BUILTIN_A33: Typical = {
  ...BUILTIN_A5,
  id: "lib-door-a33",
  number: 33,
  subtitle: "Card Reader Door, Rim Exit Device with RX Switch, HES 9500 Strike, Lock Power Supply",
  parts: [
    { key: 1, description: "Door Contact, Wide Gap, Aluminum, Surface", maker: "GRI", partNumber: "4400A", byOthers: false },
    { key: 2, description: "Multi-Technology Mullion Card Reader", maker: "Schlage", partNumber: "MT11", byOthers: false },
    part(3, "Rim Exit Device with RX Switch", true),
    { key: 4, description: "Surface Electric Strike for Rim Exit Device, 12/24 VDC, fail-secure", maker: "HES", partNumber: "9500", byOthers: false },
    { key: 5, description: "Electric Power Transfer, 2 Wires", maker: "Von Duprin", partNumber: "EPT-2", byOthers: false },
    part(6, "Junction Box", true),
  ],
  operation: {
    ingress: "Valid card read switches the lock power supply's output and releases the strike.",
    egress: "Free egress at all times by the exit device. Its RX switch provides request-to-exit signal to the panel's REX input.",
    fireAlarm: "Fail-secure strike stays locked from the entry side; people can always leave by the exit device.",
  },
  library: { id: "lib-door-a33", version: 1 },
  wiring: DOOR_RIM_STRIKE,
};

/**
 * A37: A33 with the existing handicap door operator opened on a grant from the lock supply's second output (OCVTS
 * Jackson, hub job 168 gap 3: operator integration on doors 4 and 5).
 */
export const BUILTIN_A37: Typical = {
  ...BUILTIN_A33,
  id: "lib-door-a37",
  number: 37,
  subtitle: "Card Reader Door, Rim Exit Device with RX Switch, HES 9500 Strike, Automatic Door Operator",
  parts: [...BUILTIN_A33.parts, { key: 7, description: "Automatic Door Operator, existing", maker: "", partNumber: "", byOthers: true }],
  operation: {
    ingress: `${BUILTIN_A33.operation.ingress} The same trigger opens the door operator.`,
    egress: `${BUILTIN_A33.operation.egress} The operator's own push plate opens the door with the operator.`,
    fireAlarm: `${BUILTIN_A33.operation.fireAlarm} The operator stays on its own fire alarm wiring (by others).`,
  },
  defaultCable: { kind: "list", items: [{ cableTypeId: cableTypeIdFor("L"), count: 1 }, { cableTypeId: cableTypeIdFor("E1"), count: 1 }] },
  library: { id: "lib-door-a37", version: 1 },
  wiring: DOOR_RIM_OPERATOR,
};

/**
 * A38: a pedestrian gate on a dry-relay panel (Mercury, i-PRO MonitorCast), its electrified lock by the fencing
 * contractor (City of Linden Municipal Garage, ClickUp job 173 gap 2): A33's MT11 and lock run, a GRI 4460A gate
 * contact, no exit device and no REX, as EDC's gate add-on buys it.
 */
export const BUILTIN_A38: Typical = {
  ...BUILTIN_A33,
  id: "lib-door-a38",
  number: 38,
  subtitle: "Card Reader Gate, Electrified Gate Lock by Others on the Lock Power Supply, Gate Contact, No REX",
  parts: [
    { key: 1, description: "Gate Position Contact, Surface Mount, Aluminum, Closed Loop", maker: "GRI", partNumber: "4460A", byOthers: false },
    { key: 2, description: "Multi-Technology Mullion Card Reader", maker: "Schlage", partNumber: "MT11", byOthers: false },
    part(3, "Electrified Gate Lock, 12/24 VDC, from the fencing contractor", true),
    part(4, "Junction Box", true),
  ],
  operation: {
    ingress: "Valid card read switches the lock power supply's output and releases the gate's lock.",
    egress: "Free egress by the gate's own hardware (by the fencing contractor). No request-to-exit.",
    fireAlarm: "The gate's lock stays as its maker set it (fail-safe or fail-secure), by the fencing contractor.",
  },
  notes: ["Cable Label: xx-Floor Number, yy-Device Number.", ...(DOOR_MERCURY_GATE.notes?.paragraphs.slice(3) ?? [])],
  library: { id: "lib-door-a38", version: 1 },
  wiring: DOOR_MERCURY_GATE,
};

/** B6: a maglock door on a dry-relay panel (Mercury, AMAG, i-PRO), the lock on a lock supply output (Linden PAL, hub job 97). */
export const BUILTIN_B6: Typical = {
  id: "lib-door-b6",
  kind: "door",
  family: "B",
  number: 6,
  title: "Layout and Wiring",
  subtitle: "Card Reader Door, Maglock on the Lock Power Supply, REX Motion Sensor and Push Button",
  drawing: { kind: "generated", generator: "typical-gen", spec: null },
  parts: [{ ...part(1, "Door Contact"), maker: "GRI", partNumber: "4460A" }, part(2, "Card Reader, OSDP"), part(3, "Magnetic Lock, fail-safe", true), { ...part(4, "Request-to-exit Motion Sensor"), maker: "Bosch", partNumber: "DS160" }, PUSH_BUTTON(5), part(6, "Junction Box", true)],
  operation: {
    ingress: "Valid card read switches the lock power supply's output and releases the magnetic lock.",
    egress: "REX motion sensor or push button breaks the magnetic lock's power directly and tells the panel's REX input.",
    fireAlarm: "The fire alarm drops the lock supply's fail-safe output: the door is free both ways.",
  },
  notes: [],
  defaultCable: { kind: "list", items: [{ cableTypeId: cableTypeIdFor("L"), count: 1 }] },
  cableLabelRule: "CR-D-xx-yy",
  pinned: false,
  library: { id: "lib-door-b6", version: 1 },
  wiring: DOOR_MAGLOCK_SUPPLY,
};

/** B7: B6 on a pair of doors, a maglock on each leaf on one lock supply output (Linden PAL, hub job 97). */
export const BUILTIN_B7: Typical = {
  ...BUILTIN_B6,
  id: "lib-door-b7",
  number: 7,
  subtitle: "Pair of Doors, Card Reader, Two Maglocks on the Lock Power Supply, REX Motion Sensor and Push Button",
  parts: [{ ...part(1, "Door Contact"), maker: "GRI", partNumber: "4460A" }, part(2, "Card Reader, OSDP"), part(3, "Magnetic Lock, fail-safe, one per leaf", true), { ...part(4, "Request-to-exit Motion Sensor"), maker: "Bosch", partNumber: "DS160" }, PUSH_BUTTON(5), part(6, "Junction Box", true)],
  operation: { ...BUILTIN_B6.operation, ingress: "Valid card read switches the lock power supply's output and releases both magnetic locks." },
  library: { id: "lib-door-b7", version: 1 },
  wiring: DOOR_MAGLOCK_SUPPLY_PAIR,
};

/** Library parts Plot ships. No OSDP reader: that one is made from the Wiegand reader. */
export function builtinLibraryParts(): LibraryPart[] {
  const strike = DOOR_STRIKE.parts.find((p) => p.id === "ES")!;
  return [
    { id: "wiegand-reader-hid-signo", name: "Wiegand reader, HID Signo terminal strip", part: CARD_READER_WIEGAND, version: 1 },
    { id: "rex-motion-sensor-relay", name: "REX motion sensor, relay only", part: REX_MOTION_RELAY, version: 1 },
    { id: "door-contact-form-c", name: "Door contact, form C leads", part: DOOR_CONTACT, version: 1 },
    { id: "electric-strike", name: "Electric strike", part: strike, version: 1 },
    { id: "schlage-m420p", name: "Magnetic lock, Schlage M420P (bond sensor, door position switch)", part: SCHLAGE_M420P, version: 1 },
    { id: "schlage-scan-ii", name: "REX motion sensor, Schlage SCAN II", part: SCHLAGE_SCAN_II, version: 1 },
    { id: "schlage-623rd-ex", name: "Push to exit button, Schlage 623RD-EX", part: SCHLAGE_623RD_EX, version: 1 },
    // Guardian Moonachie (hub job 137 gap 3): the maglock doors' form Z push button printed TBD maker.
    { id: "alarm-controls-ts-14", name: "Push button, pneumatic time delay, form Z, Alarm Controls TS-14", part: ALARM_CONTROLS_TS14, version: 1 },
    // The CB62-E as library Typical Q5 draws it, so a Q1 drawn with the CB53-E can take it (YMCA Camp Mason, Nov 9 audit E1).
    { id: "verkada-cb62-e", name: "Bullet camera, Verkada CB62-E", part: EDC_Q5.parts.find((p) => p.id === "CAM")!, version: 1 },
    { id: "verkada-cb52-e", name: "Bullet camera, Verkada CB52-E", part: EDC_Q6.parts.find((p) => p.id === "CAM")!, version: 1 },
    // Hopatcong PD HQ (hub job 67): an S2 retyped CP52-E kept drawing the CP63-E.
    { id: "verkada-cp52-e", name: "PTZ camera, Verkada CP52-E", part: EDC_S3.parts.find((p) => p.id === "CAM")!, version: 1 },
    // Daybright (hub job 50) and Washington Twp (job 46): a Typical retyped to these keeps drawing the old part until swapped.
    { id: "verkada-tk74", name: "Touchscreen intercom, Verkada TK74", part: VERKADA_TK74, version: 1 },
    { id: "verkada-td63", name: "Video intercom with keypad, Verkada TD63", part: VERKADA_TD63, version: 1 },
    // Trenton Cadwalader (hub job 68 gap 2) and St Philip's (job 82 gap 1): a TD33 or TD52 typed over A9's TD53 or A22's TD63.
    { id: "verkada-td33", name: "Slim mullion video intercom, Verkada TD33", part: DOOR_VERKADA_TD33.parts.find((p) => p.productId === "Verkada TD33")!, version: 1 },
    { id: "verkada-td52", name: "Video intercom, Verkada TD52", part: VERKADA_TD52, version: 1 },
    { id: "aiphone-ix-dv", name: "Video door station, Aiphone IX-DV", part: AIPHONE_IX_DV, version: 1 },
    { id: "aiphone-ix-ss-2g", name: "Audio door station, Aiphone IX-SS-2G", part: AIPHONE_IX_SS_2G, version: 1 },
    // OneKey Highland (hub job 133 gap 2): the IXG multi-tenant line.
    { id: "aiphone-ixg-dm7-hida", name: "Video entrance station with HID reader, Aiphone IXG-DM7-HIDA", part: AIPHONE_IXG_DM7_HIDA, version: 1 },
    { id: "aiphone-ixg-2c7", name: "Tenant station, Aiphone IXG-2C7", part: AIPHONE_IXG_2C7, version: 1 },
    { id: "aiphone-ixgw-tgw", name: "Mobile app and cellular gateway, Aiphone IXGW-TGW", part: AIPHONE_IXGW_TGW, version: 1 },
    // Plumsted MUA (hub job 75): a C1 retyped AL54 kept drawing the AD-400.
    { id: "verkada-al54", name: "Wireless lock, Verkada AL54 (vLink)", part: AL54_LOCK, version: 1 },
    { id: "verkada-wh32", name: "Wireless lock hub, Verkada WH32", part: WH32, version: 1 },
    { id: "verkada-ts12", name: "Audio intercom, Verkada TS12-N", part: VERKADA_TS12, version: 1 },
    { id: "verkada-cjbox", name: "Circle junction box mount, Verkada ACC-MNT-CJBOX-1", part: EDC_N21.parts.find((p) => p.id === "MK")!, version: 1 },
    { id: "verkada-mjbox", name: "Mini junction box mount, Verkada ACC-MNT-MJBOX-1", part: EDC_N22.parts.find((p) => p.id === "MK")!, version: 1 },
    { id: "verkada-lbrac", name: "L-bracket mount, Verkada ACC-MNT-LBRAC-1", part: EDC_N16.parts.find((p) => p.id === "MK2")!, version: 1 },
    { id: "verkada-yjbox", name: "Dual-sensor junction box mount, Verkada ACC-MNT-YJBOX-1", part: EDC_R7.parts.find((p) => p.id === "MK2")!, version: 1 },
    // Denville (hub job 55): a Q1 retyped CB63-TE kept drawing the CB63-E.
    { id: "verkada-cb63-te", name: "Telephoto bullet camera (LPR), Verkada CB63-TE", part: swapDevices(RC_Q2, "Q1", "", { CAM: "CB63-TE" }).parts.find((p) => p.id === "CAM")!, version: 1 },
    // Eastern Regional HS (blind test set 2, job 05 bug B3): V21 draws the Algo 8180, and the NQ-S1810WBC EDC sells could only be named with --as.
    { id: "bogen-nq-s1810wbc", name: "IP wall speaker with clock, Bogen NQ-S1810WBC", part: NQ_WALL_CLOCK, version: 1 },
    { id: "verkada-sv21", name: "Air quality sensor, Verkada SV21", part: VERKADA_SV21, version: 1 },
    { id: "verkada-sv23", name: "Vape and air quality sensor, Verkada SV23", part: VERKADA_SV23, version: 1 },
    { id: "verkada-sv25", name: "Vape, air quality and sound sensor, Verkada SV25", part: VERKADA_SV25, version: 1 },
    // Lacey Twp (hub job 76 gap 3): B1 drew an M62 for the design's MG600DT.
    { id: "locknetics-mg600dt", name: "Maglock, 600 lb, door status, Locknetics MG600DT", part: LOCKNETICS_MG600DT, version: 1 },
    { id: "verkada-bp42", name: "Alarm panel, 10 zones, Verkada BP42", part: BP42, version: 1 },
    { id: "verkada-bp52", name: "Alarm panel, 32 zones, Verkada BP52", part: BP52, version: 1 },
    // Midland Park (hub job 110 gap 4): the calculator's wired motion sensor; I4 drew a BR11.
    { id: "verkada-qm11-r", name: "Wired motion sensor (BSP), Verkada QM11-R", part: QM11_R, version: 1 },
    // OneKey Omega (hub job 85) and Gaming Labs (job 90): products the copied Typicals kept drawing the old part for.
    { id: "verkada-ad34", name: "Card reader, Verkada AD34 (OSDP)", part: VERKADA_AD34, version: 1 },
    { id: "wilsonpro-859120", name: "Tap, -7 dB, WilsonPro 859120", part: TAP_7DB, version: 1 },
    { id: "verkada-ad64", name: "Card reader with keypad, Verkada AD64 (OSDP)", part: VERKADA_AD64, version: 1 },
    // OneKey Omega (hub job 85): the IX-SSA / IX-DVF surface box.
    { id: "aiphone-sbx-idvf", name: "Surface mount box for IX-DVF / IX-SSA, Aiphone SBX-IDVF", part: AIPHONE_SBX_IDVF, version: 1 },
    // Precision Textiles (hub job 91 gap 7): the DS150i REX in place of the DS160.
    { id: "bosch-ds150i", name: "Request-to-exit motion sensor, Bosch DS150i", part: BOSCH_DS150I, version: 1 },
    // Bethlehem Twp (hub job 128 gap 2): Brivo readers on a Brivo ACS6100.
    { id: "brivo-bsps-v2", name: "Card reader, Brivo Smart Reader tri-technology, single gang B-BSPS-V2-B", part: BRIVO_BSPS, version: 1 },
    { id: "brivo-bspm-v2", name: "Card reader, Brivo Smart Reader tri-technology, mullion B-BSPM-V2-B", part: BRIVO_BSPM, version: 1 },
    { id: "schlage-mt11", name: "Card reader, mullion, Schlage MT11", part: SCHLAGE_MT11, version: 1 },
    { id: "gri-4400a", name: "Door contact, industrial wide gap, GRI 4400A", part: GRI_4400A, version: 1 },
    { id: "aiphone-ix-ssa", name: "Audio door station, Aiphone IX-SSA", part: AIPHONE_IX_SSA, version: 1 },
    { id: "aiphone-ix-rs-w", name: "Audio room substation, Aiphone IX-RS-W", part: AIPHONE_IX_RS_W, version: 1 },
    { id: "unifi-u7-lr", name: "Wireless access point, UniFi U7-LR", part: UNIFI_U7_LR, version: 1 },
    { id: "unifi-u6-pro", name: "Wireless access point, UniFi U6-Pro", part: UNIFI_U6_PRO, version: 1 },
    // Crosby HS field sound (hub job 104 gap 4): the rack's real products, also in library Typical V32.
    { id: "crown-cdi-4-600", name: "Amplifier, 4 x 600 W, 70 V, Crown CDi 4|600", part: FIELD_AMP, version: 1 },
    { id: "shure-scm800", name: "Mic mixer, 8 channels, Shure SCM800", part: FIELD_MIX, version: 1 },
    { id: "shure-slxd24d-sm58", name: "Dual wireless mic system, two SM58 handhelds, Shure SLXD24D/SM58", part: FIELD_RX, version: 1 },
    { id: "symetrix-prism-4x4", name: "Audio processor, PoE+, Symetrix Prism 4x4", part: FIELD_DSP, version: 1 },
    { id: "rdl-tx-tpr2a", name: "Format-A stereo receiver, RDL TX-TPR2A", part: FIELD_BTR, version: 1 },
    // Carteret Chrome Park (blind test 3 job 01 gap 4): a pole with 120 V and no network, and the Sentry 2's 5G modem.
    { id: "gridless-gso-5g-4", name: "5G communications kit, 120 VAC, no solar, Gridless Sentry 0 GSO-5G-4", part: GRIDLESS_SENTRY0_5G, version: 1 },
    { id: "gridless-gsx-h5g-t", name: "5G modem add-on for the Sentry 2, Gridless GSX-H5G-T", part: GRIDLESS_5G_ADDON, version: 1 },
  ];
}
