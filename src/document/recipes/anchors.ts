import type { PlotDocument } from "../model.ts";
import { viewportBoxInches, type Sheet } from "../sheet.ts";
import { shapeBox, translateShape, type Shape } from "../shapes.ts";
import { detailColumnsOf, isDetailSheet, typicalsOnDetailSheet } from "../detail-sheets.ts";
import { detailColumns } from "../detail-layout.ts";
import { isRiserSheet, riserItemsForSheet } from "../riser/riser-sheets.ts";
import { WALL_FIELD_SECTION } from "../wall-fields/sheets.ts";
import { PANEL_SECTION } from "../panel-sheets.ts";
import { handWorkOf, typedTitle } from "./generated.ts";

/**
 * Anchored notes (BUILD-PLAN slice 7). A Shape or Text box he draws on a page
 * Plot draws takes an anchor to the item under it: a detail Sheet's Typical
 * column, or a closet's box on the riser. When the page reflows (a Typical
 * added before it, a riser grown to two Sheets), the Shape moves with its
 * item, to its new spot or onto the page that now shows it, in the same step.
 * Wall layouts and panel layouts show one closet or one panel a page, so the
 * page itself follows its closet (recipes/reconcile.ts) and needs no anchor.
 */

type Target = { readonly key: string; readonly sheetId: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number };

/** Pages whose items take anchors: risers, and the detail Sheets of L, O, K, M and the rest (not G's walls, not H's panels). */
function anchorable(sheet: Sheet, letter: string): boolean {
  return isRiserSheet(sheet) || (isDetailSheet(sheet) && letter !== WALL_FIELD_SECTION && letter !== PANEL_SECTION);
}

function targetsOn(document: PlotDocument, sheet: Sheet): Target[] {
  if (isRiserSheet(sheet)) {
    const boxes = new Map<string, { x0: number; y0: number; x1: number; y1: number }>();
    for (const item of riserItemsForSheet(document, sheet)) {
      if (item.kind !== "box" || item.trace?.kind !== "closet") continue;
      const was = boxes.get(item.trace.id);
      boxes.set(item.trace.id, was ? { x0: Math.min(was.x0, item.x), y0: Math.min(was.y0, item.y), x1: Math.max(was.x1, item.x + item.w), y1: Math.max(was.y1, item.y + item.h) } : { x0: item.x, y0: item.y, x1: item.x + item.w, y1: item.y + item.h });
    }
    return [...boxes].map(([id, box]) => ({ key: `riser/${id}`, sheetId: sheet.id, x: box.x0, y: box.y0, w: box.x1 - box.x0, h: box.y1 - box.y0 }));
  }
  const typicals = typicalsOnDetailSheet(document, sheet);
  if (typicals.length === 0) return [];
  const box = viewportBoxInches(sheet);
  const { edges } = detailColumns({ typicals, heights: document.mountingHeights, columns: detailColumnsOf(document, sheet), w: box.w, h: box.h });
  return typicals.flatMap((typical, index) => {
    const edge = edges[index];
    return edge ? [{ key: `detail/typical:${typical.id}`, sheetId: sheet.id, x: edge[0], y: 0, w: edge[1] - edge[0], h: box.h }] : [];
  });
}

/** The item a Shape sits on: the column under its middle, else the nearest closet box within 4 in. */
function targetUnder(targets: readonly Target[], shape: Shape): Target | null {
  const box = shapeBox(shape);
  const cx = box.xIn + box.widthIn / 2;
  const cy = box.yIn + box.heightIn / 2;
  let best: Target | null = null;
  let bestGap = 4;
  for (const target of targets) {
    const gx = Math.max(target.x - cx, 0, cx - (target.x + target.w));
    const gy = Math.max(target.y - cy, 0, cy - (target.y + target.h));
    const gap = Math.hypot(gx, gy);
    if (gap < bestGap || (gap === 0 && bestGap === 0 && best && target.w * target.h < best.w * best.h)) {
      best = target;
      bestGap = gap;
    }
  }
  return best;
}

function anchored(shape: Shape, target: Target | null): Shape {
  if (!target) {
    if (!shape.anchor) return shape;
    const { anchor: _gone, ...rest } = shape;
    return rest;
  }
  const box = shapeBox(shape);
  const anchor = { key: target.key, dxIn: box.xIn - target.x, dyIn: box.yIn - target.y };
  const same = shape.anchor && shape.anchor.key === anchor.key && Math.abs(shape.anchor.dxIn - anchor.dxIn) < 1e-6 && Math.abs(shape.anchor.dyIn - anchor.dyIn) < 1e-6;
  return same ? shape : { ...shape, anchor };
}

type Located = { readonly letter: string; readonly sheet: Sheet };

function sheetsOf(document: PlotDocument): Located[] {
  return document.sections.flatMap((section) => section.sheets.map((sheet) => ({ letter: section.letter, sheet })));
}

/**
 * `after` with every anchored Shape moved to where its item now is, and every
 * Shape this step drew or moved on an anchorable page anchored to the item
 * under it. A page Plot kept only for Shapes that have all followed their
 * items goes. The same document when nothing moved.
 */
export function followAnchors(before: PlotDocument, after: PlotDocument): PlotDocument {
  if (before === after) return after;
  // A detail page can show other Typicals with no Sheet changed (they print by place), so look at what pages draw from.
  const same = (key: keyof PlotDocument) => before[key] === after[key];
  if (same("sections") && same("devices") && same("typicals") && same("closets") && same("closetFloorRules") && same("riser") && same("mountingHeights") && same("cableTypes") && same("stencil")) return after;
  const was = new Map(sheetsOf(before).map((item) => [item.sheet.id, item] as const));
  const wasPage = (id: string) => {
    const item = was.get(id);
    return item ? anchorable(item.sheet, item.letter) : false;
  };
  const now = sheetsOf(after);
  const candidates = now.filter((item) => item.sheet.shapes.length > 0 && (anchorable(item.sheet, item.letter) || wasPage(item.sheet.id)));
  if (candidates.length === 0) return after;
  const oldAt = new Map(sheetsOf(before).flatMap((item) => item.sheet.shapes.map((shape) => [shape.id, item] as const)));
  const old = new Map(sheetsOf(before).flatMap((item) => item.sheet.shapes.map((shape) => [shape.id, shape] as const)));
  const prior = new Map<string, Target[]>();
  // A Shape from before anchors existed takes the item it sat on before this step.
  const anchorBefore = (shape: Shape): Shape => {
    const at = oldAt.get(shape.id);
    if (!at || !anchorable(at.sheet, at.letter)) return shape;
    if (!prior.has(at.sheet.id)) prior.set(at.sheet.id, targetsOn(before, at.sheet));
    return anchored(shape, targetUnder(prior.get(at.sheet.id)!, shape));
  };
  const local = new Map<string, Target[]>();
  const on = (item: Located) => {
    if (!anchorable(item.sheet, item.letter)) return [];
    if (!local.has(item.sheet.id)) local.set(item.sheet.id, targetsOn(after, item.sheet));
    return local.get(item.sheet.id)!;
  };
  let all: Map<string, Target> | null = null;
  const find = (key: string): Target | undefined => {
    all ??= new Map(now.flatMap((item) => on(item)).reverse().map((target) => [target.key, target] as const));
    return all.get(key);
  };
  const shapes = new Map<string, Shape[]>();
  const arriving = new Map<string, Shape[]>();
  const emptied = new Set<string>();
  for (const item of candidates) {
    const kept: Shape[] = [];
    for (const original of item.sheet.shapes) {
      if (old.get(original.id) !== original) {
        // Drawn, moved or edited in this step: it takes the item it now sits on.
        kept.push(anchorable(item.sheet, item.letter) ? anchored(original, targetUnder(on(item), original)) : original);
        continue;
      }
      const shape = original.anchor ? original : anchorBefore(original);
      if (!shape.anchor) {
        kept.push(original);
        continue;
      }
      const target = find(shape.anchor.key);
      if (!target) {
        kept.push(original);
        continue;
      }
      const box = shapeBox(shape);
      const dx = target.x + shape.anchor.dxIn - box.xIn;
      const dy = target.y + shape.anchor.dyIn - box.yIn;
      const moved = Math.abs(dx) > 1e-6 || Math.abs(dy) > 1e-6 ? { ...translateShape(shape, dx, dy), anchor: shape.anchor } : shape;
      if (target.sheetId === item.sheet.id) kept.push(moved);
      else {
        arriving.set(target.sheetId, [...(arriving.get(target.sheetId) ?? []), moved]);
        emptied.add(item.sheet.id);
      }
    }
    const same = kept.length === item.sheet.shapes.length && kept.every((shape, index) => shape === item.sheet.shapes[index]);
    if (!same) shapes.set(item.sheet.id, kept);
  }
  if (shapes.size === 0 && arriving.size === 0) return after;
  const sections = after.sections.map((section) => {
    if (!section.sheets.some((sheet) => shapes.has(sheet.id) || arriving.has(sheet.id))) return section;
    const sheets = section.sheets.flatMap((sheet): Sheet[] => {
      if (!shapes.has(sheet.id) && !arriving.has(sheet.id)) return [sheet];
      const next = { ...sheet, shapes: [...(shapes.get(sheet.id) ?? sheet.shapes), ...(arriving.get(sheet.id) ?? [])] };
      // A page kept as plain only for notes that all followed their items has nothing of his left.
      const typed = was.get(sheet.id)?.sheet;
      const leftover = emptied.has(sheet.id) && !anchorable(sheet, section.letter) && wasPage(sheet.id) && handWorkOf(next) === null && !(typed && typedTitle(typed));
      return leftover ? [] : [next];
    });
    return { ...section, sheets };
  });
  return { ...after, sections: sections as PlotDocument["sections"] };
}
