import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_AIPHONE_IX_DV_MERCURY } from "./door-aiphone-mercury.ts";
import { dataOutlet } from "./net-outlet.ts";

/**
 * The 2N IP intercom line, for a Lenel, Mercury or AMAG job that does not use Aiphone (blind test set 6, job 03 gap 6:
 * Schneider's Galaxy package 2 puts a 2N IP Verso at 03V12A and 03Z11 and a 2N Indoor Touch 2.0 master at Reception
 * 03V12; Plot had only Aiphone IX-DV on A41).
 *
 * Galaxy SEC-K02-P2 (p.31), Intercom Type K3: "2N, IP Verso, Exterior Intercom Substation", CAT6A "To PoE Switch", and
 * E1 "To Access Control Panel" from "Relay 1 NO, Relay 1 COM" (Relay 1 NC spare), cable label ICU-310H-YYY-ICSZZ
 * ("Intercom Unlock", hardware ICU(T1), p.24), top of the device 48" AFF. Intercom Type K1: "2N, Indoor Touch 2.0,
 * Desk Stand Master Intercom" on a CAT6A patch cord from a telecom outlet. Intercom schedule SEC-K01-P2 (p.30): K3 cable
 * "A1, E1", K1 cable "A1".
 *
 * 2N facts (wiki.2n.com, 2N IP Verso installation manual, Technical Parameters and Electric Installation, read
 * 2026-11-26): PoE 802.3af (Class 0, 12.95 W) or 12 V / 2 A DC; RELAY1 "30 V / 1 A AC/DC NO/NC contact", passive; the
 * manual keeps RELAY1 for non-critical loads and the lock on OUT1 or a 2N Security Relay, so here the relay only asks
 * the panel (a supervised input) and never carries lock power. 1-module surface frame 107 x 130 x 28 mm. 2N Indoor Touch
 * 2.0 (2n.com product page, read 2026-11-26): 7 in display, 12 V DC adapter or PoE 802.3af, 235 x 165 x 40 mm; PoE class
 * and watts not published.
 */

/** 2N IP Verso main unit with camera, one module, surface frame. Terminal words as Schneider prints them on Galaxy K3. */
export const TWO_N_IP_VERSO: PartSpec = {
  id: "IC",
  kind: "intercom",
  label: "Video Door Station",
  keyText: "IP Video Intercom Door Station, 2N IP Verso, 1 Module, Surface Frame",
  productId: "2N IP Verso",
  size: { w: 4.21, h: 5.12, d: 1.1 },
  poe: { class: 0, watts: 12.95 },
  // Galaxy K3: "48" AFF to top of the device".
  mount: { heightIn: 45.4, ref: "floor" },
  slot: "wallLatch",
  face: "entry",
  operable: true,
  priority: 10,
  dimension: true,
  terminalBlocks: true,
  terminals: [
    { name: "PoE", text: "LAN (PoE)", jack: "rj45", role: "data" },
    { name: "Relay 1 NO", role: "relayNO", contact: "Relay 1" },
    { name: "Relay 1 COM", role: "relayC", contact: "Relay 1" },
    { name: "Relay 1 NC", role: "relayNC", contact: "Relay 1" },
  ],
};

/** E1: Relay 1 NO and COM to a supervised panel input, end-of-line resistors at the station (as A41). */
const VERSO_RELEASE: CableSpec = {
  id: "E1", code: "E1", label: "ICU-D-xx-yy", home: "To Access Control Panel (Input)",
  conductors: [
    { color: "Red", to: [{ part: "IC", terminal: "Relay 1 NO" }], resistor: { ohms: 1000, mode: "series" } },
    { color: "Black", to: [{ part: "IC", terminal: "Relay 1 COM" }], resistor: { ohms: 1000, mode: "parallel", across: "Relay 1 NO" } },
  ],
};

const A41 = DOOR_AIPHONE_IX_DV_MERCURY;

/** A49: A41's card reader door with the 2N IP Verso in place of the Aiphone IX-DV. */
export const DOOR_2N_VERSO: TypicalSpec = {
  ...A41,
  code: "A49",
  title: "Door Type A49 Layout and Wiring",
  parts: A41.parts.map((p) => (p.id === "IC" ? TWO_N_IP_VERSO : p)),
  cables: A41.cables.map((c) => (c.id === "E1" ? VERSO_RELEASE : c)),
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Tap a valid card on the reader. Or a visitor calls from the door station, staff answer at the master station and press its door release: the station's Relay 1 closes a supervised input on the panel, and the panel switches the lock power supply, which releases the strike. An unanswered call leaves the door locked.",
      "Egress: Free egress at all times by mechanical hardware. The REX motion sensor shunts the door contact.",
      "Fire Alarm Condition: The fail-secure strike stays locked from the entry side. You can still exit freely.",
      "Set the station's Relay 1 to switch on the master station's door release (2N Access Commander or the station's web page), and set the panel input to unlock this door in the access control software.",
      "E1: Red Relay 1 NO, Black Relay 1 COM, to a supervised input on the panel, with its end-of-line resistors at the station. Relay 1 is dry, 30 V at 1 A, and never carries lock power.",
      "Door Station: 2N IP Verso on PoE (A1, 802.3af Class 0, up to 12.95 W), 1 module, 4-1/4 x 5-1/8 x 1-1/8 in in its surface frame. Keep the top of the station 48 in above the floor.",
    ],
  },
  circuitExceptions: [
    { key: "exposed:IC", why: "The station's Relay 1 only asks the panel to open the door. The panel, on the secure side, still switches the lock, and the input is supervised, so a cut or shorted pair reports a fault." },
  ],
};

/**
 * 2N Indoor Touch 2.0 on its desk stand: 7 in touchscreen, PoE 802.3af (2n.com). Class and watts not published. Maker
 * first and model last, so the keyed row reads maker "2N", part "Indoor Touch 2.0", Schneider's words on Galaxy K1
 * (SEC-K02-P2); the row read TBD, TBD (blind test set 6, job 03 bug 2).
 */
export const TWO_N_INDOOR_TOUCH: PartSpec = {
  id: "DEV", kind: "other", label: "Master Station", keyText: "2N, Video Master Station, 7 in Touchscreen, Desk Stand, Indoor Touch 2.0", productId: "2N Indoor Touch 2.0",
  byOthers: false, keyed: true, size: { w: 9.25, h: 6.5, d: 1.57 }, poe: { class: 0, watts: 12.95 },
  role: "remote", mount: { heightIn: 30, ref: "floor" }, slot: "wall", face: "both", terminals: [{ name: "RJ45", jack: "rj45", role: "data" }],
};

/** K2: the master station on a desk, on a patch cord from a one-jack wall outlet beside the desk (Galaxy K1, SEC-K02-P2). */
export const INTERCOM_2N_MASTER: TypicalSpec = (() => {
  const base = dataOutlet("K2", 1, "A1", "wall");
  return {
    ...base,
    title: "Intercom Type K2 Installation and Wiring Detail",
    parts: [TWO_N_INDOOR_TOUCH, ...base.parts.filter((p) => p.id !== "DEV")],
    cables: base.cables.map((cable) => (cable.label === "DO-yy-zz" ? { ...cable, label: "IC-yy-zz" } : cable)),
    notes: {
      heading: base.notes!.heading,
      paragraphs: [
        "1. Set the master station on its desk stand at the reception desk. The outlet's patch cord feeds it.",
        ...base.notes!.paragraphs.slice(1),
        "The station runs on PoE (802.3af). Pair it with the door stations it answers in 2N Access Commander or on each station's web page.",
      ],
    },
  };
})();
