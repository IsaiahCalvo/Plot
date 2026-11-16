import type { DoorContext, PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { DOOR_WIRELESS_C1 } from "./door-wireless-c1.ts";
import { DOOR_WIRELESS_C3, LE_DPS } from "./door-wireless-le.ts";
import { AD400_DPS, AD400_LOCK } from "./door-wireless-pim.ts";
import { exitDevice } from "./hardware-locks.ts";

/**
 * More Schlage wireless doors EDC's jobs had to build by hand (KAL-622):
 * - C5, the NDE ENGAGE cylindrical lock on its GWE (Montgomery CC, hub job 81 gap 2; Manchester HS phase 3, hub
 *   job 32 gap 10: the NDEB detail drew the LE). Schlage NDE data sheet: lock, reader, door position sensor and
 *   REX in one unit, 4 AA batteries up to 2 years, ENGAGE gateway "up to 30' in typical building environments",
 *   2-3/4" backset; series NDEB (mobile enabled). Trim drawn from the sheet's stencil (schlage/NDE).
 * - C6 and C7, the AD-400 wireless exit trim on an exit device, one door and a pair (Avon, hub job 05 gap 3: a
 *   pair with AD-400-993S on a Von Duprin 9827 SVR; job 32 gap 10). Schlage AD Series exit trim data sheet 104382:
 *   993R rim, 993S surface vertical rod, 993M mortise; batteries 4 AA; "The proper low current request to exit
 *   switch (RX-LC) is required for AD-300/302 and AD-400/402". The trim sits at the push bar (job 05 gap 3).
 * - C8, the AD-400 on a PIM400-1501, the hub that is its own controller (Type M12) (job 32 gap 10).
 */

const battery = DOOR_WIRELESS_C1.notes!.paragraphs[5]!;

/** Schlage NDEB: ENGAGE cylindrical lock, the reader, REX and door position sensor in the lock. */
export const NDE_LOCK: PartSpec = {
  ...AD400_LOCK,
  keyText: "Schlage, Wireless Lock, NDE Cylindrical with ENGAGE (Bluetooth), Card Reader, REX and Door Position Sensor in the Lock, 4 AA Batteries, NDEB",
  productId: "Schlage NDEB",
  // Exterior escutcheon 3.66 x 4.94 in, 3.31 in projection (Schlage NDE data sheet), drawn from that sheet's stencil.
  size: { w: 3.66, h: 4.94, d: 3.31 },
  stencil: { model: "schlage/NDE", view: "front" },
};

export const DOOR_WIRELESS_C5: TypicalSpec = {
  ...DOOR_WIRELESS_C3,
  code: "C5",
  title: "Door Type C5 Layout and Wiring",
  parts: [{ ...LE_DPS, keyText: "Door Position Sensor, built into the NDE lock", productId: "Schlage NDE DPS (built in)" }, NDE_LOCK],
  notes: {
    heading: "Door Operation",
    paragraphs: DOOR_WIRELESS_C3.notes!.paragraphs.map((p) => p.replace("Schlage LE data sheet 111389", "Schlage NDE data sheet")),
  },
};

/** AD-400 exit trim: the AD-400's outside trim on a 993 exit trim plate, its lever at the push bar. */
export const AD400_EXIT_TRIM: PartSpec = {
  ...AD400_LOCK,
  label: "Wireless Exit Trim",
  keyText: "Schlage, Wireless Exit Trim with Card Reader for an Exit Device, 4 AA Batteries (6 VDC), AD-400-993R-70-MT (993S on surface vertical rods, 993M on mortise)",
  productId: "Schlage AD-400-993R-70-MT",
  // The trim's lever rides the exit device's dogging height: at the push bar's 40 in (Avon, job 05 gap 3).
  mount: { heightIn: 40, ref: "floor" },
  // Exit trim is outside only: the exit side shows the push bar.
  face: "entry",
};

/** The exit device the trim fits, with the RX-LC low-current switch the trim needs (data sheet 104382). */
const EXIT_RX_LC: PartSpec = {
  ...exitDevice({ id: "EX" }),
  terminals: [],
  internals: [],
  keyText: "Exit Device with Low-Current REX Switch (RX-LC), wired to the trim, Von Duprin 98/99",
};

const trimDps: PartSpec = { ...AD400_DPS, keyText: "Door Position Switch, AD-400 option DPS, wired to the trim" };

const trimNotes = (pair: boolean): string[] => [
  "Ingress: The trim reads the card and sends it by radio to its gateway (PIM400-485, Type M4), which passes it to the access control panel over RS-485. A valid card frees the outside lever.",
  "Egress: Free egress at all times by the push bar. The RX-LC switch in the bar tells the trim the bar was pushed (REX).",
  "Fire Alarm Condition: Battery trim, no wire to cut. The exit device latches on every close; the push bar always lets people out.",
  "No Cable: The trim runs on four AA batteries (6 VDC) and talks to its gateway by 900 MHz radio. Pull no cable to the door. Keep it within 200 ft of its PIM400-485 (Type M4) through normal walls, on the same floor.",
  "Exit Device: Order the trim to suit it: 993R for a rim device, 993S for surface vertical rods, 993M for a mortise device. The device needs the low-current RX-LC switch (AD Series exit trim data sheet 104382).",
  ...(pair ? ["Pair of Doors: The trim and its door position switch go on the active leaf. The inactive leaf keeps its own exit device."] : []),
  battery,
];

export const DOOR_WIRELESS_C6: TypicalSpec = {
  ...DOOR_WIRELESS_C1,
  code: "C6",
  title: "Door Type C6 Layout and Wiring",
  parts: [trimDps, AD400_EXIT_TRIM, EXIT_RX_LC],
  notes: { heading: "Door Operation", paragraphs: trimNotes(false) },
};

export const DOOR_WIRELESS_C7: TypicalSpec = {
  ...DOOR_WIRELESS_C6,
  code: "C7",
  title: "Door Type C7 Layout and Wiring",
  context: { ...(DOOR_CTX as DoorContext), opening: "pair", widthIn: 72 },
  parts: [trimDps, AD400_EXIT_TRIM, EXIT_RX_LC].map((p) => ({ ...p, leaf: "active" as const })),
  notes: { heading: "Door Operation", paragraphs: trimNotes(true) },
};

export const DOOR_WIRELESS_C8: TypicalSpec = {
  ...DOOR_WIRELESS_C1,
  code: "C8",
  title: "Door Type C8 Layout and Wiring",
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: The lock reads the card and sends it by radio to its hub (PIM400-1501, Type M12), whose own controller decides and unlocks the outside lever. No access control panel is wired.",
      ...DOOR_WIRELESS_C1.notes!.paragraphs.slice(1, 4),
      "Gateway: Keep the lock within 200 ft of its PIM400-1501 (Type M12) through normal walls, on the same floor. One hub serves up to 16 AD-400 locks (Schlage PIM400 data sheet 104447).",
      battery,
    ],
  },
};
