import { cableTypeIdFor } from "./cable-types.ts";
import type { CableSpec } from "./device-links.ts";
import { DOOR_2N_VERSO, INTERCOM_2N_MASTER } from "./typical-gen/presets/door-2n.ts";
import { DOOR_AIPHONE_IX_DA_OPERATOR } from "./typical-gen/presets/door-aiphone-operator.ts";
import { DOOR_AIPHONE_IX_DA_STRIKE } from "./typical-gen/presets/door-aiphone-strike.ts";
import { DOOR_AIPHONE_IX_DA_MORTISE } from "./typical-gen/presets/door-aiphone-mortise.ts";
import { DOOR_GATE_TRIGGER } from "./typical-gen/presets/door-gate-trigger.ts";
import { DOOR_LOCK_ONLY, DOOR_OPERATOR_LOCK_BY_OTHERS, DOOR_READER_ONLY } from "./typical-gen/presets/door-plain-mercury.ts";
import { DOOR_LOCAL_ALARM, DOOR_STRIKE_ONLY } from "./typical-gen/presets/door-strike-only.ts";
import { DOOR_TAMPER_E5 } from "./typical-gen/presets/door-tamper-e5.ts";
import { DOOR_MAGLOCK_OPERATOR, DOOR_PAIR_MULTIPOINT, DOOR_PAIR_TWO_LOCKS } from "./typical-gen/presets/door-pair-mercury.ts";
import { ELEVATOR_FLOOR_RELAYS } from "./typical-gen/presets/reader-elevator-relay.ts";
import { TURNSTILE } from "./typical-gen/presets/turnstile.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";
import { networkTypical } from "./typicals-builtin-network.ts";
import type { Typical, TypicalPart } from "./typicals.ts";

/**
 * Door, entry and intercom Typicals for dry-relay panels (Mercury, Lenel, AMAG) from blind test set 6 (KAL-612 fixes
 * 89): the turnstile lane, elevator floor relays, plain doors built by hand from wiring files, and the 2N IP line.
 * Sources are on each wiring preset.
 */

type Row = Omit<TypicalPart, "key">;
const row = (description: string, maker = "", partNumber = "", extra: Partial<TypicalPart> = {}): Row => ({ description, maker, partNumber, byOthers: false, ...extra });
const others = (description: string, extra: Partial<TypicalPart> = {}): Row => row(description, "", "", { byOthers: true, ...extra });
const cables = (...codes: string[]): CableSpec => ({ kind: "list", items: codes.map((code) => ({ cableTypeId: cableTypeIdFor(code), count: 1 })) });
const counted = (...items: [string, number][]): CableSpec => ({ kind: "list", items: items.map(([code, count]) => ({ cableTypeId: cableTypeIdFor(code), count })) });

function door(family: string, number: number, subtitle: string, rows: Row[], wiring: TypicalSpec, cable: CableSpec, labelRule = "CR-D-xx-yy"): Typical {
  const [ingress, egress, fireAlarm] = (wiring.notes?.paragraphs ?? []).map((p) => p.replace(/^[^:]+:\s*/, ""));
  const id = `lib-door-${family.toLowerCase()}${number}`;
  return {
    id,
    kind: "door",
    family,
    number,
    title: "Layout and Wiring",
    subtitle,
    drawing: { kind: "generated", generator: "typical-gen", spec: null },
    parts: rows.map((one, index) => ({ key: index + 1, ...one })),
    operation: { ingress: ingress ?? "", egress: egress ?? "", fireAlarm: fireAlarm ?? "" },
    notes: ["Cable Label: xx-Floor Number, yy-Device Number.", ...(wiring.notes?.paragraphs.slice(3) ?? [])],
    defaultCable: cable,
    cableLabelRule: labelRule,
    pinned: false,
    library: { id, version: 1 },
    wiring,
  };
}

const CONTACT = row("Door Contact", "GRI", "4460A");
// The OSDP reader on a dry-relay panel door: Schlage's MT11, as EDC buys it on its Mercury doors (A33 OCVTS Jackson,
// hub job 168; A38 Linden garage calculator; A49). "Card Reader, OSDP" with no model printed TBD on the BOM's lead row of
// every Mercury door (blind test set 10 job 02: A48, A52 and A59 doors, 21 readers TBD). Swap it with typical swap-part.
export const MERCURY_READER_ROW: Row = row("Multi-Technology Mullion Card Reader, OSDP", "Schlage", "MT11");
const READER = MERCURY_READER_ROW;
const MORTISE = others("Electrified Mortise Lock with REX Switch");
const HINGE = others("Electrified Power Transfer Hinge");
const BOX = others("Junction Box");
const OPERATOR_ROWS = [others("Automatic Door Operator"), others("Push to Open Button, Entry and Exit", { qty: 2 })];

// A46 has no reader, whose "+24 VDC" says the door's voltage on A1: the lock row says it (Schlage L9000 electrified
// mortise locks take 12 or 24 VDC, field selectable; 550 Madison A3 p.56: "To Lock Power Supply", fail safe on a fire alarm).
const MORTISE_SUPPLY = others("Electrified Mortise Lock with REX Switch, 12/24 VDC, fail-safe");
export const BUILTIN_A46 = door("A", 46, "Locked Door, No Reader, Electrified Lock with REX Switch, Door Contact, Fire Alarm Release", [CONTACT, MORTISE_SUPPLY, HINGE, BOX], DOOR_LOCK_ONLY, cables("L2", "L3", "L4"), "DC-D-xx-yy");
export const BUILTIN_A47 = door("A", 47, "Card Reader and Door Contact, No Lock (Monitor Only)", [CONTACT, READER, BOX], DOOR_READER_ONLY, cables("L1", "L3"));
export const BUILTIN_A48 = door("A", 48, "Card Reader Door, Automatic Door Operator and Push to Open Buttons, Lock by Others", [CONTACT, READER, MORTISE, HINGE, BOX, ...OPERATOR_ROWS], DOOR_OPERATOR_LOCK_BY_OTHERS, counted(["L", 1], ["D1", 3]));
export const BUILTIN_A49 = door("A", 49, "Card Reader Door, 2N IP Verso Door Station Released through a Panel Input, Electric Strike, REX Motion Sensor", [
  CONTACT,
  row("Multi-Technology Mullion Card Reader", "Schlage", "MT11"),
  row("Request-to-exit Motion Sensor", "Bosch", "DS160"),
  row("Electric Strike, fail secure, recessed (allowance)", "HES", "1006-630"),
  row("IP Video Intercom Door Station, 1 Module, Surface Frame", "2N", "IP Verso"),
  BOX,
], DOOR_2N_VERSO, cables("L", "A1", "E1"));

export const BUILTIN_B9 = door("B", 9, "Pair of Doors, Card Reader, Electrified Lock with REX Switch on Each Leaf, Two Door Contacts", [
  { ...CONTACT, perLeaf: true }, READER, { ...MORTISE, perLeaf: true }, { ...HINGE, perLeaf: true }, BOX,
], DOOR_PAIR_TWO_LOCKS, counted(["L", 1], ["L4", 1]));
export const BUILTIN_B10 = door("B", 10, "Pair of Doors, Card Reader, Multipoint Lock with REX Switch, Two Door Contacts", [
  { ...CONTACT, qty: 2 }, READER, others("Multipoint Lock with REX Switch"), HINGE, BOX,
], DOOR_PAIR_MULTIPOINT, cables("L"));
export const BUILTIN_B11 = door("B", 11, "Card Reader Door, Maglock on the Lock Power Supply, Automatic Door Operator and Push to Open Buttons", [
  CONTACT, READER, others("Magnetic Lock, fail-safe"), row("Request-to-exit Motion Sensor", "Bosch", "DS160"),
  row("Request-to-exit Push Button, Pneumatic Time Delay, Form Z", "Alarm Controls", "TS-14"), BOX, ...OPERATOR_ROWS,
], DOOR_MAGLOCK_OPERATOR, counted(["L", 1], ["D1", 3]));

/** B12: B11 with an Aiphone IX-DA door station released through a panel input (door-aiphone-operator.ts; 550 Madison E1). */
export const BUILTIN_B12 = door("B", 12, "Card Reader Door, Maglock, Automatic Door Operator and Push to Open Buttons, Aiphone IX-DA Door Station Released through a Panel Input", [
  CONTACT, READER, others("Magnetic Lock, fail-safe"), row("Request-to-exit Motion Sensor", "Bosch", "DS160"),
  row("Request-to-exit Push Button, Pneumatic Time Delay, Form Z", "Alarm Controls", "TS-14"), ...OPERATOR_ROWS,
  row("IX Series Video Door Station, Surface Mount", "Aiphone", "IX-DA"), BOX,
], DOOR_AIPHONE_IX_DA_OPERATOR, counted(["L", 1], ["D1", 3], ["A1", 1], ["E1", 1]));

/** A50: A41's strike door with the Aiphone IX-DA, as 550 Madison's 1A-07A and 1-05C (door-aiphone-strike.ts). */
export const BUILTIN_A50 = door("A", 50, "Card Reader Door, Aiphone IX-DA Door Station Released through a Panel Input, Electric Strike, REX Motion Sensor", [
  CONTACT,
  READER,
  row("Request-to-exit Motion Sensor", "Bosch", "DS160"),
  row("Electric Strike, fail secure, recessed (allowance)", "HES", "1006-630"),
  row("IX Series Video Door Station, Surface Mount", "Aiphone", "IX-DA"),
  BOX,
], DOOR_AIPHONE_IX_DA_STRIKE, cables("L", "A1", "E1"));

/** A52: A48's mortise lock door and operator with the Aiphone IX-DA released through a panel input (door-aiphone-mortise.ts). */
export const BUILTIN_A52 = door("A", 52, "Card Reader Door, Electrified Mortise Lock with REX Switch, Automatic Door Operator and Push to Open Buttons, Aiphone IX-DA Door Station Released through a Panel Input", [
  CONTACT, READER, MORTISE, HINGE, ...OPERATOR_ROWS,
  row("IX Series Video Door Station, Surface Mount", "Aiphone", "IX-DA"), BOX,
], DOOR_AIPHONE_IX_DA_MORTISE, counted(["L", 1], ["D1", 3], ["A1", 1], ["E1", 1]));

/** D4: a reader that opens an existing gate or overhead door through its operator, as 550 Madison's I1 (door-gate-trigger.ts). */
export const BUILTIN_D4 = door("D", 4, "Long Range Card Reader Opens an Existing Gate or Overhead Door Operator, No Lock", [
  row("Long Range Card Reader"),
  row("Junction Box"),
  others("Existing Gate or Overhead Door Operator"),
], DOOR_GATE_TRIGGER, cables("L1", "D1"));

/** G1: its key lists the drawing's own parts; the relay board is the panel's (reader-elevator-relay.ts). */
export const BUILTIN_G1 = door("G", 1, "Elevator Cab Card Reader, Floor Enable Relays on a Relay Output Board", [
  row("Card Reader, OSDP, in the elevator cab's car station"),
  BOX,
  others("Elevator Interface Panel, one floor enable pair per floor"),
], ELEVATOR_FLOOR_RELAYS, cables("L1", "E1"), "CR-EL-xx-yy");

/**
 * T1's cables each take their own tag letters, so the five lanes' six cables never share a tag: 550 Madison prints
 * TS-PEDX-IN, TS-PEDX-OUT, TS-PEDX-IN-VALID, TS-PEDX-OUT-VALID, FACP and TS-PED1-IN-Alarm (SEC-T04, p.76), the same on
 * every lane, which `plot check` fails (five cables share one tag). The preset keeps Madison's words for its scene test.
 */
const LANE_LABELS: Readonly<Record<string, string>> = { L1: "TSN-xx-yy", L1X: "TSX-xx-yy", VI: "TSNV-xx-yy", VO: "TSXV-xx-yy", FA: "TSFA-xx-yy", D1: "TSAL-xx-yy" };
const LANE: TypicalSpec = { ...TURNSTILE, cables: TURNSTILE.cables.map((one) => ({ ...one, label: LANE_LABELS[one.id] ?? one.label })) };

/** T1: one turnstile lane, a reader each way, the lane's control I/O on the panel (550 Madison SEC-T01 to T05). */
export const BUILTIN_T1 = door("T", 1, "Turnstile Lane, Entry and Exit Card Readers, Lane Control to the Panel", [
  row("Card Reader, OSDP, Entry", "", "", { qty: 1 }),
  row("Card Reader, OSDP, Exit", "", "", { qty: 1 }),
  others("Turnstile Pedestals and Lane Controller (by turnstile maker)"),
  BOX,
], LANE, counted(["L1", 2], ["E1", 2], ["E2", 1], ["D1", 1]), "TS-xx-yy");

export const BUILTIN_K2: Typical = { ...networkTypical(INTERCOM_2N_MASTER), id: "lib-intercom-k2", kind: "intercom", subtitle: "2N Indoor Touch 2.0 Master Station, Desk Stand, PoE", library: { id: "lib-intercom-k2", version: 1 } };

/** A51: a strike door with no reader, a contact and the strike on the lock supply (door-strike-only.ts; St. Joseph AC2). */
export const BUILTIN_A51 = door("A", 51, "Locked Door, No Reader, Electric Strike, Door Contact", [
  CONTACT,
  row("Electric Strike, 12/24 VDC, fail-secure", "Von Duprin", "6000 Series"),
  BOX,
], DOOR_STRIKE_ONLY, cables("L3", "L4"), "DC-D-xx-yy");

/** E4: a local door alarm on the door's contact, reporting to the panel (door-strike-only.ts; Yonkers CS 35 iLDA). */
export const BUILTIN_E4 = door("E", 4, "Local Door Alarm, Door Contact, Alarm and Bypass to Panel Inputs, Shunt from a Panel Output", [
  CONTACT,
  row("Local Door Alarm, Sounder and Keyswitch, 12/24 VDC, 2-Gang Box", "Nu2 Systems", "iLDA"),
  BOX,
], DOOR_LOCAL_ALARM, cables("D2"), "DA-D-xx-yy");

/**
 * E5: a tamper switch on an enclosure or rack door, on a panel input as a monitor point (door-tamper-e5.ts; blind test
 * set 8 job 04). Its title, riser line and labor read it as a tamper switch, not a door (isTamperTypical).
 */
export const BUILTIN_E5: Typical = {
  ...door("E", 5, "On an Enclosure or Rack Door, Wired to a Panel Input", [row("Tamper Switch, Plunger, Closed Loop, Frame Mount in the Enclosure or Rack", "GRI", "TS-20")], DOOR_TAMPER_E5, cables("L3"), "TS-xx-yy"),
  title: "Detail",
  operation: {
    ingress: "No door: the switch watches the enclosure or rack door.",
    egress: "Opening the enclosure or rack door opens the switch, and the access control system reports a tamper alarm.",
    fireAlarm: "A fire alarm changes nothing at this switch.",
  },
  notes: ["Cable Label: xx-Floor Number, yy-Device Number.", ...(DOOR_TAMPER_E5.notes?.paragraphs.map((note) => note.replace(/^\d+\.\s*/, "")) ?? [])],
};

/** A Typical drawn from E5 (a job's copy keeps the library id): a tamper switch, not a door. */
export const isTamperTypical = (typical: Pick<Typical, "library" | "wiring"> | null | undefined): boolean =>
  typical?.library?.id === "lib-door-e5" || !!typical?.wiring?.parts.some((part) => part.label === "Tamper Switch");

export const BUILTIN_PLAIN_DOORS: readonly Typical[] = [BUILTIN_A46, BUILTIN_A47, BUILTIN_A48, BUILTIN_A49, BUILTIN_B9, BUILTIN_B10, BUILTIN_B11, BUILTIN_B12, BUILTIN_A50, BUILTIN_D4, BUILTIN_G1, BUILTIN_T1, BUILTIN_A51, BUILTIN_E4, BUILTIN_A52, BUILTIN_E5];
