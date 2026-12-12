import type { AvLine, CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { SUPPLY_PAIR } from "./door-a1.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { PANEL } from "./door-verkada-parts.ts";
import { AD400_DPS, AD400_LOCK } from "./door-wireless-pim.ts";

/**
 * C4 and M16: Verkada's own wireless lock (Plumsted MUA, hub job 75). The AL54 cylindrical lock talks by vLink
 * (915 MHz) to a WH32 hub, and the hub rides one AC12 reader port over RS-485. C4 is the lock alone at the door
 * (no cable, as C1 and C3); M16 is the hub as its own Device.
 *
 * Sources (read 2026-11-14):
 * - AL54-CY data sheet (docs.verkada.com): 8 AA L91, 18 months; vLink 915.0 to 915.7 MHz; up to 150 ft to the hub
 *   with walls (2000 ft line of sight); exterior trim 177.3 x 82.3 x 35.0 mm without the lever; WH32 or AW33.
 * - AL54 End-to-End Setup Guide (help.verkada.com): up to 16 AL54 a WH32 and 16 a AC12, up to 4 WH32 an AC12 (two a
 *   reader port, chained RS-485 OUT to IN), shielded 18 to 22 AWG RS-485, 1500 ft for one hub on a port (300 ft
 *   between two chained ones); plan about 1.5 times the hubs the count gives.
 * - WH32 data sheet: 5.5 x 5.5 x 1.3 in, 10 to 36 VDC, in hub mode powered over its RS-485 cable, 5 to 750 mA;
 *   ceiling, facing down, or wall. Its terminal names are not published, so the box reads A, B, + and −.
 */

export const AL54_LOCK: PartSpec = {
  ...AD400_LOCK,
  keyText: "Verkada, Wireless Lock, AL54 Cylindrical, Card Reader, REX and Door Position in the Lock, vLink 915 MHz, 8 AA Batteries, AL54-CY-CC-01-26-HW",
  productId: "Verkada AL54-CY-CC-01-26-HW",
  size: { w: 3.24, h: 6.98, d: 1.38 },
  stencil: undefined,
};

export const AL54_DPS: PartSpec = {
  ...AD400_DPS,
  keyText: "Door Position, built into the AL54 lock",
  productId: "Verkada AL54 door position (built in)",
};

export const DOOR_WIRELESS_C4: TypicalSpec = {
  code: "C4",
  title: "Door Type C4 Layout and Wiring",
  context: DOOR_CTX,
  parts: [AL54_DPS, AL54_LOCK],
  cables: [],
  deviceOrder: [],
  layout: { noWiringBox: true },
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: The lock reads the card and sends it by vLink radio to its hub (Verkada WH32, Type M16), which passes it to the AC12 over RS-485. A valid card unlocks the outside lever.",
      "Egress: Free egress at all times by the inside lever. The lock reports door position, held open and forced open through the hub.",
      "Fire Alarm Condition: Battery lock, no wire to cut. It stays as it is; the inside lever always lets people out.",
      "No Cable: The lock runs on eight AA lithium batteries (about 18 months) and talks to its hub at 915 MHz. Pull no cable to the door (AL54-CY data sheet).",
      "Hub: Keep the lock within 150 ft of its WH32 (Type M16) in a typical building. One WH32 serves up to 16 locks, and one AC12 up to 16 locks on up to 4 hubs. Verkada advises about 1.5 times the hubs the count gives.",
      "Batteries: Command warns of a low battery before they run out.",
    ],
  },
};

export const WH32: PartSpec = {
  id: "GW",
  kind: "other",
  label: "Wireless Lock Hub",
  keyText: "Verkada, Wireless Lock Hub, vLink, 10 to 36 VDC over RS-485 from the AC12 Reader Port, on its Mount Plate, Ceiling or Wall, WH32-HW",
  productId: "Verkada WH32",
  size: { w: 5.5, h: 5.5, d: 1.3 },
  mount: { heightIn: 96, ref: "floor" },
  slot: "backboard",
  face: "exit",
  // In hub mode the AC12's reader port powers it (setup guide). Its draw at 12 VDC is not published (the data sheet
  // gives 5 to 750 mA over 10 to 36 V), so no draw is claimed against the port's 250 mA.
  terminals: [
    { name: "+", text: "+", role: "power+" },
    { name: "-", text: "−", role: "power-" },
    { name: "A", text: "A", role: "signal", blockStart: true },
    { name: "B", text: "B", role: "signal" },
  ],
};

/** One L6 from the AC12's reader port: White A, Green B, Red + and Black − (it powers the hub too). */
export const WH32_L6: CableSpec = {
  id: "L6", code: "L6", label: "GW-xx-yy", home: PANEL, homeRoles: SUPPLY_PAIR,
  homeTerminals: { White: "A", Green: "B", Red: "+", Black: "-" },
  conductors: [
    { color: "White", to: [{ part: "GW", terminal: "A" }] },
    { color: "Green", to: [{ part: "GW", terminal: "B" }] },
    { color: "Red", to: [{ part: "GW", terminal: "+" }] },
    { color: "Black", to: [{ part: "GW", terminal: "-" }] },
  ],
};

const lines: AvLine[] = [{ cable: "L6", drops: [{ part: "GW", lands: ["A", "B", "+", "-"] }] }];

export const GATEWAY_M16: TypicalSpec = {
  code: "M16",
  title: "Miscellaneous Type M16 Detail",
  font: "arial",
  context: {
    kind: "elev",
    ceilingIn: 108,
    views: [
      {
        caption: "Wireless Lock Hub - Wall Elevation", mount: "wall", widthIn: 48, ceilingIn: 108, scale: 1 / 24,
        parts: ["GW"],
        at: { GW: 24 },
        dims: ["GW"],
      },
    ],
  },
  deviceOrder: ["GW"],
  parts: [WH32],
  cables: [WH32_L6],
  avLines: lines,
  labelLegend: ["Cable Label:", "xx-Floor Number", "yy-Hub Number"],
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Panel Terminations: L6 to the AC12's reader port, White A, Green B, Red + and Black −. The port powers the hub. A second hub on the same port chains from this hub's RS-485 OUT to its IN, up to 300 ft apart. Land the shield at the panel only.",
      "2. Mount the hub on the ceiling facing down where you can, else on the wall, clear of metal walls and enclosures (Verkada, Set up the WH32).",
      "3. Each lock it serves (Type C4) stays within 150 ft in a typical building. One WH32 serves up to 16 AL54 locks; one AC12 takes up to 4 hubs and 16 locks.",
      "4. Cable: shielded RS-485, 18 to 22 AWG, up to 1500 ft for one hub on a reader port.",
      "5. The WH32's terminal names are not published; land by the install guide's labels.",
    ],
  },
};
