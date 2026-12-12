import type { PartSpec } from "../types.ts";
import { rexMotion, rexPushButton } from "./hardware-devices.ts";
import { maglock } from "./hardware-locks.ts";

/**
 * Schlage Electronics door parts EDC's calculators buy (St Leos, gap 5): the M420P maglock, the SCAN II
 * request-to-exit sensor and the 623RD-EX push button, as library parts a Typical can swap in for the
 * Securitron M62, Bosch DS160 and generic button it draws. Sources, read 2026-11-03:
 * - Schlage M420/M422 data sheet: 500 lb (BHMA), 12/24 VDC auto-selected (AVS), M420/M420P 0.75 A at
 *   12 VDC and 0.38 A at 24 VDC, 9 x 2-1/2 x 1-3/8 in. "P" (Plus) adds the magnetic bond sensor, door
 *   position switch and a 1-30 s relock time delay. Lead colors are not on the sheet, so Plot names the
 *   terminals by function and gives no colors.
 * - Schlage SCAN II data sheet 003908 (Rev. 01/24), ordered as SCAN-2W (white) or SCAN-2B (black): 12/24 VDC or VAC, 35 mA when tripped, two form C
 *   relays (2 A at 30 V), 1.5 x 6.25 x 1.5 in. Terminal words are not on the sheet: named by function.
 * - Schlage 620/631 cut sheet 003910 (Rev. 03/22): 623 heavy-duty 1-5/8 in mushroom button on a single
 *   gang plate, momentary; DPDT only with the DP option, so the standard button is single pole double
 *   throw (form C). RD = red, EX = "PUSH TO EXIT".
 */

/** Schlage M420P: magnetic lock with bond sensor and door position switch. */
export const SCHLAGE_M420P: PartSpec = (() => {
  const base = maglock({ id: "ML", dps: true, bond: true });
  return {
    ...base,
    keyText: "Schlage, Electromagnetic Lock, 500 lb, 12/24 VDC (0.75 A at 12 VDC), with Bond Sensor and Door Position Switch, M420P",
    productId: "Schlage M420P",
    size: { w: 9, h: 2.5, d: 1.375 },
    drawMa: 750,
    // No published lead colors: the terminals keep their function names only.
    terminals: base.terminals.map(({ lead: _lead, ...t }) => t),
  };
})();

/** Schlage SCAN II: request-to-exit PIR with two form C relays. */
export const SCHLAGE_SCAN_II: PartSpec = (() => {
  const base = rexMotion("REX");
  return {
    ...base,
    label: "Request-to-Exit Motion Sensor",
    keyText: "Schlage, SCAN II Request-to-exit Motion Sensor, 12/24 VDC, 35 mA, Two Form C Relays, White, SCAN-2W",
    productId: "Schlage SCAN-2W",
    size: { w: 6.25, h: 1.5, d: 1.5 },
    drawMa: 35,
    showAllTerminals: false,
    terminalBlocks: false,
    terminals: [
      { name: "Power +", text: "12/24 VDC +", role: "power+" },
      { name: "Power -", text: "12/24 VDC −", role: "power-" },
      { name: "Relay 1 NO", role: "relayNO", contact: "Relay 1", blockStart: true },
      { name: "Relay 1 C", role: "relayC", contact: "Relay 1" },
      { name: "Relay 1 NC", role: "relayNC", contact: "Relay 1" },
      { name: "Relay 2 NO", role: "relayNO", contact: "Relay 2" },
      { name: "Relay 2 C", role: "relayC", contact: "Relay 2" },
      { name: "Relay 2 NC", role: "relayNC", contact: "Relay 2" },
    ],
  };
})();

/** Schlage 623RD-EX: red mushroom "PUSH TO EXIT" button, form C. */
export const SCHLAGE_623RD_EX: PartSpec = (() => {
  const base = rexPushButton("PB", "C");
  return {
    ...base,
    label: "Push to Exit Button",
    keyText: "Schlage, Push to Exit Button, 1-5/8 in Red Mushroom, Single Gang, Form C, 623RD-EX",
    productId: "Schlage 623RD-EX",
    // No published lead colors.
    terminals: base.terminals.map(({ lead: _lead, ...t }) => t),
  };
})();
