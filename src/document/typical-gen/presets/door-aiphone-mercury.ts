import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_STRIKE } from "./door-strike.ts";
import { AIPHONE_IX_DV } from "./door-aiphone.ts";

/**
 * A41: a card reader door on a Mercury panel (i-PRO MonitorCast) whose Aiphone IX-DV door station releases it through
 * a panel input. EDC's OWNCS design (Rev G, Option A, 11-17-2026, blind test 2 job 09), SEC-K01 p.8: "The IX-DV
 * built-in contact signals the MR52 in MDF 106. The MR52 operates the lock power supply." REL-1-01, "IX-DV contact ...
 * MR52 supervised input", one pair of a 50 ft field link; IC-1-01 on a CAT6A to the closet switch. Staff answer at the
 * IX-MV7-W in the office. The station's own relay never powers the lock, so the release stays on the secure side
 * (the panel decides), and an unanswered call leaves the door locked (task notes on the same design).
 *
 * The door itself is A5: reader, contact, REX motion sensor and a fail-secure strike, the strike on the lock power
 * supply's output. Aiphone facts: IX-DV Technical Spec (two Form C outputs, COM1 NO1 NC1 and COM2 NO2 NC2, 24 VAC/VDC
 * 1 A) and Data Sheet (PoE 802.3af Class 0, 5.28 W), docs/reference/products/aiphone.md.
 */

const STATION_POE: CableSpec = { id: "A1", code: "A1", label: "IC-xx-yy", home: "To PoE Switch", plugTo: "IC", conductors: [] };

/** E1: output 1 NO and COM to a supervised input on the panel's reader board (EDC: "MR52 supervised input"). */
const STATION_RELEASE: CableSpec = {
  id: "E1", code: "E1", label: "IC-D-xx-yy", home: "To Access Control Panel (Input)",
  conductors: [
    { color: "Red", to: [{ part: "IC", terminal: "NO1" }], resistor: { ohms: 1000, mode: "series" } },
    { color: "Black", to: [{ part: "IC", terminal: "COM1" }], resistor: { ohms: 1000, mode: "parallel", across: "NO1" } },
  ],
};

/**
 * The strike, as an allowance like the job's other locks: OWNCS's calculator buys every lock as an allowance, and its
 * Recommended Parts sheet lists the HES 1006-630 as the standard recessed strike (rows 22 to 24). A41 drew it by others,
 * so one door in an allowance job was not an allowance (blind test 2 round 5, job 09 gap 4).
 */
const STRIKE_ALLOWANCE = (part: PartSpec): PartSpec => ({ ...part, keyText: "Electric Strike, fail secure, HES 1006-630 (allowance)", productId: "HES 1006-630", byOthers: false });

export const DOOR_AIPHONE_IX_DV_MERCURY: TypicalSpec = {
  ...DOOR_STRIKE,
  code: "A41",
  title: "Door Type A41 Layout and Wiring",
  // The reader under the station, as A14 stands a reader under its TD52: the call button keeps the ADA height.
  parts: [...DOOR_STRIKE.parts.filter((part) => part.id !== "JB").map((part) => (part.id === "CR" ? { ...part, priority: 9, mount: { heightIn: 34, ref: "floor" as const }, dimension: false } : part.id === "ES" ? STRIKE_ALLOWANCE(part) : part)), AIPHONE_IX_DV, DOOR_STRIKE.parts.find((part) => part.id === "JB")!],
  cables: [...DOOR_STRIKE.cables, STATION_POE, STATION_RELEASE],
  deviceOrder: ["IC", "CR", "ES", "REX", "DC"],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Tap a valid card on the reader. Or a visitor calls from the door station, staff answer at the master station and press its door release: the station's output 1 closes a supervised input on the panel, and the panel switches the lock power supply, which releases the strike. An unanswered call leaves the door locked.",
      "Egress: Free egress at all times by mechanical hardware. The REX motion sensor shunts the door contact.",
      "Fire Alarm Condition: The fail-secure strike stays locked from the entry side. You can still exit freely.",
      "Program the station's output 1 for door release (Aiphone IX Support Tool), and the panel input to unlock this door (MonitorCast).",
      "E1: Red NO1, Black COM1, to a supervised input on the panel's reader board, with its end-of-line resistors at the station. The station's contact is dry, 24 V at 1 A, and never carries lock power.",
      "Door Station: Aiphone IX-DV on PoE (A1, 802.3af Class 0, 5.28 W), 4-1/2 x 8-1/16 x 2-1/16 in. Keep the call button within ADA reach.",
    ],
  },
  circuitExceptions: [
    { key: "exposed:IC", why: "The station's output 1 only asks the panel to open the door (EDC's OWNCS SEC-K01: the MR52 operates the lock power supply). The panel, on the secure side, still switches the lock, and the input is supervised, so a cut or shorted pair reports a fault." },
  ],
};
