import type { AvLine, CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { PIM400 } from "./door-wireless-pim.ts";

/**
 * M12: a Schlage PIM400-1501 as its own Device, the AD-400 hub with a Mercury LP1501 controller inside. It is
 * its own IP controller: one CAT6 from a PoE switch port powers it and carries its data, and it takes no
 * reader port on a panel (panel-layout/wireless.ts PIM1501_GATEWAY). South Amboy (ClickUp job 20) buys four as
 * i-PRO MC-PIM400-1501-LC, and its rebuild drew this Typical by hand (Nov 9 audit: no library Typical).
 *
 * Sources: Schlage PIM400 data sheet 104447 (16 locks a PIM, 200 ft through normal walls, the PIM400's NEMA 4
 * enclosure) and EDC's South Amboy calculator ("Schlage 16 Door Intelligent Controller for AD Series Wireless
 * Devices: MC-PIM400-1501-LC"). The PoE draw is not on those pages: the note sends the installer to the
 * PIM400-1501 sheet, and 12.95 W is the 802.3af limit a switch port must give.
 */

export const PIM1501: PartSpec = {
  id: "PIM",
  kind: "other",
  label: "Wireless Hub with Controller",
  keyText: "Schlage, PIM400 Wireless Hub with Mercury LP1501 Controller, PoE, Surface Mount, NEMA 4 Enclosure, up to 16 AD-400 Locks, PIM400-1501",
  productId: "Schlage PIM400-1501",
  size: PIM400.size,
  // Above the door line, below a 9 ft ceiling: upright, antenna up, clear of metal (as the PIM400-485, M4).
  mount: { heightIn: 84, ref: "floor" },
  slot: "backboard",
  face: "exit",
  poe: { class: 0, watts: 12.95 },
  terminals: [{ name: "ETH", text: "Ethernet (PoE)", role: "data", jack: "rj45", blockStart: true }],
};

export const PIM1501_A1: CableSpec = {
  id: "A1", code: "A1", label: "WH-xx-yy", home: "To Network Switch (PoE)",
  conductors: [{ color: "CAT6", to: [{ part: "PIM", terminal: "ETH" }] }],
};

const lines: AvLine[] = [{ cable: "A1", drops: [{ part: "PIM", lands: ["ETH"] }] }];

export const GATEWAY_M12: TypicalSpec = {
  code: "M12",
  title: "Miscellaneous Type M12 Detail",
  font: "arial",
  context: {
    kind: "elev",
    ceilingIn: 108,
    views: [
      {
        caption: "Wireless Hub - Wall Elevation", mount: "wall", widthIn: 48, ceilingIn: 108, scale: 1 / 24,
        parts: ["PIM"],
        at: { PIM: 24 },
        dims: ["PIM"],
      },
    ],
  },
  deviceOrder: ["PIM"],
  parts: [PIM1501],
  cables: [PIM1501_A1],
  avLines: lines,
  labelLegend: ["Cable Label:", "xx-Floor Number", "yy-Hub Number"],
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. One CAT6 (A1) from a PoE switch port powers the hub and its LP1501 controller and carries its data. It lands on the network, never on a panel's reader port. Refer to the Patching Schedule for its switch port.",
      "2. Mount the hub upright with the antenna up, 1 in clear of metal on every side, central to the AD-400 doors it serves (Type C2). Bring the cable in through the bottom of its NEMA 4 enclosure.",
      "3. Each lock it serves stays within 200 ft through normal walls and on the same floor. One hub serves up to 16 AD-400 locks (Schlage PIM400 data sheet 104447).",
      "4. Confirm the PoE class on Schlage's PIM400-1501 data sheet before the switch is ordered; 12.95 W is the 802.3af limit.",
    ],
  },
};
