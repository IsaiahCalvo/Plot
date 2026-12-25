import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { landed, ROOM } from "./lens-kit.ts";

/**
 * E3: an outside lockdown system's dry contact on a Verkada controller's AUX input, set up in Command as a Scenario
 * Trigger (Nyack schools, hub job 162 gap 2: the district's home-grown lockdown system ties in by contact closure).
 *
 * Sources:
 * - Verkada, "Emergency lockdown" (help.verkada.com, read 2026-11-16): on the controller's page in Command, Add, AUX
 *   Input; name it, pick its port and connection type; under Actions set Input Type to Scenario Trigger and pick the
 *   lockdown scenario. A scenario with doors on other controllers reaches them over the LAN.
 * - The AUX input's landings are E2's (AC42 install guide AUX block: IN GND IN GND; AC12 AUX block: NC COM NO REX2 AUX).
 * Assumed, as Verkada's page does not say: the lockdown system gives a dry, normally open contact that closes on a
 * lockdown, and the input is unsupervised (Verkada documents 1 kOhm supervision for DPI, REX1 and REX2 only).
 */

/** The lockdown system's output relay, by the owner's lockdown installer. */
export const LOCKDOWN_RELAY: PartSpec = {
  id: "LDR", kind: "other", label: "Lockdown System Relay", nameLines: ["Lockdown System", "Output Relay"],
  keyText: "Lockdown System Output Relay, dry contact, closes on a lockdown, in the lockdown system's box (by others)",
  productId: "Lockdown system output relay (by others)", byOthers: true,
  size: { w: 6, h: 6, d: 3 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [
    { name: "C", text: "C", role: "relayC", contact: "Lockdown" },
    { name: "NO", text: "NO", role: "relayNO", contact: "Lockdown", blockStart: true },
  ],
};

/** The job's Verkada controller, bought on its own panel row, so not keyed here. */
const CONTROLLER: PartSpec = {
  id: "ACU", kind: "other", label: "Verkada Access Controller", nameLines: ["Verkada Access Controller", "(AC12, AC42 or AC62)"],
  productId: "Verkada access controller", byOthers: false, role: "remote", keyed: false,
  size: { w: 13, h: 16, d: 5 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [
    { name: "AUX IN", text: "AUX IN", role: "signal" },
    { name: "GND", text: "GND", role: "signal" },
  ],
};

const E2: CableSpec = { id: "E2", code: "E2", label: "LD-xx-yy", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] };

export const LOCKDOWN_INPUT_E3: TypicalSpec = landed({
  code: "E3",
  title: "Door Type E3 Layout and Wiring",
  font: "arial",
  labelLegend: ["Cable Label:", "xx-Floor Number", "yy-Device Number"],
  context: { kind: "av", ...ROOM, views: [{ mount: "backboard", caption: "Lockdown System Tie-In - Wall Elevation", widthIn: 36, parts: ["LDR"] }], cableCallout: ["18/2 (E2)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["ACU", "LDR"],
  parts: [CONTROLLER, LOCKDOWN_RELAY],
  cables: [E2],
  avLines: [{ cable: "E2", from: { part: "ACU", lands: ["AUX IN", "GND"] }, drops: [{ part: "LDR", lands: ["NO", "C"] }] }],
  operation: { heading: "Lockdown Tie-In", paragraphs: ["When the lockdown system's relay closes, the Verkada controller's AUX input starts the site's lockdown scenario in Command, which locks every door in it."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. E2: Red from the lockdown relay's NO to a free AUX IN on the Verkada controller, Black from its C to the GND beside it.",
    "2. In Command, open the controller, Add, AUX Input. Name it for the lockdown system, pick its port, and set it normally open. Under Actions, set Input Type to Scenario Trigger and pick the site's lockdown scenario.",
    "3. Make the lockdown scenario first. Doors on other controllers in the scenario follow over the local network.",
    "4. The relay must be dry: never put voltage on the AUX input. It takes no door port and no door license.",
  ] },
});
