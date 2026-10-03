import type { TypicalSpec } from "../types.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { AD400_DPS, AD400_LOCK } from "./door-wireless-pim.ts";

/**
 * C1: a Schlage AD-400 wireless lock at the door, linked by radio to its
 * gateway, a PIM400-485 that is its own Device (M4) on the wall near the
 * controller. C2 draws the same lock with the PIM in its wiring; C1 is the
 * door alone, for jobs where one PIM serves many doors (EDC's 79-door middle
 * school: 53 AD-400s on 18 PIMs). Sources as C2:
 * docs/ui/build-v3/typical-gen/wireless-lock-vape.md and
 * docs/ui/build-v4/TYPICALS-GAPS.md.
 *
 * No wire goes to the door: the lock carries its reader, REX switch and door
 * position switch (AD-400 data sheet 104446 p.1) and runs on four AA
 * batteries, 6 VDC (user guide 104387 p.12). So C1 has no cable, no label and
 * no panel landing (ruling 2026-10-03 in docs/spec/v2/typicals-decisions.md).
 */
export const DOOR_WIRELESS_C1: TypicalSpec = {
  code: "C1",
  title: "Door Type C1 Layout and Wiring",
  context: DOOR_CTX,
  parts: [
    AD400_DPS,
    {
      ...AD400_LOCK,
      keyText: "Schlage, Wireless Lock with Card Reader, REX and Door Position Switch, 4 AA Batteries (6 VDC), AD-400-CY-70-MT",
    },
  ],
  cables: [],
  deviceOrder: [],
  layout: { noWiringBox: true },
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: The lock reads the card and sends it by radio to its gateway (PIM400-485, Type M4), which passes it to the access control panel over RS-485. A valid card unlocks the outside lever.",
      "Egress: Free egress at all times by the inside lever. The lock's built-in REX switch and door position switch report by radio.",
      "Fire Alarm Condition: Battery lock, no wire to cut. It stays as it is (Schlage's default, fail as-is); the inside lever always lets people out.",
      "No Cable: The lock runs on four AA batteries (6 VDC, up to 2 years) and talks to its gateway by 900 MHz radio. Pull no cable to the door.",
      "Gateway: Keep the lock within 200 ft of its PIM400-485 (Type M4) through normal walls, on the same floor. Link it to that PIM at setup (AD-400 guide pp.8, 14).",
      "Batteries: The panel gets a low battery warning about a month before they run out (AD-400 guide p.12).",
    ],
  },
};
