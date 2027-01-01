import type { CableSpec, TypicalSpec } from "../types.ts";
import { ROOM, landed } from "./lens-kit.ts";
import { BK22, BK22_POE, BP32, BR11, BR13, BR33, BZ32, EOL_OHMS, GRI_4460A, QC11_W, QM11_R, QM11_W, WH52, be32With, bp52With } from "./verkada-alarm-parts.ts";
import { backBox, cat6 } from "./av-parts.ts";
import { junctionBox } from "./door-a1.ts";
import type { PartSpec } from "../types.ts";

/** A GRI 4460A on one leaf of a pair, on the frame head over that leaf. */
const leafContact = (id: string, leaf: "active" | "inactive"): PartSpec => ({
  ...GRI_4460A, id, leaf, slot: "frameHead",
  terminals: GRI_4460A.terminals.map((t) => ({ ...t, text: t.name })), mount: { heightIn: 1, ref: "frameTop" }, face: "exit",
  nameLines: ["Door Contact", `${leaf === "active" ? "Active" : "Inactive"} Leaf`, "(GRI 4460A)"],
});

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

/**
 * A double door's two GRI 4460A contacts in series on one zone (Mountainside gap 6): closed loop, so
 * the zone reads secure only while both leaves are shut. Red lands on the active leaf's contact through
 * the end-of-line resistor, a jumper carries the loop to the inactive leaf's contact, and Black returns
 * from it to COM. Normally closed contacts chain in series with the resistor in series at the device end
 * (alarmgrid.com, "How do I wire a door or window contact in series?").
 */
export const ALARM_I9: TypicalSpec = {
  ...base("I9"),
  context: { kind: "door", opening: "pair", widthIn: 72, heightIn: 84, frameIn: 2, hingeSide: "right", ceilingIn: 120, astragal: false, conduit: "3/4\u201d Conduit" },
  parts: [
    { ...leafContact("DPC", "active"), elevation: { fromCenterIn: -12, conduit: false, linkTo: "DPC2" } },
    { ...leafContact("DPC2", "inactive"), keyAs: "DPC", elevation: { fromCenterIn: 12 } },
    junctionBox(),
  ],
  cables: [{
    id: "L3", code: "L3", label: "DPC-xx-yy", home: "To Alarm Expander (or Panel) Zone",
    conductors: [
      { color: "Red", to: [{ part: "DPC", terminal: "A" }], resistor: EOL },
      { color: "Black", to: [{ part: "DPC2", terminal: "B" }] },
    ],
  }],
  // The loop goes on from the active leaf's contact to the inactive leaf's, spliced in the box.
  jumpers: [{ a: { part: "DPC", terminal: "B" }, b: { part: "DPC2", terminal: "A" }, atSplice: true, dots: [true, false] }],
  deviceOrder: ["DPC", "DPC2"],
  layout: { deviceGaps: [36] },
  operation: { heading: "Double Door Position Contacts", paragraphs: ["Both contacts are closed while both leaves are shut. Opening either leaf opens the zone; a cut or shorted wire reads as trouble. One zone cannot tell which leaf opened."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. One switch on the frame head over each leaf, its magnet on that leaf's top edge, aligned; GRI gives a 1 in working gap.",
    `2. 22/2 (L3) to Zn and COM: Red to the active leaf's contact, its other lead spliced to the inactive leaf's contact, Black from that contact back to COM. ${EOL_NOTE("the Red lead")}`,
    "3. Splice the contacts' leads in the junction box over the door. Program the zone Normally Closed in Command (BP52 guide p. 15).",
  ] },
};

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

/**
 * EDC's LENSLD2, "Discreet Alarm Wired Push Buttons" (Cape May PD's calculator buys five; Nov 10 content
 * check). EDC's number is all the sources give: no maker, model, size or terminal names are published, so
 * the part is named by EDC's number, drawn as a small box under the desk top, and its contact reads C and
 * NC, the closed loop the zone needs (BP52 guide p. 15), not a maker's printed words.
 */
const LENS_LD2: PartSpec = {
  id: "PB", kind: "pushButton", label: "Duress Button", nameLines: ["Wired Duress Button", "(LENS LD2)"],
  keyText: "Eastern DataComm, Discreet Alarm Wired Push Button, LENSLD2", productId: "Eastern DataComm LENSLD2",
  size: { w: 3, h: 1.5, d: 2 }, mount: { heightIn: 27, ref: "floor" }, slot: "wall", face: "both", operable: true,
  drawMa: 0,
  terminals: [{ name: "C", role: "relayC", contact: "Push" }, { name: "NC", role: "relayNC", contact: "Push" }],
};

export const ALARM_I10: TypicalSpec = landed({
  ...base("I10"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", under: "desk", caption: "Under the Desk or Counter - Section", widthIn: 36 }], cableCallout: ["22/2 Cable (L3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BE", "PB"],
  parts: [be32With(["Z1", "Z1 COM"], true), LENS_LD2],
  cables: [{ id: "L3", code: "L3", label: "PB-xx-yy", conductors: [wire("Red", { resistor: EOL }), wire("Black")] }],
  avLines: [{ cable: "L3", from: { part: "BE", lands: ["Z1", "Z1 COM"] }, drops: [{ part: "PB", lands: ["C", "NC"] }] }],
  operation: { heading: "Wired Duress Button", paragraphs: ["The contact is closed at rest. Pressing the button opens the zone and the panel sends a silent panic alarm; a cut or shorted wire reads as trouble."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Fix the button under the desk or counter top, out of sight, where the seated person's hand reaches it. Confirm each spot with the owner.",
    `2. 22/2 (L3) to Zn and COM. ${EOL_NOTE("the Red lead")}`,
    "3. Program the zone Normally Closed in Command (BP52 guide p. 15). Set it so a press sends a panic alarm whether the site is armed or not.",
  ] },
});

/** The QC11-W: battery, no cable, paired in Command to the site's VLink hub (a BP32, a BK22 or a WH52). */
export const ALARM_I11: TypicalSpec = {
  ...base("I11"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "Door Frame Head - Elevation", widthIn: 36 }] },
  parts: [QC11_W],
  cables: [], avLines: [],
  operation: { heading: "Wireless Door Sensor", paragraphs: ["The sensor reports the door open or shut through the site's VLink hub (the BP32, a BK22 keypad or a WH52) to Verkada Command. Battery: no cable."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Sensor on the frame head (or the frame's hinge-opposite jamb), its magnet on the door's top edge, lined up with the sensor's mark. Gap 2.4 in at most on a wood door, 1.5 in on a metal door; use the spacer for more.",
    "2. Two AA lithium batteries (Energizer L91), shipped in the sensor, about 5 years. Fix with the screws (wood or metal) or the supplied tape.",
    "3. Pair to the site's panel in Command. Keep it in range of a VLink hub: up to 2,000 ft open field, less indoors; add a WH52 or a BK22 nearer if it reports weak.",
    "4. Sensor shall be mounted {DPC} AFF to center, unless otherwise noted.",
  ] },
};

/** The BP32 on PoE+: one CAT6 home run, to a telecom outlet in a 4 in square box behind its mount plate. */
export const ALARM_I12: TypicalSpec = {
  ...base("I12"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "Wall Mount - Elevation", widthIn: 36 }], cableCallout: ["CAT6 Cable (A1)", "thru J-hooks or 3/4\" conduit"] },
  parts: [BP32, backBox("BOX", "4 in Square Box", 72)],
  cables: [cat6("A1", "To PoE+ Switch (By Others)", "BP-xx-yy", "BP")],
  avLines: [{ cable: "A1", drops: [{ part: "BP", lands: ["ETHERNET"] }], outlet: true }],
  operation: { heading: "Wireless Alarm Panel", paragraphs: ["The BP32 is the site's alarm panel and its wireless hub: it pairs up to 160 Verkada wireless sensors, reports to Verkada Command over CAT6 and over its own LTE when the network is down, and its battery carries it about 30 hours in an outage."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. CAT6 (A1) to a PoE+ switch port, 802.3at, 24.5 W at most. On 802.3af it runs with no RS-485 output.",
    "2. Mount on its plate, wall or ceiling, central to the wireless sensors it serves, with room above for the two antennas (13.5 in tall with them). Never inside a metal enclosure.",
    "3. The LTE communicator and its Verkada SIM are built in; no separate cellular part.",
    "4. Panel shall be mounted {BP} AFF to center, unless otherwise noted.",
  ] },
};

/** A BK22 on its own CAT6 (PoE): no RS-485 run to the panel, and it is a VLink hub for wireless sensors too. */
export const ALARM_I13: TypicalSpec = {
  ...base("I13"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "Keypad at the Entry - Wall Elevation", widthIn: 36 }], cableCallout: ["CAT6 Cable (A1)", "thru J-hooks or 3/4\" conduit"] },
  parts: [BK22_POE, backBox("BOX", "4 in Square Box", 44)],
  cables: [cat6("A1", "To PoE Switch (By Others)", "KP-xx-yy", "KP")],
  avLines: [{ cable: "A1", drops: [{ part: "KP", lands: ["ETHERNET"] }], outlet: true }],
  operation: { heading: "Keypad on PoE", paragraphs: ["Users arm and disarm with their own codes. On PoE the keypad joins the panel over the network, shows live camera feeds and talks, and pairs nearby wireless sensors as a VLink hub."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. CAT6 (A1) to a PoE switch port, 802.3af, 13 W at most. Put it on the same network as the site's panel in Command.",
    "2. Mount the BK22 level, in landscape only, on its mount plate over the box.",
    "3. Keypad shall be mounted {KP} AFF to center, unless otherwise noted, so its top stays within the 48 in reach range.",
  ] },
};

/**
 * The AX11 I/O controller's input, drawn as the far end of the button's cable: 16 dry contact inputs at a nominal
 * 5 VDC, line under 100 ohms (AX11 manual). It is a panel in the closet, bought once, so the button's Typical does
 * not buy it. Terminal words "IN 1" and "GND" follow Verkada's AC4x inputs; check them against the AX11 guide.
 */
const AX11_INPUT: PartSpec = {
  id: "AX", kind: "other", label: "I/O Controller", nameLines: ["I/O Controller Input", "(Verkada AX11)"],
  keyText: "Verkada, I/O Controller, 16 Inputs and 16 Outputs, AX11-HW", productId: "Verkada AX11", drawMa: 0,
  role: "remote", keyed: false,
  size: { w: 12.58, h: 16.36, d: 4.4 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [{ name: "IN 1", text: "IN 1", role: "signal" }, { name: "GND", text: "GND", role: "ground" }],
};

/** A wired panic (duress) button, normally closed, often the owner's own (St John's: four existing buttons). */
const WIRED_PANIC: PartSpec = {
  id: "PB", kind: "pushButton", label: "Panic Button", nameLines: ["Wired Panic Button", "(Normally Closed)"],
  keyText: "Panic Button, Wired, Normally Closed Contact, Surface Mount", productId: "Wired panic button, NC", byOthers: true,
  size: { w: 3, h: 1.5, d: 2 }, mount: { heightIn: 27, ref: "floor" }, slot: "wall", face: "both", operable: true,
  drawMa: 0,
  terminals: [{ name: "C", role: "relayC", contact: "Push" }, { name: "NC", role: "relayNC", contact: "Push" }],
};

/** St John's Tenafly gap 8: the owner's wired panic buttons land on a Verkada AX11's inputs, not an alarm zone. */
export const ALARM_I14: TypicalSpec = landed({
  ...base("I14"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", under: "desk", caption: "Under the Desk or Counter - Section", widthIn: 36 }], cableCallout: ["22/2 Cable (L3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["AX", "PB"],
  parts: [AX11_INPUT, WIRED_PANIC],
  cables: [{ id: "L3", code: "L3", label: "PB-xx-yy", conductors: [wire("Red"), wire("Black")] }],
  avLines: [{ cable: "L3", from: { part: "AX", lands: ["IN 1", "GND"] }, drops: [{ part: "PB", lands: ["C", "NC"] }] }],
  operation: { heading: "Wired Panic Button", paragraphs: ["The contact is closed at rest. Pressing the button opens the AX11 input, and Verkada Command raises the panic alarm and its response (an AUX Input, or a Lockdown Trigger)."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Fix the button under the desk or counter top, out of sight, where the seated person's hand reaches it. Confirm each spot with the owner. Existing buttons: field verify the contact is normally closed and reuse the cable where it tests good.",
    "2. 22/2 (L3) to one AX11 input and its ground. Keep each button on its own input, so Command names the room that called.",
    "3. Add the input in Command as an AUX Input, normally closed, named for the room. The AX11 takes 16 inputs: one AX11 serves up to 16 buttons.",
  ] },
});

/** The QM11-W: battery, no cable, paired in Command to the site's VLink hub (job 48: a wireless sensor beside a BP32 wanted a wired zone). */
export const ALARM_I15: TypicalSpec = {
  ...base("I15"),
  context: { kind: "av", ...ROOM, ceilingIn: 120, views: [{ mount: "wall", caption: "Corner or Wall Mount - Elevation", widthIn: 36 }] },
  parts: [QM11_W],
  cables: [], avLines: [],
  operation: { heading: "Wireless Motion Sensor", paragraphs: ["The sensor reports motion through the site's VLink hub (the BP32, a BK22 keypad or a WH52) to Verkada Command. Battery: no cable."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount in a corner, angled or flat on the wall, about 7'-6\" above the floor. It sees up to 15 m (49 ft) across 85°: aim it so intruders cross its view, away from windows, heaters and vents.",
    "2. Two AA lithium batteries (Energizer L91), shipped in the sensor, about 5 years.",
    "3. Pair to the site's panel in Command. Keep it in range of a VLink hub: up to 2,000 ft open field, less indoors; add a WH52 or a BK22 nearer if it reports weak.",
    "4. Sensor shall be mounted {MS} AFF to center, unless otherwise noted.",
  ] },
};

/** I16: I6 with Verkada's own recessed BR13 in the frame head (Herno, hub job 61 gap 2: 5 BR13 on 3 doors). */
export const ALARM_I16: TypicalSpec = {
  ...ALARM_I6,
  ...base("I16"),
  parts: [ALARM_I6.parts[0]!, BR13],
  notes: { heading: "Notes:", paragraphs: [
    "1. Drill the frame head for the recessed switch and the door's top edge for its magnet, on the latch side, aligned.",
    `2. 22/2 (L3) to Zn and COM. ${EOL_NOTE("the Red lead")}`,
    "3. Program the zone Normally Closed in Command (BP52 guide p. 15). Contacts rated 30 VDC 0.5 A.",
  ] },
};

/**
 * I17: the QM11-R wired motion sensor on Verkada's 2-wire BSP run (Midland Park, hub job 110: 32 QM11-R were drawn as a
 * BR11 on a zone). BSP in from the panel's BSP port (or a QX61 adapter on a BP or BE), BSP out on to the next sensor
 * (QM11-R install guide V1.0, pp. 5, 12-13). The panel's BSP screw names are not published, so the run ends in words.
 * 18/2 (E2) is Plot's pick for a daisy chain at 12-36 VDC, 0.3 W a sensor; the guide names no gauge.
 */
export const ALARM_I17: TypicalSpec = {
  ...base("I17"),
  context: { kind: "av", ...ROOM, ceilingIn: 120, views: [{ mount: "wall", caption: "Corner or Wall Mount - Elevation", widthIn: 36 }], cableCallout: ["18/2 Cable (E2)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["MS"],
  // "Surface Mount" in its words: the sensor mounts on its own base, no back box (the spec-fact check reads the words).
  parts: [{ ...QM11_R, label: "Motion Sensor, Surface Mount" }],
  cables: [{ id: "E2", code: "E2", label: "MS-xx-yy", home: "From Alarm Panel BSP Port (or QX61 Adapter) or the Last Sensor's BSP OUT", conductors: [{ color: "Red", to: [{ part: "MS", terminal: "BSP IN+" }] }, { color: "Black", to: [{ part: "MS", terminal: "BSP IN-" }] }] }],
  // One E2 run per sensor, in on BSP IN; BSP OUT carries on to the next sensor's run (drawn on that sensor's Device).
  avLines: [{ cable: "E2", drops: [{ part: "MS", lands: ["BSP IN+", "BSP IN-"] }] }],
  operation: { heading: "Motion Sensor", paragraphs: ["The BSP run powers the sensor and carries its motion and tamper to the panel. Sensors daisy-chain: BSP in from the panel or the last sensor, BSP out to the next."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount in a corner or flat on the wall, 2.5 to 3.0 m (8'-2\" to 9'-10\") above the floor (guide p. 7). It sees up to 15 m (50 ft) across 85°: aim it so intruders cross its view, away from windows, heaters and vents.",
    "2. 18/2 (E2): Red to BSP +, Black to BSP −, in and out on the sensor's BSP block. Keep polarity the same down the chain.",
    "3. 12 to 36 VDC, 0.3 W a sensor. Enroll each sensor in Command once the run is powered.",
    "4. Sensor shall be mounted {MS} AFF to center, unless otherwise noted.",
  ] },
};

export const VERKADA_ALARM_FIELD: readonly TypicalSpec[] = [ALARM_I3, ALARM_I4, ALARM_I5, ALARM_I6, ALARM_I7, ALARM_I8, ALARM_I9, ALARM_I10, ALARM_I11, ALARM_I12, ALARM_I13, ALARM_I14, ALARM_I15, ALARM_I16, ALARM_I17];
