import { deviceField, type Device } from "./device.ts";
import type { Point } from "./geom.ts";
import { pageScaleOf } from "./scale.ts";
import { drawingNumber, type Sheet } from "./sheet.ts";
import { symbolCorners } from "./symbols.ts";
import { isDoorKind } from "./walls.ts";

/**
 * Critique 4, finding 7. Isaiah's doors are drawn in the architect's PDF, not
 * placed as Plot Door Blocks, so every reader and contact read "not on a
 * door", and a reader and contact at the same Reception door were two rows. A
 * door schedule in a security set has one row per opening with its hardware.
 *
 * Hardware that no Door Block claims is grouped into a door when:
 *  - it names the same door in its Door field ("Reception", "101A");
 *  - it sits by the same Opening drawn in a Wall, or a door from Libraries;
 *  - or two or more pieces sit within about 3 ft of each other on the plan;
 *  - or a lone reader or REX and a lone door contact are each other's nearest
 *    within 6 ft, the width of a pair of doors. The Demo's front door is a
 *    pair: its reader stands beside the frame and its contact sits over the
 *    meeting stiles, 5 ft apart, and read as two rows (critique 5, finding 8).
 * The group's row is its first Device's, named by the Door field, the door
 * number on the Opening it sits by (104A), or the room. Hardware whose Door
 * field says 104A and hardware by the Opening numbered 104A are one door.
 */

/** Real feet: hardware this close together is one door's. */
export const DOOR_GROUP_FT = 3;
/** Real feet: a lone reader and a lone contact this close are one pair of doors. */
export const DOOR_PAIR_FT = 6;
/** Paper inches, for a plan with no Drawing Scale. */
const UNSCALED_REACH_IN = 0.5;

export type DoorGroup = { readonly lead: Device; readonly members: readonly Device[]; readonly name: string };

function placeOf(device: Device): { sheetId: string; p: Point } | null {
  const place = device.placement;
  return place.kind === "placed" ? { sheetId: place.sheetId, p: { xIn: place.xIn, yIn: place.yIn } } : null;
}

function reachOn(sheet: Sheet | undefined): number {
  const underlay = sheet?.viewport.underlay;
  const scale = underlay ? pageScaleOf(underlay)?.paperInPerWorldIn : undefined;
  return scale && scale > 0 ? DOOR_GROUP_FT * 12 * scale : UNSCALED_REACH_IN;
}

type DoorSpot = { id: string; p: Point; number?: string };

/** Door openings on a Sheet: Wall doors and Libraries doors, by their middles, with a Wall door's number. */
function doorSpots(sheet: Sheet): DoorSpot[] {
  const out: DoorSpot[] = [];
  for (const shape of sheet.shapes) {
    const g = shape.geom;
    if (g.kind === "wall") {
      const len = Math.hypot(g.b.xIn - g.a.xIn, g.b.yIn - g.a.yIn) || 1;
      for (const o of g.openings) {
        if (!isDoorKind(o.kind)) continue;
        const t = o.offsetIn / len;
        const number = o.number?.trim();
        out.push({ id: `${shape.id}:${o.id}`, p: { xIn: g.a.xIn + (g.b.xIn - g.a.xIn) * t, yIn: g.a.yIn + (g.b.yIn - g.a.yIn) * t }, ...(number ? { number } : {}) });
      }
    } else if (g.kind === "symbol" && /door/i.test(`${g.name} ${g.category} ${g.symbolId}`)) {
      const c = symbolCorners(g);
      out.push({ id: shape.id, p: { xIn: c.reduce((s, q) => s + q.xIn, 0) / 4, yIn: c.reduce((s, q) => s + q.yIn, 0) / 4 } });
    }
  }
  return out;
}

const dist = (a: Point, b: Point): number => Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn);

/** Group the hardware no Door Block claimed. `loose` is in Schedule order; `roleOf` tells readers from contacts. */
export function doorGroups(loose: readonly Device[], sheets: readonly Sheet[], roleOf?: (device: Device) => string | null): DoorGroup[] {
  const sheetById = new Map(sheets.map((sheet) => [sheet.id, sheet]));
  const key = new Map<string, string>();
  // The words a group key prints as, when its lead's Door field doesn't say them: a door number.
  const said = new Map<string, string>();
  const places = new Map(loose.map((device) => [device.id, placeOf(device)]));
  // By the Door field first: he said which door it is. Door 100 in one building and door 100 in
  // another (or on another floor) are two doors, never one (bughunt 15).
  const scope = (device: Device): string => doorScope(device, sheetById);
  for (const device of loose) {
    const named = deviceField(device, "door").trim();
    if (named) key.set(device.id, `name:${named.toLowerCase()}${scope(device)}`);
  }
  // Then by an Opening he drew, when one is within reach. Each Sheet's
  // Openings are found once, not once per Device (500 Devices, finding 3).
  const spotsBySheet = new Map<string, DoorSpot[]>();
  for (const device of loose) {
    const at = key.has(device.id) ? null : places.get(device.id);
    const sheet = at ? sheetById.get(at.sheetId) : undefined;
    if (!at || !sheet) continue;
    let spots = spotsBySheet.get(sheet.id);
    if (!spots) {
      spots = doorSpots(sheet);
      spotsBySheet.set(sheet.id, spots);
    }
    let best = reachOn(sheet);
    for (const spot of spots) {
      if (Math.abs(spot.p.xIn - at.p.xIn) > best) continue;
      const d = dist(at.p, spot.p);
      if (d <= best) {
        best = d;
        // A numbered door joins hardware whose Door field names that number.
        const k = spot.number ? `name:${spot.number.toLowerCase()}${scope(device)}` : `opening:${spot.id}`;
        key.set(device.id, k);
        if (spot.number) said.set(k, spot.number);
      }
    }
  }
  // Then hardware that sits together: one link of reach joins a cluster.
  const freeBySheet = new Map<string, { device: Device; id: string; point: Point }[]>();
  for (const device of loose) {
    const id = device.id;
    const at = places.get(id);
    if (!at || key.has(id)) continue;
    const entry = { device, id, point: at.p };
    const free = freeBySheet.get(at.sheetId);
    if (free) free.push(entry);
    else freeBySheet.set(at.sheetId, [entry]);
  }
  for (const [sheetId, free] of freeBySheet) {
    const reach = reachOn(sheetById.get(sheetId));
    for (const device of free) {
      if (key.has(device.id)) continue;
      const cluster = [device];
      const inCluster = new Set([device.id]);
      for (const from of cluster) {
        for (const other of free) {
          if (inCluster.has(other.id) || key.has(other.id)) continue;
          // Most Devices are nowhere near: the straight distance is worked out only for the few in reach along the sheet.
          if (Math.abs(from.point.xIn - other.point.xIn) <= reach && dist(from.point, other.point) <= reach) {
            cluster.push(other);
            inCluster.add(other.id);
          }
        }
      }
      if (cluster.length > 1) for (const member of cluster) key.set(member.id, `near:${device.id}`);
    }
    if (roleOf) pairDoors(free.filter(({ id }) => !key.has(id)).map(({ device }) => device), places, sheetById, roleOf, key);
  }
  const groups = new Map<string, Device[]>();
  for (const device of loose) {
    const k = key.get(device.id);
    if (k) groups.set(k, [...(groups.get(k) ?? []), device]);
  }
  const named = [...groups.entries()].map(([k, members]) => ({ k, members, name: groupName(k, members, said.get(k)) }));
  const seen = new Map<string, number>();
  named.forEach((g) => seen.set(g.name, (seen.get(g.name) ?? 0) + 1));
  const counters = new Map<string, number>();
  return named.map((g) => {
    if ((seen.get(g.name) ?? 0) < 2 || g.k.startsWith("name:")) return { lead: g.members[0]!, members: g.members, name: g.name };
    const n = (counters.get(g.name) ?? 0) + 1;
    counters.set(g.name, n);
    return { lead: g.members[0]!, members: g.members, name: `${g.name} ${n}` };
  });
}

/** A lone reader or REX and a lone contact that are each other's nearest, within a pair of doors. */
function pairDoors(
  alone: readonly Device[],
  places: ReadonlyMap<string, { sheetId: string; p: Point } | null>,
  sheetById: ReadonlyMap<string, Sheet>,
  roleOf: (device: Device) => string | null,
  key: Map<string, string>,
): void {
  const contacts = alone.filter((device) => roleOf(device) === "contact");
  const openers = alone.filter((device) => roleOf(device) === "reader" || roleOf(device) === "rex");
  const nearest = (from: Device, among: readonly Device[]): Device | null => {
    const at = places.get(from.id)!;
    let best = (reachOn(sheetById.get(at.sheetId)) * DOOR_PAIR_FT) / DOOR_GROUP_FT;
    let found: Device | null = null;
    for (const other of among) {
      const there = places.get(other.id)!;
      if (Math.abs(there.p.xIn - at.p.xIn) > best) continue;
      const d = there.sheetId === at.sheetId ? dist(at.p, there.p) : Number.POSITIVE_INFINITY;
      if (d <= best) {
        best = d;
        found = other;
      }
    }
    return found;
  };
  for (const opener of openers) {
    const contact = nearest(opener, contacts);
    if (contact && !key.has(contact.id) && nearest(contact, openers) === opener) {
      key.set(opener.id, `near:${opener.id}`);
      key.set(contact.id, `near:${opener.id}`);
    }
  }
}

/**
 * Where a door name holds: its building and floor. A name key ends in this, so door 100 in
 * Building B is not door 100 in Building A (bughunt 15). One building: just the floor.
 */
export function doorScope(device: Device, sheetById: ReadonlyMap<string, Sheet>): string {
  const place = placeOf(device);
  const building = (place ? sheetById.get(place.sheetId)?.building ?? "" : "").trim().toLowerCase();
  return `\u0000${building}\u0000${device.buildingFloor}`;
}

function groupName(k: string, members: readonly Device[], number?: string): string {
  const lead = members[0]!;
  if (k.startsWith("name:")) return members.map((m) => deviceField(m, "door").trim()).find(Boolean) || number || k.slice(5).split("\u0000")[0]!;
  const room = members.map((m) => deviceField(m, "location").trim()).find(Boolean);
  const place = placeOf(lead);
  return `${room || (place ? drawingNumber(place.sheetId) : "Unplaced")} door`;
}
