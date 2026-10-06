import type { PlotDocument } from "../model.ts";
import type { Sheet } from "../sheet.ts";
import type { Shape, StrokeStyle } from "../shapes.ts";
import { LAYER_SHAPES } from "../layers.ts";
import { boldWidthIn, SHAPE_TEXT_LINE_IN, SHAPE_TEXT_PAD_X_IN, SHAPE_TEXT_PAD_Y_IN, SHAPE_TEXT_PT } from "../print-text.ts";
import type { RiserItem } from "../riser/riser-items.ts";
import { isRiserSheet, riserItemsForSheet } from "../riser/riser-sheets.ts";
import { plainPage, type GeneratedMark } from "./generated.ts";
import { PageStateError } from "./page-state.ts";

/**
 * Detach (slice 13, page-states.md): one way from a page Plot draws to a
 * plain Sheet whose drawing is Shapes he can move. A riser's items map one to
 * one: lines and runs, boxes, ticks as small closed outlines, and words as
 * Text boxes at their own size. A locked page detaches what it was locked to.
 * The plain Sheet remembers what it came from, so the recipe does not draw that
 * page again beside it.
 */

export type DetachAction = { readonly type: "detachPage"; readonly sheetId: string };

export function isDetachAction(action: { readonly type: string }): action is DetachAction {
  return action.type === "detachPage";
}

/** Pages Detach can turn into Shapes today: risers. Wall, panel and detail pages draw to SVG with no Shape form yet. */
export function canDetach(sheet: Sheet): boolean {
  return Boolean(sheet.generated) && isRiserSheet(sheet);
}

const INK = "#111111";

function stroke(widthPt: number, dash?: readonly number[]): StrokeStyle {
  return { weightIn: widthPt / 72, dash: dash ? [...dash] : [], color: INK };
}

function ellipse(cx: number, cy: number, rx: number, ry: number) {
  return Array.from({ length: 16 }, (_, index) => {
    const t = (index / 16) * Math.PI * 2;
    return { xIn: cx + rx * Math.cos(t), yIn: cy + ry * Math.sin(t) };
  });
}

/** One riser item as one Shape, in the same Viewport inches. */
export function shapeOfRiserItem(item: RiserItem, id: string): Shape {
  const base = { id, layerId: LAYER_SHAPES };
  switch (item.kind) {
    case "line":
      return { ...base, stroke: stroke(item.widthPt), geom: { kind: "line", a: { xIn: item.x1, yIn: item.y1 }, b: { xIn: item.x2, yIn: item.y2 }, mid: null } };
    case "path": {
      let at = { xIn: item.x, yIn: item.y };
      const cubics = item.segments.map((seg) => {
        const to = { xIn: seg.x, yIn: seg.y };
        const c1 = seg.kind === "C" ? { xIn: seg.x1, yIn: seg.y1 } : at;
        const c2 = seg.kind === "C" ? { xIn: seg.x2, yIn: seg.y2 } : to;
        const cubic = { p0: at, c1, c2, p1: to };
        at = to;
        return cubic;
      });
      return { ...base, stroke: stroke(item.widthPt), geom: { kind: "curve", cubics } };
    }
    case "box":
      return { ...base, stroke: stroke(item.widthPt, item.dash), geom: { kind: "rectangle", a: { xIn: item.x, yIn: item.y }, b: { xIn: item.x + item.w, yIn: item.y + item.h } } };
    case "tick":
      return { ...base, stroke: stroke(item.widthPt), geom: { kind: "polyline", points: ellipse(item.cx, item.cy, item.rx, item.ry), closed: true } };
    case "text": {
      // A Text box with its own size prints centered in its box, one line, bold (print-shapes.ts).
      const width = boldWidthIn(item.text, item.sizePt);
      const left = item.anchor === "middle" ? item.x - width / 2 : item.anchor === "end" ? item.x - width : item.x;
      const sizeIn = item.sizePt / 72;
      const lineIn = (SHAPE_TEXT_LINE_IN * item.sizePt) / SHAPE_TEXT_PT;
      const top = item.y - ((lineIn - sizeIn) / 2 + sizeIn * 0.8) - SHAPE_TEXT_PAD_Y_IN;
      const geom = { kind: "text" as const, origin: { xIn: left - SHAPE_TEXT_PAD_X_IN, yIn: top }, widthIn: width + SHAPE_TEXT_PAD_X_IN * 2 + 0.01, heightIn: lineIn + SHAPE_TEXT_PAD_Y_IN * 2, text: item.text, sizePt: item.sizePt, background: "none" as const };
      return { ...base, stroke: stroke(0.5), geom };
    }
  }
}

/** The page as a plain Sheet with its drawing as Shapes, his own Shapes on top. */
export function detachPage(document: PlotDocument, sheet: Sheet, newId: () => string = () => crypto.randomUUID()): Sheet {
  if (!sheet.generated) throw new PageStateError(`${sheet.id} is already your own Sheet.`);
  if (!canDetach(sheet)) throw new PageStateError("Only a riser page turns into Shapes for now. Lock this page to keep it as it is.");
  const items = riserItemsForSheet(document, sheet);
  const drawn = items.map((item) => shapeOfRiserItem(item, newId()));
  const from: GeneratedMark = { recipe: sheet.generated.recipe, key: sheet.generated.key, title: sheet.generated.title };
  const plain = plainPage(sheet);
  return { ...plain, shapes: [...drawn, ...sheet.shapes.map(({ anchor: _anchor, ...shape }) => shape)], detachedFrom: from };
}

/** The step: the page in its place, now plain; the copy it was locked to goes once nothing else uses it. */
export function applyDetach(document: PlotDocument, action: DetachAction): PlotDocument {
  const sheet = document.sections.flatMap((section) => section.sheets).find((one) => one.id === action.sheetId);
  if (!sheet) throw new PageStateError(`There is no Sheet ${action.sheetId}.`);
  const plain = detachPage(document, sheet);
  return { ...document, sections: document.sections.map((section) => (section.sheets.includes(sheet) ? { ...section, sheets: section.sheets.map((one) => (one === sheet ? plain : one)) } : section)) };
}
