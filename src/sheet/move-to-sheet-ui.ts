import { floorLabel, floorText, isBuildingFloor } from "../document/floor-label.ts";
import { allSheets, drawingNumber, holdsDevices } from "../document/sheet.ts";
import type { Device, PickItem, PlotDocument } from "../document/model.ts";
import { currentItems, editDesk, send } from "./edit-command.ts";
import { editHost } from "./edit-spec.ts";
import type { Row } from "./context-menu.ts";

/**
 * Move to Sheet on the desk (bughunt 8, left item 1): the picked Devices go to another floor plan as the
 * same Devices, keeping tag, IP, MAC, cable and landing, in one undo step. The right-click menu shows it
 * as a list of the plan Sheets; the command bar's "Move to Sheet…" opens the same list.
 */

/** The picked Devices, or none. */
function pickedDeviceIds(pick: readonly PickItem[] = currentItems()): string[] {
  return pick.filter((item) => item.kind === "device").map((item) => item.id);
}

/**
 * One row per floor plan Sheet the Devices can go to. The Sheet they are on is left out: it was listed with a
 * check and greyed, which read as an offer (hard walk 2026-11-10). Empty when nothing movable is picked or
 * the job has no other plan Sheet.
 */
export function moveToSheetRows(pick: readonly PickItem[] = currentItems(), fromSheetId?: string): Row[] {
  const d = editDesk();
  const ids = pickedDeviceIds(pick);
  if (!d || ids.length === 0) return [];
  return allSheets(d.document)
    .filter((sheet) => holdsDevices(sheet) && sheet.id !== (fromSheetId ?? d.sheet.id))
    .map((sheet) => {
      const number = drawingNumber(sheet.id);
      const title = sheet.name && sheet.name !== number ? ` · ${sheet.name}` : "";
      return {
        kind: "item" as const,
        id: `to-sheet:${sheet.id}`,
        label: `${number}${title}`,
        run: () => moveDevicesToSheet(ids, sheet.id),
      };
    });
}

export function canMoveToSheet(): boolean {
  return moveToSheetRows().some((row) => row.kind === "item" && !row.off);
}

/**
 * The toast's words. Onto another floor the Devices keep their old floor's tag, closet and Cable Schedule
 * heading (bughunt 8 brief), so the toast says so and offers Renumber (bughunt 13, Left 1).
 */
export function moveToSheetWords(names: readonly string[], floors: readonly number[], to: string, toFloor: number | null, hasFloorAreas = false): { text: string; renumber: boolean } {
  const one = names.length === 1;
  const old = [...new Set(floors.filter((f) => f !== toFloor))];
  if (hasFloorAreas || toFloor === null || !isBuildingFloor(toFloor) || old.length === 0) {
    return { text: one ? `Moved ${names[0]} to ${to}. Its tag, IP and cable stay.` : `Moved ${names.length} Blocks to ${to}. Their tags, IPs and cables stay.`, renumber: false };
  }
  const from = old.length === 1 ? `floor ${floorLabel(old[0]!)}` : "old floor's";
  const text = one
    ? `Moved ${names[0]} to ${to} (${floorText(toFloor).toLowerCase()}). It keeps its ${from} tag and closet until you renumber it.`
    : `Moved ${names.length} Blocks to ${to} (${floorText(toFloor).toLowerCase()}). They keep their ${from} tags and closets until you renumber them.`;
  return { text, renumber: true };
}

/** What the desk says once these Devices are on a Sheet they were not on, and its Renumber button. */
export function movedToSheetToast(document: PlotDocument, moving: readonly Device[], sheetId: string): { readonly text: string; readonly step?: { label: string; run: () => void } } {
  const sheet = allSheets(document).find((one) => one.id === sheetId);
  const words = moveToSheetWords(moving.map((device) => device.name), moving.map((device) => device.buildingFloor), drawingNumber(sheetId), sheet?.buildingFloor ?? null, Boolean(sheet?.floorAreas?.length));
  const ids = moving.map((device) => device.id);
  const run = () => void editHost.peek()?.run({ type: "renumberDevices", deviceIds: ids }, ids.length === 1 ? "Renumbered 1 Block" : `Renumbered ${ids.length} Blocks`);
  return { text: words.text, ...(words.renumber ? { step: { label: "Renumber now", run } } : {}) };
}

export function moveDevicesToSheet(deviceIds: readonly string[], sheetId: string): boolean {
  const d = editDesk();
  if (!d) return false;
  const { text, step } = movedToSheetToast(d.document, d.document.devices.filter((device) => deviceIds.includes(device.id)), sheetId);
  return send({ type: "moveDevicesToSheet", sheetId, deviceIds }, text, false, step);
}
