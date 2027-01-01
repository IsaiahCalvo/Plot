import type { AvLine, CableSpec, TypicalSpec } from "../types.ts";
import { BATTERY, KEYPAD_6160, LTE_21V, RECEPTACLE, VISTA_21IP, XFMR_1361 } from "./intrusion-parts.ts";
import { DOOR_CONTACT_1078C, GLASS_BREAK_FG1625, MOTION_IS3035, SIREN_702 } from "./intrusion-devices.ts";

/**
 * M6: a Honeywell VISTA-21iP intrusion alarm, the hardwired panel EDC can
 * quote beside Verkada's (ClickUp gap 6, docs/reference/edc-project-gaps.md).
 * One protected room: a keypad by the door, a recessed door contact on zone 2,
 * a motion detector on zone 3, a glass break on zone 5, the siren on the bell
 * output; the panel, its battery, its plug-in transformer and its IP
 * communicator (LTE-21V for cell) on the backboard. Every zone closes through
 * a 2000 ohm end-of-line resistor at its device, the bell through 820 ohms at
 * the siren. Sources: docs/ui/build-v3/typical-gen/intrusion-cellular.md.
 */

const EOL = { ohms: 2000, mode: "series" as const };

const cables: CableSpec[] = [
  { id: "XF", code: "E2", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] },
  { id: "AC", code: "", home: "To 120 VAC Unswitched Receptacle", conductors: [] },
  { id: "BAT", code: "", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] },
  { id: "IP", code: "A1", label: "IA-yy-zz", home: "To Network Switch (By Others)", plugTo: "PNL", conductors: [] },
  { id: "KP", code: "D3", label: "KP-yy-zz", conductors: ["Red", "Black", "Green", "Yellow"].map((color) => ({ color, to: [] })) },
  { id: "DC", code: "L3", label: "DC-yy-zz", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [], resistor: EOL }] },
  { id: "MD", code: "D4", label: "MD-yy-zz", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }, { color: "Green", to: [] }, { color: "White", to: [], resistor: EOL }] },
  { id: "GB", code: "D4", label: "GB-yy-zz", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }, { color: "Green", to: [] }, { color: "White", to: [], resistor: { ohms: 2000, mode: "parallel", across: "NC" } }] },
  { id: "SR", code: "E2", label: "SIR-yy-zz", conductors: [{ color: "Red", to: [], resistor: { ohms: 820, mode: "parallel", across: "White" } }, { color: "Black", to: [] }] },
];

const lines: AvLine[] = [
  { cable: "AC", drops: [{ part: "XF", lands: ["Plug"] }] },
  { cable: "XF", from: { part: "XF", lands: ["1", "2"] }, drops: [{ part: "PNL", lands: ["1", "2"] }] },
  { cable: "BAT", from: { part: "PNL", lands: ["BAT+", "BAT-"] }, drops: [{ part: "BATT", lands: ["+", "-"] }] },
  { cable: "IP", drops: [{ part: "PNL", lands: ["IP"] }] },
  { cable: "KP", from: { part: "PNL", lands: ["5", "4", "6", "7"] }, drops: [{ part: "KP", lands: ["+", "-", "G", "Y"] }] },
  { cable: "DC", from: { part: "PNL", lands: ["11", "10"] }, drops: [{ part: "DC", lands: ["A", "B"] }] },
  { cable: "MD", from: { part: "PNL", lands: ["5", "4", "12", "13"] }, drops: [{ part: "MD", lands: ["1", "2", "3", "4"] }] },
  { cable: "GB", from: { part: "PNL", lands: ["5", "4", "15", "16"] }, drops: [{ part: "GB", lands: ["V+", "V-", "C", "EOL"] }] },
  { cable: "SR", from: { part: "PNL", lands: ["3", "4"] }, drops: [{ part: "SR", lands: ["Yellow", "White"] }] },
];

/**
 * Each conductor's landings from the lines, the device first: an end-of-line
 * resistor sits at a conductor's first landing (netlist.ts, av-wiring-draw.ts),
 * and here that is the device, never the panel.
 */
function landed(spec: TypicalSpec): TypicalSpec {
  const out = spec.cables.map((c) => {
    const ls = (spec.avLines ?? []).filter((l) => l.cable === c.id);
    if (!ls.length || !c.conductors.length) return c;
    const conductors = c.conductors.map((k, i) => ({
      ...k,
      to: ls.flatMap((l) => [...l.drops, ...(l.from ? [l.from] : [])].filter((st) => st.lands[i]).map((st) => ({ part: st.part, terminal: st.lands[i]! }))),
    }));
    return { ...c, conductors };
  });
  return { ...spec, cables: out };
}

export const INTRUSION_M6: TypicalSpec = landed({
  code: "M6",
  title: "Miscellaneous Type M6 Detail",
  font: "arial",
  context: {
    kind: "elev",
    ceilingIn: 108,
    views: [
      {
        caption: "Protected Room - Wall Elevation", mount: "wall", widthIn: 168, ceilingIn: 108, scale: 1 / 24,
        door: { xIn: 12, wIn: 36, hIn: 84 },
        parts: ["DC", "KP", "SR", "GB", "MD"],
        at: { DC: 30, KP: 66, SR: 96, GB: 126, MD: 160 },
        dims: ["KP", "SR", "GB", "MD"],
      },
      {
        caption: "Alarm Panel - Backboard Elevation", mount: "wall", widthIn: 60, ceilingIn: 108, scale: 1 / 24,
        parts: ["PNL", "REC", "XF"],
        at: { PNL: 30, REC: 30, XF: 30 },
        dims: ["PNL"],
      },
    ],
  },
  deviceOrder: ["XF", "BATT", "PNL", "KP", "DC", "MD", "GB", "SR"],
  parts: [VISTA_21IP, BATTERY, LTE_21V, XFMR_1361, RECEPTACLE, KEYPAD_6160, DOOR_CONTACT_1078C, MOTION_IS3035, GLASS_BREAK_FG1625, SIREN_702],
  cables,
  avLines: lines,
  labelLegend: ["Cable Label:", "yy-Floor Number", "zz-Device Number"],
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. End-of-line resistors go at the device, never at the panel: 2000 Ω at the last device on each zone, 820 Ω across the siren. A resistor at the panel leaves the run unsupervised (VISTA-21iP guide p. 8).",
      "2. Door contact and motion detector: the resistor in series on the zone's return (Black or White). Glass break: the resistor between NC and EOL, the loop on C and EOL (FG-1625 guide p. 1).",
      "3. Keypad on D3, shielded 18/4: land the drain on terminal 25 (earth ground) at the panel only; cut it at the keypad. Total keypad runs 750 ft at most with shielded cable (guide p. 7).",
      "4. Aux power: 600 mA at most from terminal 5, bell output and aux together (guide p. 6). Siren draws 1.2 A on the bell output in alarm, from the battery.",
      "5. Plug the 1361-GT into an unswitched receptacle after you finish the wiring; then connect the battery leads. E2 (18/2) to 100 ft, 16/2 to 250 ft (guide p. 5).",
      "6. Communicator: CAT6 (A1) to the board's RJ45. For cell, snap the LTE-21V onto the board and mount its two antennas on the cabinet top (guide pp. 17-18).",
      "7. Motion detector 6'-9\" to 8'-9\" above the floor (IS3035 data sheet). Glass break 6'-6\" or more above the floor, within 25 ft of the glass, on the wall facing it (FG-1625 guide p. 2). Cap the siren's Red (warble) lead.",
    ],
  },
});
