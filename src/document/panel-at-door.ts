import { deviceField, NO_HOME_CLOSET, type Device } from "./device.ts";

/**
 * A panel that hangs at its door, not in a closet (Varisco, S21-3): Verkada's AC12 is a one-door
 * controller EDC mounts over the door it runs (above the frame, in an exit sign's cage). Its door's
 * cables run a few feet to it, and the AC12 takes its own CAT6 home run to its closet's switch, like a
 * camera. Plot reads it off the panel's Model field (`panel set --model AC12`, or the Device's Model),
 * on a panel placed on a plan. An AC12 left off the plans stays closet gear, unless its Location names its
 * door or gate ("Gate 02, at the gate"): Adelphi's 13 gate AC12s, on the schedules only, drew inside the
 * Panel Room on the riser (job 40 gap 7).
 */
export function panelAtDoor(device: Pick<Device, "placement" | "fields"> & Partial<Pick<Device, "homeClosetId">>): boolean {
  if (!/^\s*(?:verkada\s+)?ac[\s-]?12\b/i.test(deviceField(device, "model"))) return false;
  const location = deviceField(device, "location");
  // An AC12 whose Location names a closet ("MDF (201A)") is drawn at its closet and hangs on that wall,
  // with its gateways' cables run home to it (Avon, Nov 9 audit).
  if (CLOSET_WORDS.test(location)) return false;
  // One he sent to a closet by hand, with no door in its Location, hangs in that closet: Norwood's hub AC12s
  // (hub job 113) sat beside the closet's AC42s, Location "Mail Room", and ran an A1 home as if over a door.
  if (device.homeClosetId && device.homeClosetId !== NO_HOME_CLOSET && !DOOR_WORDS.test(location)) return false;
  return device.placement.kind === "placed" || DOOR_WORDS.test(location);
}

/** Location words that name a door, for an AC12 on no plan. */
const DOOR_WORDS = /\b(?:doors?|gates?|entrances?|entry|vestibule)\b/i;

/** Location words that name a closet, not a door. */
const CLOSET_WORDS = /\b(?:MDF|IDF|BDF|closet|telecom|TR|head[\s-]?end|server room|data room|comm(?:unications?)? room|equipment room)\b/i;

/** The Pathway of a door cable that runs to its panel over the door. */
export const TO_THE_DOOR_PANEL = "Estimate: to the controller at the door";
