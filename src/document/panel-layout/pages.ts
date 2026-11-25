import type { Drawing } from "../typical-gen/geometry.ts";
import { budgetTable, terminationTable, typeTerminationTable, type SheetOf } from "./draw-tables.ts";
import { h01Tables, type DetailOf } from "./schedules.ts";
import type { Landing, PanelBuild } from "./build.ts";
import { columnWidths, drawTable, FACE, Ink, PT, ROW_IN, TABLE_TITLE_BASELINE_IN, type Table } from "./draw-kit.ts";
import { SCHEDULE_LEFT_IN11, SCHEDULE_TITLE_BASELINE_IN11 } from "../schedule-title.ts";
import { PAGE_DRAWING_SCALE, titleBaselineIn, TYPE } from "../paper-tokens.ts";
import { Key } from "./draw-key.ts";
import { drawEnclosure } from "./draw-enclosure.ts";
import { drawVerkada } from "./draw-verkada.ts";
import { drawAmag } from "./draw-amag.ts";
import { drawWiring, wiringHeight, wiringWidth } from "./draw-wiring.ts";
import { FAMILY_WORDS, panelTypeOf, type PanelJob, type PanelType } from "./index.ts";
import { panelNotes } from "./notes.ts";
import { standbyTable } from "./standby.ts";

/**
 * Section H as pages: the Board Schedule first (every door on every panel,
 * then every supply, Schneider's SEC-H01 and H02), then one Layout Details
 * page per Panel Type (SEC-H03 on). Each page is one drawing in sheet inches.
 */

export type PanelPage =
  | { readonly kind: "schedule"; readonly index: number; readonly count: number; readonly chunks: readonly Table[][] }
  | { readonly kind: "type"; readonly type: PanelType };

/** 18 pt on 11x17, where Schneider's H tables start inside the frame. */
const MARGIN = 0.25;
/** The left column's words and views start on the one left edge every page shares (`CONTENT_LEFT_PT`, UI audit 5). */
const LEFT = SCHEDULE_LEFT_IN11;
/** The drawing title's baseline, on the one title band every page shares (`titleBaselineIn`, UI audit 4), in this drawing's 11x17 inches. */
export const PANEL_TITLE_BASELINE_IN = titleBaselineIn(TYPE.drawingTitle) / PAGE_DRAWING_SCALE;

export function panelPageTitle(page: PanelPage): string {
  if (page.kind === "schedule") return `Access Control Board Schedule${page.count > 1 ? ` ${page.index + 1} of ${page.count}` : ""}`;
  return `Panel Type ${page.type.letter} Layout Details`;
}

/** Tables cut into page columns of `rows` rows each, the header repeated on every piece. */
function flow(tables: readonly Table[], rows: number, columns: number): Table[][][] {
  const pieces: { table: Table; size: number }[] = [];
  for (const t of tables) {
    for (let at = 0, part = 0; at < Math.max(1, t.rows.length); part += 1) {
      const take = Math.max(1, rows - 3);
      const slice = t.rows.slice(at, at + take);
      // A continued table keeps each row's grid key with it (draw-kit.ts, `TableCells`).
      const cells = t.cells ? { ...t.cells, ...(t.cells.rows ? { rows: t.cells.rows.slice(at, at + take) } : {}), ...(t.cells.devices ? { devices: t.cells.devices.slice(at, at + take) } : {}) } : undefined;
      pieces.push({ table: { ...t, title: part === 0 ? t.title : `${t.title} (continued)`, rows: slice, foot: at + take >= t.rows.length ? t.foot : undefined, ...(cells ? { cells } : {}) }, size: slice.length + 3 + (t.foot ? 2 : 0) });
      at += take;
    }
  }
  const pages: Table[][][] = [];
  let column: Table[] = [];
  let used = 0;
  let page: Table[][] = [];
  for (const p of pieces) {
    if (used + p.size > rows && column.length > 0) {
      page.push(column);
      column = [];
      used = 0;
      if (page.length === columns) {
        pages.push(page);
        page = [];
      }
    }
    column.push(p.table);
    used += p.size;
  }
  if (column.length > 0) page.push(column);
  if (page.length > 0) pages.push(page);
  return pages;
}

/** H01's Typical Wiring Detail: the Typicals the board's doors follow, else its Panel Type page. */
export function h01Detail(job: PanelJob, sheetOf: SheetOf): DetailOf {
  const typeOf = (tag: string): string => panelTypeOf(job, tag)?.letter ?? "";
  return (b, landings) => {
    const codes = [...new Map(landings.flatMap((l) => (l.door.typical ? [[l.door.typical.id, l.door.typical] as const] : []))).values()];
    if (codes.length === 0) return `Panel Type ${typeOf(b.panel.tag)}`;
    return codes.map((t) => `${t.family}${t.number}${sheetOf(t.id) ? ` (${sheetOf(t.id)})` : ""}`).join(", ");
  };
}

/** `w`: the page width; the Board Schedule takes two columns only when every table fits half of it (11x17, 2026-10-04). */
export function panelPages(job: PanelJob, sheetOf: SheetOf, h: number, w = Infinity): PanelPage[] {
  if (job.builds.length === 0) return [];
  // Typical Wiring Detail: the Panel Type page whose Typical Terminations the board follows.
  const detail = h01Detail(job, sheetOf);
  const rows = Math.floor((h - 1.4) / ROW_IN);
  const tables = h01Tables(job.builds, detail);
  const half = (w - SCHEDULE_LEFT_IN11 - MARGIN * 2) / 2;
  const two = tables.every((t) => columnWidths(t).reduce((s, v) => s + v, 0) <= half);
  const pages = flow(tables, rows, two ? 2 : 1);
  return [
    ...pages.map((chunks, index) => ({ kind: "schedule" as const, index, count: pages.length, chunks })),
    ...job.types.map((type) => ({ kind: "type" as const, type })),
  ];
}

function fit(widths: number[], max: number): number[] {
  const total = widths.reduce((s, w) => s + w, 0);
  return total > max ? widths.map((w) => (w * max) / total) : widths;
}

/**
 * 15 pt on 11x17 from the table above to this table's title, when the Board Schedule sits under the
 * Enclosure Schedule on its Sheet (Columbia SEC-I02 measures 14.9, 18.4 and 14.1 pt between its four).
 */
const UNDER_GAP_IN = 15 / 72;

/** Draws the page's tables; `under` is the foot of the table above them on a shared Sheet. Returns the y under the last table. */
function drawSchedule(ink: Ink, page: Extract<PanelPage, { kind: "schedule" }>, w: number, under?: number): number {
  const two = page.chunks.length > 1;
  let bottom = 0;
  // The tables start on the one left edge every schedule page shares (UI audit 4).
  const colW = two ? (w - SCHEDULE_LEFT_IN11 - MARGIN * 2) / 2 : w - SCHEDULE_LEFT_IN11 - MARGIN;
  page.chunks.forEach((column, i) => {
    // No page title over the tables: each carries its own, at the top left as every schedule Sheet sets it (UI audit 2).
    let y = under === undefined ? SCHEDULE_TITLE_BASELINE_IN11 - TABLE_TITLE_BASELINE_IN : under + UNDER_GAP_IN - TABLE_TITLE_BASELINE_IN;
    // Natural widths, as Schneider sizes each column to its words; never wider than the page column.
    for (const table of column) {
      const foot = drawTable(ink, SCHEDULE_LEFT_IN11 + i * (colW + MARGIN), y, table, fit(columnWidths(table), colW));
      bottom = Math.max(bottom, foot);
      y = foot + (under === undefined ? 0.35 : UNDER_GAP_IN - TABLE_TITLE_BASELINE_IN);
    }
  });
  return bottom;
}

/**
 * The Board Schedule's tables as they print under the Enclosure Schedule on its Sheet (panel-sheets.ts,
 * `boardRide`): the same tables, from `under` (the Enclosure Schedule's foot) down, and how far they reach.
 */
export function boardScheduleUnder(page: Extract<PanelPage, { kind: "schedule" }>, w: number, h: number, under: number): { drawing: Drawing; bottom: number } {
  const ink = new Ink();
  const bottom = drawSchedule(ink, page, w, under);
  return { drawing: { width: w, height: h, prims: ink.prims, face: FACE, hits: ink.hits }, bottom };
}

/** Components key and Notes under the panel views, from `y`; returns the y under them. */
function drawKeyNotes(ink: Ink, key: Key, build: PanelBuild, y: number, leftW: number, builds: readonly PanelBuild[] = [build]): number {
  ink.text(LEFT, y + 0.1, "Components", PT.head, { bold: true });
  y += 0.15;
  for (const item of key.items) {
    ink.balloon(LEFT + 0.15, y + 0.17, item.n);
    y = ink.para(LEFT + 0.38, y + 0.03, item.text, leftW - 0.5, PT.body) + 0.08;
  }
  ink.text(LEFT, y + 0.35, "Notes", PT.head, { bold: true });
  y += 0.4;
  panelNotes(build, builds).forEach((note, i) => { y = ink.para(LEFT, y, `${i + 1}. ${note}`, leftW, PT.body) + 0.03; });
  return y;
}

/** The panel views in a zone; returns the y under them. */
function drawViews(ink: Ink, build: PanelBuild, key: Key, zone: { x: number; y: number; w: number; h: number }): number {
  return build.family === "amag" ? drawAmag(ink, build, key, zone) : build.enclosure ? drawEnclosure(ink, build, key, zone) : drawVerkada(ink, build, key, zone);
}

/** Width the right column needs: its tables, and room for Typical Terminations. */
const WIRING_W = 3.6;

/** Room between two columns of Typical Terminations. */
const GAP = 0.3;
/** How wide a diagram draws in one of two columns; its title takes two lines there. */
const NARROW_W = 3.4;
/** The panel views keep this share of the page beside two columns. */
const VIEWS_MIN_TWO = 0.3;

/** The panel's door types, each by its first door on a board: one Typical Terminations each. */
function doorTypes(build: PanelBuild): Landing[] {
  const seen = new Set<string>();
  return build.landings.filter((landing) => {
    const t = landing.door.typical;
    if (!t || seen.has(t.id) || !landing.board) return false;
    seen.add(t.id);
    return true;
  });
}

/**
 * The width of each of two Typical Terminations columns, when the door types
 * run past the page's foot in one and two fit beside each other with the
 * panel views kept to 40 percent of the page; else 0, one column (bughunt 27).
 */
function twoColumns(tables: readonly Table[], kinds: readonly Landing[], top: number, w: number, h: number): number {
  if (kinds.length < 2) return 0;
  const probe = new Ink();
  let y = top;
  for (const table of tables) y = drawTable(probe, 0, y, table, columnWidths(table)) + 0.35;
  // The one column as it would draw: when every door type fits, nothing changes.
  let fits = true;
  for (const landing of kinds) {
    if (y + wiringHeight(landing) > h - 0.3) fits = false;
    if (!fits) break;
    y = drawWiring(probe, landing, 0, y, WIRING_W) + 0.3;
  }
  if (fits) return 0;
  const colW = Math.max(...kinds.map((landing) => wiringWidth(landing, NARROW_W, true)));
  return colW * 2 + GAP <= w - LEFT - MARGIN - 0.6 - w * VIEWS_MIN_TWO ? colW : 0;
}

/**
 * "ACP-1-01 to ACP-1-23 in MDF (106)": the panels a type stands for, by room, with a run of tags
 * that count up by one said as its first and last. 23 panels in one closet named the closet 23 times.
 */
export function typicalFor(panels: readonly { readonly tag: string; readonly room?: string }[]): string[] {
  const rooms = new Map<string, string[]>();
  for (const panel of panels) rooms.set(panel.room ?? "", [...(rooms.get(panel.room ?? "") ?? []), panel.tag]);
  const split = (tag: string): { head: string; n: number; width: number } | null => {
    const hit = /^(.*?)(\d+)$/.exec(tag);
    return hit ? { head: hit[1]!, n: Number(hit[2]), width: hit[2]!.length } : null;
  };
  return [...rooms].map(([room, tags]) => {
    const runs: string[][] = [];
    for (const tag of tags) {
      const last = runs.at(-1);
      const a = last ? split(last.at(-1)!) : null;
      const b = split(tag);
      if (last && a && b && a.head === b.head && a.width === b.width && b.n === a.n + 1) last.push(tag);
      else runs.push([tag]);
    }
    const words = runs.map((run) => (run.length > 2 ? `${run[0]} to ${run.at(-1)}` : run.join(", "))).join(", ");
    return room ? `${words} in ${room}` : words;
  });
}

/**
 * The type's Termination Schedule with every panel it stands for, as many whole panels as leave room for the Power
 * Budget and one row of door type diagrams; the panels past that are named under it (KAL-699 gap 8).
 */
function typeTermination(type: PanelType, sheetOf: SheetOf, room: number, kinds: readonly Landing[], standby: Table | null): Table {
  const builds = type.builds;
  if (builds.length <= 1) return terminationTable(builds[0]!, sheetOf);
  const leftOut = (left: readonly PanelBuild[]): string =>
    `${typicalFor(left.map((b) => b.panel)).join(", ")} ${left.length === 1 ? "lands its doors" : "land their doors"} the same way. The Access Control Point Schedule lists each door's terminations.`;
  const tall = (table: Table): number => drawTable(new Ink(), 0, 0, table, columnWidths(table)) + 0.35;
  const left = room - tall(budgetTable(builds[0]!, builds)) - (standby ? tall(standby) : 0) - Math.max(0, ...kinds.map((landing) => wiringHeight(landing, kinds.length > 1) + 0.3));
  const sizes = builds.map((build) => terminationTable(build, sheetOf).rows.length);
  for (let kept = builds.length; kept > 1; kept -= 1) {
    const table = typeTerminationTable(builds, sheetOf, sizes.slice(0, kept).reduce((sum, n) => sum + n, 0), leftOut);
    if (tall(table) <= left) return table;
  }
  return typeTerminationTable(builds, sheetOf, 0, leftOut);
}

function drawType(ink: Ink, type: PanelType, w: number, h: number, sheetOf: SheetOf): void {
  const build = type.builds[0]!;
  // "ACP-1-01 in MDF (120)": the room may carry its own brackets (first-use ruling 2026-10-03).
  const paraEnd = ink.para(LEFT, 0.42, `${FAMILY_WORDS[build.family]}. Typical for: ${typicalFor(type.builds.map((b) => b.panel)).join(", ")}.`, w * 0.9, PT.body);
  const standby = build.family === "lens" ? null : standbyTable(build);
  // Lines the list still wraps to push the page down: three lines printed over the Enclosure label
  // and the Termination Schedule's head (look pass, Nov 9: Cape May PD H02).
  const top = Math.max(0.6, paraEnd + 0.04);
  const kinds = doorTypes(build);
  const tables = build.family === "lens" ? [] : [typeTermination(type, sheetOf, h - top - 0.3, kinds, standby), budgetTable(build, type.builds)];
  const narrow = twoColumns(tables, kinds, top, w, h);
  const rightW = Math.max(WIRING_W, narrow ? narrow * 2 + GAP : 0, ...tables.map((t) => columnWidths(t).reduce((sum, v) => sum + v, 0)));
  // The views take the rest of the width and every inch of height the key and notes leave, as SEC-H03 fills its page.
  // The views give up width before the tables cross the frame: a wide Power Budget took the page past it (bughunt 25).
  const leftW = Math.max(w * (narrow ? VIEWS_MIN_TWO : 0.4), w - LEFT - MARGIN - 0.6 - rightW);
  // The drawing title centers over the panel views, as SEC-H03 centers its own and the detail Sheets center theirs (UI audit 2).
  ink.text(LEFT + leftW / 2, PANEL_TITLE_BASELINE_IN, `Panel Type ${type.letter} – Layout Details (${build.panel.tag})`, PT.title, { anchor: "middle", bold: true });
  const trial = new Ink();
  const trialKey = new Key();
  const firstY = drawViews(trial, build, trialKey, { x: LEFT, y: top, w: leftW, h: h * 0.56 });
  const words = drawKeyNotes(trial, trialKey, build, firstY, leftW, type.builds) - firstY;
  const key = new Key();
  const y = drawViews(ink, build, key, { x: LEFT, y: top, w: leftW, h: Math.max(h * 0.4, h - top - words - 0.8) });
  const notesEnd = drawKeyNotes(ink, key, build, y, leftW, type.builds);
  const rx = LEFT + leftW + 0.6;
  const rw = w - rx - MARGIN;
  let ry = top;
  for (const table of tables) {
    ry = drawTable(ink, rx, ry, table, columnWidths(table)) + 0.35;
  }
  // The door types' diagrams, from `from` down; returns where they end and whether any was left out for room.
  const doorTypesInto = (into: Ink, from: number): { end: number; short: boolean } => {
    let ry = from;
    const left: string[] = [];
    // A door type with no room for its diagram is named, not left out (bughunt 26): I01 lists every door's terminations.
    const typeName = (landing: Landing): string => `${landing.door.gateway ? "Gateway" : "Door"} Type ${landing.door.typical!.family}${landing.door.typical!.number} (${landing.door.name})`;
    if (narrow) {
      // Too many door types for one column: a second column to its right, as Schneider runs a long table on (bughunt 27).
      const startY = ry;
      let column = 0;
      let end = ry;
      for (const landing of kinds) {
        if (left.length === 0 && ry + wiringHeight(landing, true) > h - 0.3 && column === 0) [column, end, ry] = [1, ry, startY];
        if (left.length > 0 || ry + wiringHeight(landing, true) > h - 0.3) left.push(typeName(landing));
        else ry = drawWiring(into, landing, rx + column * (narrow + GAP), ry, NARROW_W, true) + 0.3;
      }
      ry = Math.max(ry, end);
    } else {
      for (const landing of kinds) {
        if (left.length > 0 || ry + wiringHeight(landing) > h - 0.3) left.push(typeName(landing));
        else ry = drawWiring(into, landing, rx, ry, rw) + 0.3;
      }
    }
    for (const name of left) {
      if (ry + 0.2 > h - 0.1) break;
      into.text(rx, ry + 0.1, `${name} has no room here. The Access Control Point Schedule lists its terminations.`, PT.small, { italic: true });
      ry += 0.2;
    }
    return { end: ry, short: left.length > 0 };
  };
  if (!standby) {
    doorTypesInto(ink, ry);
    return;
  }
  // Battery Standby goes where it costs no diagram its room: under the door types, else under the Notes,
  // else ahead of the door types (a diagram with no room is named and I01 lists its terminations).
  const standbyW = columnWidths(standby);
  const standbyH = drawTable(new Ink(), 0, 0, standby, standbyW) + 0.1;
  const trialTypes = doorTypesInto(new Ink(), ry);
  if (!trialTypes.short && trialTypes.end + standbyH <= h - 0.1) {
    drawTable(ink, rx, doorTypesInto(ink, ry).end + 0.05, standby, standbyW);
  } else if (notesEnd + 0.3 + standbyH <= h - 0.1 && standbyW.reduce((sum, v) => sum + v, 0) <= leftW) {
    doorTypesInto(ink, ry);
    drawTable(ink, LEFT, notesEnd + 0.3, standby, standbyW);
  } else {
    doorTypesInto(ink, drawTable(ink, rx, ry, standby, standbyW) + 0.35);
  }
}

/** One page as a drawing, `w` x `h` sheet inches. */
export function panelPageDrawing(job: PanelJob, page: PanelPage, w: number, h: number, sheetOf: SheetOf): Drawing {
  const ink = new Ink();
  if (page.kind === "schedule") drawSchedule(ink, page, w);
  else drawType(ink, page.type, w, h, sheetOf);
  return { width: w, height: h, prims: ink.prims, face: FACE, hits: ink.hits };
}
