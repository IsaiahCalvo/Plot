import { deviceField, findBlock, NO_HOME_CLOSET, type Device, type Stencil } from "./device.ts";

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
  if (!ONE_DOOR_AT_DOOR.test(deviceField(device, "model"))) return false;
  const location = deviceField(device, "location");
  // An AC12 whose Location names a closet ("MDF (201A)") is drawn at its closet and hangs on that wall,
  // with its gateways' cables run home to it (Avon, Nov 9 audit).
  if (CLOSET_WORDS.test(location)) return false;
  // One he sent to a closet by hand, with no door in its Location, hangs in that closet: Norwood's hub AC12s
  // (hub job 113) sat beside the closet's AC42s, Location "Mail Room", and ran an A1 home as if over a door.
  if (device.homeClosetId && device.homeClosetId !== NO_HOME_CLOSET && !DOOR_WORDS.test(location)) return false;
  return device.placement.kind === "placed" || DOOR_WORDS.test(location);
}

/**
 * The one-door controllers that hang at their door: Verkada's AC12, and the AXIS A1210 (Axis's own, or Genetec's Sy-A1210G),
 * which the Worcester NCC bid mounts "inside the building, directly above the door it controls" (blind test set 11 job
 * 01, spec p.6; AXIS A1210 installation guide: "installed within the protected premises (secured area)").
 */
export const ONE_DOOR_AT_DOOR = /^\s*(?:(?:verkada\s+)?ac[\s-]?12\b|(?:axis\s+|genetec\s+)?(?:sy-)?a1210)/i;

/** Location words that name a door, for an AC12 on no plan. */
const DOOR_WORDS = /\b(?:doors?|gates?|entrances?|entry|vestibule)\b/i;

/** A Location that says the panel hangs at a door: "At door CR-1-01", "Above door 104". */
const AT_A_DOOR = /^\s*(?:at|above|over)\s+(?:the\s+)?door\b/i;

/** Location words that name a closet, not a door. */
const CLOSET_WORDS = /\b(?:MDF|IDF|BDF|closet|telecom|TR|head[\s-]?end|server room|data room|comm(?:unications?)? room|equipment room)\b/i;

/** The Pathway of a door cable that runs to its panel over the door. */
export const TO_THE_DOOR_PANEL = "Estimate: to the controller at the door";

/** What panelOffCloset reads: the Blocks, and the job's closets by name and room. */
export type PanelPlaceHost = {
  readonly stencil?: Stencil;
  readonly closets?: readonly { readonly name: string; readonly room: string; readonly buildingFloor: number }[];
};

/** "C125 (assumed)" -> "c125": a room's words, less a closing "(assumed)" and the like, however they are typed. */
const roomKey = (text: string): string => text.replace(/\s*\((?:assumed|unknown|verify[^)]*|field verify[^)]*|tbd)\)\s*$/i, "").trim().replace(/\s+/g, " ").toLowerCase();

/**
 * An ACP placed on a plan in a room that is none of the job's closets: EDC's Lopatcong MS layout (6/17/2025, p.1) puts
 * an AC12 "in C125" by the gym door it runs and an AC42 above the office ceiling, neither in the network closet. It
 * hangs where its Location says, on its own floor, takes its own CAT6 home to its closet's switch, and its doors' cables
 * run to it, as a panel at its door does (blind test 01 round 4, bug 1: ACP-1-01 placed in "C125 (assumed)" printed
 * and drew in "MDF (Tech)" on the floor above). It must sit on a floor with none of the job's closets. A blank
 * Location, one that names a closet ("MDF (Tech)", "IDF 2"), or a panel sent to a closet by hand stays closet gear.
 */
export function panelOutsideCloset(host: PanelPlaceHost, device: Device): boolean {
  // Only an ACP can be one; ask that first, since every Device's home runs pass here (KAL-775).
  if (!host.stencil || findBlock(host.stencil, device.blockId)?.figure !== "acp") return false;
  if (device.placement?.kind !== "placed" || device.homeClosetId) return false;
  const closets = host.closets ?? [];
  if (closets.length === 0) return false;
  const location = deviceField(device, "location").trim();
  if (!location || CLOSET_WORDS.test(location)) return false;
  // One he hung at a door ("At door CR-1-01", as `panel at-door` writes it), of any make, hangs there on a floor with a
  // closet too: a Mercury ACP placed at the door read Location "MDF" and measured its door's cables 95 to 145 ft to the
  // closet (blind test set 11 job 01 gap 2).
  if (AT_A_DOOR.test(location)) return true;
  // A panel on a floor that has a closet may hang in it whatever its Location says: River Edge's lobby panel stays the
  // closet's until he sends it to no closet (`device set --closet none`, gap 6). On a floor with no closet it cannot.
  if (closets.some((closet) => closet.buildingFloor === device.buildingFloor)) return false;
  const room = roomKey(location);
  return !closets.some((closet) => [closet.room, closet.name].some((words) => words.trim() !== "" && roomKey(words) === room));
}

/** A panel that hangs outside any closet: one at its door (an AC12), or one placed in a room that is no closet. */
export function panelOffCloset(host: PanelPlaceHost, device: Device): boolean {
  return panelAtDoor(device) || panelOutsideCloset(host, device);
}
