import { canvasPt } from "../paper-tokens.ts";
import type { PdfFont, PdfPageBuilder } from "../pdf-write.ts";
import { viewportBoxInches, type Sheet } from "../sheet.ts";
import { textWidth, type RiserItem } from "./riser-items.ts";
import type { RiserHost } from "./riser-model.ts";
import { isRiserSheet, riserItemsForSheet } from "./riser-sheets.ts";

/**
 * A riser Sheet in the issued PDF: the items the desk paints, in the same
 * inches and the same pen widths, so screen and paper agree line for line.
 */

const INK = "#111111";
/** Schneider sets "th" at 3.24 pt against 5.04 pt, raised about a third of the size. */
export const SUP_SCALE = 3.24 / 5.04;
export const SUP_RISE = 0.33;
/**
 * No riser text prints under 4.5 pt on 11x17 (look pass six: the raised "st" and "nd" measured 4.2 pt on Cape May
 * PD C01 and 3.88 pt on CPC C02). The raised letters keep Schneider's share of the line where that is big
 * enough, and never draw bigger than the line itself.
 */
export const SUP_MIN_PT = canvasPt(4.6);
const supSize = (sizePt: number): number => Math.min(sizePt, Math.max(sizePt * SUP_SCALE, SUP_MIN_PT));

type Run = { readonly text: string; readonly sizePt: number; readonly rise: number };

/** A text item as runs: the plain text, or its parts with the raised ordinal. */
export function textRuns(item: Extract<RiserItem, { kind: "text" }>): Run[] {
  if (!item.sup) return [{ text: item.text, sizePt: item.sizePt, rise: 0 }];
  const [from, to] = item.sup;
  return [
    { text: item.text.slice(0, from), sizePt: item.sizePt, rise: 0 },
    { text: item.text.slice(from, to), sizePt: supSize(item.sizePt), rise: item.sizePt * SUP_RISE },
    { text: item.text.slice(to), sizePt: item.sizePt, rise: 0 },
  ].filter((run) => run.text.length > 0);
}

export function runsWidth(runs: readonly Run[], bold: boolean): number {
  return runs.reduce((sum, run) => sum + textWidth(run.text, run.sizePt, bold), 0);
}

export function drawRiserSheet(page: PdfPageBuilder, document: RiserHost, sheet: Sheet): void {
  if (!isRiserSheet(sheet)) return;
  const view = viewportBoxInches(sheet);
  const x = (value: number): number => view.x + value;
  const y = (value: number): number => view.y + value;
  // The Viewport's frame crops the riser, as it does on the desk: a closet or label he dragged past it
  // must not print over the title block. (print.ts crops every page; this keeps a riser drawn alone cropped too.)
  page.save().rectIn(view.x, view.y, view.w, view.h, "W n");
  const items = riserItemsForSheet(document, sheet);
  const flag = (item: RiserItem): boolean => item.kind === "text" && item.trace?.kind === "backbone" && !item.trace.under;
  // Draw flags last so a route painted later cannot cut through their backing.
  for (const item of [...items.filter((item) => !flag(item)), ...items.filter(flag)]) {
    if (item.kind === "line") {
      page.save();
      if (item.dash) page.dashIn(item.dash);
      page.strokeRgb(INK).lineWidthIn(item.widthPt / 72).lineIn(x(item.x1), y(item.y1), x(item.x2), y(item.y2));
      page.restore();
    } else if (item.kind === "path") {
      page.save();
      if (item.dash) page.dashIn(item.dash);
      page.strokeRgb(INK).lineWidthIn(item.widthPt / 72).pathIn(
        { xIn: x(item.x), yIn: y(item.y) },
        item.segments.map((seg) => (seg.kind === "L"
          ? { kind: "L" as const, to: { xIn: x(seg.x), yIn: y(seg.y) } }
          : { kind: "C" as const, c1: { xIn: x(seg.x1), yIn: y(seg.y1) }, c2: { xIn: x(seg.x2), yIn: y(seg.y2) }, to: { xIn: x(seg.x), yIn: y(seg.y) } })),
        "S",
      );
      page.restore();
    } else if (item.kind === "box") {
      page.save();
      if (item.dash) page.dashIn(item.dash);
      page.fillRgb("#ffffff").strokeRgb(INK).lineWidthIn(item.widthPt / 72).rectIn(x(item.x), y(item.y), item.w, item.h, "b");
      page.restore();
    } else if (item.kind === "tick") {
      const k = 0.5523;
      const { cx, cy, rx, ry } = item;
      if (item.dot) page.fillRgb(INK);
      page.strokeRgb(INK).lineWidthIn(item.widthPt / 72).pathIn({ xIn: x(cx + rx), yIn: y(cy) }, [
        { kind: "C", c1: { xIn: x(cx + rx), yIn: y(cy - ry * k) }, c2: { xIn: x(cx + rx * k), yIn: y(cy - ry) }, to: { xIn: x(cx), yIn: y(cy - ry) } },
        { kind: "C", c1: { xIn: x(cx - rx * k), yIn: y(cy - ry) }, c2: { xIn: x(cx - rx), yIn: y(cy - ry * k) }, to: { xIn: x(cx - rx), yIn: y(cy) } },
        { kind: "C", c1: { xIn: x(cx - rx), yIn: y(cy + ry * k) }, c2: { xIn: x(cx - rx * k), yIn: y(cy + ry) }, to: { xIn: x(cx), yIn: y(cy + ry) } },
        { kind: "C", c1: { xIn: x(cx + rx * k), yIn: y(cy + ry) }, c2: { xIn: x(cx + rx), yIn: y(cy + ry * k) }, to: { xIn: x(cx + rx), yIn: y(cy) } },
      ], item.dot ? "b" : "s");
    } else {
      const runs = textRuns(item);
      const width = runsWidth(runs, item.bold);
      let left = item.anchor === "middle" ? item.x - width / 2 : item.anchor === "end" ? item.x - width : item.x;
      if (flag(item) && width > 0) {
        const pad = item.sizePt / 360;
        page.fillRgb("#ffffff").rectIn(x(left - pad), y(item.y - item.sizePt / 90 - pad), width + 2 * pad, item.sizePt / 72 + 2 * pad, "f");
      }
      const font: PdfFont = item.bold ? "F2" : item.italic ? "F5" : "F1";
      for (const run of runs) {
        page.textIn({ xIn: x(left), yIn: y(item.y) - run.rise / 72, text: run.text, sizePt: run.sizePt, font, color: INK });
        left += textWidth(run.text, run.sizePt, item.bold);
      }
    }
  }
  page.restore();
}
