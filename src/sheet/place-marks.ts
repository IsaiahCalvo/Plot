import { drawingNumber, allSheets, viewportBoxInches, type Sheet } from "../document/sheet.ts";
import type { Point } from "../document/geom.ts";
import type { PlotAction } from "../document/model.ts";
import type { Shape } from "../document/shapes.ts";
import { linkStyleOf, NOTE_COLORS, type AreaRect, type MarkLink } from "../document/placed-marks.ts";
import { activeTool, armTool, currentDocument, showStatus } from "../shell/contracts.ts";
import { openLinkDialog, type LinkChoice } from "../shell/link-dialog.ts";
import { openNoteDialog } from "../shell/note-dialog.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { syncStampCard } from "../shell/stamp-card.ts";
import { createSlot } from "../shell/store.ts";
import { PX_PER_IN } from "./camera.ts";
import { isPlaceTool, type DeskTool } from "./draw-ui.ts";
import { editHost } from "./edit-spec.ts";
import { armedStamp, CHOOSE_AREA, pendingLink } from "./place-state.ts";

/**
 * Survey's Stamp, Note and Hyperlink tools on the plan (KAL-1001, row D13).
 * Stamp: pick a tile, each click drops one. Note: click, write it. Hyperlink:
 * drag a box, say what it opens; for an area, the next box dragged, on any
 * Page, is what it opens.
 */

type Ctx = {
  viewport: HTMLElement;
  overlay: SVGSVGElement | null;
  sheet: Sheet;
  tool: DeskTool;
  pointFrom: (event: { clientX: number; clientY: number }) => Point;
};

let ctx: Ctx | null = null;
let drag: { pointerId: number; from: Point; to: Point } | null = null;

/** main.ts opens a Page, and rings and zooms to an area of it. */
export const goToPlace = createSlot<(sheetId: string, area: AreaRect | null) => void>("goToPlace");

function paint(svg: string): void {
  const c = ctx;
  if (!c?.overlay) return;
  const view = viewportBoxInches(c.sheet);
  c.overlay.setAttribute("viewBox", `0 0 ${view.w * PX_PER_IN} ${view.h * PX_PER_IN}`);
  c.overlay.innerHTML = svg;
}

function boxSvg(a: Point, b: Point): string {
  const px = (value: number): string => (value * PX_PER_IN).toFixed(2);
  return `<rect class="link-drag" data-link-drag x="${px(Math.min(a.xIn, b.xIn))}" y="${px(Math.min(a.yIn, b.yIn))}" width="${px(Math.abs(a.xIn - b.xIn))}" height="${px(Math.abs(a.yIn - b.yIn))}"/>`;
}

function inView(c: Ctx, point: Point): boolean {
  const view = viewportBoxInches(c.sheet);
  return point.xIn >= 0 && point.yIn >= 0 && point.xIn <= view.w && point.yIn <= view.h;
}

function within(c: Ctx, point: Point): Point {
  const view = viewportBoxInches(c.sheet);
  return { xIn: Math.min(view.w, Math.max(0, point.xIn)), yIn: Math.min(view.h, Math.max(0, point.yIn)) };
}

/** Draws it, picks it, and hands the desk back to Select as Survey does, unless `stay` says so. */
function draw(action: PlotAction & { readonly sheetId: string; readonly id?: string }, done: string, stay = false): void {
  const host = editHost.peek();
  const here = ctx?.sheet.id === action.sheetId;
  const once = !stay;
  if (host) {
    host.run(action, done, undefined, { ...(here && action.id ? { pick: [{ kind: "shape", id: action.id }] } : {}), ...(once ? { tool: "select" as const } : {}) });
    return;
  }
  panelAction.peek()?.(action, done);
  if (once) armTool.peek()?.("select");
}

function sheetIds(): string[] {
  const doc = currentDocument.peek()?.();
  return doc ? allSheets(doc).map((sheet) => sheet.id) : [];
}

function finishBox(c: Ctx, a: Point, b: Point): void {
  const waiting = pendingLink.get();
  if (waiting) {
    const rect: AreaRect = { xIn: Math.min(a.xIn, b.xIn), yIn: Math.min(a.yIn, b.yIn), widthIn: Math.abs(a.xIn - b.xIn), heightIn: Math.abs(a.yIn - b.yIn) };
    pendingLink.set(null);
    draw({ type: "drawLink", sheetId: waiting.sheetId, a: waiting.a, b: waiting.b, link: { kind: "area", sheetId: c.sheet.id, rect }, style: waiting.style, color: waiting.color, id: crypto.randomUUID() }, "Added a Hyperlink");
    return;
  }
  const sheetId = c.sheet.id;
  // The box stays in view behind the dialog, so he sees what the link will cover.
  paint(boxSvg(a, b));
  openLinkDialog({
    sheetIds: sheetIds(),
    onCancel: () => paint(""),
    save: (choice) => {
      paint("");
      if (choice.pendingArea) {
        pendingLink.set({ sheetId, a, b, style: choice.style, color: choice.color });
        showStatus.peek()?.(CHOOSE_AREA);
        return;
      }
      if (choice.link) draw({ type: "drawLink", sheetId, a, b, link: choice.link, style: choice.style, color: choice.color, id: crypto.randomUUID() }, "Added a Hyperlink");
    },
  });
}

function onDown(event: PointerEvent): void {
  const c = ctx;
  if (!c || !isPlaceTool(c.tool) || event.button !== 0 || !event.isPrimary) return;
  const point = c.pointFrom(event);
  if (!inView(c, point)) return;
  event.preventDefault();
  event.stopPropagation();
  if (c.tool === "stamp") {
    const stamp = armedStamp.get();
    if (!stamp) return showStatus.peek()?.("Pick a stamp first");
    draw({ type: "drawStamp", sheetId: c.sheet.id, at: point, stamp, id: crypto.randomUUID() }, "Added a Stamp", true);
    return;
  }
  if (c.tool === "sticky") {
    const sheetId = c.sheet.id;
    openNoteDialog({ save: ({ text, color }) => draw({ type: "drawNote", sheetId, at: point, text, color, id: crypto.randomUUID() }, "Added a Note") });
    return;
  }
  drag = { pointerId: event.pointerId, from: point, to: point };
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", endDrag);
}

function onMove(event: PointerEvent): void {
  if (!ctx || !drag || event.pointerId !== drag.pointerId) return;
  drag.to = within(ctx, ctx.pointFrom(event));
  paint(boxSvg(drag.from, drag.to));
}

function endDrag(): void {
  drag = null;
  window.removeEventListener("pointermove", onMove);
  window.removeEventListener("pointerup", onUp);
  window.removeEventListener("pointercancel", endDrag);
  paint("");
}

/** Survey's smallest link: 4 points a side. */
const MIN_BOX_IN = 4 / 72;

function onUp(event: PointerEvent): void {
  const c = ctx;
  if (!c || !drag || event.pointerId !== drag.pointerId) return;
  const from = drag.from;
  const to = within(c, c.pointFrom(event));
  endDrag();
  if (c.tool !== "hyperlink") return;
  if (Math.abs(from.xIn - to.xIn) < MIN_BOX_IN || Math.abs(from.yIn - to.yIn) < MIN_BOX_IN) return showStatus.peek()?.(pendingLink.get() ? CHOOSE_AREA : "Drag a box where the link goes");
  finishBox(c, from, to);
}

/** Binds the three tools on every paint of the desk; returns the unbind. */
export function bindPlaceMarks(next: Ctx): () => void {
  ctx = next;
  syncStampCard(next.tool === "stamp", next.viewport.closest<HTMLElement>("[data-desk]"));
  next.viewport.addEventListener("pointerdown", onDown, true);
  return () => next.viewport.removeEventListener("pointerdown", onDown, true);
}

// Another tool puts a half made link down, and takes the stamp card away on a Page with no plan too.
activeTool.onChange((tool) => {
  if (tool !== "hyperlink") pendingLink.set(null);
  if (tool !== "stamp") syncStampCard(false, null);
});

// --- a placed Note or Hyperlink, from the selection bar ------------------------

export function editNote(sheet: Sheet, shape: Shape, readOnly = false): void {
  if (!shape.sticky) return;
  openNoteDialog({
    readOnly,
    note: { text: shape.note ?? "", color: shape.fill?.kind === "solid" ? shape.fill.color : NOTE_COLORS[0]!.hex },
    save: ({ text, color }) => panelAction.peek()?.({ type: "setNote", sheetId: sheet.id, shapeId: shape.id, text, color }, "Saved the Note"),
  });
}

export function editLink(sheet: Sheet, shape: Shape): void {
  if (!shape.link) return;
  openLinkDialog({
    sheetIds: sheetIds(),
    link: shape.link,
    look: { style: linkStyleOf(shape), color: shape.stroke.color },
    save: (choice: LinkChoice) => {
      if (choice.pendingArea) return showStatus.peek()?.("To link to an area, draw a new link with the Hyperlink tool.");
      panelAction.peek()?.({ type: "setLink", sheetId: sheet.id, shapeId: shape.id, ...(choice.link ? { link: choice.link } : {}), style: choice.style, color: choice.color }, "Saved the Hyperlink");
    },
  });
}

/** Survey's words for where a link goes: "Go to page B03", "Go to area", "Go to example.com". */
export function linkGoToLabel(link: MarkLink): string {
  if (link.kind === "area") return "Go to area";
  if (link.kind === "page") return link.sheetId ? `Go to page ${drawingNumber(link.sheetId)}` : "Go to page";
  const text = link.href.replace(/^https?:\/\//i, "").replace(/\/$/, "");
  return `Go to ${text.length > 32 ? `${text.slice(0, 31)}…` : text}`;
}

export function followLink(link: MarkLink): void {
  if (link.kind === "url") {
    window.open(link.href, "_blank", "noopener,noreferrer");
    return;
  }
  if (!sheetIds().includes(link.sheetId)) return showStatus.peek()?.("The Page this link opened is gone. Pick another with Link.", "error");
  goToPlace.peek()?.(link.sheetId, link.kind === "area" ? link.rect : null);
}
