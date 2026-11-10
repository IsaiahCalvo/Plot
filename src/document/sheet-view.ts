import type { Point } from "./geom.ts";
import type { Sheet } from "./sheet.ts";

export const MIN_VIEW_IN = 1.5;

export type SheetView = {
  readonly id: string;
  readonly xIn: number;
  readonly yIn: number;
  readonly widthIn: number;
  readonly heightIn: number;
  readonly zoom: number;
};

export class SheetViewError extends Error {
  readonly name = "SheetViewError";
}

function requireFinite(value: number, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new SheetViewError(`${label} needs a number.`);
  }
  return value;
}

export function clampSheetView(
  paper: { widthIn: number; heightIn: number },
  box: { xIn: number; yIn: number; widthIn: number; heightIn: number; zoom?: number },
): { xIn: number; yIn: number; widthIn: number; heightIn: number; zoom: number } {
  const widthIn = Math.min(Math.max(requireFinite(box.widthIn, "View width"), MIN_VIEW_IN), paper.widthIn);
  const heightIn = Math.min(Math.max(requireFinite(box.heightIn, "View height"), MIN_VIEW_IN), paper.heightIn);
  const xIn = Math.min(Math.max(requireFinite(box.xIn, "View X"), 0), Math.max(0, paper.widthIn - widthIn));
  const yIn = Math.min(Math.max(requireFinite(box.yIn, "View Y"), 0), Math.max(0, paper.heightIn - heightIn));
  const zoom = box.zoom === undefined ? 1 : requireFinite(box.zoom, "View zoom");
  return { xIn, yIn, widthIn, heightIn, zoom: Math.min(8, Math.max(0.1, zoom)) };
}

export function sheetViewFromCorners(paper: { widthIn: number; heightIn: number }, a: Point, b: Point): SheetView {
  const box = clampSheetView(paper, {
    xIn: Math.min(a.xIn, b.xIn),
    yIn: Math.min(a.yIn, b.yIn),
    widthIn: Math.abs(b.xIn - a.xIn),
    heightIn: Math.abs(b.yIn - a.yIn),
  });
  return { id: crypto.randomUUID(), ...box };
}

export function addSheetView(sheet: Sheet, a: Point, b: Point): Sheet {
  const view = sheetViewFromCorners(sheet.template.paper, a, b);
  return { ...sheet, views: [...sheet.views, view] };
}

export function setSheetViewZoom(sheet: Sheet, viewId: string, zoom: number): Sheet {
  const current = sheet.views.find((view) => view.id === viewId);
  if (!current) {
    throw new SheetViewError("That View is not on this Sheet");
  }
  const next = clampSheetView(sheet.template.paper, { ...current, zoom });
  return {
    ...sheet,
    views: sheet.views.map((view) => (view.id === viewId ? { ...view, zoom: next.zoom } : view)),
  };
}

export function underlayOriginInView(input: {
  view: { xIn: number; yIn: number };
  viewportOrigin: { x: number; y: number };
  placement: { xIn: number; yIn: number };
}): { xIn: number; yIn: number } {
  return {
    xIn: input.placement.xIn - (input.view.xIn - input.viewportOrigin.x),
    yIn: input.placement.yIn - (input.view.yIn - input.viewportOrigin.y),
  };
}

/** Move a View, or with `size` resize it: one write for a corner drag, as a placed schedule's (sheet-table.ts). */
export function moveSheetView(sheet: Sheet, viewId: string, xIn: number, yIn: number, size?: { widthIn?: number; heightIn?: number }): Sheet {
  const current = sheet.views.find((view) => view.id === viewId);
  if (!current) {
    throw new SheetViewError("That View is not on this Sheet");
  }
  const next = clampSheetView(sheet.template.paper, { ...current, xIn, yIn, widthIn: size?.widthIn ?? current.widthIn, heightIn: size?.heightIn ?? current.heightIn });
  return {
    ...sheet,
    views: sheet.views.map((view) => (view.id === viewId ? { ...view, ...next } : view)),
  };
}

export function parseSheetViews(value: unknown): SheetView[] {
  if (value == null) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new SheetViewError("The saved Views on one Sheet are damaged.");
  }
  return value.map((item) => {
    if (typeof item !== "object" || item === null) {
      throw new SheetViewError("A saved View is damaged.");
    }
    const raw = item as Record<string, unknown>;
    if (typeof raw.id !== "string" || raw.id.length === 0) {
      throw new SheetViewError("A saved View is damaged: it has no id.");
    }
    const box = clampSheetView(
      { widthIn: 36, heightIn: 24 },
      {
        xIn: Number(raw.xIn),
        yIn: Number(raw.yIn),
        widthIn: Number(raw.widthIn),
        heightIn: Number(raw.heightIn),
        zoom: raw.zoom === undefined ? 1 : Number(raw.zoom),
      },
    );
    return { id: raw.id, ...box };
  });
}
