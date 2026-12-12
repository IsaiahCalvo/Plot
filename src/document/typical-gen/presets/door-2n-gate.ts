import type { CableSpec, DoorContext, PartSpec, TypicalSpec } from "../types.ts";
import { BARRIER } from "../door-openings.ts";
import { TWO_N_IP_VERSO } from "./door-2n.ts";
import { DOOR_VERKADA_GATE, GATE_A7, GATE_OPERATOR } from "./door-verkada-gate.ts";

/**
 * D5: a vehicle gate run by a 2N IP Verso on a pedestal, with its card reader and keypad modules (KAL-612 fixes 142,
 * blind test set 9 job 01: the job reworked Verkada's D2 by hand and typed the reader and keypad as Other Items).
 *
 * The engineer's Fox Lane MS set, E9.02 "Technology Plan - Security Gate" (BBS Architects, read 2026-12-02): "New
 * traffic barrier gate installed by GC. EC to wire CAT6 back to gym IDF. EC to provide video phone with HID card access
 * and keypad mounted on pedestal and match district standard manufacturer "2N" brand. EC to also include two handsets
 * located at security vestibule office and cafeteria office. Gate controls must be operable from both remote handset
 * locations." and "Access control device / video phone for security gate on pedestal installation. Distance can not
 * exceed 12' from gate arm. Use conduit as required to control arm unit as per mfg instructions." Only CAT6 runs back
 * to the IDF, so the Verso is the gate's own controller: it checks cards and PINs itself (2N Access Commander) and its
 * relay opens the arm. Nothing runs to an access control panel.
 *
 * Main unit with camera: 9155101C nickel, 9155101CB black (dealer listings use-ip.co.uk and cie-group.com, read
 * 2026-12-02). 2N facts (2N IP Verso installation manual, wiki.2n.com and its manualslib copy, read 2026-12-02): Keypad, Part No.
 * 9155031; secured 13.56 MHz RFID card reader with NFC, Part No. 9155086, which reads "PicoPass (HID iClass)" and "HID
 * SE (Seos, iClass SE, Mifare SE)"; modules chain on the bus from the main unit with the 220 mm cable each module comes
 * with; surface frame for 3 modules, Part No. 9155023. RELAY1 is dry, 30 V / 1 A (door-2n.ts).
 *
 * The arm (LiftMaster MegaArm Tower manual, MATDCBB control board, read 2026-12-02): p.9 the J5 strip takes "access
 * controls, and push button stations" on OPEN 1 to OPEN 3 and a COMMON; "All external control devices must have
 * normally open dry contacts"; control wiring "UL approved 600 volt rated and at least 18 AWG"; p.8 power and control in
 * separate conduit. So E2, 18/2, runs from the Verso's Relay 1 to OPEN 1 and COMMON. The arm is the gate installer's.
 */

/** Three Verso modules stacked in the surface frame: about 107 x 348 mm (one module's 130 mm frame plus two 109 mm modules). */
const PEDESTAL_VERSO: PartSpec = {
  ...TWO_N_IP_VERSO,
  keyText: "IP Video Intercom Main Unit with Camera, 2N 9155101C (IP Verso), on a gooseneck pedestal",
  productId: "2N 9155101C",
  size: { w: 4.21, h: 13.7, d: 1.1 },
  mount: DOOR_VERKADA_GATE.parts[0]!.mount,
  slot: DOOR_VERKADA_GATE.parts[0]!.slot,
  face: DOOR_VERKADA_GATE.parts[0]!.face,
  elevation: DOOR_VERKADA_GATE.parts[0]!.elevation,
};

/** A module or frame in the Verso's stack: bought on its own key row, drawn as part of the station. */
const stackPart = (id: string, label: string, keyText: string, productId: string): PartSpec => ({
  id, kind: "mountKit", label, keyText, productId, keyed: true, role: "remote", byOthers: false,
  size: { w: 4.21, h: 4.29, d: 1.1 }, mount: PEDESTAL_VERSO.mount, slot: PEDESTAL_VERSO.slot, face: PEDESTAL_VERSO.face, terminals: [],
});

const READER_MODULE = stackPart("RD", "Card Reader Module", "Secured 13.56 MHz RFID Card Reader Module with NFC (HID iClass, Seos), 2N 9155086", "2N 9155086");
const KEYPAD_MODULE = stackPart("KP", "Keypad Module", "Keypad Module, 2N 9155031", "2N 9155031");
const FRAME = stackPart("FR", "Surface Frame", "Surface Frame for 3 Modules, 2N 9155023", "2N 9155023");
const PEDESTAL = stackPart("PD", "Pedestal", "Gooseneck Pedestal for the Station", "Gooseneck pedestal (the job picks the model)");

/** The barrier arm's control board, as the MegaArm manual p.9 prints its J5 strip. */
const BARRIER_OPERATOR: PartSpec = {
  ...GATE_OPERATOR,
  label: "Barrier Arm Operator",
  productId: "Barrier arm operator (by others), e.g. LiftMaster MegaArm Tower",
  keyText: "Barrier Arm Operator (by others)",
  nameLines: ["Barrier Arm", "Operator"],
  boxCaption: ["Open", "Input"],
  // Its key bubble on the tower cabinet the elevation draws (door-openings.ts barrier), halfway up.
  mount: { heightIn: BARRIER.padIn + BARRIER.cabinetIn / 2, ref: "floor" },
  terminals: [
    { name: "OPEN 1", text: "", role: "signal" },
    { name: "COM", text: "", role: "signal" },
  ],
};

/** E2 (18/2): the Verso's Relay 1 NO and COM to the arm's OPEN 1 and COMMON (MegaArm manual p.9: 18 AWG or larger). */
const ARM_E2: CableSpec = {
  id: "E2", code: "E2", label: "IC-D-xx-yy", home: "To Barrier Arm Operator", homePart: "OP",
  homeTerminals: { Red: "OPEN 1", Black: "COM" },
  conductors: [
    { color: "Red", to: [{ part: "IC", terminal: "Relay 1 NO" }] },
    { color: "Black", to: [{ part: "IC", terminal: "Relay 1 COM" }] },
  ],
};

/**
 * A barrier arm lane, not D2's slide gate: the tower cabinet, its arm across the 12 ft lane, and the station's pedestal
 * (Fox Lane MS, blind test set 9 job 01 gap 11: D5 drew two gate leaves with a grid and no pedestal or arm). Walls of
 * 30 in each side leave room for the cabinet and the pedestal beyond the curbs.
 */
const BARRIER_CTX: DoorContext = { ...(DOOR_VERKADA_GATE.context as DoorContext), opening: "barrier", wallIn: 30, pedestalIn: PEDESTAL_VERSO.mount.heightIn - PEDESTAL_VERSO.size.h / 2, stationIn: { w: PEDESTAL_VERSO.size.w, h: PEDESTAL_VERSO.size.h } };

export const DOOR_2N_GATE: TypicalSpec = {
  ...DOOR_VERKADA_GATE,
  context: BARRIER_CTX,
  code: "D5",
  title: "Door Type D5 Layout and Wiring",
  parts: [PEDESTAL_VERSO, READER_MODULE, KEYPAD_MODULE, FRAME, PEDESTAL, BARRIER_OPERATOR],
  cables: [ARM_E2, GATE_A7],
  deviceOrder: ["IC", "OP"],
  notes: {
    heading: "Gate Operation",
    paragraphs: [
      "Ingress: Tap a card or enter a PIN at the station, or a staff member answers the call at a master station and presses its door release. The station's Relay 1 closes the arm's OPEN 1 input, which raises the arm.",
      "Egress: The arm operator's exit loop (by others) raises the arm for a car leaving.",
      "Fire Alarm Condition: The arm operator's own controls (by others) set how the fire department gets in.",
      "Set up the station as the gate's own access controller in 2N Access Commander (or its web page): the cards, the PINs and Relay 1. It takes no port on an access control panel, and nothing runs to one.",
      "Pair the station with every master station that opens the gate (2N Indoor Touch, Type K2), so each one's door release switches Relay 1.",
      "Station Terminations: E2 Red Relay 1 NO, Black Relay 1 COM. Relay 1 is dry, 30 V at 1 A.",
      "Arm Terminations (LiftMaster MegaArm manual p.9): E2 Red OPEN 1, Black COM. The maker asks for normally open dry contacts, and control wire rated 600 V, 18 AWG or larger.",
      "Run A7 and E2 in conduit, apart from the arm's power wiring (manual p.8), in cable rated for outdoor and wet locations. Keep the pedestal within 12 ft of the arm.",
      "Station: 2N IP Verso main unit with camera on PoE (A7, 802.3af Class 0, up to 12.95 W), with its card reader and keypad modules in a 3-module surface frame, on a gooseneck pedestal at the driver's window.",
    ],
  },
  circuitExceptions: [
    { key: "exposed:IC", why: "The 2N station is the gate's own controller on the unsecured side, as D2's TD53 is. Its relay only asks the arm to open; the arm's own safeties stay on." },
  ],
};
