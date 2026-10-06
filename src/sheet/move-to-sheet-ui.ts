import { allSheets, drawingNumber, holdsDevices } from "../document/sheet.ts";
import type { PickItem } from "../document/model.ts";
import { currentItems, editDesk, send } from "./edit-command.ts";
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

/** One row per floor plan Sheet; the open one is off. Empty when nothing movable is picked. */
export function moveToSheetRows(pick: readonly PickItem[] = currentItems(), fromSheetId?: string): Row[] {
  const d = editDesk();
  const ids = pickedDeviceIds(pick);
  if (!d || ids.length === 0) return [];
  return allSheets(d.document)
    .filter(holdsDevices)
    .map((sheet) => {
      const number = drawingNumber(sheet.id);
      const title = sheet.name && sheet.name !== number ? ` · ${sheet.name}` : "";
      const here = sheet.id === (fromSheetId ?? d.sheet.id);
      return {
        kind: "item" as const,
        id: `to-sheet:${sheet.id}`,
        label: `${number}${title}`,
        ...(here ? { icon: "check" as const, off: true } : {}),
        run: () => moveDevicesToSheet(ids, sheet.id),
      };
    });
}

export function canMoveToSheet(): boolean {
  return moveToSheetRows().some((row) => row.kind === "item" && !row.off);
}

export function moveDevicesToSheet(deviceIds: readonly string[], sheetId: string): boolean {
  const d = editDesk();
  if (!d) return false;
  const names = d.document.devices.filter((device) => deviceIds.includes(device.id)).map((device) => device.name);
  const to = drawingNumber(sheetId);
  const word = names.length === 1 ? `Moved ${names[0]} to ${to}. Its tag, IP and cable stay.` : `Moved ${names.length} Devices to ${to}. Their tags, IPs and cables stay.`;
  return send({ type: "moveDevicesToSheet", sheetId, deviceIds }, word, false);
}
