import { isShapeLocked } from "../document/mark-facts.ts";
import type { Device } from "../document/device.ts";
import { isLayerHidden, isLayerLocked, isDeviceHidden, isDeviceLocked } from "../document/layers.ts";
import type { Group, PickItem, PlotDocument, PlotSelection, Sheet } from "../document/model.ts";
import { deviceBox, shownBox, turnPoint, type Box } from "../document/shapes.ts";
import { selectedDeviceIds, selectionItems, turnedMarquee } from "../document/select.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { drawnAt, fanShifts } from "../document/device-fan.ts";
import { PX_PER_IN } from "./camera.ts";
import { commandPrompt, drawHint, isDrawTool, selectFrameSvg, type DeskTool } from "./draw-ui.ts";
import { boxHandles, CORNER_IDS, HANDLE_PX, handleSize, type Handle } from "./handles.ts";
import { kitSvg } from "./handle-svg.ts";
import { KIT, kitFactor, pinFrom } from "./handle-kit.ts";
import { flipMode, marqueeMode, type MarqueeMode } from "../document/drawing-geometry.ts";
import { pickBoxClass, pickDash } from "./marquee-flip.ts";
import { deviceKit, paintedDeviceBox } from "./device-frame.ts";
import { addHalo, dropHalo } from "./mark-halo.ts";
import { pinFor, pinKey } from "./pin-state.ts";
import { groupTurnFor } from "./group-turn.ts";

export type { DeskTool } from "./draw-ui.ts";
export { deviceFrameBox, paintedDeviceBox, SMALL_DEVICE_PX, SMALL_DEVICE_TOUCH_PX } from "./device-frame.ts";

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function selectedIdsOf(selection: PlotSelection): { devices: string[]; shapes: string[] } {
  return {
    devices: selectedDeviceIds(selection),
    shapes: selectionItems(selection)
      .filter((item) => item.kind === "shape")
      .map((item) => item.id),
  };
}

export { renderShapeHandlesHtml, renderShapeLayerHtml } from "./draw-ui.ts";

export function renderPickOverlayHtml(): string {
  return `<svg class="pick-overlay" data-pick-overlay viewBox="0 0 1 1" aria-hidden="true"></svg>`;
}

const DEVICE_RESIZE: Readonly<Record<string, string>> = { tl: "nw", tr: "ne", br: "se", bl: "sw" };

/**
 * The resize layer: a lone Device's frame and four corner handles, or, when
 * more than one thing is picked, Rayon's single box around all of it.
 */
export function renderResizeHandlesHtml(input: {
  document: PlotDocument;
  sheet: Sheet;
  pxPerIn: number;
  zoom?: number;
}): string {
  const items = selectionItems(input.document.selection);
  if (items.length > 1) {
    return renderSelectionBoxHtml({ ...input, items });
  }
  const ids = selectedDeviceIds(input.document.selection);
  if (ids.length !== 1) {
    return "";
  }
  const device = input.document.devices.find((item) => item.id === ids[0]);
  if (!device || device.placement.kind !== "placed" || device.placement.sheetId !== input.sheet.id) {
    return "";
  }
  if (isDeviceLocked(input.sheet.layerStates, device) || isDeviceHidden(input.sheet.layerStates, device)) {
    return "";
  }
  const zoom = input.zoom ?? 1;
  const { handles, box, turn } = deviceKit(input.document, input.sheet, device, zoom);
  const view = viewportBoxInches(input.sheet);
  const svg = (body: string): string =>
    `<svg class="resize-layer" data-resize-layer viewBox="0 0 ${view.w * input.pxPerIn} ${view.h * input.pxPerIn}" aria-hidden="true">${body}</svg>`;
  const own = (handle: Handle): string =>
    handle.shape === "square"
      ? `data-handle="${handle.id}" data-resize-handle="${DEVICE_RESIZE[handle.id] ?? "se"}" data-device-id="${escapeAttr(device.id)}"`
      : `data-handle="${handle.id}" data-handle-group data-device-id="${escapeAttr(device.id)}"`;
  return svg(kitSvg({ handles, box, px: input.pxPerIn, zoom, own, frame: true, turn }));
}

/** Four L-shaped blue ticks on the frame's corners, 2 px, pointing at the glyph. */
function cornerTicksSvg(box: Box, px: number, zoom: number): string {
  const arm = handleSize(5, zoom);
  const x0 = box.xIn * px;
  const y0 = box.yIn * px;
  const x1 = (box.xIn + box.widthIn) * px;
  const y1 = (box.yIn + box.heightIn) * px;
  const d = [
    `M${x0} ${y0 + arm}V${y0}H${x0 + arm}`,
    `M${x1 - arm} ${y0}H${x1}V${y0 + arm}`,
    `M${x1} ${y1 - arm}V${y1}H${x1 - arm}`,
    `M${x0 + arm} ${y1}H${x0}V${y1 - arm}`,
  ].join("");
  return `<path class="select-ticks" data-select-ticks d="${d}" stroke-width="${handleSize(2, zoom)}" />`;
}

/**
 * The box round a pick of several things: what is painted, and what the drags of its handles measure from
 * (desk-tools.ts). They each worked it out, and the drags left the cable routes out: a pick with a route in
 * it scaled from a corner that was not there (KAL-972).
 */
export function selectionBox(input: { devices: readonly Device[]; sheet: Sheet; zoom?: number; items: readonly PickItem[] }): Box | null {
  const boxes: Box[] = [];
  const shifts = fanShifts(input.devices, input.sheet.id);
  for (const item of input.items) {
    if (item.kind === "shape") {
      const shape = input.sheet.shapes.find((entry) => entry.id === item.id);
      if (shape && !isLayerHidden(input.sheet.layerStates, shape.layerId)) {
        boxes.push(shownBox(shape));
      }
    } else if (item.kind === "device") {
      const device = input.devices.find((entry) => entry.id === item.id);
      const shown = device ? drawnAt(device, shifts) : null;
      if (shown?.placement.kind === "placed" && shown.placement.sheetId === input.sheet.id) {
        boxes.push(paintedDeviceBox(shown.placement, input.zoom));
      }
    } else if (item.kind === "pathway") {
      const pathway = input.sheet.pathways?.find((entry) => entry.id === item.id);
      if (pathway && !isLayerHidden(input.sheet.layerStates, pathway.layerId)) {
        const xs = pathway.points.map((p) => p.xIn);
        const ys = pathway.points.map((p) => p.yIn);
        boxes.push({ xIn: Math.min(...xs), yIn: Math.min(...ys), widthIn: Math.max(...xs) - Math.min(...xs), heightIn: Math.max(...ys) - Math.min(...ys) });
      }
    }
  }
  if (boxes.length === 0) return null;
  const x0 = Math.min(...boxes.map((box) => box.xIn));
  const y0 = Math.min(...boxes.map((box) => box.yIn));
  const x1 = Math.max(...boxes.map((box) => box.xIn + box.widthIn));
  const y1 = Math.max(...boxes.map((box) => box.yIn + box.heightIn));
  return { xIn: x0, yIn: y0, widthIn: x1 - x0, heightIn: y1 - y0 };
}

function renderSelectionBoxHtml(input: {
  document: PlotDocument;
  sheet: Sheet;
  pxPerIn: number;
  zoom?: number;
  items: readonly PickItem[];
}): string {
  const zoom = input.zoom ?? 1;
  const whole = selectionBox({ devices: input.document.devices, sheet: input.sheet, zoom, items: input.items });
  if (!whole) return "";
  const view = viewportBoxInches(input.sheet);
  const key = pinKey(input.items);
  // Survey: while the pick turns, its box is the one from the press, turned about the pin.
  const turning = groupTurnFor(key);
  const box = turning ? turning.box : whole;
  const turn = turning && turning.deg ? { deg: turning.deg, ...turning.center } : null;
  const frame = selectFrameSvg(box, input.pxPerIn, zoom);
  // Rayon and draw.io: the box around a multi-selection has the same corner
  // handles and turn zones as one Shape, and they act on the whole pick
  // (feel audit 9). A locked thing in the pick leaves the box bare: the edit would be refused.
  const locked = input.items.some((item) => {
    if (item.kind === "device") {
      const device = input.document.devices.find((entry) => entry.id === item.id);
      return !!device && isDeviceLocked(input.sheet.layerStates, device);
    }
    if (item.kind === "pathway") {
      const route = input.sheet.pathways?.find((entry) => entry.id === item.id);
      return !!route && isLayerLocked(input.sheet.layerStates, route.layerId);
    }
    if (item.kind !== "shape") return false;
    const shape = input.sheet.shapes.find((entry) => entry.id === item.id);
    return !shape || isShapeLocked(input.sheet, shape);
  });
  // Survey's pick box (useSVGInteraction group resize): the corners stretch
  // the pick each way freely, the side grips one way, with the rotate handle
  // and the pin.
  const handles = boxHandles({ box, zoom, pin: pinFor(key, box) });
  const marks = locked
    ? frame
    : kitSvg({ handles, box, px: input.pxPerIn, zoom, own: (handle) => `data-handle="${handle.id}" data-handle-group`, frame: true, turn });
  return `<svg class="resize-layer" data-resize-layer data-selection-box viewBox="0 0 ${view.w * input.pxPerIn} ${view.h * input.pxPerIn}" aria-hidden="true">${marks}</svg>`;
}

/**
 * Rayon's live pre-highlight: while a window or crossing is being dragged,
 * everything it would pick shows Survey's blue halo before he lets go (mark-halo.ts).
 */
export function markPrehighlight(root: ParentNode, items: readonly PickItem[] | null): void {
  root.querySelectorAll(".is-prehover").forEach((node) => {
    node.classList.remove("is-prehover");
    if (node.matches(".shape-mark:not(.is-selected)")) dropHalo(node);
  });
  for (const item of items ?? []) {
    const selector =
      item.kind === "shape"
        ? `[data-shape-layer] [data-shape-id="${CSS.escape(item.id)}"], [data-wipeout-layer] [data-shape-id="${CSS.escape(item.id)}"], [data-text-shape="${CSS.escape(item.id)}"]`
        : item.kind === "device"
          ? `.device-mark[data-device-id="${CSS.escape(item.id)}"]`
          : item.kind === "pathway"
            ? `[data-pathway-layer] [data-pathway="${CSS.escape(item.id)}"]`
            : "";
    if (selector) {
      root.querySelectorAll(selector).forEach((node) => {
        node.classList.add("is-prehover");
        if (item.kind === "shape" && node.matches(".shape-mark")) addHalo(node);
      });
    }
  }
}

export function renderDeskToolsHtml(input: {
  tool: DeskTool;
  selectedLabel: string | null;
  grouped: boolean;
  circle?: import("../document/shapes.ts").CircleConstruction;
  arc?: import("../document/shapes.ts").ArcConstruction;
  stroke?: import("../document/shapes.ts").StrokeStyle;
  drawMenuOpen?: boolean;
}): string {
  return `
    <button type="button" class="${input.tool === "select" ? "" : "secondary"}" data-desk-tool="select" aria-pressed="${input.tool === "select" ? "true" : "false"}" title="Select (V)">Select</button>`;
}

export function renderOverflowDeskToolsHtml(input: {
  tool: DeskTool;
  selectedLabel: string | null;
  grouped: boolean;
}): string {
  return `
      <button type="button" class="${input.tool === "erase" ? "" : "secondary"}" data-desk-tool="erase" aria-pressed="${input.tool === "erase" ? "true" : "false"}" title="Erase (E)">Erase</button>
      <button type="button" class="${input.tool === "trim" ? "" : "secondary"}" data-desk-tool="trim" aria-pressed="${input.tool === "trim" ? "true" : "false"}" title="Trim (X)">Trim</button>
      <button type="button" class="secondary" data-group-pick ${input.selectedLabel ? "" : "disabled"}>Group</button>
      <button type="button" class="secondary" data-ungroup-pick ${input.grouped ? "" : "disabled"}>Ungroup</button>
      ${input.selectedLabel ? `<p class="selected-device">${escapeAttr(input.selectedLabel)}</p>` : ""}`;
}

export function renderResizeDialogHtml(input: {
  kind: "block" | "ratio";
  blockName?: string;
  widthIn?: number;
  heightIn?: number;
}): string {
  if (input.kind === "ratio") {
    return `
      <div class="dialog-backdrop" data-resize-dialog>
        <div class="dialog" role="dialog" aria-modal="true">
          <h2>Resize this Page by ratio</h2>
          <p>Blocks and Annotations scale. Title block, Keynotes, and the floor plan stay put.</p>
          <label>Ratio
            <input data-resize-ratio data-kind="number" value="2" inputmode="decimal" />
          </label>
          <div class="dialog-actions">
            <button type="button" class="secondary" data-resize-cancel>Cancel</button>
            <button type="button" data-resize-apply="ratio">Apply</button>
          </div>
        </div>
      </div>`;
  }
  return `
    <div class="dialog-backdrop" data-resize-dialog>
      <div class="dialog" role="dialog" aria-modal="true">
        <h2>Resize ${escapeAttr(input.blockName ?? "this Block")} on this Page</h2>
        <p>Every drop of that Block on this Page changes size. New drops still use the Block default.</p>
        <div class="resize-fields">
          <label>Width (in)
            <input data-resize-width data-kind="number" value="${Number((input.widthIn ?? 1.1).toFixed(3))}" inputmode="decimal" />
          </label>
          <label>Height (in)
            <input data-resize-height data-kind="number" value="${Number((input.heightIn ?? 1.1).toFixed(3))}" inputmode="decimal" />
          </label>
        </div>
        <div class="dialog-actions">
          <button type="button" class="secondary" data-resize-cancel>Cancel</button>
          <button type="button" data-resize-apply="block">Apply</button>
        </div>
      </div>
    </div>`;
}

export function selectionLabel(document: PlotDocument): string | null {
  const items = selectionItems(document.selection);
  if (items.length === 0) {
    return null;
  }
  if (items.length === 1 && items[0]?.kind === "device") {
    return document.devices.find((device) => device.id === items[0]?.id)?.name ?? "Block";
  }
  return `${items.length} picked`;
}

export function selectionIsGrouped(document: PlotDocument): boolean {
  const items = selectionItems(document.selection);
  return document.groups.some((group) => group.members.some((member) => items.some((item) => item.kind === member.kind && item.id === member.id)));
}

export function paintPickOverlay(
  overlay: SVGSVGElement,
  sheet: Sheet,
  draft: { x0: number; y0: number; x1: number; y1: number; /** Space swapped Window and Crossing. */ flip?: boolean } | null,
  zoom = 1,
  turnDeg = 0,
): void {
  const view = viewportBoxInches(sheet);
  overlay.setAttribute("viewBox", `0 0 ${view.w * PX_PER_IN} ${view.h * PX_PER_IN}`);
  overlay.replaceChildren();
  if (!draft) {
    return;
  }
  const one = handleSize(1, zoom);
  const paint = (node: SVGElement, mode: MarqueeMode): void => {
    node.setAttribute("stroke-width", String(one));
    if (mode === "crossing") node.setAttribute("stroke-dasharray", pickDash(mode, zoom));
    node.setAttribute("class", pickBoxClass(mode));
    overlay.append(node);
  };
  if (turnDeg % 360 !== 0) {
    // A turned view: the box is square to the screen, so on the plan it is turned.
    const turned = turnedMarquee(turnDeg, { xIn: draft.x0, yIn: draft.y0 }, { xIn: draft.x1, yIn: draft.y1 });
    const quad = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
    quad.setAttribute("points", turned.quad.map((p) => `${p.xIn * PX_PER_IN},${p.yIn * PX_PER_IN}`).join(" "));
    paint(quad, flipMode(turned.mode, draft.flip));
    return;
  }
  // Survey: left to right is a blue Window with a solid line, right to left a green
  // dashed Crossing. The line and its dashes are screen pixels, whatever the zoom.
  const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  rect.setAttribute("x", String(Math.min(draft.x0, draft.x1) * PX_PER_IN));
  rect.setAttribute("y", String(Math.min(draft.y0, draft.y1) * PX_PER_IN));
  rect.setAttribute("width", String(Math.max(Math.abs(draft.x1 - draft.x0) * PX_PER_IN, one)));
  rect.setAttribute("height", String(Math.max(Math.abs(draft.y1 - draft.y0) * PX_PER_IN, one)));
  paint(rect, flipMode(marqueeMode(draft.x0, draft.x1), draft.flip));
}

/** Lasso Select's line and its wash, in the pick box's own look. */
export function paintLassoOverlay(overlay: SVGSVGElement, sheet: Sheet, trail: readonly { xIn: number; yIn: number }[], mode: MarqueeMode, zoom: number): void {
  const view = viewportBoxInches(sheet);
  overlay.setAttribute("viewBox", `0 0 ${view.w * PX_PER_IN} ${view.h * PX_PER_IN}`);
  const points = trail.map((p) => `${p.xIn * PX_PER_IN},${p.yIn * PX_PER_IN}`).join(" ");
  overlay.innerHTML = `<polygon class="${pickBoxClass(mode)}" data-lasso="${mode}" points="${points}" stroke-width="${handleSize(1, zoom)}"${mode === "crossing" ? ` stroke-dasharray="${pickDash(mode, zoom)}"` : ""} />`;
}

export function pickHint(tool: DeskTool, pendingCorner: boolean): string {
  if (tool === "erase") {
    return "Erase · Click deletes an Annotation or Block · Swipe carves Pen only · Esc returns to Select";
  }
  if (tool === "trim") {
    return "Trim · Click the part of an Annotation to throw away · Esc returns to Select";
  }
  if (tool === "offset") {
    return "Offset · click a Line, then click the side the copy sits on";
  }
  if (tool === "fillet" || tool === "chamfer" || tool === "rotate" || tool === "move" || tool === "copy" || tool === "scale" || tool === "mirror" || tool === "array") {
    return commandPrompt(tool, 0);
  }
  if (isDrawTool(tool)) {
    return drawHint(tool, 0);
  }
  if (pendingCorner) {
    return "Select · Click the other corner · Left-to-right is Window · Right-to-left is Crossing · Drag is Lasso";
  }
  return "Select · click two corners for a Window or Crossing";
}

export type { Group, PickItem };
