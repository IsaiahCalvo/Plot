/**
 * Building floors, above and below grade (bughunt 18, ruling 2026-10-07).
 *
 * A floor is a whole number. 1 and up are the floors at and above grade, as
 * every job had them. Floors below grade are negative: -1 is the first level
 * down, printed "P1" (parking level one, as Schneider and AIA sets name a
 * garage under a building), -2 is "P2". There is no floor 0. Old PLT files
 * hold floors of 1 and up, so they open and print unchanged.
 */

/** The lowest level below grade Plot takes (P9). */
export const LOWEST_FLOOR = -9;
/** The highest floor Plot takes. */
export const HIGHEST_FLOOR = 999;

/** True for a floor Plot can hold: 1 to 999, or P1 to P9 (-1 to -9). */
export function isBuildingFloor(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value !== 0 && value >= LOWEST_FLOOR && value <= HIGHEST_FLOOR;
}

/** True below grade (P1, P2 ...). */
export function isBelowGrade(floor: number): boolean {
  return floor < 0;
}

/** The floor as it prints in a tag and a table: "2", or "P1" below grade. */
export function floorLabel(floor: number): string {
  return floor < 0 ? `P${-floor}` : String(floor);
}

/** "Floor 2", or "Level P1" below grade. */
export function floorText(floor: number): string {
  return floor < 0 ? `Level ${floorLabel(floor)}` : `Floor ${floor}`;
}

/**
 * A floor typed by hand: "2", "P1", "p2", "Level P1", "-1" or "B1" (a
 * basement level, the same as P1). Null for anything else, 0 among them.
 */
export function parseFloor(text: unknown): number | null {
  if (typeof text === "number") return isBuildingFloor(text) ? text : null;
  if (typeof text !== "string") return null;
  const word = text.trim().replace(/^(level|floor|lvl)\s*/i, "").replace(/\s+/g, "");
  let value = Number.NaN;
  const below = /^[PB](\d+)$/i.exec(word);
  if (below) value = -Number(below[1]);
  else if (/^-?\d+$/.test(word)) value = Number(word);
  return isBuildingFloor(value) ? value : null;
}

/** The words Plot says when a floor is refused. */
export const FLOOR_HINT = "Type a building floor of 1 or more, or P1 for the first level below grade";

/** Whole floors between two floors, with no floor 0 between P1 and 1. */
export function floorsApart(a: number, b: number): number {
  const gap = Math.abs(a - b);
  return (a < 0) !== (b < 0) ? gap - 1 : gap;
}

/** The floor one up from this one: P1 goes to 1. */
export function floorAbove(floor: number): number {
  return floor === -1 ? 1 : floor + 1;
}

/** The floor one down from this one: 1 goes to P1. */
export function floorBelow(floor: number): number {
  return floor === 1 ? -1 : floor - 1;
}

/** The floor in a cable tag (the xx of CR-D-xx-yy): "01", or "P1" below grade. */
export function floorTwo(floor: number): string {
  return floor < 0 ? floorLabel(floor) : String(Math.max(0, floor)).padStart(2, "0");
}

/** The regular-expression piece that reads this floor in a tag ("P1" in any case). */
export function floorPattern(floor: number): string {
  return floorLabel(floor);
}
