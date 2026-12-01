import { insideRing } from "./camera-area.ts";
import { placeWords } from "./camera-must-see.ts";
import type { Sheet } from "./sheet.ts";
import type { ConePoint } from "./view-cone-geometry.ts";

/**
 * How a room name on the plan matches a room you outlined, and which Sheet a room the plan names belongs to (KAL-612
 * blind test 6, fixes 108). Plain rules on the words, never a best guess.
 */

/** The gap from a point to a ring's nearest edge, in the ring's units; 0 inside it. */
export function ringGap(p: ConePoint, ring: readonly ConePoint[]): number {
  if (insideRing(p, ring)) return 0;
  let best = Infinity;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    const dx = b.xIn - a.xIn;
    const dy = b.yIn - a.yIn;
    const len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((p.xIn - a.xIn) * dx + (p.yIn - a.yIn) * dy) / len2)) : 0;
    best = Math.min(best, Math.hypot(p.xIn - (a.xIn + t * dx), p.yIn - (a.yIn + t * dy)));
  }
  return best;
}

/** Whether a point stands inside a ring or within `gap` of its edge. */
export const nearRing = (p: ConePoint, ring: readonly ConePoint[], gap: number): boolean => ringGap(p, ring) <= gap;

/** A room name's words for matching: "CORR." read as corridor, "EXISTING" and "EXIST." dropped, marks dropped. */
export function roomKey(name: string): string {
  return placeWords(name)
    .replace(/\bcorr\b/g, "corridor")
    .replace(/\b(?:existing|exist|new)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Whether a name names one room ("STUDIO 4M", "3W.CER", "CORRIDOR A"), not only a kind ("CORRIDOR", "LOCKERS"). */
export const namesOneRoom = (name: string): boolean => /\d|\./.test(name) || /\s+[a-z]$/i.test(name.trim());

/**
 * Whether the plan's words name a room you outlined under a name: the same words, or one name inside the other as whole
 * words when the shorter names one room. A label on a leader line outside its room ("CORRIDOR A  C-06", "EXISTING CORR. B"
 * on 550 Madison's Cellar plan, blind test 6 job 04) or past a match line ("STUDIO A -", Galaxy C2, job 02) is that room.
 */
export function sameRoom(planName: string, outlineName: string): boolean {
  const [a, b] = [roomKey(planName), roomKey(outlineName)];
  if (!a || !b) return false;
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  const shortName = a.length <= b.length ? planName : outlineName;
  return namesOneRoom(shortName) && ` ${long} `.includes(` ${short} `);
}

/**
 * The floor a room's number names, when it starts with a floor's number and a letter ("STUDIO 4E" is floor 4's, "3W.CER"
 * floor 3's). Null when the name carries no such number. Schneider's Galaxy sets number every room so (job 03, p6 to p11).
 */
export function floorOfRoomName(name: string): number | null {
  const found = roomKey(name).match(/(?:^|\s)(\d{1,2})[a-z]{1,2}(?=\s|$)/);
  return found ? Number(found[1]) : null;
}

/**
 * Whether a room the plan names on this Sheet is another floor's, seen from above: its number names a floor (4E is floor
 * 4's), this Sheet is a plain floor above grade that is not that one, and the job has a Sheet of that floor in the same
 * Building. Galaxy's level 5 plans draw level 4's studios open to below and print their names (blind test 6 job 03, B05
 * and B06, STUDIO 4D to 4I): Plot counts them on level 4, not as rooms with no camera on level 5.
 */
export function otherFloorsRoom(name: string, sheet: Pick<Sheet, "buildingFloor" | "building">, sheets: readonly Pick<Sheet, "buildingFloor" | "building">[]): boolean {
  const floor = floorOfRoomName(name);
  if (floor === null || !Number.isInteger(sheet.buildingFloor) || sheet.buildingFloor < 1 || floor === sheet.buildingFloor) return false;
  return sheets.some((one) => one.buildingFloor === floor && (one.building ?? "") === (sheet.building ?? ""));
}
