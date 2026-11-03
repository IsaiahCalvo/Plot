import { deviceField, type Device } from "./device.ts";

/**
 * A panel that hangs at its door, not in a closet (Varisco, S21-3): Verkada's AC12 is a one-door
 * controller EDC mounts over the door it runs (above the frame, in an exit sign's cage). Its door's
 * cables run a few feet to it, and the AC12 takes its own CAT6 home run to its closet's switch, like a
 * camera. Plot reads it off the panel's Model field (`panel set --model AC12`, or the Device's Model),
 * on a panel placed on a plan; an AC12 left off the plans stays closet gear, as before.
 */
export function panelAtDoor(device: Pick<Device, "placement" | "fields">): boolean {
  return device.placement.kind === "placed" && /^\s*(?:verkada\s+)?ac[\s-]?12\b/i.test(deviceField(device, "model"));
}

/** The Pathway of a door cable that runs to its panel over the door. */
export const TO_THE_DOOR_PANEL = "Estimate: to the controller at the door";
