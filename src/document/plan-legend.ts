import { canvasPt } from "./paper-tokens.ts";
import { sheetSymbolRows, type FrontHost } from "./front-data.ts";
import { legendLines } from "./front-layout-legend.ts";
import { text, widthOf, type FrontItem } from "./front-layout-kit.ts";
import { isLayerHidden, LAYER_PLAN_LEGEND } from "./layers.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";

/**
 * A legend on the plan itself, for a set that goes out as one sheet or a
 * survey map: this Sheet's own symbols, each with its count here, as EDC's
 * Visio plans and paging surveys carry one (Davion, Watchung). The key's home
 * is still the Legend page, as on Schneider's sets, so this one is off until
 * he turns on its box in the Sheet card's Show row (the Plan legend Layer).
 * It sits in the lower left corner: the north arrow and key plan hold the
 * lower right, the notes the upper right. Main view inches, drawn by the
 * Legend page's own items so the desk and the Issue match.
 */

const EDGE_IN = 0.3;
const PAD = 0.14;
const ROW = 0.46;
const SYMBOL = 0.4;
/** The Legend page's body size (Schneider's 8.04 pt on 11x17). */
const BODY_PT = canvasPt(8.04);
const NAME_MAX_IN = 5.5;

export type PlanLegend = {
  /** The white box behind the rows, main view inches. */
  readonly box: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  readonly items: readonly FrontItem[];
};

export function planLegendOn(sheet: Pick<Sheet, "kind" | "layerStates">): boolean {
  return sheet.kind === "plan" && !isLayerHidden(sheet.layerStates, LAYER_PLAN_LEGEND);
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
  const x = EDGE_IN;
  const y = Math.max(EDGE_IN, view.h - EDGE_IN - h);
  const base = (BODY_PT / 72) * 0.35;
  const items: FrontItem[] = [
    { kind: "box", x, y, w, h },
    text(x + PAD, y + 0.34, "LEGEND", BODY_PT, true),
    text(x + w - PAD, y + 0.34, "Qty", BODY_PT, true, "end"),
    { kind: "rule", x1: x, y1: y + headH - 0.04, x2: x + w, y2: y + headH - 0.04, weight: 0.01 },
  ];
  rows.forEach((row, index) => {
    const mid = y + headH + index * ROW + ROW / 2;
    items.push({ kind: "figure", figure: row.figure, style: row.style ?? legend.style, cx: x + PAD + SYMBOL / 2, cy: mid, size: SYMBOL, ...(row.look ? { look: row.look } : {}) });
    items.push(text(x + nameX, mid + base, names[index]!, BODY_PT));
    items.push(text(x + w - PAD, mid + base, String(row.placed), BODY_PT, false, "end"));
  });
  return { box: { x, y, w, h }, items };
}
