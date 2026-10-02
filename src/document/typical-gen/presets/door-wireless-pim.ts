import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { SUPPLY_PAIR } from "./door-a1.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { PANEL, controllerTerminations } from "./door-verkada-parts.ts";

/**
 * C2: a Schlage AD-400 wireless lock on a Schlage PIM400-485 panel interface
 * module, the PIM wired to a Verkada AC12 (or AC42) over RS-485. ClickUp gap 8
 * (docs/reference/edc-project-gaps.md). Sources and page numbers:
 * docs/ui/build-v3/typical-gen/wireless-lock-vape.md.
 *
 * The lock carries its own reader, request-to-exit switch (inside lever) and
 * door position switch (AD-400 data sheet 104446 p.1), runs on four AA
 * batteries (user guide 104387 p.12) and talks to the PIM by 900 MHz radio.
 * No wire goes to the door. The PIM is the only wired part: a G2 data pair on
 * the PIM's TDA- and RDB+, and an E2 power pair on its POWER block.
 */

/** Schlage AD-400 cylindrical, multi-tech reader: the whole door kit in one lock. No wires: batteries and radio. */
export const AD400_LOCK: PartSpec = {
  id: "LK",
  kind: "lock",
  label: "Wireless Lock",
  keyText: "Schlage, Wireless Lock with Card Reader, REX and Door Position Switch, AD-400-CY-70-MT",
  productId: "Schlage AD-400-CY-70-MT",
  // Outside escutcheon, about 3 x 11-1/2 in (drawn size; Schlage's template was not read).
  size: { w: 3, h: 11.5, d: 2.75 },
  // Lever 38 in AFF to its centre, the common cylindrical prep, inside ADA's 34-48 in hardware band.
  mount: { heightIn: 38, ref: "floor" },
  slot: "latchEdge",
  face: "both",
  operable: true,
  elevation: { conduit: false },
  terminals: [],
};

/** The lock's door position switch (option DPS): switch in the door, magnet in the frame, white leads to the lock board. */
export const AD400_DPS: PartSpec = {
  id: "DPS",
  kind: "doorContact",
  label: "Door Position Switch",
  keyText: "Door Position Switch, AD-400 option DPS, wired to the lock",
  productId: "Schlage AD-400 DPS option",
  size: { w: 1, h: 1, d: 1 },
  mount: { heightIn: -0.3, ref: "frameTop" },
  slot: "frameHead",
  face: "exit",
  elevation: { fromLatchIn: 9, conduit: false },
  terminals: [],
};

/**
 * Schlage PIM400-485 (version 2). Terminal words as printed on the board
 * (user guide 24303034 p.4): power connector "+ POWER -", RS-485 connector
 * "RDA- TDA- RDB+ TDB+ GND". Power is not polarized (p.5: "The PIM400-485 power
 * input is non-polarized"), 12 or 24 VDC, 250 mA max (p.9). Shown in the wiring
 * only: it hangs on a wall near the controller, not at the door.
 */
export const PIM400: PartSpec = {
  id: "PIM",
  kind: "other",
  label: "Panel Interface Module",
  keyText: "Schlage, Wireless Panel Interface Module, PIM400-485",
  productId: "Schlage PIM400-485",
  size: { w: 3.2, h: 6.3, d: 2.2 },
  mount: { heightIn: 96, ref: "floor" },
  slot: "backboard",
  face: "exit",
  role: "remote",
  // PIM400-485 user guide p.9: "Draws 250mA max."
  drawMa: 250,
  terminals: [
    { name: "+", text: "POWER +", role: "power~" },
    { name: "-", text: "POWER -", role: "power~" },
    { name: "RDA-", role: "signal", blockStart: true },
    { name: "TDA-", role: "signal" },
    { name: "RDB+", role: "signal" },
    { name: "TDB+", role: "signal" },
    { name: "GND", role: "signal" },
  ],
};

/** The AC12 reader port (AC12 guide p.4) or AC42 door 1 port: 12 VDC, 250 mA. */
const READER_PORT = { port: "reader port", mA: 250 };

/**
 * Two home runs to the controller's Reader 1 (AC12) or Door 1 (AC42) block,
 * as Verkada's "Schlage AD Series Wireless Lock Setup" page wires it: A to
 * TDA-, B to RDB+ on the data pair; + to 12 VDC +, - to 12 VDC - on the power
 * pair. The PIM's GND stays open, as on that page and on Schlage's own 2-wire
 * diagram (PIM400-485 guide p.10). The data pair is any shielded twisted pair,
 * with no part number (Isaiah, 2026-10-02): G2, "22/2 twisted pair, shielded".
 */
export const PIM_DATA: CableSpec = {
  id: "G2", code: "G2", label: "PIM-xx-yy", home: PANEL,
  homeTerminals: { White: "A", Green: "B" },
  conductors: [
    { color: "White", to: [{ part: "PIM", terminal: "TDA-" }] },
    { color: "Green", to: [{ part: "PIM", terminal: "RDB+" }] },
  ],
};

/** The PIM's 12 VDC from the same reader port: E2, 18/2. */
export const PIM_POWER: CableSpec = {
  id: "E2", code: "E2", label: "PIMPWR-xx-yy", home: PANEL, homeRoles: SUPPLY_PAIR,
  homeTerminals: { Red: "+", Black: "-" },
  homeRatings: { Red: READER_PORT },
  conductors: [
    { color: "Red", to: [{ part: "PIM", terminal: "+" }] },
    { color: "Black", to: [{ part: "PIM", terminal: "-" }] },
  ],
};

const CABLES = [PIM_DATA, PIM_POWER];

export const DOOR_WIRELESS_PIM: TypicalSpec = {
  code: "C2",
  title: "Door Type C2 Layout and Wiring",
  context: DOOR_CTX,
  parts: [AD400_DPS, AD400_LOCK, PIM400],
  cables: CABLES,
  deviceOrder: ["PIM"],
  labelLegend: ["Cable Label:", "xx-Floor Number", "yy-PIM Number"],
  layout: { noWiringBox: true },
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: The lock reads the card and sends it by radio to the PIM400-485, which passes it to the Verkada controller over RS-485. A valid card unlocks the lever.",
      "Egress: Free egress at all times by the inside lever. The lock's built-in REX switch and door position switch report to the controller by radio.",
      "Fire Alarm Condition: Battery lock, no wire to cut. It stays as it is (Schlage's default, fail as-is); free egress is kept.",
      controllerTerminations(CABLES).replace("(AC12, AC42 or AC62)", "(AC12 Reader 1 or AC42 Door 1; the AC62 takes no wireless locks)"),
      "PIM Mounting: On the wall near the controller, upright with the antenna up, within 200 ft of every lock it serves and on the same floor. Keep it 1 in clear of metal on every side, and bring wires in through the bottom, never the top (PIM400-485 guide pp.5-7).",
      "PIM Setup: Install both 2|4 wire jumpers (2-wire RS-485). Leave the PIM's GND open, as Verkada and Schlage wire it. Use shielded cable for the data pair and land the shield at the controller only. One PIM serves up to 16 locks; up to 4 PIMs share one controller's RS-485 bus, each with its own power.",
      "Batteries: Four AA, up to 2 years. The controller gets a low battery warning about a month before they run out (AD-400 guide p.12).",
    ],
  },
};
