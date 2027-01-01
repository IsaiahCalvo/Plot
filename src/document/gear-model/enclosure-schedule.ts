import { floorLabel } from "../floor-label.ts";
import { isExisting } from "../device-status.ts";
import { deviceField } from "../device.ts";
import type { Drawing } from "../typical-gen/geometry.ts";
import { FACE, GRID, Ink, widthOf, type CellHit } from "../panel-layout/draw-kit.ts";
import { SCHEDULE_LEFT_IN11, SCHEDULE_TABLE_TOP_IN11, SCHEDULE_TITLE_BASELINE_IN11, SCHEDULE_TITLE_PT11 } from "../schedule-title.ts";
import { ENCLOSURE_SCHEDULE_PT } from "../paper-tokens.ts";
import type { ClosetGear, GearItem } from "../wall-fields/gear.ts";

/**
 * The Enclosure Schedule (Schneider SEC-G01): every enclosure on every
 * closet wall, one row each, read from the same gear the wall layouts hang
 * and the panel sheets build. Columns as Schneider prints them: Floor,
 * Location (merged down a closet), Enclosure Name, Description, Enclosure
 * Part Number, Panel Type, Panel Layout Drawing, Notes.
 */

export type EnclosureRow = {
  readonly floor: string;
  readonly location: string;
  readonly name: string;
  readonly description: string;
  readonly partNumber: string;
  readonly panelType: string;
  readonly drawing: string;
  readonly notes: string;
};

export const ENCLOSURE_HEAD: readonly (readonly string[])[] = [["Floor"], ["Location"], ["Enclosure", "Name"], ["Description"], ["Enclosure Part Number"], ["Panel", "Type"], ["Panel Layout", "Drawing"], ["Notes"]];

/** The gear kinds the Enclosure Schedule lists. */
export const ENCLOSURE_KINDS: ReadonlySet<string> = new Set(["controller", "unified", "lockPower", "alarmPanel", "lensHead"]);

/** Schneider's words for the box, then the maker's. */
export function describeEnclosure(g: Pick<GearItem, "kind" | "label" | "maker" | "description" | "typed">): string {
  // A part he typed over the box is his words, not the slot's (River Edge gap 23: a ButterflyMX adapter on an AL600 slot).
  if (g.typed) return [g.typed.maker, g.typed.description].filter(Boolean).join(" ") || g.typed.partNumber;
  if (g.kind === "lockPower") return g.label === "Board Power" ? "Device Power Enclosure" : g.label === "Hub Power" ? "Hub Power Enclosure" : "Lock Power Enclosure";
  if (g.kind === "alarmPanel") return "Alarm Panel Enclosure";
  // Schneider's words on 550 Madison's wall layouts: "AMAG, Elevator Controller Enclosure, M2150-ELEV" (SEC-G01 p.22).
  if (g.label === "ELEV") return "Elevator Controller Enclosure";
  if (g.kind === "lensHead") return g.label === "EXP" ? "LENS Expansion Enclosure" : g.description;
  if (g.kind === "unified") return /lifesafety/i.test(g.maker) ? "Unified Access Control Enclosure" : "Access Control Enclosure";
  return `Access Control Enclosure (${g.maker} ${g.description})`;
}

/** An existing panel he typed a model for (an ACM8 kept on a Verkada intercom job, Waldo, hub job 59 gap 8) names it, marked existing. */
function keptModel(panel: { readonly fields?: unknown } | undefined, kept: boolean): string {
  const model = kept && panel ? deviceField(panel as never, "model").replace(/\s*\(existing\)\s*$/i, "").trim() : "";
  return model ? `${model} (existing)` : "";
}

/** Panel Type letter and its Sheet for a panel tag; empty when the panel has none. */
export type TypeOf = (panelTag: string) => { letter: string; sheet: string } | null;

export function enclosureRows(gear: readonly ClosetGear[], typeOf: TypeOf, layoutOf: (closetKey: string) => string = () => ""): EnclosureRow[] {
  const rows: EnclosureRow[] = [];
  for (const g of gear) {
    // A pole or outdoor enclosure is a network enclosure: one row per box, its drawing the closet's G page (bughunt 14).
    if (g.closet.enclosure) {
      const boxes = g.wall.filter((x) => (g.closet.enclosure === "pole" ? x.kind === "networkSwitch" : x.kind === "outdoorEnclosure"));
      const cams = g.wall.filter((x) => x.kind === "surge").length;
      // A pole camera whose detail draws its surge protector at the pole has none here (enclosure-gear.ts): count its
      // drop, and say where its surge protector is (Carteret Chrome Park printed "0 cameras").
      const drops = new Set(g.wall.filter((x) => x.kind === "networkSwitch").flatMap((x) => x.lands.map((land) => land.tag))).size;
      const surgeNote = drops <= cams ? `${cams} camera${cams === 1 ? "" : "s"}, a surge protector each`
        : cams === 0 ? `${drops} camera${drops === 1 ? "" : "s"}, each with its surge protector at its pole`
        : `${drops} cameras, a surge protector here for ${cams}, the rest at their poles`;
      for (const box of boxes) {
        rows.push({
          floor: floorLabel(g.closet.floor), location: g.closet.name, name: box.tag,
          description: g.closet.enclosure === "pole" ? "Pole Enclosure (Network), Outdoor PoE Switch" : "Outdoor Enclosure (Network), NEMA 4X",
          partNumber: box.partNumber || "Typed: choose", panelType: "", drawing: layoutOf(g.closet.key),
          notes: [surgeNote, "120 VAC by the electrician"].join(". "),
        });
      }
      continue;
    }
    const existing = g.closet.setting.wall === "existing";
    for (const item of g.wall.filter((x) => ENCLOSURE_KINDS.has(x.kind))) {
      const type = item.panelTag ? typeOf(item.panelTag) : null;
      // His changes on the wall layout (gear-overrides.ts) read the same here: a box by others. A box he added
      // prints like any other: "Added by hand" told the customer how the drawing was made (2026-11-09).
      // A panel marked Existing on the plan says so, as its Bill of Materials rows do (bughunt 15).
      const panel = item.panelTag ? g.closet.headEnds.find((device) => device.name === item.panelTag) : undefined;
      const kept = panel ? isExisting(panel) : false;
      const notes = [item.panelTag === null ? "No ACP on the plan yet" : "", kept ? "Existing panel, field verify" : "", item.byOthers ? "By others" : "", existing ? "Existing closet, field verify" : ""].filter(Boolean).join(". ");
      rows.push({
        floor: floorLabel(g.closet.floor), location: g.closet.name, name: item.tag, description: describeEnclosure(item), partNumber: item.partNumber || keptModel(panel, kept),
        panelType: type?.letter ?? "", drawing: type?.sheet ?? "", notes,
      });
    }
  }
  return rows;
}

/** The Enclosure grid's column keys (tables/enclosure.ts), in print order. */
const ENCLOSURE_KEYS = ["floor", "location", "name", "description", "partNumber", "panelType", "drawing", "notes"] as const;

/** Laid out in 11x17 inches and points (placed at `PAGE_DRAWING_SCALE`): Schneider's G01 rows of 11.25 pt, a two-line header of 22.5 pt, 8.26 pt words. */
const ROW = 11.25 / 72;
const HEAD = 22.5 / 72;
const PAD = 0.1;

const BODY_PT = ENCLOSURE_SCHEDULE_PT;

/** How far down its Sheet the schedule reaches with this many rows, title and all, in 11x17 inches. */
export function enclosureScheduleHeightIn11(rows: number): number {
  return SCHEDULE_TABLE_TOP_IN11 + HEAD + ROW * rows;
}

/** The schedule as a drawing at the top left of a `w` x `h` Sheet, as SEC-G01. */
export function enclosureScheduleDrawing(rows: readonly EnclosureRow[], w: number, h: number): Drawing {
  const ink = new Ink();
  const cells = (r: EnclosureRow) => [r.floor, r.location, r.name, r.description, r.partNumber, r.panelType, r.drawing, r.notes];
  const widths = ENCLOSURE_HEAD.map((head, i) => Math.max(...head.map((s) => widthOf(s, BODY_PT, true)), ...rows.map((r) => widthOf(cells(r)[i]!, BODY_PT)), 0.4) + PAD);
  // The one left edge every schedule page shares (UI audit 4), in this drawing's 11x17 inches.
  const x0 = SCHEDULE_LEFT_IN11;
  ink.text(x0, SCHEDULE_TITLE_BASELINE_IN11, "Enclosure Schedule", SCHEDULE_TITLE_PT11, { bold: true });
  let y = SCHEDULE_TABLE_TOP_IN11;
  const total = widths.reduce((s, v) => s + v, 0);
  const xs = widths.reduce<number[]>((acc, v) => [...acc, acc.at(-1)! + v], [x0]);
  ENCLOSURE_HEAD.forEach((head, i) => head.forEach((s, k) => ink.text(xs[i]! + widths[i]! / 2, y + HEAD / 2 + (k - (head.length - 1) / 2) * 0.12 + 0.04, s, BODY_PT, { anchor: "middle", bold: true })));
  ink.rect(x0, y, total, HEAD, GRID.inner);
  const top = y;
  y += HEAD;
  rows.forEach((r, n) => {
    const c = cells(r);
    const first = n === 0 || rows[n - 1]!.location !== r.location;
    const span = first ? rows.slice(n).findIndex((o) => o.location !== r.location) : 0;
    const count = span < 0 ? rows.length - n : span;
    c.forEach((s, i) => {
      if (i === 1) return;
      const left = i === 3;
      ink.text(left ? xs[i]! + 0.05 : xs[i]! + widths[i]! / 2, y + ROW * 0.72, s, BODY_PT, { anchor: left ? "start" : "middle" });
      ink.line(xs[i]!, y + ROW, xs[i + 1]!, y + ROW, GRID.inner);
    });
    if (first) {
      ink.text(xs[1]! + widths[1]! / 2, y + (ROW * count) / 2 + 0.04, r.location, BODY_PT, { anchor: "middle" });
      ink.line(xs[1]!, y + ROW * count, xs[2]!, y + ROW * count, GRID.inner);
    }
    y += ROW;
  });
  for (const x of xs.slice(1, -1)) ink.line(x, top, x, y, GRID.inner);
  ink.rect(x0, top, total, y - top, GRID.outer);
  if (rows.length === 0) ink.text(x0, y + 0.25, "No enclosures yet. Place an ACP on a floor plan.", BODY_PT);
  // The title and table, one double-click target that opens the Enclosure table (the one double-click rule).
  const titleTop = SCHEDULE_TITLE_BASELINE_IN11 - 0.2;
  const hits = [{ x: x0, y: titleTop, w: total, h: y - titleTop, ref: "table:enclosure", label: "Enclosure Schedule" }];
  // Over it, a hit per row with its cells: a double-click on a cell says where its words come from (schedule-inline.ts).
  const heads = ENCLOSURE_HEAD.map((head) => head.join(" "));
  const lefts = xs.slice(0, -1);
  const rowHits = rows.map((r, n): CellHit => ({
    x: x0, y: top + HEAD + ROW * n, w: total, h: ROW, ref: "cells:enclosure", label: r.name || r.location,
    cells: { kind: "enclosure", key: "", row: n, devices: [], keys: ENCLOSURE_KEYS, heads, texts: cells(r), lefts, widths, typePt: BODY_PT, spot: true },
  }));
  hits.push(...rowHits);
  return { width: w, height: h, prims: ink.prims, face: FACE, hits };
}
