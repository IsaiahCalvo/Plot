import { deviceField } from "../document/device.ts";
import type { PlotDocument } from "../document/model.ts";

/**
 * Locations the plan suggests, shown in a Schedule without being written.
 *
 * A blank Location shows the nearest room name on the Underlay PDF
 * (room-labels.ts). Opening a Schedule used to write those into the job as an
 * undo step and a save: looking at a table changed the job (critique 5,
 * finding 8). Now the suggestion is worked out on the fly and only shown; the
 * job changes when he types a Location, pastes one, or asks for "Fill rooms
 * from plan" from the card's menu.
 */

let rooms: ReadonlyMap<string, string> = new Map();
let serial = 0;

/** The suggested room per Device id, from the last reading of the plan. */
export function derivedRooms(): ReadonlyMap<string, string> {
  return rooms;
}

/** Store a new reading. True when it differs from the last one, so the grid should redraw. */
export function setDerivedRooms(next: ReadonlyMap<string, string>): boolean {
  const same = next.size === rooms.size && [...next].every(([id, room]) => rooms.get(id) === room);
  if (same) return false;
  rooms = next;
  serial += 1;
  return true;
}

let viewCache: { document: PlotDocument; serial: number; out: PlotDocument } | null = null;

/**
 * The document as a Schedule shows it: every blank Location filled from the
 * plan. A copy for reading only; it is never saved.
 */
export function withDerivedLocations(document: PlotDocument): PlotDocument {
  if (rooms.size === 0) return document;
  if (viewCache && viewCache.document === document && viewCache.serial === serial) return viewCache.out;
  let changed = false;
  const devices = document.devices.map((device) => {
    const room = rooms.get(device.id);
    if (!room || deviceField(device, "location")) return device;
    changed = true;
    return { ...device, fields: { ...device.fields, location: room } };
  });
  const out = changed ? { ...document, devices } : document;
  viewCache = { document, serial, out };
  return out;
}
