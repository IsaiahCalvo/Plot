import type { PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { AD400_DPS, AD400_LOCK } from "./door-wireless-pim.ts";

/**
 * C3: a Schlage LE wireless mortise lock with ENGAGE at the door, linked by
 * Bluetooth to its gateway, a Schlage GWE that is its own Device (M10). The
 * ENGAGE twin of C1 (AD-400 on a PIM400-485). Manchester HS (ClickUp job 10,
 * gap 1): 17 LEB locks on 4 GWEs.
 *
 * Schlage LE data sheet 111389: lock, reader, door position sensor and REX in
 * one, four AA batteries, up to 2 years. GWE data sheet 110842: up to 5 locks
 * a gateway, about 30 ft typical. No wire goes to the door, so C3 has no
 * cable, no label and no panel landing, as C1.
 */
export const LE_LOCK: PartSpec = {
  ...AD400_LOCK,
  keyText: "Schlage, Wireless Lock, LE Mortise with ENGAGE (Bluetooth), Card Reader, REX and Door Position Sensor in the Lock, 4 AA Batteries, LE Series",
  productId: "Schlage LE",
  // Addison outside trim 2.125 x 9.53 in, 2.903 in projection (Schlage LE data sheet 111389 p.2), drawn from
  // that sheet's stencil. It drew the AD-400's keypad trim before (Nov 9 audit).
  size: { w: 2.125, h: 9.53, d: 2.903 },
  stencil: { model: "schlage/LE", view: "front" },
};

export const LE_DPS: PartSpec = {
  ...AD400_DPS,
  keyText: "Door Position Sensor, built into the LE lock",
  productId: "Schlage LE DPS (built in)",
};

export const DOOR_WIRELESS_C3: TypicalSpec = {
  code: "C3",
  title: "Door Type C3 Layout and Wiring",
  context: DOOR_CTX,
  parts: [LE_DPS, LE_LOCK],
  cables: [],
  deviceOrder: [],
  layout: { noWiringBox: true },
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: The lock reads the card and sends it by Bluetooth to its gateway (Schlage GWE, Type M10), which passes it to the access control panel over RS-485. A valid card unlocks the outside lever.",
      "Egress: Free egress at all times by the inside lever. The lock's built-in REX switch and door position sensor report through the gateway.",
      "Fire Alarm Condition: Battery lock, no wire to cut. It stays as it is (fail as-is); the inside lever always lets people out.",
      "No Cable: The lock runs on four AA batteries (up to 2 years) and talks to its gateway by Bluetooth. Pull no cable to the door (Schlage LE data sheet 111389).",
      "Gateway: Keep the lock within about 30 ft of its GWE (Type M10) through normal walls (50 ft line of sight), on the same floor. One GWE serves up to 5 locks. Link each lock to its gateway with the ENGAGE app (GWE data sheet 110842).",
      "Batteries: The panel gets a low battery warning before they run out.",
    ],
  },
};
