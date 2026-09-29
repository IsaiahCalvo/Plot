import { deviceField, type Device } from "./device.ts";
import type { Point } from "./geom.ts";
import { pageScaleOf } from "./scale.ts";
import { drawingNumber, type Sheet } from "./sheet.ts";
import { symbolCorners } from "./symbols.ts";

/**
 * Critique 4, finding 7. Isaiah's doors are drawn in the architect's PDF, not
 * placed as Plot Door Blocks, so every reader and contact read "not on a
 * door", and a reader and contact at the same Reception door were two rows. A
 * door schedule in a security set has one row per opening with its hardware.
 *
 * Hardware that no Door Block claims is grouped into a door when:
 *  - it names the same door in its Door field ("Reception", "101A");
 *  - it sits by the same Opening drawn in a Wall, or a door from Libraries;
 *  - or two or more pieces sit within about 3 ft of each other on the plan.
 * The group's row is its first Device's, named by the Door field or the room.
 */

/** Real feet: hardware this close together is one door's. */
export const DOOR_GROUP_FT = 3;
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

/** Door openings on a Sheet: Wall doors and Libraries doors, by their middles. */
function doorSpots(sheet: Sheet): { id: string; p: Point }[] {
  const out: { id: string; p: Point }[] = [];
  for (const shape of sheet.shapes) {
    const g = shape.geom;
    if (g.kind === "wall") {
      const len = Math.hypot(g.b.xIn - g.a.xIn, g.b.yIn - g.a.yIn) || 1;
      for (const o of g.openings) {
        if (o.kind === "window") continue;
        const t = o.offsetIn / len;
        out.push({ id: `${shape.id}:${o.id}`, p: { xIn: g.a.xIn + (g.b.xIn - g.a.xIn) * t, yIn: g.a.yIn + (g.b.yIn - g.a.yIn) * t } });
      }
    } else if (g.kind === "symbol" && /door/i.test(`${g.name} ${g.category} ${g.symbolId}`)) {
      const c = symbolCorners(g);
      out.push({ id: shape.id, p: { xIn: c.reduce((s, q) => s + q.xIn, 0) / 4, yIn: c.reduce((s, q) => s + q.yIn, 0) / 4 } });
    }
  }
  return out;
}

const dist = (a: Point, b: Point): number => Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn);

/** Group the hardware no Door Block claimed. `loose` is in Schedule order. */
export function doorGroups(loose: readonly Device[], sheets: readonly Sheet[]): DoorGroup[] {
  const sheetById = new Map(sheets.map((sheet) => [sheet.id, sheet]));
  const key = new Map<string, string>();
  // By the Door field first: he said which door it is.
  for (const device of loose) {
    const named = deviceField(device, "door").trim();
    if (named) key.set(device.id, `name:${named.toLowerCase()}`);
  }
  // Then by an Opening he drew, when one is within reach.
  for (const device of loose) {
    const at = key.has(device.id) ? null : placeOf(device);
    const sheet = at ? sheetById.get(at.sheetId) : undefined;
    if (!at || !sheet) continue;
    let best = reachOn(sheet);
    for (const spot of doorSpots(sheet)) {
      const d = dist(at.p, spot.p);
      if (d <= best) {
        best = d;
        key.set(device.id, `opening:${spot.id}`);
      }
    }
  }
  // Then hardware that sits together: one link of reach joins a cluster.
  const free = loose.filter((device) => !key.has(device.id) && placeOf(device));
  for (const device of free) {
    if (key.has(device.id)) continue;
    const at = placeOf(device)!;
    const reach = reachOn(sheetById.get(at.sheetId));
    const cluster = [device];
    for (let i = 0; i < cluster.length; i += 1) {
      const from = placeOf(cluster[i]!)!;
      for (const other of free) {
        const there = placeOf(other)!;
        if (!cluster.includes(other) && !key.has(other.id) && there.sheetId === from.sheetId && dist(from.p, there.p) <= reach) cluster.push(other);
      }
    }
    if (cluster.length > 1) cluster.forEach((member) => key.set(member.id, `near:${device.id}`));
  }
  const groups = new Map<string, Device[]>();
  for (const device of loose) {
    const k = key.get(device.id);
    if (k) groups.set(k, [...(groups.get(k) ?? []), device]);
  }
  const named = [...groups.entries()].map(([k, members]) => ({ k, members, name: groupName(k, members) }));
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

function groupName(k: string, members: readonly Device[]): string {
  const lead = members[0]!;
  if (k.startsWith("name:")) return deviceField(lead, "door").trim();
  const room = members.map((m) => deviceField(m, "location").trim()).find(Boolean);
  const place = placeOf(lead);
  return `${room || (place ? drawingNumber(place.sheetId) : "Unplaced")} door`;
}
