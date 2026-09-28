import { deviceField, findBlock, type Device, type Stencil } from "./device.ts";

/**
 * The Door Schedule lists doors, not every piece of access hardware (spec
 * stories 46 and 98, CONTEXT.md "Door Schedule"). A door is a Device dropped
 * from an Access Control Door Block (D). Its card reader, door contact and
 * request-to-exit (REX) are Devices of their own, and the door's row names
 * them. Hardware belongs to a door when its Door field names that door (the
 * door's Tag, or the door number typed in the door's own Door field), or else
 * when it sits within reach of exactly that door on the same Sheet, as a
 * reader beside its frame does. A reader or contact that belongs to no door
 * keeps a row of its own, so nothing he placed drops off the Schedule.
 */

export type DoorRole = "door" | "reader" | "contact" | "rex";

export type DoorHardware = { readonly reader: string[]; readonly contact: string[]; readonly rex: string[] };

/** Paper inches: a reader, contact or REX this close to a door on the plan is that door's. */
export const DOOR_REACH_IN = 1;

export function doorRoleOf(stencil: Stencil, device: Device): DoorRole | null {
  const figure = findBlock(stencil, device.blockId)?.figure;
  if (figure === "door") return "door";
  if (figure === "cardReader") return "reader";
  if (figure === "contact") return "contact";
  // A push button is a REX. A motion is one only when its Door field says so.
  if (figure === "button") return "rex";
  if (figure === "motion" && deviceField(device, "door")) return "rex";
  return null;
}

function names(door: Device): string[] {
  return [door.name, deviceField(door, "door")].map((value) => value.trim().toLowerCase()).filter(Boolean);
}

function near(a: Device, b: Device): number {
  if (a.placement.kind !== "placed" || b.placement.kind !== "placed" || a.placement.sheetId !== b.placement.sheetId) {
    return Number.POSITIVE_INFINITY;
  }
  return Math.hypot(a.placement.xIn - b.placement.xIn, a.placement.yIn - b.placement.yIn);
}

/** The door each piece of hardware belongs to, by Device id. Hardware with no door is left out. */
export function doorOfHardware(stencil: Stencil, devices: readonly Device[]): Map<string, Device> {
  const doors = devices.filter((device) => doorRoleOf(stencil, device) === "door");
  const out = new Map<string, Device>();
  for (const device of devices) {
    const role = doorRoleOf(stencil, device);
    if (!role || role === "door") continue;
    const named = deviceField(device, "door").trim().toLowerCase();
    let door = named ? doors.find((item) => names(item).includes(named)) : undefined;
    if (!door && !named) {
      let best = DOOR_REACH_IN;
      for (const item of doors) {
        const d = near(device, item);
        if (d <= best) {
          best = d;
          door = item;
        }
      }
    }
    if (door) out.set(device.id, door);
  }
  return out;
}

/** Each door's reader, contact and REX Tags, by the door's Device id. */
export function doorHardware(stencil: Stencil, devices: readonly Device[]): Map<string, DoorHardware> {
  const out = new Map<string, DoorHardware>();
  const byId = new Map(devices.map((device) => [device.id, device]));
  for (const [hardwareId, door] of doorOfHardware(stencil, devices)) {
    const device = byId.get(hardwareId);
    const role = device ? doorRoleOf(stencil, device) : null;
    if (!device || !role || role === "door") continue;
    const entry = out.get(door.id) ?? { reader: [], contact: [], rex: [] };
    entry[role].push(device.name);
    out.set(door.id, entry);
  }
  return out;
}

/** True when this door-Category Device gets its own row: a door, or hardware that belongs to no door. */
export function isDoorScheduleRow(stencil: Stencil, device: Device, attached: ReadonlyMap<string, Device>): boolean {
  return doorRoleOf(stencil, device) === "door" || !attached.has(device.id);
}
