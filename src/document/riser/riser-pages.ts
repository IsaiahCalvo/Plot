import { closetOwnLabel, RISER_SYSTEM_LABELS, RISER_SYSTEMS, sameBuilding } from "../closets.ts";
import { buildingLayout, widthU, type Band, type BuildingLayout, type ClosetPart, type ColumnGeom } from "./riser-bands.ts";
import type { Units } from "./riser-geom.ts";
import type { RiserModel } from "./riser-model.ts";

/**
 * Riser Sheets, Schneider's order: each building's floors cut into Sheets
 * bottom up (the first Sheet holds the lowest floors), split evenly when
 * they will not fit on one (riserFloorSplit). The bands on a Sheet then share its height, as
 * C01 gives each of its six floors the same 126 pt. A campus gets one more
 * Sheet first: the fiber between its buildings.
 */

export type RiserPage =
  | { readonly kind: "media"; readonly title: string; readonly lines: readonly string[]; readonly zoom?: undefined }
  | { readonly kind: "campus"; readonly title: string; /** Drawn this much bigger than Schneider's sizes, so a few buildings fill the Sheet. */ readonly zoom?: number }
  | {
      readonly kind: "building";
      readonly building: string;
      /** Bands top to bottom, each with its height on this Sheet (u). */
      readonly bands: readonly Band[];
      readonly columns: readonly ColumnGeom[];
      readonly columnOf: ReadonlyMap<string, number>;
      readonly index: number;
      readonly count: number;
      readonly title: string;
      /** How much bigger than Schneider's sizes this building's riser is drawn (1 = his). */
      readonly zoom: number;
      /**
       * More closets on one floor than stand abreast: the rest go under the first, each row with its own floor
       * lines and columns, `top` u down the Sheet. `bands` then lists every row's floors.
       */
      readonly strips?: readonly RiserStrip[];
      /** Several small buildings on this one Sheet, each strip a building in its own cell (Hazlet's four one-closet schools). */
      readonly shared?: true;
    };

export type RiserStrip = {
  readonly top: number;
  readonly bands: readonly Band[];
  readonly columns: readonly ColumnGeom[];
  readonly columnOf: ReadonlyMap<string, number>;
  /** A building's cell on a shared Sheet: its left edge, width and height (u), and the building. */
  readonly cell?: { readonly left: number; readonly width: number; readonly height: number; readonly building: string };
};

/** Room over each building's cell on a shared Sheet for its name (u). */
export const SHARE_NAME_U = 20;
/** The most buildings on one shared riser Sheet. */
const SHARE_MAX = 6;

/** The u under the last floor line, as C01 leaves under its Sub Cellar. */
export const FOOT_U = 11;
export const BELOW_NOTE_U = 28;
/**
 * The most a small riser is drawn bigger than Schneider's sizes. SE-011's risers fill their Sheets because the
 * hotel has floors to fill them; a school of one or two floors drawn at his sizes left three quarters of the
 * Sheet blank (Nov 9 look pass, gap 7), so its riser grows, up to twice his sizes (his 5 pt words then print at 10 pt on 11x17), while its labels keep their lines.
 */
export const ZOOM_MAX = 2;
/**
 * Columns never shrink below half of C01's widths: under that a group's words wrap a word a line (Watchung's ten
 * closets on one floor left 17 u for "To Zone 3 Light Red, PA-1-01 Ch 1"). More closets abreast than fit go on to
 * the next Sheet, as Schneider runs a long riser over C01 to C05.
 */
export const COLUMN_F_MIN = 0.5;

export function buildingName(name: string): string {
  return name || "Main Building";
}

const titleCase = (words: string): string => words.replace(/(^|[\s-])([a-z])/g, (_all, gap: string, letter: string) => `${gap}${letter.toUpperCase()}`);

/**
 * "Security Systems Riser" (SE-011 C01) on a job of several systems. A job of one system is named for it, as its
 * System Diagram is (diagram-model.ts `titleOf`): "Paging Riser" (Watchung 4, Hazlet 4), "Access Control Riser"
 * (Alpine, Manchester Phase 3), and "Network Riser" on a cabling job with no security system at all (Rahway: the
 * hub retitled "Security Systems Riser" by hand on both schools). The switch every job has names no system.
 */
export function riserKindTitle(model: Pick<RiserModel, "hidden"> & { readonly groups?: RiserModel["groups"]; readonly sound?: boolean; readonly publicSafety?: boolean }): string {
  const drawn = new Set((model.groups ?? []).map((group) => group.system).filter((system) => !model.hidden.includes(system)));
  const real = [...drawn].filter((system) => system !== "network");
  if (model.sound && real.length === 1 && real[0] === "paging") return "Sound System Riser";
  // A public safety BDA's job is an ERCES, as its Systems Description and Wilson's design call it (Demarest, job 174 gap 11).
  if (model.publicSafety && real.length === 1 && real[0] === "cellular") return "ERCES Riser";
  if (real.length === 1) return `${titleCase(RISER_SYSTEM_LABELS[real[0]!])} Riser`;
  // No system drawn at all (Linde Alpha, hub job 109 gap 5: closets and their fiber backbones only) is a network riser too.
  if (real.length === 0 && (drawn.has("network") || (model.groups !== undefined && drawn.size === 0))) return "Network Riser";
  const shown = RISER_SYSTEMS.filter((system) => !model.hidden.includes(system));
  return shown.length === 1 ? `${titleCase(RISER_SYSTEM_LABELS[shown[0]!])} Riser` : "Security Systems Riser";
}

/**
 * Most floors on one riser Sheet (Isaiah, 2026-10-02): a building that fits
 * prints whole on one Sheet up to this many floors; Columbia fits eight.
 */
export const RISER_FLOORS_MAX = 8;

/** `n` floors cut into `sheets` groups as evenly as can be, bottom up: the lower Sheets take the extra floor. */
export function evenFloorSplit(n: number, sheets: number): number[] {
  const k = Math.max(1, Math.min(Math.floor(sheets), Math.max(n, 1)));
  const base = Math.floor(n / k);
  const extra = n - base * k;
  return Array.from({ length: k }, (_, i) => base + (i < extra ? 1 : 0));
}

/** `n` floors in `k` Sheets that `fits`, the sizes as near to even as can be; null when no cut fits (or the search is too wide). */
function unevenFloorSplit(n: number, k: number, fits: (sizes: readonly number[]) => boolean): number[] | null {
  if (k < 2 || k >= n || n > 16) return null;
  let best: number[] | null = null;
  let bestSpread = Infinity;
  const walk = (sizes: number[], left: number): void => {
    if (sizes.length === k - 1) {
      const all = [...sizes, left];
      const spread = all.reduce((sum, size) => sum + (size - n / k) ** 2, 0);
      if (spread < bestSpread && fits(all)) {
        best = all;
        bestSpread = spread;
      }
      return;
    }
    for (let size = 1; size <= left - (k - sizes.length - 1); size += 1) walk([...sizes, size], left - size);
  };
  walk([], n);
  return best;
}

/**
 * Floors per riser Sheet, bottom up. All floors on one Sheet when there are
 * no more than `max` and their bands fit the height; past that, the fewest
 * Sheets that fit, split as evenly as can be (7 floors: one Sheet, else 4 and
 * 3, never 6 and 1). `heights` are the bands bottom up, in u.
 */
export function riserFloorSplit(heights: readonly number[], budget: number, max = RISER_FLOORS_MAX): number[] {
  const n = heights.length;
  if (n === 0) return [];
  const fits = (sizes: readonly number[]): boolean => {
    let at = 0;
    return sizes.every((size) => {
      const sum = heights.slice(at, at + size).reduce((s, h) => s + h, 0);
      at += size;
      return size === 1 || sum <= budget;
    });
  };
  for (let k = Math.ceil(n / Math.max(1, max)); k <= n; k += 1) {
    const sizes = evenFloorSplit(n, k);
    if (fits(sizes)) return sizes;
    // One tall floor (Cape May PD's closet fills a Sheet) must not give every floor above it a Sheet of its
    // own: the same count of Sheets cut unevenly, the cut nearest to even.
    const uneven = unevenFloorSplit(n, k, fits);
    if (uneven) return uneven;
  }
  return evenFloorSplit(n, n);
}

function packBottomUp(bands: readonly Band[], budget: number): Band[][] {
  const bottomUp = [...bands].reverse();
  const pages: Band[][] = [];
  let at = 0;
  for (const size of riserFloorSplit(bottomUp.map((band) => band.h), budget)) {
    pages.push(bottomUp.slice(at, at + size).reverse());
    at += size;
  }
  return pages;
}

/** The Sheet's height shared out: an equal share each, more only for a band that needs it. */
export function shareHeight(bands: readonly Band[], budget: number): Band[] {
  let free = [...bands];
  let left = budget;
  for (;;) {
    const share = left / Math.max(free.length, 1);
    const big = free.filter((band) => band.h > share);
    if (big.length === 0 || big.length === free.length) break;
    left -= big.reduce((sum, band) => sum + band.h, 0);
    free = free.filter((band) => band.h <= share);
  }
  const share = left / Math.max(free.length, 1);
  // The floors fill the Sheet top to bottom, as every SE-011 riser Sheet's do.
  return bands.map((band) => (free.includes(band) ? { ...band, h: Math.max(band.h, share) } : band));
}

/** The building's closets cut into parts of `per` columns, left to right, as evenly as can be. */
function closetParts(layout: BuildingLayout, per: number): ClosetPart[] {
  const count = layout.columns.length;
  const sizes = evenFloorSplit(count, Math.ceil(count / per));
  let from = 0;
  return sizes.map((size, index) => {
    const ids = new Set([...layout.columnOf].filter(([, col]) => col >= from && col < from + size).map(([id]) => id));
    from += size;
    return { ids, first: index === 0 };
  });
}

/**
 * The parts of one building as rows down a Sheet, as many rows as fit, each with a share of the room left over.
 * Null when a part alone needs more than a Sheet: its floors then go Sheet by Sheet, as any tall building's do.
 */
function stripPages(plain: readonly BuildingLayout[], H: number): RiserStrip[][] | null {
  // Every floor of a row keeps a lane over its floor line for the backbones that run on to the other rows.
  const layouts = plain.map((layout) => ({ ...layout, bands: layout.bands.map((band) => ({ ...band, h: band.h + ROW_LANE_U, foot: ROW_LANE_U })) }));
  const need = (layout: BuildingLayout): number => layout.bands.reduce((sum, band) => sum + band.h, 0) + FOOT_U;
  if (layouts.some((layout) => need(layout) > H)) return null;
  const groups: BuildingLayout[][] = [];
  let used = Infinity;
  for (const layout of layouts) {
    if (used + need(layout) > H) {
      groups.push([]);
      used = 0;
    }
    groups[groups.length - 1]!.push(layout);
    used += need(layout);
  }
  return groups.map((group) => {
    const spare = (H - group.reduce((sum, layout) => sum + need(layout), 0)) / group.length;
    let top = 0;
    return group.map((layout) => {
      const bands = shareHeight(layout.bands, need(layout) - FOOT_U + spare);
      const strip: RiserStrip = { top, bands, columns: layout.columns, columnOf: layout.columnOf };
      top += bands.reduce((sum, band) => sum + band.h, 0) + FOOT_U;
      return strip;
    });
  });
}

/** Every column with door-side groups gives their words at least the room the camera side gets (UI audit 2). */
function rightRoom(layout: BuildingLayout): boolean {
  return layout.columns.every((geom, i) => !layout.bands.some((band) => (band.cols[i]?.right.length ?? 0) > 0) || geom.end - geom.labelLeft >= geom.labelRight - geom.x0);
}

/** Lines of group words a layout draws: more of them at a bigger zoom means labels wrapped. */
function wordLines(layout: BuildingLayout): number {
  return layout.bands.reduce((sum, band) => sum + band.cols.reduce((n, col) => n + [...col.left, ...col.right].reduce((k, row) => k + row.lines.length, 0), 0), 0);
}

/** Each group's lines of words, by its key. */
function linesByGroup(layout: BuildingLayout): Map<string, number> {
  return new Map(layout.bands.flatMap((band) => band.cols.flatMap((col) => [...col.left, ...col.right].map((row) => [row.group.key, row.lines.length] as const))));
}

/**
 * A bigger drawing may fold a label onto one more line, no label more than that, and the whole page at most
 * half again its lines: South Amboy's two closets on one floor stood in a band across the middle of C02 with
 * a third of the Sheet bare over and under them, held small by two labels that would each take a second line.
 */
export function wrapsLittle(layout: BuildingLayout, plain: BuildingLayout): boolean {
  const was = linesByGroup(plain);
  const now = linesByGroup(layout);
  return wordLines(layout) <= wordLines(plain) * 1.5 && [...now].every(([key, lines]) => lines <= (was.get(key) ?? lines) + 1);
}

/**
 * How a building's riser fills its Sheet: the biggest zoom at which it still prints on one Sheet, and the rows its
 * closets stand in. A single column grows until it is as wide as the Sheet; closets abreast grow while their
 * labels keep their lines.
 */
function fillPlan(model: RiserModel, building: string, units: Units, plain: BuildingLayout): { zoom: number; parts: (ClosetPart | undefined)[] } {
  const W = units.w / units.k;
  const H = units.h / units.k;
  const widest = Math.max(1, ...plain.spans);
  const perAt = (width: number, f: number): number => Math.max(1, Math.floor(width / (f * widest)));
  const per = perAt(W, COLUMN_F_MIN);
  if (plain.f < COLUMN_F_MIN && plain.columns.length > per) return { zoom: 1, parts: closetParts(plain, per) };
  // The same room the Sheets are cut by (packBottomUp), so a zoom never turns one Sheet into two.
  const fits = (layout: BuildingLayout, zoom: number): boolean => layout.bands.reduce((sum, band) => sum + band.h, 0) <= H / zoom - FOOT_U - BELOW_NOTE_U;
  if (!fits(plain, 1)) return { zoom: 1, parts: [undefined] };
  const keep = Math.min(1, plain.f);
  const steps: number[] = [];
  for (let zoom = ZOOM_MAX; zoom > 1.001; zoom -= 0.05) steps.push(Math.round(zoom * 100) / 100);
  // Abreast and bigger: the columns as wide as they were, or tighter (never under half of C01's) while every
  // group's words still take the lines they took. Two closets with a few short labels grow to fill the Sheet;
  // Davion's door labels would wrap a word a line, so its closets stay near C01's sizes.
  const abreast = steps.find((z) => {
    const layout = buildingLayout(model, building, W / z);
    const roomy = layout.f >= keep - 1e-6 || (layout.f >= COLUMN_F_MIN - 1e-6 && wrapsLittle(layout, plain) && layout.columns.every((col, i) => col.boxW * z >= plain.columns[i]!.boxW - 0.5) && rightRoom(layout));
    return roomy && fits(layout, z);
  }) ?? 1;
  // Closets on one floor stay side by side, however much of the Sheet that leaves bare (Isaiah, Nov 10: "IDF/MDF
  // closets that were on the same floor should be side by side not stacked"; SE-011 and the Galaxy fit-out
  // risers draw them so). Rows are only for a floor with more closets than fit abreast (the cut above).
  return { zoom: abreast, parts: [undefined] };
}

/** Room over each floor line of a row for the backbones between rows (u). */
export const ROW_LANE_U = 14;
/** Room at the Sheet's right edge for the trunk that ties the rows' backbones (u). */
export const ROW_TRUNK_U = 26;

/** The biggest zoom at which one Sheet's floors still fit it with their columns as wide as at zoom 1; null when none over 1 does. */
function pageZoom(model: RiserModel, building: string, units: Units, plain: BuildingLayout, bands: readonly Band[]): { zoom: number; layout: BuildingLayout; bands: Band[] } | null {
  const floors = new Set(bands.map((band) => band.floor));
  for (let zoom = ZOOM_MAX; zoom > 1.001; zoom -= 0.05) {
    const z = Math.round(zoom * 100) / 100;
    const layout = buildingLayout(model, building, units.w / units.k / z);
    if (layout.f < Math.min(1, plain.f) - 1e-6) continue;
    const mine = layout.bands.filter((band) => floors.has(band.floor));
    if (mine.length !== bands.length) continue;
    if (mine.reduce((sum, band) => sum + band.h, 0) <= units.h / units.k / z - FOOT_U - BELOW_NOTE_U) return { zoom: z, layout, bands: mine };
  }
  return null;
}

/**
 * What the campus page draws: every Building, or, when each Building is its own site, only the Buildings a backbone
 * joins to another. Grafton Street School's two buildings share a backbone while the job's three other schools stand
 * apart (blind test set 11 job 02, KAL-612 fixes 177): those three are no part of Grafton's campus.
 */
export function campusPart(model: RiserModel): RiserModel {
  if (!model.separateSites) return model;
  const home = new Map(model.closets.map((info) => [info.closet.id, info.closet.building] as const));
  const joined = new Set<string>();
  for (const backbone of model.backbones) {
    const a = home.get(backbone.fromClosetId) ?? "";
    const b = home.get(backbone.toClosetId) ?? "";
    if (sameBuilding(a, b)) continue;
    joined.add(a.trim().toLowerCase());
    joined.add(b.trim().toLowerCase());
  }
  const keep = (building: string): boolean => joined.has(building.trim().toLowerCase());
  const closets = model.closets.filter((info) => keep(info.closet.building ?? ""));
  const ids = new Set(closets.map((info) => info.closet.id));
  return { ...model, buildings: model.buildings.filter((building) => keep(building.name)), closets, backbones: model.backbones.filter((backbone) => ids.has(backbone.fromClosetId) && ids.has(backbone.toClosetId)) };
}

/** The campus Sheet's sizes (u), shared with riser-campus.ts, which draws by them. */
export const CAMPUS = { boxH: 30, boxGap: 16, gap: 60, top: 60, colMax: 300, colMin: 220, colLeast: 150, side: 70, busPitch: 7 };

/**
 * The narrowest a campus building may draw (u): its widest closet name inside its box, with the room right of
 * the box for the backbone lanes and words, and its own name under it. Short names let the Sheet draw bigger.
 */
export function campusColMin(model: RiserModel): number {
  const closet = Math.max(0, ...model.closets.map((info) => widthU(`${closetOwnLabel(info.closet)}${info.main ? " · Main" : ""}`, true))) + 8 + CAMPUS.side;
  const name = Math.max(0, ...model.buildings.map((building) => widthU(`${buildingName(building.name)} (See C00)`, true)));
  return Math.min(CAMPUS.colMin, Math.max(CAMPUS.colLeast, closet, name));
}

/** How far down the campus Sheet its drawing reaches at this Sheet width (u), and its buildings' width. */
export function campusExtent(model: RiserModel, widthUnits: number): { colW: number; bottom: number } {
  const n = Math.max(model.buildings.length, 1);
  const colW = Math.min(CAMPUS.colMax, (widthUnits - 60 - (n - 1) * CAMPUS.gap) / n);
  const most = Math.max(0, ...model.buildings.map((building) => model.closets.filter((info) => sameBuilding(info.closet.building, building.name)).length));
  const boxes = CAMPUS.top + 26 + most * (CAMPUS.boxH + CAMPUS.boxGap) + 14;
  // Only a backbone between two buildings runs under them; one inside a building stays in its box.
  const home = new Map(model.closets.map((info) => [info.closet.id, info.closet.building] as const));
  const across = model.backbones.filter((backbone) => !sameBuilding(home.get(backbone.fromClosetId) ?? "", home.get(backbone.toClosetId) ?? "")).length;
  return { colW, bottom: across > 0 ? boxes + 8 + model.backbones.length * CAMPUS.busPitch + 10 : boxes };
}

/** The campus Sheet grows until its buildings narrow or its bus reaches the Sheet's foot (three buildings stood in the top fifth). */
function campusZoom(model: RiserModel, units: Units): number {
  const W = units.w / units.k;
  const H = units.h / units.k;
  const plain = campusExtent(model, W);
  const least = campusColMin(model);
  for (let zoom = ZOOM_MAX; zoom > 1.001; zoom -= 0.05) {
    const z = Math.round(zoom * 100) / 100;
    const at = campusExtent(model, W / z);
    if (at.colW >= Math.min(plain.colW, least) - 1e-6 && at.bottom <= H / z - FOOT_U) return z;
  }
  return 1;
}

type SharedPage = Omit<Extract<RiserPage, { kind: "building" }>, "index" | "count" | "title">;

/**
 * Small buildings on one Sheet, each in a cell under its name: the grid and zoom that draw them biggest with
 * their labels on the lines they had. Null when they do not fit one Sheet that way.
 */
function sharedPage(model: RiserModel, names: readonly string[], plains: ReadonlyMap<string, BuildingLayout>, units: Units): SharedPage | null {
  const W = units.w / units.k;
  const H = units.h / units.k;
  const n = names.length;
  let best: SharedPage | null = null;
  for (let cols = Math.min(3, n); cols >= 1; cols -= 1) {
    const rows = Math.ceil(n / cols);
    for (let zoom = ZOOM_MAX; zoom > 0.999; zoom -= 0.05) {
      const z = Math.round(zoom * 100) / 100;
      if (best && z <= best.zoom + 1e-6) break;
      const cellW = W / cols / z;
      const cellH = H / rows / z;
      const room = cellH - FOOT_U - SHARE_NAME_U;
      const layouts = names.map((name) => buildingLayout(model, name, cellW));
      const fit = layouts.every((layout, i) => {
        const plain = plains.get(names[i]!)!;
        const roomy = layout.f >= Math.min(1, plain.f) - 1e-6 || (layout.f >= COLUMN_F_MIN - 1e-6 && wordLines(layout) <= wordLines(plain) && rightRoom(layout));
        return roomy && layout.bands.reduce((sum, band) => sum + band.h, 0) <= room;
      });
      if (!fit) continue;
      const strips = layouts.map((layout, i): RiserStrip => ({
        top: Math.floor(i / cols) * cellH + SHARE_NAME_U,
        bands: shareHeight(layout.bands, room),
        columns: layout.columns,
        columnOf: layout.columnOf,
        cell: { left: (i % cols) * cellW, width: cellW, height: cellH - SHARE_NAME_U, building: names[i]! },
      }));
      best = { kind: "building", building: names[0]!, bands: strips.flatMap((strip) => strip.bands), columns: strips[0]!.columns, columnOf: new Map(strips.flatMap((strip) => [...strip.columnOf])), zoom: z, strips, shared: true };
      break;
    }
  }
  return best;
}

export function riserPages(model: RiserModel, units: Units, job: { readonly publicSafety?: boolean } = {}): RiserPage[] {
  const base = riserKindTitle({ ...model, ...(job.publicSafety ? { publicSafety: true } : {}) });
  const campus = model.buildings.length > 1;
  // With no backbone between the buildings the campus page would be loose boxes: each building's own page says it all (S27).
  // A radio hop inside one building (a school to its own camera pole) is that building's page's business, not the campus's.
  const home = new Map(model.closets.map((info) => [info.closet.id, info.closet.building]));
  // Only a backbone between two buildings makes a campus: separate schools, each backed up inside itself, print
  // none (Bellmawr, blind test 02, KAL-672).
  const campusRuns = model.backbones.filter((backbone) => !sameBuilding(home.get(backbone.fromClosetId) ?? "", home.get(backbone.toClosetId) ?? ""));
  const pages: RiserPage[] = campus && campusRuns.length > 0 ? [{ kind: "campus", title: "Campus Backbone Riser", zoom: campusZoom(campusPart(model), units) }] : [];
  // Buildings of one closet (or none) on a floor or two share Sheets, up to six a Sheet: Hazlet's four schools
  // each printed a 2 in. drawing alone on a Sheet.
  const plains = new Map(model.buildings.map((building) => [building.name, buildingLayout(model, building.name, units.w / units.k)]));
  const small = model.buildings.map((building) => building.name).filter((name) => model.closets.filter((info) => sameBuilding(info.closet.building, name)).length <= 1 && plains.get(name)!.bands.length <= 2 && plains.get(name)!.bands.length > 0);
  const sharedAt = new Map<string, SharedPage | null>();
  for (let from = 0; small.length >= 2 && from < small.length; from += SHARE_MAX) {
    const names = small.slice(from, from + SHARE_MAX);
    const page = names.length >= 2 ? sharedPage(model, names, plains, units) : null;
    if (page) names.forEach((name, index) => sharedAt.set(name, index === 0 ? page : null));
  }
  const sharedCount = [...sharedAt.values()].filter(Boolean).length;
  let sharedSeen = 0;
  for (const building of model.buildings) {
    if (sharedAt.has(building.name)) {
      const page = sharedAt.get(building.name);
      if (!page) continue;
      sharedSeen += 1;
      const names = page.strips!.map((strip) => buildingName(strip.cell!.building));
      const all = names.length === model.buildings.length;
      const title = all ? base : sharedCount > 1 ? `${base}, ${names[0]} and ${names.length - 1} more` : `${base}, Small Buildings`;
      pages.push({ ...page, index: 0, count: 1, title });
      continue;
    }
    const plain = plains.get(building.name)!;
    const { zoom, parts } = fillPlan(model, building.name, units, plain);
    const widthUnits = units.w / units.k / zoom;
    const budget = units.h / units.k / zoom - FOOT_U;
    const made: Omit<Extract<RiserPage, { kind: "building" }>, "index" | "count" | "title">[] = [];
    const rows = parts.length > 1 ? stripPages(parts.map((part) => buildingLayout(model, building.name, widthUnits - ROW_TRUNK_U, part)), units.h / units.k / zoom) : null;
    for (const strips of rows ?? []) {
      made.push({ kind: "building", building: building.name, bands: strips.flatMap((strip) => strip.bands), columns: strips[0]!.columns, columnOf: new Map(strips.flatMap((strip) => [...strip.columnOf])), zoom, strips });
    }
    for (const part of rows ? [] : parts) {
      const layout = part || zoom !== 1 ? buildingLayout(model, building.name, widthUnits, part) : plain;
      // A Sheet with floors below it keeps room under its last floor line for "To 3rd Floor (See C01 ...)".
      const packed = packBottomUp(layout.bands, budget - BELOW_NOTE_U);
      packed.forEach((bands, index) => {
        // A building on several Sheets: a Sheet whose floors leave it mostly bare (Cape May PD's upper floors,
        // two groups each, over a closet that fills C01) draws its own floors bigger, columns as wide as before.
        const own = !part && zoom === 1 && packed.length > 1 ? pageZoom(model, building.name, units, plain, bands) : null;
        if (own) {
          made.push({ kind: "building", building: building.name, bands: shareHeight(own.bands, units.h / units.k / own.zoom - FOOT_U - (index > 0 ? BELOW_NOTE_U : 0)), columns: own.layout.columns, columnOf: own.layout.columnOf, zoom: own.zoom });
          return;
        }
        made.push({ kind: "building", building: building.name, bands: shareHeight(bands, budget - (index > 0 ? BELOW_NOTE_U : 0)), columns: layout.columns, columnOf: layout.columnOf, zoom });
      });
    }
    made.forEach((page, index) => {
      const where = campus ? `, ${buildingName(building.name)}` : "";
      const of = made.length > 1 ? ` ${index + 1} of ${made.length}` : "";
      pages.push({ ...page, index, count: made.length, title: `${base}${where}${of}` });
    });
  }
  return pages;
}
