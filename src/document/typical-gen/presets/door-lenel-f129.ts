import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_A1_OSDP, junctionBox, withWiegandReader } from "./door-a1.ts";
import { AIPHONE_IX_DV } from "./door-aiphone.ts";
import { exitDevice, powerTransfer } from "./hardware-locks.ts";
import { ROOM, landed } from "./lens-kit.ts";
import { backBox } from "./av-parts.ts";

/**
 * Door and keypad Typicals for dry-relay panels (Mercury, Lenel) from blind test set 8 (KAL-612 fixes 129).
 *
 * A54, Lenel intercom door with a mortise lock. NYC DEP Waterfowl (set 8 job 04): the spec buys Schlage "L Series
 * Electrified Mortise L9092EU/RX/LX/DPS/NL" (17440 2.08 F, p.62), the HID RPK40 multiclass reader on Wiegand
 * Data0/Data1 (2.09, p.62), and an Aiphone door station with camera (2.14 B, p.65). The plan notes say "Terminate the
 * cable from one of the auxiliary contacts at the intercom unit to access system controller-5" (SC1-100 note 18) and
 * "The REX switches embedded in the handle shunt door contacts alarm on exit" (note 5); detail F (SC1-104) runs 6#22
 * shielded to the reader. The spec's IS-IPDV is discontinued (no direct replacement, dealer listing read 2026-12-01),
 * so Plot draws Aiphone's IX-DV, the IP video door station it already carries (owner's call in
 * docs/research/rule-evidence-audit.md). Its output 1 asks the panel, as A41: the station never powers the lock.
 *
 * A55, Mercury door with an electrified crash bar. Harrison Rec Center (set 8 job 03): SE500 detail D01, "Access
 * control door - card reader, door contact, electrified crash bar w/built-in REX switch", lock power through the
 * electrified hinge, "to DGP panel"; SE300 is a "Mercury 16 doors with LSP 12V/24V access control head end". Plot had
 * only Verkada's A28 for this (gaps.md gap 4). The bar is A28's: Von Duprin QEL with RX through an EPT-10 (Von Duprin
 * Electrical Options booklet: 24 VDC, 1.0 A inrush, 0.14 A holding).
 */

const BASE = DOOR_A1_OSDP;

/** HID RPK40: the spec's multiclass reader with keypad, Wiegand, 10 to 28.5 VDC (17440 2.09). */
export const HID_RPK40_KEY = "Multiclass Card Reader with Keypad, Wiegand, HID RPK40, 12 VDC";
const rpk40 = (spec: TypicalSpec): TypicalSpec => ({
  ...spec,
  parts: spec.parts.map((p) => (p.id === "CR" ? { ...p, keyText: HID_RPK40_KEY, productId: "HID RPK40" } : p)),
});

const STATION_POE: CableSpec = { id: "A1", code: "A1", label: "IC-xx-yy", home: "To PoE Switch", plugTo: "IC", conductors: [] };
const STATION_RELEASE: CableSpec = {
  id: "E1", code: "E1", label: "IC-D-xx-yy", home: "To Access Control Panel (Input)",
  conductors: [
    { color: "Red", to: [{ part: "IC", terminal: "NO1" }], resistor: { ohms: 1000, mode: "series" } },
    { color: "Black", to: [{ part: "IC", terminal: "COM1" }], resistor: { ohms: 1000, mode: "parallel", across: "NO1" } },
  ],
};

const WIEGAND_DOOR = rpk40(withWiegandReader(BASE));
const L9092: PartSpec = { ...WIEGAND_DOOR.parts.find((p) => p.id === "LK")!, keyText: "Electrified Mortise Lock with RX Switch, Schlage L9092EU-RX, 12/24 VDC, fail secure", productId: "Schlage L9092EU-RX" };

export const DOOR_LENEL_INTERCOM_MORTISE: TypicalSpec = {
  ...WIEGAND_DOOR,
  code: "A54",
  title: "Door Type A54 Layout and Wiring",
  parts: [
    ...WIEGAND_DOOR.parts.filter((p) => p.id !== "JB").map((p) => (p.id === "LK" ? L9092 : p.id === "CR" ? { ...p, priority: 9, mount: { heightIn: 34, ref: "floor" as const }, dimension: false } : p)),
    AIPHONE_IX_DV,
    junctionBox(),
  ],
  cables: [...WIEGAND_DOOR.cables, STATION_POE, STATION_RELEASE],
  deviceOrder: ["IC", "CR", "LK", "PTH", "DC"],
  circuitExceptions: [
    { key: "exposed:IC", why: "The station's output 1 only asks the panel to open the door. The panel, on the secure side, still switches the lock power supply, and the input is supervised, so a cut or shorted pair reports a fault." },
  ],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Tap a valid card or enter a PIN on the reader. Or a visitor calls from the door station, staff answer at the master station and press its door release: the station's output 1 closes a supervised input on the panel, and the panel switches the lock power supply, which releases the mortise lock. An unanswered call leaves the door locked.",
      "Egress: Free egress at all times by the inside lever. The lock's built-in RX switch tells the panel and shunts the door contact.",
      "Fire Alarm Condition: The fail-secure lock stays locked from the entry side. You can still exit freely.",
      "Program the station's output 1 for door release (Aiphone IX Support Tool), and the panel input to unlock this door in the access control software.",
      "E1: Red NO1, Black COM1, to a supervised input on the panel, with its end-of-line resistors at the station. The station's contact is dry, 24 V at 1 A, and never carries lock power.",
      "Reader: L5 (22/6, shielded) to the panel's Wiegand reader port. Lock: Schlage L9092EU-RX takes 12 or 24 VDC, field selectable.",
      "Door Station: Aiphone IX-DV on PoE (A1, 802.3af Class 0, 5.28 W). Keep the call button within ADA reach.",
    ],
  },
};

/** A55's bar: A28's QEL with its RX switch, on the panel's lock supply through an EPT-10. */
const QEL_BAR: PartSpec = { ...exitDevice({ id: "LK", qel: true }), keyText: "Exit Device with Quiet Electric Latch Retraction (QEL) and RX Switch, 24 VDC" };
const EPT10: PartSpec = { ...powerTransfer("PTH", 10), keyText: "Von Duprin, Electric Power Transfer, 10 Wires, EPT-10", productId: "Von Duprin EPT-10", byOthers: false, mount: { heightIn: 42, ref: "floor" } };
const QEL_TERMINALS: Readonly<Record<string, string>> = { "Lock +": "QEL 1", "Lock -": "QEL 2", "REX NO": "RX NO", "REX C": "RX C" };
const QEL_CABLES: CableSpec[] = BASE.cables.map((cable) => ({
  ...cable,
  conductors: cable.conductors.map((k) => ({ ...k, to: k.to.map((to) => (to.part !== "LK" ? to : { ...to, terminal: QEL_TERMINALS[to.terminal] ?? to.terminal })) })),
}));

export const DOOR_MERCURY_QEL: TypicalSpec = {
  ...BASE,
  code: "A55",
  title: "Door Type A55 Layout and Wiring",
  parts: BASE.parts.map((p) => (p.id === "LK" ? QEL_BAR : p.id === "PTH" ? EPT10 : p)),
  cables: QEL_CABLES,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: A valid card read switches the lock power supply's output, which retracts the exit device's latch.",
      "Egress: Free egress at all times by the push bar. The exit device's RX switch tells the panel's REX input and shunts the door contact.",
      "Fire Alarm Condition: Fail-secure: the latch stays out from the entry side. You can always leave from the inside.",
      "Panel: L1 to the reader port, L2 White and Green to the REX input, L3 to the door input, L4 Red and Black to a 24 VDC lock supply output that the panel's lock relay switches.",
      "The QEL takes 24 VDC, 1.0 A inrush and 0.14 A holding: give it its own fused 24 V output. Where a long run cannot carry the inrush, a Von Duprin PS914 with 900-2RS (by others) powers the QEL, switched by the panel's lock relay.",
    ],
  },
};

/**
 * A56, card reader alone, no door hardware. Waterfowl's arm and disarm reader inside the building: "Lenel Command
 * Keypad and Multiclass card reader (HID RPK40) card reader/pin inside the Waterfowl Building to activate and
 * deactivate the intrusion alarm system" (17440 1.03 A.5, p.54); detail F (SC1-104) runs it on 3/4" conduit, 6#22
 * shielded, beside the keypad, with no contact or lock. Plot had only A47 (reader and contact) and Verkada's A13.
 */
export const READER_ONLY_WIEGAND: TypicalSpec = {
  ...WIEGAND_DOOR,
  code: "A56",
  title: "Door Type A56 Layout and Wiring",
  parts: WIEGAND_DOOR.parts.filter((p) => !["DC", "LK", "PTH"].includes(p.id)),
  cables: WIEGAND_DOOR.cables.filter((c) => c.id === "L1"),
  deviceOrder: ["CR"],
  notes: {
    heading: "Reader Operation",
    paragraphs: [
      "Ingress: No door hardware. A valid card or PIN runs what the panel links to the reader, such as arming or disarming the intrusion points, or logging time.",
      "Egress: No lock at this reader.",
      "Fire Alarm Condition: No lock, so a fire alarm changes nothing at this reader.",
      "Panel: Set up the reader on its own reader port with no door input and no lock output. L5 (22/6, shielded) to the panel's Wiegand reader port.",
    ],
  },
};

/**
 * LNL-CK, Lenel Command Keypad. LNL-CK data sheet (securityinformed.com, read 2026-12-01): 12 VDC +/- 15 %, 175 mA;
 * 2-wire RS-485 straight to the Lenel intelligent system controller (multidrop) or on an LNL-1320 reader port, 4,000 ft
 * on 24 AWG; 6.75 x 5.00 x 1.0 in; surface or 3-gang box; an optional reader port. Its pins as the OnGuard hardware
 * installation guide prints them: 1 Red "12 VDC IN", 2 Black "DC Ground", 3 Blue "RS-485 TR +", 4 Gray "RS-485 TR -",
 * 14 Black "Signal Ground". Waterfowl: "Terminate the RS-485 cable from the Lenel command keypad to the main control
 * board" (SC1-100 note 19), spec "Lenel Command Keypad, LNL-CK" (17440 2.12, p.64), detail E (SC1-104).
 */
export const LENEL_LNL_CK: PartSpec = {
  id: "KP", kind: "other", label: "Command Keypad", nameLines: ["Command Keypad", "(Lenel LNL-CK)"],
  keyText: "Lenel, Command Keypad, LCD, RS-485, LNL-CK", productId: "Lenel LNL-CK", drawMa: 175,
  size: { w: 6.75, h: 5, d: 1 }, mount: { heightIn: 45.5, ref: "floor" }, slot: "wall", face: "both", operable: true, dimension: true,
  terminals: [
    { name: "12 VDC IN", pin: "1", lead: "Red", role: "power+" },
    { name: "DC Ground", pin: "2", lead: "Black", role: "power-" },
    { name: "RS-485 TR +", pin: "3", lead: "Blue", role: "signal" },
    { name: "RS-485 TR -", pin: "4", lead: "Gray", role: "signal" },
    { name: "Signal Ground", pin: "14", lead: "Black", role: "signal" },
  ],
};

/** I25: the keypad on its own L1 (22/1P for RS-485, 18/2 for its 12 VDC), home to the controller's RS-485 port. */
export const KEYPAD_LENEL_I25: TypicalSpec = landed({
  code: "I25",
  title: "Intrusion Type I25 Detail",
  font: "arial",
  labelLegend: ["Cable Label:", "xx-Floor Number", "yy-Device Number"],
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "Command Keypad - Wall Elevation", widthIn: 36 }], cableCallout: ["22/1P + 18/2 Cable (L1)", "thru 3/4\" conduit"] },
  deviceOrder: ["KP"],
  // The 3-gang box behind it (LNL-CK data sheet: surface or 3-gang box), the electrician's: its own part, so the keypad's
  // key words and BOM part number stay "LNL-CK" (blind test set 8 job 04 bug 1: the part number read "on 3-Gang Box").
  parts: [LENEL_LNL_CK, backBox("BOX", "3-Gang Box", 45.5, { w: 5.69, h: 3.75, d: 2.5 })],
  cables: [{
    id: "L1", code: "L1", label: "KP-xx-yy", home: "To Access Control Panel", homeRoles: { Red: "source+", Black: "source-" },
    homeTerminals: { White: "TR+", Green: "TR-", Red: "+12 VDC", Black: "GND" },
    conductors: ["White", "Green", "Red", "Black"].map((color) => ({ color, to: [] })),
  }],
  avLines: [{ cable: "L1", drops: [{ part: "KP", lands: ["RS-485 TR +", "RS-485 TR -", "12 VDC IN", "DC Ground"] }] }],
  operation: { heading: "Command Keypad", paragraphs: ["Users arm and disarm the intrusion points the panel links to the keypad, and read the system's state on its screen (Armed, Disarmed, Not Ready). The controller polls it over RS-485."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount the keypad on a 3-gang box or the wall, its top within 48\" AFF. Set its RS-485 address to match the controller's set-up in OnGuard.",
    "2. L1: White and Green to RS-485 TR+ and TR-, Red and Black to 12 VDC IN and DC Ground. Land the drain on Signal Ground at the keypad only.",
    "3. 12 VDC, 175 mA, from the panel's board power supply. RS-485 runs up to 4,000 ft on 24 AWG twisted pair.",
  ] },
});
