import { isLayerHidden, isLayerLocked } from "../document/layers.ts";
import type { Group, PickItem, PlotDocument, PlotSelection, Sheet } from "../document/model.ts";
import { deviceBox } from "../document/shapes.ts";
import { selectedDeviceIds, selectionItems } from "../document/select.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { PX_PER_IN } from "./camera.ts";
import { commandPrompt, drawHint, isDrawTool, type DeskTool } from "./draw-ui.ts";
import { boxHandles, CORNER_IDS, HANDLE_PX, handleSize } from "./handles.ts";

export type { DeskTool } from "./draw-ui.ts";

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

export { renderShapeLayerHtml } from "./draw-ui.ts";

export function renderPickOverlayHtml(): string {
  return `<svg class="pick-overlay" data-pick-overlay viewBox="0 0 1 1" aria-hidden="true"></svg>`;
}

const DEVICE_RESIZE: Readonly<Record<string, string>> = { tl: "nw", tr: "ne", br: "se", bl: "sw" };

export function renderResizeHandlesHtml(input: {
  document: PlotDocument;
  sheet: Sheet;
  pxPerIn: number;
  zoom?: number;
}): string {
  const ids = selectedDeviceIds(input.document.selection);
  if (ids.length !== 1) {
    return "";
  }
  const device = input.document.devices.find((item) => item.id === ids[0]);
  if (!device || device.placement.kind !== "placed" || device.placement.sheetId !== input.sheet.id) {
    return "";
  }
  if (isLayerLocked(input.sheet.layerStates, device.layerId) || isLayerHidden(input.sheet.layerStates, device.layerId)) {
    return "";
  }
  const zoom = input.zoom ?? 1;
  const box = deviceBox(device.placement);
  const size = handleSize(HANDLE_PX, zoom);
  const rx = handleSize(1, zoom);
  const view = viewportBoxInches(input.sheet);
  const marks = boxHandles({ box, zoom, rotation: false, alwaysAll: true })
    .filter((handle) => (CORNER_IDS as readonly string[]).includes(handle.id))
    .map((handle) => {
      const cx = handle.xIn * input.pxPerIn;
      const cy = handle.yIn * input.pxPerIn;
      const key = DEVICE_RESIZE[handle.id] ?? "se";
      return `<rect class="handle handle-square" data-handle="${handle.id}" data-resize-handle="${key}" data-device-id="${escapeAttr(device.id)}" x="${cx - size / 2}" y="${cy - size / 2}" width="${size}" height="${size}" rx="${rx}" />`;
    })
    .join("");
  return `<svg class="resize-layer" data-resize-layer viewBox="0 0 ${view.w * input.pxPerIn} ${view.h * input.pxPerIn}" aria-hidden="true">${marks}</svg>`;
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
      <button type="button" class="${input.tool === "trim" ? "" : "secondary"}" data-desk-tool="trim" aria-pressed="${input.tool === "trim" ? "true" : "false"}" title="Trim (T)">Trim</button>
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
          <h2>Resize this Sheet by ratio</h2>
          <p>Devices and Shapes scale. Title block, Notes, and Underlay stay put.</p>
          <label>Ratio
            <input data-resize-ratio value="2" inputmode="decimal" />
          </label>
          <div class="dialog-actions">
            <button type="button" data-resize-apply="ratio">Apply</button>
            <button type="button" class="secondary" data-resize-cancel>Cancel</button>
          </div>
        </div>
      </div>`;
  }
  return `
    <div class="dialog-backdrop" data-resize-dialog>
      <div class="dialog" role="dialog" aria-modal="true">
        <h2>Resize ${escapeAttr(input.blockName ?? "this Block")} on this Sheet</h2>
        <p>Every drop of that Block on this Sheet changes size. New drops still use the Block default.</p>
        <div class="resize-fields">
          <label>Width (in)
            <input data-resize-width value="${input.widthIn ?? 1.1}" inputmode="decimal" />
          </label>
          <label>Height (in)
            <input data-resize-height value="${input.heightIn ?? 1.1}" inputmode="decimal" />
          </label>
        </div>
        <div class="dialog-actions">
          <button type="button" data-resize-apply="block">Apply</button>
          <button type="button" class="secondary" data-resize-cancel>Cancel</button>
        </div>
      </div>
    </div>`;
}

export function renderContextMenuHtml(input: { x: number; y: number; hasBlock: boolean }): string {
  return `
    <div class="context-menu" data-context-menu style="left:${input.x}px;top:${input.y}px">
      ${input.hasBlock ? `<button type="button" data-context-action="block">Resize this Block on this Sheet</button>` : ""}
      <button type="button" data-context-action="ratio">Resize everything on this Sheet by ratio</button>
    </div>`;
}

export function selectionLabel(document: PlotDocument): string | null {
  const items = selectionItems(document.selection);
  if (items.length === 0) {
    return null;
  }
  if (items.length === 1 && items[0]?.kind === "device") {
    return document.devices.find((device) => device.id === items[0]?.id)?.name ?? "Device";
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
  draft:
    | { kind: "rect"; x0: number; y0: number; x1: number; y1: number }
    | { kind: "lasso"; points: { xIn: number; yIn: number }[] }
    | null,
): void {
  const view = viewportBoxInches(sheet);
  overlay.setAttribute("viewBox", `0 0 ${view.w * PX_PER_IN} ${view.h * PX_PER_IN}`);
  overlay.replaceChildren();
  if (!draft) {
    return;
  }
  if (draft.kind === "rect") {
    const x = Math.min(draft.x0, draft.x1) * PX_PER_IN;
    const y = Math.min(draft.y0, draft.y1) * PX_PER_IN;
    const w = Math.abs(draft.x1 - draft.x0) * PX_PER_IN;
    const h = Math.abs(draft.y1 - draft.y0) * PX_PER_IN;
    const crossing = draft.x1 < draft.x0;
    const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    rect.setAttribute("x", String(x));
    rect.setAttribute("y", String(y));
    rect.setAttribute("width", String(Math.max(w, 1)));
    rect.setAttribute("height", String(Math.max(h, 1)));
    rect.setAttribute("class", crossing ? "pick-rect is-crossing" : "pick-rect is-window");
    overlay.append(rect);
    return;
  }
  if (draft.points.length < 2) {
    return;
  }
  const path = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
  path.setAttribute("class", "pick-lasso");
  path.setAttribute(
    "points",
    draft.points.map((point) => `${point.xIn * PX_PER_IN},${point.yIn * PX_PER_IN}`).join(" "),
  );
  overlay.append(path);
}

export function pickHint(tool: DeskTool, pendingCorner: boolean): string {
  if (tool === "erase") {
    return "Erase · Click deletes a Shape or Device · Swipe carves Pen only · Esc returns to Select";
  }
  if (tool === "trim") {
    return "Trim · Click the part of a Shape to throw away · Esc returns to Select";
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
  return "Select · click-click Window or Crossing";
}

export type { Group, PickItem };
