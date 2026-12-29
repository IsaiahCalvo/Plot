import type { PlotDocument } from "../model.ts";
import type { Sheet } from "../sheet.ts";
import { MAX_WEIGHT_IN, MIN_WEIGHT_IN, type Shape, type StrokeStyle } from "../shapes.ts";
import type { Group } from "../select.ts";
import { LAYER_SHAPES } from "../layers.ts";
import { boldWidthIn, SHAPE_TEXT_LINE_IN, SHAPE_TEXT_PAD_X_IN, SHAPE_TEXT_PAD_Y_IN, SHAPE_TEXT_PT } from "../print-text.ts";
import { plainPage, type GeneratedMark } from "./generated.ts";
import { PageStateError } from "./page-state.ts";
import { nextFreeSheetId } from "../sheet-actions.ts";
import { BOARD_SHARE, boardRideOf } from "../panel-sheets.ts";
import { hasMarks, outlinePoints, pageMarks, type PageMark } from "./page-marks.ts";

/**
 * Detach (slice 13, page-states.md): one way from a page Plot draws to a
 * plain Sheet whose drawing is Shapes he can move. Every page with a mark
 * form detaches (page-marks.ts): risers, wall layouts and the Enclosure
 * Schedule, panel and board pages, detail pages and the schedule pages. Lines
 * stay lines, boxes rectangles, curves curves, words Text boxes in the page's
 * own face and size; the Shapes of one item (a riser group, a box with its
 * words, a table row) come grouped. A locked page detaches what it was locked
 * to. The plain Sheet remembers what it came from, so the recipe does not draw
 * that page again beside it.
 */

export type DetachAction =
  | { readonly type: "detachPage"; readonly sheetId: string }
  /**
   * Duplicate a page Plot draws: a plain copy of it, in Shapes, right after it, while the page itself
   * stays live. Visio's page tab "Duplicate" ("Copy pages and shapes in a Visio drawing").
   */
  | { readonly type: "duplicatePage"; readonly sheetId: string };

export function isDetachAction(action: { readonly type: string }): action is DetachAction {
  return action.type === "detachPage" || action.type === "duplicatePage";
}

/** Pages Detach can turn into Shapes: every page Plot draws with a mark form. The cover, Legend and Drawing List carry no recipe. */
export function canDetach(sheet: Sheet): boolean {
  return Boolean(sheet.generated) && hasMarks(sheet);
}

function stroke(widthPt: number, color: string, dash?: readonly number[]): StrokeStyle {
  return { weightIn: Math.min(MAX_WEIGHT_IN, Math.max(MIN_WEIGHT_IN, widthPt / 72)), dash: dash ? [...dash] : [], color };
}

function ellipsePoints(cx: number, cy: number, rx: number, ry: number) {
  return Array.from({ length: 16 }, (_, index) => {
    const t = (index / 16) * Math.PI * 2;
    return { xIn: cx + rx * Math.cos(t), yIn: cy + ry * Math.sin(t) };
  });
}

/** One mark as one Shape, in the same Viewport inches. A filled mark keeps its fill; a fill with no line shows none. */
export function shapeOfMark(mark: PageMark, id: string): Shape {
  const base = { id, layerId: LAYER_SHAPES };
  if (mark.k === "text") {
    // One line, set from the box's left padding at the page's own size (print-shapes.ts paintLiftedText).
    const width = boldWidthIn(mark.text, mark.sizePt) * (mark.stretch ?? 1);
    const sizeIn = mark.sizePt / 72;
    const lineIn = (SHAPE_TEXT_LINE_IN * mark.sizePt) / SHAPE_TEXT_PT;
    const top = mark.y - ((lineIn - sizeIn) / 2 + sizeIn * 0.8) - SHAPE_TEXT_PAD_Y_IN;
    // The page's own typeface and lean go with the words (a detail page's Calibri, an italic note).
    // Arial too: its embedded face prints the page's own curly quotes and minus signs.
    const family = mark.family ? { family: mark.family } : {};
    const lean = { ...(mark.italic ? { italic: true as const } : {}), ...(mark.halo ? { halo: true as const } : {}), ...(mark.stretch ? { stretch: Math.round(mark.stretch * 1000) / 1000 } : {}) };
    const geom = { kind: "text" as const, origin: { xIn: mark.x - SHAPE_TEXT_PAD_X_IN, yIn: top }, widthIn: width + SHAPE_TEXT_PAD_X_IN * 2 + 0.01, heightIn: lineIn + SHAPE_TEXT_PAD_Y_IN * 2, text: mark.text, sizePt: mark.sizePt, background: "none" as const, face: mark.face, ...(mark.rot ? { rotDeg: mark.rot } : {}), ...family, ...lean };
    return { ...base, stroke: stroke(0.5, mark.color), geom };
  }
  if (mark.k === "image") {
    const { mimeType, bytesBase64, widthPx, heightPx } = mark;
    return { ...base, stroke: stroke(0, mark.color), geom: { kind: "image", a: { xIn: mark.x, yIn: mark.y }, b: { xIn: mark.x + mark.w, yIn: mark.y + mark.h }, mimeType, bytesBase64, widthPx, heightPx } };
  }
  // A fill with no line keeps none: the thinnest outline Plot has made a board's tiny letters fat.
  const line = mark.wPt > 0 ? stroke(mark.wPt, mark.color, mark.dash) : { ...stroke(0, mark.fill ?? mark.color), ...(mark.fill ? { opacity: 0 } : {}) };
  const fill = mark.fill ? { fill: { kind: "solid" as const, color: mark.fill } } : {};
  switch (mark.k) {
    case "line":
      return { ...base, stroke: line, geom: { kind: "line", a: { xIn: mark.x1, yIn: mark.y1 }, b: { xIn: mark.x2, yIn: mark.y2 }, mid: null } };
    case "rect":
      return { ...base, stroke: line, ...fill, geom: { kind: "rectangle", a: { xIn: mark.x, yIn: mark.y }, b: { xIn: mark.x + mark.w, yIn: mark.y + mark.h } } };
    case "poly":
      return { ...base, stroke: line, ...(mark.closed && mark.pts.length >= 3 ? fill : {}), geom: { kind: "polyline", points: mark.pts, closed: mark.closed } };
    case "curve":
      // A filled curve (an arrowhead, a solid symbol) becomes a closed outline so it keeps its fill.
      if (mark.fill && mark.closed) return { ...base, stroke: line, ...fill, geom: { kind: "polyline", points: outlinePoints(mark.cubics), closed: true } };
      return { ...base, stroke: line, geom: { kind: "curve", cubics: mark.cubics } };
    case "ellipse":
      if (Math.abs(mark.rx - mark.ry) < 1e-6) return { ...base, stroke: line, ...fill, geom: { kind: "circle", cx: mark.cx, cy: mark.cy, r: mark.rx, construction: "radius" } };
      return { ...base, stroke: line, ...fill, geom: { kind: "polyline", points: ellipsePoints(mark.cx, mark.cy, mark.rx, mark.ry), closed: true } };
  }
}

export type Detached = { readonly sheet: Sheet; readonly groups: readonly Group[] };

/** The page as a plain Sheet with its drawing as Shapes, his own Shapes on top, and one Group per item of two or more Shapes. */
export function detachPage(document: PlotDocument, sheet: Sheet, newId: () => string = () => crypto.randomUUID()): Detached {
  if (!sheet.generated) throw new PageStateError(`${sheet.id} is already your own Page.`);
  if (!canDetach(sheet)) throw new PageStateError("This page has no Annotation form yet. Lock it to keep it as it is.");
  const marks = pageMarks(document, sheet);
  const drawn = marks.map((mark) => shapeOfMark(mark, newId()));
  const items = new Map<string, string[]>();
  marks.forEach((mark, index) => items.set(mark.item, [...(items.get(mark.item) ?? []), drawn[index]!.id]));
  const groups: Group[] = [...items.values()].filter((ids) => ids.length > 1).map((ids) => ({ id: newId(), sheetId: sheet.id, members: ids.map((id) => ({ kind: "shape" as const, id })) }));
  // The short schedules that rode the page go with it, so Plot does not print them again elsewhere (issue 843).
  const board = sheet.generated.recipe === "enclosureSchedule" && boardRideOf(document) ? [BOARD_SHARE] : [];
  const rode = [...(sheet.alsoSchedules ?? []), ...board];
  const riders = rode.length ? { riders: rode } : {};
  const from: GeneratedMark = { recipe: sheet.generated.recipe, key: sheet.generated.key, title: sheet.generated.title, ...riders };
  const plain = plainPage(sheet);
  return { sheet: { ...plain, shapes: [...drawn, ...sheet.shapes.map(({ anchor: _anchor, ...shape }) => shape)], detachedFrom: from }, groups };
}

/**
 * The copy: the page's drawing as grouped Shapes on a new plain Sheet after it in its Section, with
 * his own Shapes on it copied too. The page stays where it is and stays live: the copy carries no
 * mark of where it came from, so the recipe goes on drawing the page (reconcile.ts reads that mark).
 */
export function applyDuplicatePage(document: PlotDocument, sheetId: string, newSheetId: (letter: string) => string, newId: () => string = () => crypto.randomUUID()): PlotDocument {
  const section = document.sections.find((one) => one.sheets.some((sheet) => sheet.id === sheetId));
  const sheet = section?.sheets.find((one) => one.id === sheetId);
  if (!section || !sheet) throw new PageStateError(`There is no Page ${sheetId}.`);
  if (!sheet.generated) throw new PageStateError(`${sheet.id} is your own Page: duplicate it from its tab's Duplicate….`);
  if (!canDetach(sheet)) throw new PageStateError("Plot can't copy this page yet. Lock it to keep it as it is.");
  const id = newSheetId(section.letter);
  const { sheet: drawn, groups } = detachPage(document, sheet, newId);
  // His Shapes kept their ids in Detach (the page stays one page); on a second page they need new ones.
  const own = new Map<string, string>();
  const shapes = drawn.shapes.map((shape) => {
    if (!sheet.shapes.some((one) => one.id === shape.id)) return shape;
    const fresh = newId();
    own.set(shape.id, fresh);
    return { ...shape, id: fresh };
  });
  const handGroups = document.groups
    .filter((group) => group.sheetId === sheet.id && group.members.every((member) => member.kind === "shape" && own.has(member.id)))
    .map((group) => ({ ...group, id: newId(), members: group.members.map((member) => ({ ...member, id: own.get(member.id)! })) }));
  const { detachedFrom: _from, ...plain } = drawn;
  const title = `${sheet.titleBlock.drawingTitle || sheet.name} (copy)`;
  const copy: typeof sheet = { ...plain, id, shapes, name: title, titleBlock: { ...plain.titleBlock, drawingTitle: title } };
  const at = section.sheets.indexOf(sheet) + 1;
  const sections = document.sections.map((one) => (one === section ? { ...one, sheets: [...one.sheets.slice(0, at), copy, ...one.sheets.slice(at)] } : one));
  return { ...document, sections, groups: [...document.groups, ...[...groups, ...handGroups].map((group) => ({ ...group, sheetId: id }))] };
}

/** The step: the page in its place, now plain, its items grouped; the copy it was locked to goes once nothing else uses it. */
export function applyDetach(document: PlotDocument, action: DetachAction): PlotDocument {
  if (action.type === "duplicatePage") return applyDuplicatePage(document, action.sheetId, (letter) => nextFreeSheetId(document.sections, letter));
  const sheet = document.sections.flatMap((section) => section.sheets).find((one) => one.id === action.sheetId);
  if (!sheet) throw new PageStateError(`There is no Page ${action.sheetId}.`);
  const { sheet: plain, groups } = detachPage(document, sheet);
  const sections = document.sections.map((section) => (section.sheets.includes(sheet) ? { ...section, sheets: section.sheets.map((one) => (one === sheet ? plain : one)) } : section));
  return { ...document, sections, groups: [...document.groups.filter((group) => group.sheetId !== sheet.id), ...groups] };
}
