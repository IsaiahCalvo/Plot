import type { CableSpec, TypicalSpec } from "../types.ts";
import { ROOM, landed } from "./lens-kit.ts";
import { BK22, BR11, BR33, BZ32, EOL_OHMS, GRI_4460A, WH52, be32With, bp52With } from "./verkada-alarm-parts.ts";
import { backBox, cat6 } from "./av-parts.ts";

/**
 * The Verkada alarm's field devices (I3 to I6), each drawn with the panel or
 * expander screws it lands on, so the checker reads every zone through its
 * end-of-line resistor at the device (BP52 guide p. 15, BE32 guide p. 13).
 */

const LEGEND = ["Cable Label:", "xx-Floor Number", "yy-Device Number"];
const base = (code: string): Pick<TypicalSpec, "code" | "title" | "font" | "labelLegend"> => ({ code, title: `Intrusion Type ${code} Detail`, font: "arial", labelLegend: LEGEND });
const wire = (color: string, extra: Partial<CableSpec["conductors"][number]> = {}) => ({ color, to: [], ...extra });
const EOL = { ohms: EOL_OHMS, mode: "series" as const };
const BUS = ["RS485-2 +", "RS485-2 -", "RS485-2 A", "RS485-2 B"];
const DEV_BUS = ["RS485 +", "RS485 -", "RS485 A", "RS485 B"];
const bus = (label: string): CableSpec => ({ id: "D3", code: "D3", label, conductors: ["Red", "Black", "Green", "White"].map((c) => wire(c)) });
const DRAIN = "Shielded 18/4 (D3). Land the drain at the panel end only; cut it back and tape it at the device.";
const EOL_NOTE = (lead: string) => `The 1 kΩ end-of-line resistor (shipped with the panel and the expander) goes in series on ${lead} at the device, never at the panel, so the zone is supervised to the device.`;

export const ALARM_I3: TypicalSpec = landed({
  ...base("I3"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "Keypad at the Entry - Wall Elevation", widthIn: 36 }], cableCallout: ["18/4 Shielded (D3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BP", "KP"],
  parts: [bp52With(BUS, true), BK22],
  cables: [bus("KP-xx-yy")],
  avLines: [{ cable: "D3", from: { part: "BP", lands: BUS }, drops: [{ part: "KP", lands: DEV_BUS }] }],
  operation: { heading: "Keypad", paragraphs: ["Users arm and disarm with their own codes; the keypad also shows each sensor's state. Over RS-485 it takes power and data from the panel, so it runs on the panel's battery."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount the BK22 level, in landscape only, on its mount plate: wall, 4 in square box, or single or double gang box (guide p. 5).",
    `2. ${DRAIN} The RS-485 port takes 16 to 22 AWG (guide p. 8).`,
    "3. 0.33 A at 36 VDC; 18 AWG reaches 100 m (328 ft) from the panel (guide p. 9). Wire at least one keypad to the panel itself (BK22 datasheet p. 3).",
    "4. Keypad shall be mounted {KP} AFF to center, unless otherwise noted, so its top stays within the 48 in reach range.",
  ] },
});

export const ALARM_I4: TypicalSpec = landed({
  ...base("I4"),
  context: { kind: "av", ...ROOM, ceilingIn: 120, views: [{ mount: "wall", caption: "Corner or Wall Mount - Elevation", widthIn: 36 }], cableCallout: ["22/4 Cable (D4)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BE", "MS"],
  parts: [be32With(["Z1", "Z1 COM", "Z1 +", "Z1 -"], true), BR11],
  cables: [{ id: "D4", code: "D4", label: "MS-xx-yy", conductors: [wire("Red"), wire("Black"), wire("Green", { resistor: EOL }), wire("White")] }],
  avLines: [{ cable: "D4", from: { part: "BE", lands: ["Z1 +", "Z1 -", "Z1", "Z1 COM"] }, drops: [{ part: "MS", lands: ["+", "-", "ALARM 1", "ALARM 2"] }] }],
  operation: { heading: "Motion Sensor", paragraphs: ["The zone's 12 VDC aux powers the sensor; its alarm relay holds the zone closed through the resistor and opens on motion."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount flat on the wall or in a corner, 2.3 m (7'-6\") or 3.0 m (9'-10\") above the floor, set by the board's alignment post (BR11 p. 2). Aim it so intruders cross its views, away from windows, heaters and vents.",
    `2. 22/4 (D4): Red and Black to the zone's + and −, Green and White to Zn and COM. ${EOL_NOTE("the Green lead at ALARM")}`,
    "3. 8 to 16 VDC, 15 mA at 12 VDC. Each zone group gives 1 A at 12 VDC (BP52 guide p. 7).",
    "4. The sensor's TAMPER pair and its Remote LED Enable terminal are not used.",
  ] },
});

export const ALARM_I5: TypicalSpec = landed({
  ...base("I5"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "Surface Wall Mount - Elevation", widthIn: 36 }], cableCallout: ["18/4 Shielded (D3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BP", "SS"],
  parts: [bp52With(BUS, true), BZ32],
  cables: [bus("SS-xx-yy")],
  avLines: [{ cable: "D3", from: { part: "BP", lands: BUS }, drops: [{ part: "SS", lands: DEV_BUS }] }],
  operation: { heading: "Siren Strobe", paragraphs: ["Smart wired mode (Option 2): the panel powers the siren strobe and sets its color, volume and pattern from Command over RS-485, and reads its tamper switch."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Set the slider switch to Smart, pass the cable through the grommet, and land it on the terminal block's +, −, A and B (guide p. 12). Pull the battery tabs even on wired power (p. 9).",
    `2. ${DRAIN}`,
    "3. 12 W at most, 0.58 A at 36 VDC (guide p. 5). Keep 1 m (3 ft) or more between people and the siren: 105 dB at 1 m (p. 9).",
    "4. Siren strobe shall be mounted {SS} AFF to center, unless otherwise noted.",
  ] },
});

export const ALARM_I6: TypicalSpec = landed({
  ...base("I6"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "Door Frame Head - Elevation", widthIn: 36 }], cableCallout: ["22/2 Cable (L3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BE", "DPC"],
  parts: [be32With(["Z1", "Z1 COM"], true), GRI_4460A],
  cables: [{ id: "L3", code: "L3", label: "DPC-xx-yy", conductors: [wire("Red", { resistor: EOL }), wire("Black")] }],
  avLines: [{ cable: "L3", from: { part: "BE", lands: ["Z1", "Z1 COM"] }, drops: [{ part: "DPC", lands: ["A", "B"] }] }],
  operation: { heading: "Door Position Contact", paragraphs: ["The contact is closed while the door is shut. Opening the door opens the zone; a cut or shorted wire reads as trouble."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Switch on the frame head, magnet on the door's top edge, on the latch side, aligned; GRI gives a 1 in working gap.",
    `2. 22/2 (L3) to Zn and COM. ${EOL_NOTE("the Red lead")}`,
    "3. Program the zone Normally Closed in Command (BP52 guide p. 15).",
  ] },
});

/** The WH52 on PoE: its CAT6 home run lands on a telecom outlet in a 4 in square box behind the hub's mount plate. */
export const ALARM_I7: TypicalSpec = {
  ...base("I7"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "High Wall Mount - Elevation", widthIn: 36 }], cableCallout: ["CAT6 Cable (A1)", "thru J-hooks or 3/4\" conduit"] },
  parts: [WH52, backBox("BOX", "4 in Square Box", 96)],
  cables: [cat6("A1", "To PoE Switch (By Others)", "WH-xx-yy", "WH")],
  avLines: [{ cable: "A1", drops: [{ part: "WH", lands: ["ETHERNET"] }], outlet: true }],
  operation: { heading: "Wireless Hub", paragraphs: ["The WH52 pairs the site's Verkada wireless sensors and panic buttons (up to 160) with the BP52 over the network, and its own battery keeps it up for up to 12 hours in an outage."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. CAT6 (A1) to a PoE switch port, 802.3af, 14 W at most. Put the hub on the same network and subnet as the site's BP52 in Command.",
    "2. Mount high and central to the wireless devices it serves, within 300 ft line of sight of each, clear of metal ducts, panels and racks; never inside a metal enclosure.",
    "3. Hub shall be mounted {WH} AFF to center, or on the ceiling, unless otherwise noted.",
  ] },
};

/** The BR33: battery, no cable, paired in Command to the nearest WH52. */
export const ALARM_I8: TypicalSpec = {
  ...base("I8"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "Wall Mount - Elevation (or Under the Desk)", widthIn: 36 }] },
  parts: [BR33],
  cables: [], avLines: [],
  operation: { heading: "Wireless Panic Button", paragraphs: ["Pressing the button sends a silent duress alarm through its WH52 hub to the BP52 and Verkada Command. Battery: no cable."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. One CR123A battery, up to 5 years. Pair the button to the site's BP52 in Command, on a 24-hour partition so it alarms whether the site is armed or not.",
    "2. Within 300 ft line of sight of a WH52 hub; keep it off metal desks and away from metal cabinets.",
    "3. Mount on its plate with the captive T10 security screw (or VHB tape) under the desk or counter edge, out of sight and in reach of the seated user.",
    "4. Panic button shall be mounted {DB} AFF to center, unless otherwise noted.",
  ] },
};

export const VERKADA_ALARM_FIELD: readonly TypicalSpec[] = [ALARM_I3, ALARM_I4, ALARM_I5, ALARM_I6, ALARM_I7, ALARM_I8];
