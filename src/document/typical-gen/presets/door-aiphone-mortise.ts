import type { CableSpec, TypicalSpec } from "../types.ts";
import { AIPHONE_IX_DA } from "./door-aiphone-operator.ts";
import { DOOR_OPERATOR_LOCK_BY_OTHERS } from "./door-plain-mercury.ts";

/**
 * A52: A48's door (OSDP reader, electrified mortise lock with a built-in REX through a power transfer hinge, contact,
 * an automatic operator with entry and exit push-to-open buttons) with an Aiphone IX-DA video door station that
 * releases it through a panel input. KAL-612 fixes 120, blind test set 7 job 02 round 2 gap 7: the engineer's set for
 * a new school puts video intercom door stations at both main entry vestibules, whose doors have card readers in and
 * out, door operators and push buttons by others (task inputs; conformed SE-100 p2), and draws the door lock as an
 * electrified mortise lock with a built-in N/O REX switch through an electrified transfer hinge, on a 2-conductor
 * lock cable (SE-704 p23 detail A03, "Schlage - Electrified L Series"; SE-703 p20 "Single door with contact, card
 * reader, electric mortise lock & built in RTE"). Plot had the IX-DA only on B12 (a maglock) and A50 (a strike).
 *
 * The release: the same set lands the intercom's unlock on an access panel input, "ITG to program for door unlock
 * event" (SE-704 p23, A06), so the station never powers the lock, as A50 and B12 (550 Madison SEC-I p.30). That set
 * takes the contact from an Aiphone IXW-MA relay adapter on the station's CAT 5e; Plot uses the IX-DA's own door
 * release contact, as A50 and B12 do (docs/research/rule-evidence-audit.md, owner's call).
 * IX-DA facts on AIPHONE_IX_DA (door-aiphone-operator.ts): one dry contact printed N/O, COM, N/C, 24 V AC/DC 0.5 A;
 * 802.3af PoE; 3-13/16 x 5-1/16 x 1-5/8 in. Schlage L9000 electrified mortise locks take 12 or 24 VDC, field selectable,
 * with the RX request-to-exit switch built in (as A46).
 */

const STATION_POE: CableSpec = { id: "A1", code: "A1", label: "IC-xx-yy", home: "To PoE Switch", plugTo: "IC", conductors: [] };

/** E1: the door release N/O and COM to a supervised panel input, end-of-line resistors at the station (as A50, B12). */
const STATION_RELEASE: CableSpec = {
  id: "ICR", code: "E1", label: "IC-D-xx-yy", home: "To Access Control Panel (Input)",
  conductors: [
    { color: "Red", to: [{ part: "IC", terminal: "N/O" }], resistor: { ohms: 1000, mode: "series" } },
    { color: "Black", to: [{ part: "IC", terminal: "COM" }], resistor: { ohms: 1000, mode: "parallel", across: "N/O" } },
  ],
};

const A48 = DOOR_OPERATOR_LOCK_BY_OTHERS;
const [a48In, a48Out, a48Fire, ...a48Rest] = A48.notes!.paragraphs;
const box = A48.parts.find((part) => part.id === "JB")!;

export const DOOR_AIPHONE_IX_DA_MORTISE: TypicalSpec = {
  ...A48,
  code: "A52",
  title: "Door Type A52 Layout and Wiring",
  // The reader under the station, as A41 and B12 stand it: the call button keeps the ADA height.
  parts: [
    ...A48.parts.filter((part) => part.id !== "JB").map((part) => (part.id === "CR" ? { ...part, priority: 9, mount: { heightIn: 34, ref: "floor" as const }, dimension: false } : part)),
    AIPHONE_IX_DA,
    box,
  ],
  cables: [...A48.cables, STATION_POE, STATION_RELEASE],
  deviceOrder: ["IC", ...(A48.deviceOrder ?? [])],
  circuitExceptions: [
    ...(A48.circuitExceptions ?? []),
    { key: "exposed:IC", why: "The station's door release contact only asks the panel to open the door. The panel, on the secure side, still switches the lock power supply, and the input is supervised, so a cut or shorted pair reports a fault." },
  ],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      `${a48In} Or a visitor calls from the door station, staff answer at the master station and press its door release: the station's contact closes a supervised input on the panel, and the panel releases the mortise lock and fires the operator. An unanswered call leaves the door locked.`,
      a48Out!,
      a48Fire!,
      ...a48Rest,
      "Program the station's door release contact (Aiphone IX Support Tool), and the panel input to unlock this door and fire the operator in the access control software.",
      "E1 (IC-D): Red N/O, Black COM, to a supervised input on the panel, with its end-of-line resistors at the station. The contact is dry, 24 V at 0.5 A, and never carries lock power.",
      "Door Station: Aiphone IX-DA on PoE (A1, 802.3af), 3-13/16 x 5-1/16 x 1-5/8 in, surface mount. Keep the top of the station 48 in above the floor.",
    ],
  },
};
