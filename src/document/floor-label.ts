/**
 * Building floors, above and below grade (bughunt 18, ruling 2026-10-07).
 *
 * A floor is a number. 1 and up are the floors at and above grade, as every
 * job had them. Floors below grade are negative: -1 is the first level down,
 * printed "P1" (parking level one, as Schneider and AIA sets name a garage
 * under a building), -2 is "P2". There is no floor 0. Old PLT files hold
 * floors of 1 and up, so they open and print unchanged.
 *
 * Bughunt 23 (ruling 2026-10-13): a mezzanine over floor n is n + 0.5, typed
 * "M1" or "Mezzanine" and printed "Mezzanine", so it sorts between floor 1
 * and floor 2 by its number alone. The roof is ROOF_FLOOR, typed "R" or
 * "Roof" and printed "Roof", above every floor. Old jobs hold neither.
 *
 * St Leos gap 13: a church or school calls its level under grade the Lower
 * Level, not a parking level. LOWER_LEVEL (-0.5) is typed "LL" or "Lower
 * Level", prints "Lower Level" ("LL" in a tag) and sits between P1 and 1.
 *
 * Avon (look pass 5, 2026-11-10): a school numbers its floors Ground (rooms
 * 0xx), First (1xx), Second (2xx). With no ground floor the job had to call
 * Ground "LL", and its schedules headed those rows "Lower Level". GROUND_FLOOR
 * (-0.25) is typed "G", "GF" or "Ground" (never "0": the 2026-10-07 ruling stands), prints "Ground Floor" ("G" in
 * a tag) and sits between the Lower Level and 1. It is at grade, not below.
 */

/** The lowest level below grade Plot takes (P9). */
export const LOWEST_FLOOR = -9;
/** The highest floor Plot takes. */
export const HIGHEST_FLOOR = 999;
/** The roof: above every floor, printed "Roof" ("R" in a tag). */
export const ROOF_FLOOR = 1000;

/** The Lower Level: just under grade, over any P level, printed "Lower Level" ("LL" in a tag). */
export const LOWER_LEVEL = -0.5;

/** The Ground Floor of a building whose floor 1 is one up from grade: printed "Ground Floor" ("G" in a tag). */
export const GROUND_FLOOR = -0.25;

/** True for the Ground Floor. */
export function isGroundFloor(floor: number): boolean {
  return floor === GROUND_FLOOR;
}

/** True for the Lower Level. */
export function isLowerLevel(floor: number): boolean {
  return floor === LOWER_LEVEL;
}

/** True for the roof. */
export function isRoof(floor: number): boolean {
  return floor === ROOF_FLOOR;
}

/** True for a mezzanine (M1 is 1.5, over floor 1). */
export function isMezzanine(floor: number): boolean {
  return floor >= 1 && floor < HIGHEST_FLOOR && floor - Math.floor(floor) === 0.5;
}

/** True for a plain numbered floor (1, 2, P1), not a mezzanine or the roof. */
export function isPlainFloor(floor: number): boolean {
  return Number.isInteger(floor) && !isRoof(floor);
}

/** True for a floor Plot can hold: 1 to 999, P1 to P9 (-1 to -9), a mezzanine (M1 = 1.5) or the roof. */
export function isBuildingFloor(value: unknown): value is number {
  if (typeof value !== "number") return false;
  if (value === ROOF_FLOOR || value === LOWER_LEVEL || value === GROUND_FLOOR || isMezzanine(value)) return true;
  return Number.isInteger(value) && value !== 0 && value >= LOWEST_FLOOR && value <= HIGHEST_FLOOR;
}

/** True below grade (P1, P2 ...). */
export function isBelowGrade(floor: number): boolean {
  return floor < 0 && !isGroundFloor(floor);
}

/** The Floor a Sheet shows and shares with other apps. */
export function sheetFloorLabel(sheet: { readonly buildingFloor: number; readonly importedFloorLabel?: string }): string {
  return sheet.importedFloorLabel ?? floorLabel(sheet.buildingFloor);
}

/** The floor as it prints in a tag and a table: "2", "P1" below grade, "M1" a mezzanine, "R" the roof. */
export function floorLabel(floor: number): string {
  if (isRoof(floor)) return "R";
  if (isLowerLevel(floor)) return "LL";
  if (isGroundFloor(floor)) return "G";
  if (isMezzanine(floor)) return `M${Math.floor(floor)}`;
  return floor < 0 ? `P${-floor}` : String(floor);
}

/** "Mezzanine" over floor 1, "Floor 2 Mezzanine" over another, "Roof"; else null. */
export function namedFloor(floor: number): string | null {
  if (isRoof(floor)) return "Roof";
  if (isLowerLevel(floor)) return "Lower Level";
  if (isGroundFloor(floor)) return "Ground Floor";
  if (!isMezzanine(floor)) return null;
  const under = Math.floor(floor);
  return under === 1 ? "Mezzanine" : `Floor ${under} Mezzanine`;
}

/** "Floor 2", "Level P1" below grade, "Mezzanine", "Roof". */
export function floorText(floor: number): string {
  const named = namedFloor(floor);
  if (named) return named;
  return floor < 0 ? `Level ${floorLabel(floor)}` : `Floor ${floor}`;
}

const ORDINAL_WORDS = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth", "Eleventh", "Twelfth"];
const ORDINAL_MAP = new Map(ORDINAL_WORDS.map((w, i) => [w.toLowerCase(), i + 1]));

/**
 * A floor typed by hand: "2", "2nd Floor", "Second Floor", "P1", "p2", "Level P1",
 * "-1", "B1", "C1", "Basement" or "Cellar" (a basement level, the same as P1); "M1",
 * "Mezzanine" or "Mezz" (over floor 1), "M2", "Floor 2 Mezzanine" or "Second Floor
 * Mezzanine"; "R", "RF" or "Roof"; "LL" or "Lower Level"; "G" or "Ground Floor".
 * Null for anything else, 0 among them.
 */
export function parseFloor(text: unknown): number | null {
  if (typeof text === "number") return isBuildingFloor(text) ? text : null;
  if (typeof text !== "string") return null;
  const word = text.trim().replace(/^(level|floor|lvl)\s*/i, "").replace(/\s+/g, "");
  let value = Number.NaN;
  // A cellar level is typed C1, C2 (Schneider's cellar fit-out plans, Package 2 p6 to p9, name them so).
  const below = /^[PBC](\d+)$/i.exec(word)
    ?? /^(?:Basement|Cellar)(\d*)$/i.exec(word)
    ?? /^(?:Basement|Cellar)(?:Floor|Level)$/i.exec(word);
  const subBasement = /^Sub-?basement(\d*)$/i.exec(word);
  const mezz = /^(?:M|Mezz(?:anine)?)(\d*)$/i.exec(word)
    ?? /^(\d+)(?:st|nd|rd|th)?(?:Floor|Level)?Mezz(?:anine)?$/i.exec(word);
  const wordMezz = /^([a-z]+?)(?:Floor|Level)?Mezz(?:anine)?$/i.exec(word);
  const numOrd = /^(\d+)(?:st|nd|rd|th)?(?:Floor|Level|Lvl)?$/i.exec(word);
  const wordOrd = /^([a-z]+?)(?:Floor|Level|Lvl)?$/i.exec(word);
  if (below) value = -Number(below[1] || 1);
  else if (subBasement) value = -(Number(subBasement[1] || 1) + 1);
  else if (mezz) value = Number(mezz[1] || 1) + 0.5;
  else if (wordMezz && ORDINAL_MAP.has(wordMezz[1]!.toLowerCase())) value = ORDINAL_MAP.get(wordMezz[1]!.toLowerCase())! + 0.5;
  else if (/^(R|RF|Roof(?:Floor|Level)?)$/i.test(word)) value = ROOF_FLOOR;
  else if (/^(LL|Lower(?:Level|Floor)?)$/i.test(word)) value = LOWER_LEVEL;
  else if (/^(G|GF|GND|Ground(?:Floor|Level)?)$/i.test(word)) value = GROUND_FLOOR;
  else if (/^-?\d+$/.test(word)) value = Number(word);
  else if (numOrd) value = Number(numOrd[1]);
  else if (wordOrd && ORDINAL_MAP.has(wordOrd[1]!.toLowerCase())) value = ORDINAL_MAP.get(wordOrd[1]!.toLowerCase())!;
  return isBuildingFloor(value) ? value : null;
}

/** The words Plot says when a floor is refused. */
export const FLOOR_HINT = "Type a floor of 1 or more, P1 for the first level below grade, LL for a lower level, G for a ground floor, M1 for a mezzanine or R for the roof";
/** The same in one short line, for the tip under a field. */
export const FLOOR_SHORT = "Type a floor like 2, P1, LL, G, M1 or R";

/**
 * Floors between two floors, with no floor 0 between P1 and 1. A mezzanine
 * is half a floor over the floor under it. The roof is one floor over the
 * highest floor in `floors` (the job's), or over the other floor when none.
 */
export function floorsApart(a: number, b: number, floors: readonly number[] = []): number {
  const roofAt = (other: number) => Math.floor(Math.max(other, ...floors.filter((f) => !isRoof(f)))) + 1;
  // The Lower Level stands where floor 0 would, so it is one floor from P1 and from 1.
  // The Ground Floor stands there too; with both in one building the Lower Level is one under it.
  if ((isLowerLevel(a) && isGroundFloor(b)) || (isGroundFloor(a) && isLowerLevel(b))) return 1;
  const level = (f: number, other: number) => (isRoof(f) ? (isRoof(other) ? 0 : roofAt(other)) : isLowerLevel(f) || isGroundFloor(f) ? 0 : f);
  const x = level(a, b);
  const y = level(b, a);
  const gap = Math.abs(x - y);
  return x !== 0 && y !== 0 && (x < 0) !== (y < 0) ? gap - 1 : gap;
}

/** The floor one up from this one: P1 goes to 1, M1 to 2; the roof stays the roof. */
export function floorAbove(floor: number): number {
  if (isRoof(floor)) return floor;
  if (isMezzanine(floor)) return Math.ceil(floor);
  if (isLowerLevel(floor) || isGroundFloor(floor)) return 1;
  return floor === -1 ? 1 : floor + 1;
}

/** The floor one down from this one: 1 goes to P1, M1 to 1. */
export function floorBelow(floor: number): number {
  if (isMezzanine(floor)) return Math.floor(floor);
  if (isLowerLevel(floor) || isGroundFloor(floor)) return -1;
  return floor === 1 ? -1 : floor - 1;
}

/** The floor in a cable tag (the xx of CR-D-xx-yy): "01", "P1" below grade, "M1" a mezzanine, "R" the roof. */
export function floorTwo(floor: number): string {
  if (floor < 0 || !isPlainFloor(floor)) return floorLabel(floor);
  return String(Math.max(0, floor)).padStart(2, "0");
}

/** The regular-expression piece that reads any floor in a tag: "2", "02", "P1", "M1" or "R". */
export const FLOOR_IN_TAG = "\\d+|[PpMm]\\d+|LL|ll|[RrGg]";

/** The regular-expression piece that reads this floor in a tag ("P1" in any case). */
export function floorPattern(floor: number): string {
  return floorLabel(floor);
}

/**
 * The title a new plan Sheet takes from its floor: "Second Floor Plan", "Roof Plan", "Basement Floor Plan".
 * A second floor added in the Add a Sheet box went out as "Sheet B02" in the title block and the Drawing List
 * (mixed job walk, 2026-11-09), while the first plan of a job is "First Floor Plan".
 */
export function floorPlanTitle(floor: number): string {
  const named = namedFloor(floor);
  if (named) return `${named} Plan`;
  if (floor < 0) return floor === -1 ? "Basement Floor Plan" : `Basement ${-floor} Floor Plan`;
  const n = Math.floor(floor);
  if (n === 0) return "Ground Floor Plan";
  const tail = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${ORDINAL_WORDS[n - 1] ?? `${n}${tail}`} Floor Plan`;
}

/**
 * Confirmation text when the user types a floor into a Floor field (#567).
 * When Plot stores a typed word under a short code ("Mezzanine" -> "M1",
 * "Roof" -> "R", "Basement" -> "P1"), say so plainly instead of rewriting
 * the box silently.
 */
export function floorChangeMessage(rawInput: string, floor: number, fallback = "Floor changed"): string {
  const typed = rawInput.trim();
  const code = floorLabel(floor);
  if (typed && typed.toLowerCase() !== code.toLowerCase()) {
    return `Saved "${typed}" as floor code ${code}`;
  }
  return fallback;
}

