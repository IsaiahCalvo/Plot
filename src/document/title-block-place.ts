import { floorLabel } from "./floor-label.ts";
import type { Sheet } from "./sheet.ts";

const HAS_FLOOR_WORD_RE =
  /\b(floors?|fl\.?|levels?|lvl|mezzanine|basement|roof|ground|site|penthouse|p\d+|m\d+|b\d+)\b/i;

/**
 * Site line for a Sheet's title block (desk and Issue PDF): an explicit Site
 * wins; on a plan Sheet with no Site typed, show its Building (and Wing) so
 * page place fields appear on issued drawings (#570).
 */
export function titleBlockSiteText(sheet: Pick<Sheet, "kind" | "building" | "wing" | "titleBlock">): string {
  const explicit = sheet.titleBlock.site.trim();
  if (explicit) return sheet.titleBlock.site;
  if (sheet.kind !== "plan") return "";
  return [sheet.building?.trim() ?? "", sheet.wing?.trim() ?? ""].filter(Boolean).join(" — ");
}

/**
 * Drawing title for a Sheet's title block (desk and Issue PDF): keeps explicit
 * titles as-is when they already name a floor (like "First Floor Plan"); when
 * a plan Sheet has Building/Wing or a non-default floor and its title omits
 * any floor cue (like an imported walk page), appends "Floor <label>" (#570).
 */
export function titleBlockDrawingTitleText(
  sheet: Pick<Sheet, "kind" | "name" | "building" | "wing" | "buildingFloor" | "titleBlock"> & Partial<Pick<Sheet, "floorAreas">>,
): string {
  const base = sheet.titleBlock.drawingTitle || sheet.name;
  if (sheet.kind !== "plan") return base;
  if (!base.trim() || HAS_FLOOR_WORD_RE.test(base)) return base;
  const hasPlaceContext = Boolean(sheet.building?.trim() || sheet.wing?.trim() || sheet.buildingFloor !== 1);
  if (!hasPlaceContext) return base;
  // Several plans on one page name every floor they show: a page of basement, 1st and 2nd printed "Floor 1" (KAL-973).
  const floors = [...new Set([sheet.buildingFloor, ...(sheet.floorAreas ?? []).map((area) => area.buildingFloor)])].sort((a, b) => a - b).map(floorLabel);
  if (floors.length > 1) return `${base} — Floors ${floors.slice(0, -1).join(", ")} and ${floors.at(-1)}`;
  return `${base} — Floor ${floorLabel(sheet.buildingFloor)}`;
}
