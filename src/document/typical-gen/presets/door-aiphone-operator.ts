import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_MAGLOCK_OPERATOR } from "./door-pair-mercury.ts";

/**
 * B12: B11's maglock door with a door operator, plus an Aiphone IX-DA video door station that releases it through a
 * panel input. Blind test set 6, job 04 gap 4: 550 Madison's doors SC1-10B and C-13A are Schneider's door type E1
 * (SEC-L07, p.61: "Magnetic Lock (By Others)", "Door Operator (By Others)", entry and exit push-to-open buttons, and a
 * "Video Intercom Station, See Note 2"), and the intercom schedule (p.53) names the station "Video Door Substation,
 * IX-DA" with an IX-MV master. The release is a panel input, not the station's relay on the lock: the AMAG I/O list
 * (p.30) lands "ic_D-SC1-10B_unlock, Intercom Station" on an input of the door's board, the same as EDC's A41 (OWNCS
 * SEC-K01 p.8, "The IX-DV built-in contact signals the MR52").
 *
 * Aiphone IX-DA facts (aiphone.com, read 2026-11-26): "IX-DA, IX-BA Spec Sheet" (code 0416): 802.3af PoE, one door
 * release dry contact printed "N/O, COM, N/C", 24 V AC/DC 500 mA, a call-in contact input, surface mount, IP55,
 * 5-1/16 in H x 3-13/16 in W x 1-5/8 in D. Aiphone's "IX-DA Technical Specifications" page rates the contact 1 A, form C;
 * the notes give the lower 0.5 A. PoE class and watts are not published, so the station is drawn as Class 0 (12.95 W),
 * the most an 802.3af port gives.
 */

/** Aiphone IX-DA, the IX Series vandal-resistant video door station, surface mount. */
export const AIPHONE_IX_DA: PartSpec = {
  id: "IC",
  kind: "intercom",
  label: "Video Door Station",
  keyText: "IX Series Video Door Station, Aiphone IX-DA, surface mount",
  productId: "Aiphone IX-DA",
  size: { w: 3.81, h: 5.06, d: 1.63 },
  poe: { class: 0, watts: 12.95 },
  // The top of the station 48 in above the floor, inside ADA reach, as EDC keeps its other door stations.
  mount: { heightIn: 45.5, ref: "floor" },
  slot: "wallLatch",
  face: "entry",
  operable: true,
  priority: 10,
  dimension: true,
  terminalBlocks: true,
  terminals: [
    { name: "PoE", text: "LAN", jack: "rj45", role: "data" },
    { name: "N/O", role: "relayNO", contact: "Door Release" },
    { name: "COM", role: "relayC", contact: "Door Release" },
    { name: "N/C", role: "relayNC", contact: "Door Release" },
  ],
};

export const STATION_POE: CableSpec = { id: "A1", code: "A1", label: "IC-xx-yy", home: "To PoE Switch", plugTo: "IC", conductors: [] };

/** E1: the door release N/O and COM to a supervised panel input, end-of-line resistors at the station (as A41). */
export const STATION_RELEASE: CableSpec = {
  id: "ICR", code: "E1", label: "IC-D-xx-yy", home: "To Access Control Panel (Input)",
  conductors: [
    { color: "Red", to: [{ part: "IC", terminal: "N/O" }], resistor: { ohms: 1000, mode: "series" } },
    { color: "Black", to: [{ part: "IC", terminal: "COM" }], resistor: { ohms: 1000, mode: "parallel", across: "N/O" } },
  ],
};

const B11 = DOOR_MAGLOCK_OPERATOR;
const [b11In, b11Out, b11Fire, ...b11Rest] = B11.notes!.paragraphs;
const box = B11.parts.find((part) => part.id === "JB")!;

export const DOOR_AIPHONE_IX_DA_OPERATOR: TypicalSpec = {
  ...B11,
  code: "B12",
  title: "Door Type B12 Layout and Wiring",
  // The reader under the station, as A41 stands it: the call button keeps the ADA height.
  parts: [
    ...B11.parts.filter((part) => part.id !== "JB").map((part) => (part.id === "CR" ? { ...part, priority: 9, mount: { heightIn: 34, ref: "floor" as const }, dimension: false } : part)),
    AIPHONE_IX_DA,
    box,
  ],
  cables: [...B11.cables, STATION_POE, STATION_RELEASE],
  deviceOrder: ["IC", ...(B11.deviceOrder ?? [])],
  circuitExceptions: [
    ...(B11.circuitExceptions ?? []),
    { key: "exposed:IC", why: "The station's door release contact only asks the panel to open the door. The panel, on the secure side, still switches the lock power supply, and the input is supervised, so a cut or shorted pair reports a fault." },
  ],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      `${b11In} Or a visitor calls from the door station, staff answer at the master station and press its door release: the station's contact closes a supervised input on the panel, and the panel releases the magnetic lock. An unanswered call leaves the door locked.`,
      b11Out!,
      b11Fire!,
      ...b11Rest,
      "Program the station's door release contact (Aiphone IX Support Tool), and the panel input to unlock this door in the access control software.",
      "E1 (IC-D): Red N/O, Black COM, to a supervised input on the panel, with its end-of-line resistors at the station. The contact is dry, 24 V at 0.5 A, and never carries lock power.",
      "Door Station: Aiphone IX-DA on PoE (A1, 802.3af), 3-13/16 x 5-1/16 x 1-5/8 in, surface mount. Keep the top of the station 48 in above the floor.",
    ],
  },
};
