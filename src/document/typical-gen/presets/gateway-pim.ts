import type { AvLine, TypicalSpec } from "../types.ts";
import { PIM400, PIM_L6 } from "./door-wireless-pim.ts";
import { controllerTerminations } from "./door-verkada-parts.ts";

/**
 * M4: the wireless lock gateway as its own Device, a Schlage PIM400-485 on
 * the wall near the access control panel, serving the C1 locks around it by
 * radio. Wired as C2 wires its PIM (Verkada's "Schlage AD Series Wireless
 * Lock Setup"): one L6 from the controller's reader port, White A to TDA-,
 * Green B to RDB+, Red + and Black - to POWER. Sources:
 * docs/ui/build-v3/typical-gen/wireless-lock-vape.md (PIM400-485 user guide
 * 24303034 pp.3-10, data sheet 104447) and docs/ui/build-v4/TYPICALS-GAPS.md.
 */

const PIM = {
  ...PIM400,
  role: undefined,
  keyText: "Schlage, Wireless Panel Interface Module, Surface Mount, NEMA 4 Enclosure, 12/24 VDC 250 mA, PIM400-485",
  stencil: { model: "hand/PIM400-485", view: "front" },
  // Above the ACP, below a 9 ft ceiling: the guide's only rule is upright, antenna up, 1 in clear of metal.
  mount: { heightIn: 84, ref: "floor" as const },
};

const lines: AvLine[] = [{ cable: "L6", drops: [{ part: "PIM", lands: ["TDA-", "RDB+", "+", "-"] }] }];

export const GATEWAY_M4: TypicalSpec = {
  code: "M4",
  title: "Miscellaneous Type M4 Detail",
  font: "arial",
  context: {
    kind: "elev",
    ceilingIn: 108,
    views: [
      {
        caption: "Wireless Lock Gateway - Wall Elevation", mount: "wall", widthIn: 48, ceilingIn: 108, scale: 1 / 24,
        parts: ["PIM"],
        at: { PIM: 24 },
        dims: ["PIM"],
      },
    ],
  },
  deviceOrder: ["PIM"],
  parts: [PIM],
  cables: [PIM_L6],
  avLines: lines,
  labelLegend: ["Cable Label:", "xx-Floor Number", "yy-PIM Number"],
  notes: {
    heading: "Notes:",
    paragraphs: [
      `1. ${controllerTerminations([PIM_L6]).replace("(AC12, AC42 or AC62)", "(AC12 Reader 1 or AC42 Door 1; the AC43 and AC62 take no wireless locks)")}`,
      "2. Mount the PIM upright with the antenna up, near the panel, with four #6 screws through its NEMA 4 enclosure. Keep it 1 in clear of metal on every side. Bring wires in through the bottom, never the top (PIM400-485 guide pp.5-7).",
      "3. Each lock it serves (Type C1) stays within 200 ft through normal walls and on the same floor. One PIM serves up to 16 locks.",
      "4. Install both 2|4 wire jumpers (2-wire RS-485). Leave the PIM's GND open. Land the data shield at the panel only.",
      "5. The PIM draws 250 mA at 12 or 24 VDC from the panel's reader port. Up to 4 PIMs share one panel's RS-485 bus, each with its own power.",
    ],
  },
};

/**
 * M18: Verkada's own PIM hub, the ACCX-HUB-PIM (a Schlage PIM400-485 sold by Verkada), on an AC12's RS-485 bus
 * (Norwood, hub job 113 gaps 1-2). Power as M17: the first hub on the reader port, the next from the closet supply.
 */
export const GATEWAY_M18: TypicalSpec = {
  ...GATEWAY_M4,
  code: "M18",
  title: "Miscellaneous Type M18 Detail",
  context: {
    ...GATEWAY_M4.context,
    views: GATEWAY_M4.context.kind === "elev" ? GATEWAY_M4.context.views.map((view) => ({ ...view, caption: "Wireless Lock Hub - Wall Elevation" })) : [],
  } as TypicalSpec["context"],
  parts: [{ ...PIM, label: "Wireless Lock Hub (PIM)", keyText: "Verkada, Wireless Lock Hub for Schlage AD-400 Locks, Surface Mount, NEMA 4 Enclosure, 12 VDC 250 mA, ACCX-HUB-PIM", productId: "Verkada ACCX-HUB-PIM" }],
  labelLegend: ["Cable Label:", "xx-Floor Number", "yy-Hub Number"],
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Panel Terminations: L6 White A and Green B to the Verkada AC12 Reader 1 (or AC42 Door 1) RS-485 A and B; every hub on the panel chains onto that one bus, hub to hub, no T-taps. Land the shield at the panel only.",
      "2. Power: the first hub's Red + and Black − land on the reader port's 12 VDC. Each next hub takes 12 VDC from the closet's power supply (Altronix AL175ULX), never from the same door port.",
      "3. Mount the hub upright with the antenna up, near the panel, with four #6 screws through its NEMA 4 enclosure, 1 in clear of metal. Wires in through the bottom.",
      "4. Each lock it serves (Type C1 or C2) stays within 200 ft through normal walls and on the same floor. One hub serves up to 16 locks.",
      "5. Install both 2|4 wire jumpers (2-wire RS-485). The hub draws 250 mA at 12 VDC.",
    ],
  },
};
