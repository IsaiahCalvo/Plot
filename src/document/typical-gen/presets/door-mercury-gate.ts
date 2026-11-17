import type { CableSpec, DoorContext, PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_RIM_STRIKE } from "./door-rim-exit.ts";
import { ELECTRIC_STRIKE } from "./hardware-locks.ts";
import { GRI_4460A } from "./verkada-alarm-parts.ts";

/**
 * A38: a pedestrian gate on a dry-relay panel (Mercury, i-PRO MonitorCast), the gate's own electrified lock by the
 * fencing contractor (City of Linden Municipal Garage, ClickUp job 173 gap 2). EDC's gate add-on (drawing
 * "Municipal garage access control gate addon0426", REV A, and its calculator, 4/30/26) buys a Schlage MT11 at the
 * gate and a GRI 4460A contact; "Electrified gate provided by fencing contractor. EDC to install new MT11 reader and
 * provide and install all new wiring", the composite cable carrying "reader data, lock/strike control, door position
 * sensor/ajar switch, and any required power". The calculator's door has no REX and no locking hardware of EDC's.
 *
 * A33's reader and lock runs (the MT11 on the panel's OSDP reader port, the lock on the lock power supply's output
 * switched by the door relay), with the gate's lock by others in place of the HES 9500, and no exit device, EPT or
 * REX. GRI 4460A: a closed loop switch set (closed while the magnet is beside it), supervised as A5's contact.
 */

const A33 = DOOR_RIM_STRIKE;
const a33 = (id: string): PartSpec => A33.parts.find((part) => part.id === id)!;
const a33Cable = (id: string): CableSpec => A33.cables.find((cable) => cable.id === id)!;

/** The gate's electrified lock: the fencing contractor's, fed and switched from the panel's lock power supply. */
const GATE_LOCK: PartSpec = {
  ...ELECTRIC_STRIKE,
  label: "Electrified Gate Lock",
  nameLines: ["Electrified", "Gate Lock"],
  keyText: "Electrified Gate Lock, 12/24 VDC (by fencing contractor)",
  productId: "Electrified gate lock (by others)",
  byOthers: true,
  internals: [{ kind: "coil", terminals: ["+", "-"], caption: "Lock" }],
};

const GATE_CONTACT: PartSpec = {
  ...GRI_4460A,
  ...a33("DC"),
  label: "Gate Contact",
  nameLines: ["Gate Contact", "(GRI 4460A)"],
  keyText: "GRI, Gate Position Contact, Surface Mount, Aluminum, Closed Loop, 4460A",
  productId: "GRI 4460A",
  size: GRI_4460A.size,
  // GRI prints no lead names: A and B, closed while the gate is shut.
  terminals: GRI_4460A.terminals.map(({ text: _text, kind: _kind, ...terminal }) => terminal),
  internals: GRI_4460A.internals,
  boxNote: "When the gate is closed",
};

/** L3: the contact's two leads, closed while the gate is shut, with A5's 1k series and 1k parallel resistors. */
const GATE_L3: CableSpec = {
  ...a33Cable("L3"),
  conductors: [
    { color: "Red", to: [{ part: "DC", terminal: "A" }], resistor: { ohms: 1000, mode: "series" } },
    { color: "Black", to: [{ part: "DC", terminal: "B" }], resistor: { ohms: 1000, mode: "parallel", across: "A" } },
  ],
};

const CABLES: CableSpec[] = [a33Cable("L1"), GATE_L3, a33Cable("L4")];

export const DOOR_MERCURY_GATE: TypicalSpec = {
  ...A33,
  code: "A38",
  title: "Door Type A38 Layout and Wiring",
  // A gate in a fence outdoors: no ceiling, the runs come up out of the ground in conduit (D2's way).
  context: { ...(A33.context as DoorContext), opening: "gate", noCeiling: true },
  parts: [GATE_CONTACT, a33("CR"), { ...GATE_LOCK, elevation: a33("ES").elevation }, a33("JB")],
  cables: CABLES,
  deviceOrder: ["CR", "ES", "DC"],
  notes: {
    heading: "Gate Operation",
    paragraphs: [
      "Ingress: Valid card read switches the lock power supply's output and releases the gate's lock.",
      "Egress: Free egress by the gate's own hardware (by the fencing contractor). No request-to-exit.",
      "Fire Alarm Condition: The gate's lock stays as its maker set it (fail-safe or fail-secure), by the fencing contractor.",
      "Gate Lock: The electrified gate and its lock are the fencing contractor's. Confirm its voltage and current with them, and set the lock power supply's output to match. L4 runs from that output to the lock.",
      "Run the composite cable from the gate to the panel in conduit, in cable rated for outdoor and wet locations. Cross the hinge to the gate leaf in an armored door loop (by the fencing contractor).",
    ],
  },
};
