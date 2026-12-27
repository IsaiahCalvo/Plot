import type { AvLine, CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { SUPPLY_PAIR } from "./door-a1.ts";
import { PANEL } from "./door-verkada-parts.ts";

/**
 * M10: a Schlage ENGAGE GWE gateway as its own Device, on the wall or ceiling
 * near the locks it serves, wired back to the access control panel over
 * RS-485 (RSI mode). It serves the ENGAGE locks (Type C3) around it by
 * Bluetooth. Manchester HS (ClickUp job 10, gap 1) and Avon by the Sea.
 *
 * Sources, as the Manchester and Avon rebuilds read them:
 * - Schlage ENGAGE GWE data sheet 110842 (Rev 03/26): up to 5 locks a gateway, BLE 2.4 GHz, about 30 ft
 *   typical and 50 ft line of sight to the lock, 10% more gateways than the count gives; 12 VDC 330 mA,
 *   24 VDC 100 mA or PoE; 5.1 x 6.0 x 1.2 in; 24 AWG 2 or 4 conductor shielded (Belden 9842) up to
 *   4000 ft to the panel, RS-485 at 9.6 kbps.
 * - GWE install guide p.9: terminals + and − (power, not polarized), Rx −, Tx −, Rx +, Tx +, GND, and
 *   2|4 wire jumpers. With both jumpers fitted (2-wire RS-485) Rx and Tx are joined, so A lands on Tx −
 *   and B on Tx +. pp.4-5: antenna upright, 1 in clear of metal, wires in through the mounting plate.
 */

/** The GWE as the panel layout and the Bill of Materials name it. */
export const GWE: PartSpec = {
  id: "GW",
  kind: "other",
  label: "ENGAGE Gateway",
  keyText: "Schlage, ENGAGE Gateway, RS-485 (RSI) Mode, 12 VDC 330 mA or 24 VDC 100 mA, on a Single Gang Box, GWE",
  productId: "Schlage GWE",
  size: { w: 6, h: 5.1, d: 1.2 },
  // High on the wall, below a 9 ft ceiling: the guide wants it up high, antenna upright, clear of metal.
  mount: { heightIn: 96, ref: "floor" },
  slot: "backboard",
  face: "exit",
  // GWE data sheet 110842: 330 mA at 12 VDC.
  drawMa: 330,
  terminals: [
    { name: "+", text: "POWER +", role: "power~" },
    { name: "-", text: "POWER −", role: "power~" },
    { name: "RX-", text: "Rx −", role: "signal", blockStart: true },
    { name: "TX-", text: "Tx −", role: "signal" },
    { name: "RX+", text: "Rx +", role: "signal" },
    { name: "TX+", text: "Tx +", role: "signal" },
    { name: "GND", role: "signal" },
  ],
};

/** One L6 to the panel: White A to Tx −, Green B to Tx +, Red + and Black − to POWER. */
export const GWE_L6: CableSpec = {
  id: "L6", code: "L6", label: "GW-xx-yy", home: PANEL, homeRoles: SUPPLY_PAIR,
  homeTerminals: { White: "A", Green: "B", Red: "+", Black: "-" },
  homeRatings: { Red: { port: "reader port", mA: 330, volts: "12" } },
  conductors: [
    { color: "White", to: [{ part: "GW", terminal: "TX-" }] },
    { color: "Green", to: [{ part: "GW", terminal: "TX+" }] },
    { color: "Red", to: [{ part: "GW", terminal: "+" }] },
    { color: "Black", to: [{ part: "GW", terminal: "-" }] },
  ],
};

const lines: AvLine[] = [{ cable: "L6", drops: [{ part: "GW", lands: ["TX-", "TX+", "+", "-"] }] }];

export const GATEWAY_M10: TypicalSpec = {
  code: "M10",
  title: "Miscellaneous Type M10 Detail",
  font: "arial",
  context: {
    kind: "elev",
    ceilingIn: 108,
    views: [
      {
        caption: "ENGAGE Gateway - Wall Elevation", mount: "wall", widthIn: 48, ceilingIn: 108, scale: 1 / 24,
        parts: ["GW"],
        at: { GW: 24 },
        dims: ["GW"],
      },
    ],
  },
  deviceOrder: ["GW"],
  parts: [GWE],
  cables: [GWE_L6],
  avLines: lines,
  labelLegend: ["Cable Label:", "xx-Floor Number", "yy-Gateway Number"],
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Panel Terminations: L6 White A and Green B to the panel's RS-485 gateway bus (Mercury: the controller's reader port TR− and TR+; Verkada AC12: Reader 1 A and B). Every gateway on the panel chains onto that one bus. Red + and Black − to 12 VDC. Land the shield at the panel only.",
      "2. Mount the gateway high on the wall or on the ceiling, antenna upright, at least 1 in from any metal and never on a metal surface. Bring the cable in through the mounting plate and leave slack (GWE guide pp.4-5).",
      "3. Each lock it serves (Type C3) stays within about 30 ft through normal walls (50 ft line of sight) and on the same floor. One GWE serves up to 5 locks; Schlage advises 10% more gateways than the count gives (GWE data sheet 110842).",
      "4. Two-wire RS-485: fit both 2|4 wire jumpers and land A on Tx −, B on Tx + (GWE guide p.9). The bus runs at 9.6 kbps, each gateway at its own address, up to 4000 ft of shielded cable.",
      "5. The GWE draws 330 mA at 12 VDC (100 mA at 24 VDC), not polarized. Use one power source only: the panel, PoE or a plug-in supply, never two.",
    ],
  },
};

/**
 * M17: Verkada's own ENGAGE hub, the ACCX-HUB-GWE (a Schlage GWE sold and set up by Verkada), on an AC12's or
 * AC42's RS-485 hub bus (Norwood, hub job 113 gaps 1-2). Verkada "Third-Party Wireless Locks" wiring page: one reader
 * port powers one device, never daisy-chain power from a door port; the RS-485 data runs as one line hub to hub,
 * Belden 9841/9842, shield at the panel only. So the first hub takes its 12 VDC from the reader port and each next
 * one from a supply in the closet (the AL175ULX Plot buys for a panel with two or more hubs).
 */
export const VERKADA_HUB_GWE: PartSpec = {
  ...GWE,
  label: "Wireless Lock Hub (ENGAGE)",
  keyText: "Verkada, Wireless Lock Hub for Allegion / Schlage ENGAGE Locks, RS-485, 12 VDC 330 mA, on a Single Gang Box, ACCX-HUB-GWE",
  productId: "Verkada ACCX-HUB-GWE",
};

export const GATEWAY_M17: TypicalSpec = {
  ...GATEWAY_M10,
  code: "M17",
  title: "Miscellaneous Type M17 Detail",
  context: {
    ...GATEWAY_M10.context,
    views: GATEWAY_M10.context.kind === "elev" ? GATEWAY_M10.context.views.map((view) => ({ ...view, caption: "Wireless Lock Hub - Wall Elevation" })) : [],
  } as TypicalSpec["context"],
  parts: [VERKADA_HUB_GWE],
  cables: [{ ...GWE_L6, homeRatings: { Red: { port: "reader port", mA: 330, volts: "12" } } }],
  labelLegend: ["Cable Label:", "xx-Floor Number", "yy-Hub Number"],
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Panel Terminations: L6 White A and Green B to the Verkada AC12 Reader 1 (or AC42 Door 1) RS-485 A and B; every hub on the panel chains onto that one bus, hub to hub, no T-taps. Land the shield at the panel only.",
      "2. Power: the first hub's Red + and Black − land on the reader port's 12 VDC. Each next hub takes 12 VDC from the closet's power supply (Altronix AL175ULX), never from the same door port. Tie the RS-485 ground to every supply's negative.",
      "3. Mount the hub high on the wall or on the ceiling on a single gang box, antenna upright, at least 1 in from any metal and never on a metal surface.",
      "4. Each lock it serves (Type C3) stays within about 30 ft through normal walls (50 ft line of sight) and on the same floor. One hub serves up to 5 locks.",
      "5. The hub draws 330 mA at 12 VDC. Use one power source only.",
    ],
  },
};
