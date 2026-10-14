import { cableSpecText } from "./device-links.ts";
import { findBlock, type Device, type Stencil } from "./device.ts";
import { isRemoved, isWork } from "./device-status.ts";
import { doorOfHardware, DOOR_REACH_IN } from "./door-schedule.ts";
import type { Sheet } from "./sheet.ts";
import { findTypical, type Typical } from "./typicals.ts";

/**
 * A door contact, REX or motion on a reader door (first-use ruling
 * 2026-10-03): it is part of the door's Typical, and the door's composite
 * cable reaches it. So on the plan it has no split bubble of its own ("-- /
 * --" read as missing facts): its bubble says "See CR-1-03", the reader that
 * carries the cables, and the riser leaves it off. A contact or REX on no
 * reader door, with no cable of its own, is a gap that Issue names.
 */

export type DoorPartHost = {
  readonly devices: readonly Device[];
  readonly stencil: Stencil;
  readonly typicals?: readonly Typical[];
  readonly sections?: readonly { readonly sheets: readonly Sheet[] }[];
};

const PART_FIGURES = new Set(["contact", "rex", "motion", "button"]);
const OPENER_FIGURES = new Set(["cardReader", "intercom", "keypad"]);

const figureOf = (host: DoorPartHost, device: Device): string => findBlock(host.stencil, device.blockId)?.figure ?? "";

/** The Typical a Device follows: its own, else its Block's default. */
function typicalOf(host: DoorPartHost, device: Device): Typical | null {
  const typicals = host.typicals ?? [];
  if (device.typical?.kind === "ref") return findTypical(typicals, device.typical.typicalId) ?? null;
  if (device.typical) return null;
  const id = findBlock(host.stencil, device.blockId)?.defaultTypicalId;
  return id ? (findTypical(typicals, id) ?? null) : null;
}

/** A reader (or intercom, keypad) whose Typical is a door's: the one that carries the door's cables. */
function isReaderDoor(host: DoorPartHost, device: Device): boolean {
  if (!OPENER_FIGURES.has(figureOf(host, device))) return false;
  const kind = typicalOf(host, device)?.kind;
  return kind === "door" || kind === "intercom";
}

/** The part has a cable or a Typical of its own: then it keeps its own bubble. */
function ownsWords(host: DoorPartHost, device: Device): boolean {
  if (device.cable && cableSpecText(device.cable, []).trim() !== "") return true;
  if (device.cable && device.cable.kind !== "list") return true;
  return typicalOf(host, device) !== null;
}

const cache = new WeakMap<readonly Device[], { typicals: unknown; sections: unknown; parts: ReadonlyMap<string, Device> }>();

/** Each door part on a reader door, by its id, and the reader that carries its cables. */
export function readerDoorParts(host: DoorPartHost): ReadonlyMap<string, Device> {
  const hit = cache.get(host.devices);
  if (hit && hit.typicals === host.typicals && hit.sections === host.sections) return hit.parts;
  const parts = new Map<string, Device>();
  const candidates = host.devices.filter((device) => PART_FIGURES.has(figureOf(host, device)) && !ownsWords(host, device));
  if (candidates.length > 0) {
    const sheets = (host.sections ?? []).flatMap((section) => section.sheets);
    const doorOf = doorOfHardware(host.stencil, host.devices, sheets);
    const readers = host.devices.filter((device) => isReaderDoor(host, device));
    const groupOf = (device: Device): string => doorOf.get(device.id)?.id ?? device.id;
    // A group's lead is in no entry of its own: its members point at it.
    const leads = new Set([...doorOf.values()].map((door) => door.id));
    for (const part of candidates) {
      const group = doorOf.has(part.id) || leads.has(part.id) ? groupOf(part) : null;
      let reader = group ? readers.find((item) => item.id !== part.id && groupOf(item) === group) : undefined;
      // A motion over a door with no Door field typed: the reader beside it.
      if (!reader && !group && part.placement.kind === "placed") {
        const at = part.placement;
        let best = DOOR_REACH_IN;
        for (const item of readers) {
          const p = item.placement;
          if (p.kind !== "placed" || p.sheetId !== at.sheetId) continue;
          const d = Math.hypot(p.xIn - at.xIn, p.yIn - at.yIn);
          if (d <= best) [best, reader] = [d, item];
        }
      }
      if (reader) parts.set(part.id, reader);
    }
  }
  cache.set(host.devices, { typicals: host.typicals, sections: host.sections, parts });
  return parts;
}

/** The reader door a part belongs to, or null. */
export function readerDoorOf(host: DoorPartHost, device: Device): Device | null {
  return readerDoorParts(host).get(device.id) ?? null;
}

/** Contacts and REXes with no cable and no reader door: nothing reaches them. In tag order. */
export function strandedDoorParts(host: DoorPartHost): string[] {
  const parts = readerDoorParts(host);
  return host.devices
    .filter((device) => device.placement.kind === "placed" && ["contact", "rex"].includes(figureOf(host, device)) && !ownsWords(host, device) && !parts.has(device.id))
    .map((device) => device.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

export function isDoorPartHost(host: object): host is DoorPartHost {
  return "stencil" in host && "devices" in host;
}

/**
 * Door parts still New (or relocated) on a reader door whose reader is Remove (bughunt 38): a job saved
 * before bughunt 37 took the parts along, or a contact marked New by itself since. The reader carries
 * the door's cables, so the part prints as new work with no cable. In tag order.
 */
export function halfRemovedParts(host: DoorPartHost): { readonly part: Device; readonly reader: Device }[] {
  const parts = readerDoorParts(host);
  return host.devices
    .flatMap((part) => {
      const reader = parts.get(part.id);
      return reader && isRemoved(reader) && isWork(part) ? [{ part, reader }] : [];
    })
    .sort((a, b) => a.part.name.localeCompare(b.part.name, undefined, { numeric: true }));
}
