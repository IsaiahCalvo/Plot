import { canvasPt } from "./paper-tokens.ts";
import { sheetSymbolRows, type FrontHost } from "./front-data.ts";
import { legendLines } from "./front-layout-legend.ts";
import { text, widthOf, type FrontItem } from "./front-layout-kit.ts";
import { isLayerHidden, LAYER_PLAN_LEGEND, isDeviceHidden } from "./layers.ts";
import { planBoxObstacles, type BoxIn } from "./plan-box-place.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";

/**
 * A legend on the plan itself, for a set that goes out as one sheet or a
 * survey map: this Sheet's own symbols, each with its count here, as EDC's
 * Visio plans and paging surveys carry one (Davion, Watchung). The key's home
 * is still the Legend page, as on Schneider's sets, so this one is off until
 * he turns on its box in the Sheet card's Show row (the Plan legend Layer).
 * It sits in the lower left corner (the north arrow and key plan hold the
 * lower right), or the nearest spot along the edges that covers no Device,
 * no Notes frame as printed, and no enlarged view. Main view inches, drawn by
 * the Legend page's own items so the desk and the Issue match.
 */

const EDGE_IN = 0.3;
const PAD = 0.14;
const ROW = 0.46;
const SYMBOL = 0.4;
/** The Legend page's body size (Schneider's 8.04 pt on 11x17). */
const BODY_PT = canvasPt(8.04);
const NAME_MAX_IN = 5.5;
/** How far the box slides at a time to get off a Device, and the air it keeps from one. */
const STEP_IN = 0.5;
const KEEP_IN = 0.1;

export type PlanLegend = {
  /** The white box behind the rows, main view inches. */
  readonly box: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  readonly items: readonly FrontItem[];
};

export function planLegendOn(sheet: Pick<Sheet, "kind" | "layerStates">): boolean {
  return sheet.kind === "plan" && !isLayerHidden(sheet.layerStates, LAYER_PLAN_LEGEND);
}

/**
 * Where the box goes: the lower left corner, unless a Device, the Notes frame as
 * printed, or an enlarged view sits under it there (Watchung B01 covered SPK-1-240;
 * #588 covered a lower-left Notes list). Slides along the bottom edge short of
 * the north arrow's corner, then up the left edge, along the top, and down the
 * right edge to the first spot clear of obstacles and Devices.
 */
function freeSpot(host: FrontHost, sheet: Sheet, view: { x: number; y: number; w: number; h: number }, w: number, h: number): { x: number; y: number } {
  const bottom = Math.max(EDGE_IN, view.h - EDGE_IN - h);
  const right = Math.max(EDGE_IN, view.w * 0.78 - w);
  const farRight = Math.max(EDGE_IN, view.w - EDGE_IN - w);
  const spots: { x: number; y: number }[] = [];
  for (let x = EDGE_IN; x <= right + 1e-9; x += STEP_IN) spots.push({ x, y: bottom });
  for (let y = bottom - STEP_IN; y >= EDGE_IN - 1e-9; y -= STEP_IN) spots.push({ x: EDGE_IN, y });
  for (let x = EDGE_IN + STEP_IN; x <= right + 1e-9; x += STEP_IN) spots.push({ x, y: EDGE_IN });
  for (let y = EDGE_IN; y <= bottom + 1e-9; y += STEP_IN) spots.push({ x: farRight, y });
  const boxes = host.devices.flatMap((device) => {
    const p = device.placement;
    return p.kind === "placed" && p.sheetId === sheet.id && !isDeviceHidden(sheet.layerStates, device) ? [{ x: p.xIn - p.widthIn / 2 - KEEP_IN, y: p.yIn - p.heightIn / 2 - KEEP_IN, w: p.widthIn + 2 * KEEP_IN, h: p.heightIn + 2 * KEEP_IN }] : [];
  });
  const keepOff = planBoxObstacles(host, sheet, view);
  const overlaps = (spot: { x: number; y: number }, b: BoxIn): boolean =>
    b.x < spot.x + w && b.x + b.w > spot.x && b.y < spot.y + h && b.y + b.h > spot.y;
  let bestClear: { x: number; y: number } | null = null;
  let fewestClear = Infinity;
  let bestAny = spots[0]!;
  let fewestAny = Infinity;
  for (const spot of spots) {
    const hits = boxes.filter((box) => overlaps(spot, box)).length;
    if (hits < fewestAny) { fewestAny = hits; bestAny = spot; }
    if (keepOff.some((box) => overlaps(spot, box))) continue;
    if (hits === 0) return spot;
    if (hits < fewestClear) { fewestClear = hits; bestClear = spot; }
  }
  return bestClear ?? bestAny;
}

export function planLegend(host: FrontHost, sheet: Sheet): PlanLegend | null {
  if (!planLegendOn(sheet)) return null;
  const legend = sheetSymbolRows(host, sheet.id);
  const rows = legendLines(legend.rows);
  if (rows.length === 0) return null;
  const view = viewportBoxInches(sheet);
  const clip = (name: string): string => {
    if (widthOf(name, BODY_PT, false) <= NAME_MAX_IN) return name;
    let out = name;
    while (out.length > 4 && widthOf(`${out}...`, BODY_PT, false) > NAME_MAX_IN) out = out.slice(0, -1);
    return `${out.trimEnd()}...`;
  };
  const names = rows.map((row) => clip(row.name));
  const nameW = Math.max(widthOf("LEGEND", BODY_PT, true), ...names.map((name) => widthOf(name, BODY_PT, false)));
  const qtyW = Math.max(widthOf("Qty", BODY_PT, true), ...rows.map((row) => widthOf(String(row.placed), BODY_PT, false)));
  const nameX = PAD + SYMBOL + 0.2;
  const w = nameX + nameW + 0.3 + qtyW + PAD;
  const headH = 0.52;
  const h = headH + rows.length * ROW + PAD / 2;
  const { x, y } = freeSpot(host, sheet, view, w, h);
  const base = (BODY_PT / 72) * 0.35;
  const items: FrontItem[] = [
    { kind: "box", x, y, w, h },
    text(x + PAD, y + 0.34, "LEGEND", BODY_PT, true),
    text(x + w - PAD, y + 0.34, "Qty", BODY_PT, true, "end"),
    { kind: "rule", x1: x, y1: y + headH - 0.04, x2: x + w, y2: y + headH - 0.04, weight: 0.01 },
  ];
  rows.forEach((row, index) => {
    const mid = y + headH + index * ROW + ROW / 2;
    items.push({ kind: "figure", figure: row.figure, ...(row.customArt ? { customArt: row.customArt } : {}), style: row.style ?? legend.style, cx: x + PAD + SYMBOL / 2, cy: mid, size: SYMBOL, ...(row.look ? { look: row.look } : {}) });
    items.push(text(x + nameX, mid + base, names[index]!, BODY_PT));
    items.push(text(x + w - PAD, mid + base, String(row.placed), BODY_PT, false, "end"));
  });
  return { box: { x, y, w, h }, items };
}
