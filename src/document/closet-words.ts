/**
 * Small word rules every closet label shares, so a tag, a schedule cell and a
 * picker never print a closet two ways.
 */

/**
 * The room only says the name again: "MDF" in room "mdf", or "PA Backboard" in room
 * "Paging backboard" (same last word, same first letter), which printed a tag 4.9 in wide
 * over two horns (Kuhl, hub job 114 gap 7).
 */
export function roomRepeatsName(name: string, room: string): boolean {
  const a = name.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const b = room.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (a.length === 0 || b.length === 0) return false;
  if (a.join(" ") === b.join(" ")) return true;
  // "IDF 136" in room 136: the name already holds the room (South River HS, hub job 115 gap 10).
  if (b.length === 1 && a.length > 1 && a[a.length - 1] === b[0]) return true;
  if (a.length !== b.length || a.length < 2 || /\d/.test(room)) return false;
  return a.every((word, at) => (at === a.length - 1 ? word === b[at] : word[0] === b[at]![0]));
}

/** "IDF 1, Building B", but a closet named for its building prints once: "Main Building", not "Main Building, Main Building" (hub job 114 gap 8). */
export function withBuilding(text: string, building: string): string {
  const where = building.trim();
  if (!where || text.toLowerCase().includes(where.toLowerCase())) return text;
  return `${text}, ${where}`;
}
