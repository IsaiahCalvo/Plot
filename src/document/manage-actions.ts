import { dropSizeInches, requireBlock, requireViewportPoint } from "./device.ts";
import type { Device, Stencil } from "./device.ts";
import { viewportBoxInches, emptyRevisionRow, REVISION_ROW_COUNT, type Sheet, CANVAS_REACH_IN } from "./sheet.ts";

/**
 * The removals and moves the first build left out (completeness pass,
 * docs/ui/completeness-2026-09-29.md): take a thing back off a Sheet, move a
 * Marker, clear a revision row, put an Unplaced Device on the plan. Each is one
 * action, so each is one undo step through `applyTracked`.
 */
export type ManageAction =
  | { readonly type: "removeUnderlay"; readonly sheetId: string }
  | { readonly type: "deleteView"; readonly sheetId: string; readonly viewId: string }
  | { readonly type: "removeSheetTable"; readonly sheetId: string }
  | { readonly type: "removeNotes"; readonly sheetId: string }
  | { readonly type: "moveMarker"; readonly sheetId: string; readonly markerId: string; readonly dxIn: number; readonly dyIn: number }
  | { readonly type: "duplicateMarker"; readonly sheetId: string; readonly markerId: string; readonly dxIn: number; readonly dyIn: number; readonly id?: string }
  | { readonly type: "deleteRevisionRow"; readonly sheetId: string; readonly row: number }
  | { readonly type: "placeUnplacedDevice"; readonly sheetId: string; readonly deviceId: string; readonly xIn: number; readonly yIn: number };

export const MANAGE_ACTION_LABELS: Readonly<Record<ManageAction["type"], string>> = {
  removeUnderlay: "Remove the Underlay",
  deleteView: "Delete View",
  removeSheetTable: "Remove the schedule from the Page",
  removeNotes: "Delete the Keynotes frame",
  moveMarker: "Move Keynote",
  duplicateMarker: "Duplicate Keynote",
  deleteRevisionRow: "Delete a revision row",
  placeUnplacedDevice: "Place Block",
};

export class ManageError extends Error {
  readonly name = "ManageError";
}

/** The Sheet-only edits. `placeUnplacedDevice` works on the Devices instead. */
export function applyManageSheetAction(sheet: Sheet, action: Exclude<ManageAction, { type: "placeUnplacedDevice" }>): Sheet {
  switch (action.type) {
    case "removeUnderlay":
      if (!sheet.viewport.underlay) {
        throw new ManageError("This Page has no Underlay");
      }
      // The Drawing Scale came from the plan he took away; the Viewport keeps it
      // so Devices and Shapes do not change size under him (Replace re-places).
      return { ...sheet, viewport: { ...sheet.viewport, underlay: null } };
    case "deleteView":
      if (!sheet.views.some((view) => view.id === action.viewId)) {
        throw new ManageError("That View is not on this Page");
      }
      return { ...sheet, views: sheet.views.filter((view) => view.id !== action.viewId) };
    case "removeSheetTable":
      if (!sheet.sheetTable) {
        throw new ManageError("This Page has no schedule on it");
      }
      return { ...sheet, sheetTable: null };
    case "removeNotes":
      if (!sheet.notes) {
        throw new ManageError("This Page has no Keynotes frame");
      }
      // A Marker points at a note; with the list gone, its Markers go too.
      return { ...sheet, notes: null, markers: [] };
    case "moveMarker":
      return { ...sheet, markers: sheet.markers.map((marker) => (marker.id === action.markerId ? { ...marker, ...inViewport(sheet, marker.xIn + action.dxIn, marker.yIn + action.dyIn) } : marker)) };
    case "duplicateMarker": {
      const source = sheet.markers.find((marker) => marker.id === action.markerId);
      if (!source) {
        throw new ManageError("That Keynote symbol is not on this Page");
      }
      const copy = { ...source, id: action.id ?? crypto.randomUUID(), ...inViewport(sheet, source.xIn + action.dxIn, source.yIn + action.dyIn) };
      return { ...sheet, markers: [...sheet.markers, copy] };
    }
    case "deleteRevisionRow": {
      const rows = sheet.titleBlock.revisions;
      if (!Number.isInteger(action.row) || action.row < 0 || action.row >= rows.length) {
        throw new ManageError("That revision row is not in the table");
      }
      // The rows below move up and a blank row fills the bottom: five rows, always.
      const kept = rows.filter((_, index) => index !== action.row);
      while (kept.length < REVISION_ROW_COUNT) {
        kept.push(emptyRevisionRow());
      }
      return { ...sheet, titleBlock: { ...sheet.titleBlock, revisions: kept } };
    }
  }
}

/** A Marker goes wherever he drags it, as a Device does: only a point past the canvas's reach is pulled back. */
function inViewport(sheet: Sheet, xIn: number, yIn: number): { xIn: number; yIn: number } {
  const box = viewportBoxInches(sheet);
  const far = CANVAS_REACH_IN;
  return { xIn: Math.min(Math.max(xIn, -far), box.w + far), yIn: Math.min(Math.max(yIn, -far), box.h + far) };
}

/** The Unplaced Device lands where he let go, at the Project's symbol size. Its tag stays its identity. */
export function placeUnplacedDeviceOn(input: {
  stencil: Stencil;
  devices: readonly Device[];
  sheet: Sheet;
  deviceId: string;
  xIn: number;
  yIn: number;
  symbolSizeIn?: number;
}): Device[] {
  const device = input.devices.find((item) => item.id === input.deviceId);
  if (!device) {
    throw new ManageError("That Block is not in this Project");
  }
  if (device.placement.kind !== "unplaced") {
    throw new ManageError(`${device.name} is already on a Page`);
  }
  const point = requireViewportPoint(input.sheet, input.xIn, input.yIn);
  const size = dropSizeInches(requireBlock(input.stencil, device.blockId), input.sheet, input.symbolSizeIn);
  const placed: Device = { ...device, placement: { kind: "placed", sheetId: input.sheet.id, xIn: point.xIn, yIn: point.yIn, ...size } };
  return input.devices.map((item) => (item.id === device.id ? placed : item));
}
