import type { PartSpec } from "../types.ts";

/**
 * Field parts any wired alarm or access input takes, by maker documents (KAL-612 fixes 128).
 * - Potter HUSD-15BL dual button hold-up switch (Potter data sheet 8880126 Rev B): Form C (SPDT) "transfer contact for
 *   supervised loop", COMM (black), N.O. (green), N.C. (red); alarms only when both buttons are pressed at once; the BL
 *   latches until reset with the tool supplied (the BM resets itself); cover tamper microswitch; 5 A at 30 VDC. Its
 *   outline reads 2.7 x 2.1 x 1.1 in (the sheet gives the numbers but not their axes).
 * - GRI TS-20 tamper switch (GRI TS-20 series data sheet): recessed adjustable plunger, 1/4 to 1/2 in, 3/8 in round;
 *   "Closed loop, N/O" (closed while the plunger is held in by the shut door); 12 in #22 AWG leads; box tamper use with a
 *   bracket; 0.5 A, 200 VDC, 10 W. Its outline reads 1.81 x 0.87 x 1.43 in (the sheet gives the numbers but not their axes).
 * Blind test set 8: job 02 and job 03 each want one wired panic button at the front desk on the burglar alarm (gaps.md
 * rank 7 and rank 3); job 04's engineer asks for a tamper switch on the security panel, both racks and the fiber patch
 * panel, "2#18 shielded" to a Lenel controller input (SC1-100 note 1, SC1-101 note 14, SC1-103 note 4).
 */

/** The hold-up switch: alarms on both buttons, latches until reset with its tool. */
export const HUSD15BL: PartSpec = {
  id: "PB", kind: "pushButton", label: "Panic Button", nameLines: ["Panic Button, Dual Button, Latching", "(Potter HUSD-15BL)"],
  keyText: "Potter, Dual Button Hold-Up Switch, Latching, Form C, HUSD-15BL", productId: "Potter HUSD-15BL",
  size: { w: 2.7, h: 2.1, d: 1.1 }, mount: { heightIn: 27, ref: "floor" }, slot: "wall", face: "both", operable: true, dimension: true,
  drawMa: 0,
  terminals: [
    { name: "NC", text: "N.C. (Red)", role: "relayNC", contact: "Alarm" },
    { name: "COMM", text: "COMM (Black)", role: "relayC", contact: "Alarm" },
    { name: "NO", text: "N.O. (Green)", role: "relayNO", contact: "Alarm" },
  ],
  internals: [{ kind: "contactNC", terminals: ["COMM", "NC"], caption: "Alarm" }],
};

/** The plunger tamper switch on an enclosure or rack door: closed while the door is shut. */
export const TS20: PartSpec = {
  id: "TS", kind: "doorContact", label: "Tamper Switch", nameLines: ["Tamper Switch, Plunger", "(GRI TS-20)"],
  keyText: "GRI, Plunger Tamper Switch, Closed Loop, TS-20", productId: "GRI TS-20",
  size: { w: 0.87, h: 1.81, d: 1.43 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", boxNote: "Door closed", dimension: true,
  drawMa: 0,
  terminals: [
    { name: "1", text: "Lead", kind: "plain", role: "relayC", contact: "Door" },
    { name: "2", text: "Lead", kind: "plain", role: "relayNC", contact: "Door" },
  ],
  internals: [{ kind: "contactNC", terminals: ["1", "2"] }],
};

/**
 * GRI 200-36 industrial overhead door switch set (George Risk 200/250 series data sheet, read 2026-12-02 at alarmax.com
 * and wiki.gen.uk): floor mount, closed loop (Form A, held closed by the magnet while the door is down), 2-1/2 in gap
 * (200-36HD 3 in), #22 AWG leads in 36 in of stainless steel armored cable, extruded aluminum housing, magnet, bracket
 * and mounting hardware included; lead anchors take a 1/4 in masonry bit; 10 W, 200 VDC, 0.5 A. The housing size is not
 * published: drawn at a common floor-mount switch's 4 x 1.5 in, 0.5 in tall (the sheet's ".500"). A coiling or sectional
 * overhead door's bottom edge travels too far from its frame for a frame-head contact like the 4460A (blind test set 8
 * job 03: the coiling garage door took the plain contact; the bid set's SE-705A burglar typicals list an overhead door
 * contact). The GRI 4532 miniature set gaps only 1/2 in, for light doors on their track.
 */
export const GRI_200_36: PartSpec = {
  id: "DPC", kind: "doorContact", label: "Overhead Door Contact", nameLines: ["Overhead Door Contact, Floor Mount", "(GRI 200-36)"],
  keyText: "GRI, Industrial Overhead Door Switch Set, Floor Mount, Closed Loop, 2-1/2 in Gap, 36 in Armored Cable, 200-36", productId: "GRI 200-36",
  size: { w: 4, h: 0.5, d: 1.5 }, mount: { heightIn: 0, ref: "floor" }, slot: "wall", face: "both",
  boxNote: "Door closed",
  terminals: [
    { name: "A", text: "Lead", kind: "plain", role: "relayC", contact: "Door" },
    { name: "B", text: "Lead", kind: "plain", role: "relayNC", contact: "Door" },
  ],
  internals: [{ kind: "contactNC", terminals: ["A", "B"] }],
};
