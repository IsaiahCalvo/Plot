import type { AvLine, CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { SUPPLY_PAIR } from "./door-a1.ts";
import { PANEL } from "./door-verkada-parts.ts";

/**
 * M19: an ASSA ABLOY Aperio AH30 RS-485 communication hub as its own Device, near the Aperio locks it serves,
 * on a Verkada AC42 Door 1 (or AC12 Reader 1) RS-485 hub bus (South River HS, hub job 115 gap 2: 20 AH30s on
 * 5 AC42s, four a panel).
 *
 * Sources:
 * - Aperio HUB data sheet (AH30 Gen5): 8-24 VDC 0.8 W, 82 x 82 x 37 mm, IP 20, indoor, up to 16 locks, up to
 *   25 m to the locks; fits standard flush boxes, 60 mm screw spacing.
 * - AH20/AH30 Gen5 installation guide D001042371 rev 5: p.5 junction box with the Americas adapter plate, 25 m
 *   (80 ft) internal antenna, 12.5 m external; p.12 terminal block J101 A, B, GND, 8-24 VDC; p.13 DIP 1-5 address
 *   A0-A4, DIP 6-7 TERM (both on, last hub on the bus only), DIP 8 internal / external antenna; p.9 supply 3 A
 *   overcurrent protected.
 */
export const AH30: PartSpec = {
  id: "HUB",
  kind: "other",
  label: "Aperio Lock Hub",
  keyText: "ASSA ABLOY, Aperio RS-485 Communication Hub for up to 16 Locks, 8-24 VDC 0.8 W, on a Single Gang Box, AH30",
  productId: "Assa Abloy AH30",
  size: { w: 3.23, h: 3.23, d: 1.46 },
  mount: { heightIn: 96, ref: "floor" },
  slot: "backboard",
  face: "exit",
  // 0.8 W at 12 VDC.
  drawMa: 70,
  terminals: [
    { name: "A", role: "signal", blockStart: true },
    { name: "B", role: "signal" },
    { name: "GND", role: "power-" },
    { name: "+V", text: "8-24 VDC", role: "power+" },
  ],
};

export const AH30_L6: CableSpec = {
  id: "L6", code: "L6", label: "HUB-xx-yy", home: PANEL, homeRoles: SUPPLY_PAIR,
  homeTerminals: { White: "A", Green: "B", Red: "+", Black: "-" },
  homeRatings: { Red: { port: "reader port", mA: 70, volts: "12" } },
  conductors: [
    { color: "White", to: [{ part: "HUB", terminal: "A" }] },
    { color: "Green", to: [{ part: "HUB", terminal: "B" }] },
    { color: "Red", to: [{ part: "HUB", terminal: "+V" }] },
    { color: "Black", to: [{ part: "HUB", terminal: "GND" }] },
  ],
};

const lines: AvLine[] = [{ cable: "L6", drops: [{ part: "HUB", lands: ["A", "B", "+V", "GND"] }] }];

export const GATEWAY_M19: TypicalSpec = {
  code: "M19",
  title: "Miscellaneous Type M19 Detail",
  font: "arial",
  context: {
    kind: "elev",
    ceilingIn: 108,
    views: [
      {
        caption: "Aperio Lock Hub - Wall Elevation", mount: "wall", widthIn: 48, ceilingIn: 108, scale: 1 / 24,
        parts: ["HUB"],
        at: { HUB: 24 },
        dims: ["HUB"],
      },
    ],
  },
  deviceOrder: ["HUB"],
  parts: [AH30],
  cables: [AH30_L6],
  avLines: lines,
  labelLegend: ["Cable Label:", "xx-Floor Number", "yy-Hub Number"],
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Panel Terminations: L6 White A and Green B to the Verkada AC42 Door 1 (or AC12 Reader 1) RS-485 A and B; every hub on the panel chains onto that one bus, hub to hub, no T-taps. Land the shield at the panel only.",
      "2. Power: Red to 8-24 VDC and Black to GND. The first hub takes the door port's 12 VDC; each next hub takes 12 VDC from the closet's power supply, never from the same door port.",
      "3. Mount the hub on a single gang box with the Aperio Americas adapter plate, indoors, high on the wall or on the ceiling (AH30 guide p.5).",
      "4. Set each hub's RS-485 address on DIP 1-5 (A0-A4). Turn on both TERM switches (DIP 6-7) on the last hub on the bus only. DIP 8 on: internal antenna (AH30 guide p.13).",
      "5. Each lock it serves stays within 80 ft (25 m) on the internal antenna, 40 ft on an external one. One hub serves up to 16 locks.",
    ],
  },
};
