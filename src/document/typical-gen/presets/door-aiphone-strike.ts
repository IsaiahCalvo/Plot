import type { CableSpec, TypicalSpec } from "../types.ts";
import { AIPHONE_IX_DA } from "./door-aiphone-operator.ts";
import { DOOR_AIPHONE_IX_DV_MERCURY } from "./door-aiphone-mercury.ts";

/**
 * A50: A41's strike door with the Aiphone IX-DA in place of the IX-DV. Blind test set 6, job 04 round 4 gap 9: 550
 * Madison's intercom schedule (SEC-K01, p.53) puts an "IX-DA" substation at D-01A-07A and D-01-05C, and its door
 * schedule (p.55) has both doors fail-secure with an A1 for the station (1A-07A: "L, A1, D1"; 1-05C: "L, C1, D1(3),
 * A1"). Plot had the IX-DA only on B12, a maglock door, so the strike doors stayed on the IX-DV.
 *
 * The release is a panel input, as A41 and B12: Madison's AMAG I/O lists land each station's unlock on an input of its
 * door's board ("ic_D-SC1-10B_unlock, Intercom Station", SEC-I p.30). IX-DA facts are on AIPHONE_IX_DA
 * (door-aiphone-operator.ts): one dry door release contact printed N/O, COM, N/C, 24 V AC/DC at 0.5 A; 802.3af PoE.
 */

/** E1: the door release N/O and COM to a supervised panel input, end-of-line resistors at the station (as B12). */
const STATION_RELEASE: CableSpec = {
  id: "E1", code: "E1", label: "IC-D-xx-yy", home: "To Access Control Panel (Input)",
  conductors: [
    { color: "Red", to: [{ part: "IC", terminal: "N/O" }], resistor: { ohms: 1000, mode: "series" } },
    { color: "Black", to: [{ part: "IC", terminal: "COM" }], resistor: { ohms: 1000, mode: "parallel", across: "N/O" } },
  ],
};

const A41 = DOOR_AIPHONE_IX_DV_MERCURY;

export const DOOR_AIPHONE_IX_DA_STRIKE: TypicalSpec = {
  ...A41,
  code: "A50",
  title: "Door Type A50 Layout and Wiring",
  parts: A41.parts.map((part) => (part.id === "IC" ? AIPHONE_IX_DA : part)),
  cables: A41.cables.map((cable) => (cable.id === "E1" ? STATION_RELEASE : cable)),
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Tap a valid card on the reader. Or a visitor calls from the door station, staff answer at the master station and press its door release: the station's contact closes a supervised input on the panel, and the panel switches the lock power supply, which releases the strike. An unanswered call leaves the door locked.",
      "Egress: Free egress at all times by mechanical hardware. The REX motion sensor shunts the door contact.",
      "Fire Alarm Condition: The fail-secure strike stays locked from the entry side. You can still exit freely.",
      "Program the station's door release contact (Aiphone IX Support Tool), and the panel input to unlock this door in the access control software.",
      "E1 (IC-D): Red N/O, Black COM, to a supervised input on the panel, with its end-of-line resistors at the station. The contact is dry, 24 V at 0.5 A, and never carries lock power.",
      "Door Station: Aiphone IX-DA on PoE (A1, 802.3af), 3-13/16 x 5-1/16 x 1-5/8 in, surface mount. Keep the top of the station 48 in above the floor.",
    ],
  },
  circuitExceptions: [
    { key: "exposed:IC", why: "The station's door release contact only asks the panel to open the door. The panel, on the secure side, still switches the lock power supply, and the input is supervised, so a cut or shorted pair reports a fault." },
  ],
};
