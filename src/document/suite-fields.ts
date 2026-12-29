import { deviceSuiteId } from "./device.ts";
import type { PlotDocument } from "./model.ts";

/**
 * The suite fields an import brings in (KAL-616, suite spec KAL-584). A walk from Walkthru names each page's
 * Wing and each device's Wing and Location; Plot had no step to set them. One step sets them on one Sheet
 * (its Wing, and the Walkthru page it came from, so a second import finds it) or on one Device, found by its
 * shared id, since an import's Devices get their Plot ids only as the step lands.
 *
 * Absent keeps a field; blank takes it off.
 */
export type SuiteFieldsAction = {
  readonly type: "setSuiteFields";
  /** A Sheet: its Wing, imported Floor wording and `suitePage`. */
  readonly sheetId?: string;
  /** A Device, by its shared id (`deviceSuiteId`): its Wing and Location. */
  readonly suiteId?: string;
  /** A Device, by its own id: copies share a shared id. */
  readonly deviceId?: string;
  readonly wing?: string;
  /** The page of another app this Sheet came from, "walkthru:<page id>" (`Sheet.suitePage`). */
  readonly suitePage?: string;
  readonly importedFloorLabel?: string;
  readonly location?: string;
};

type WithText<T, K extends string> = T & { readonly [P in K]?: string };

function withText<T extends object, K extends string>(item: T, key: K, value: string | undefined): WithText<T, K> {
  if (value === undefined) return item as WithText<T, K>;
  const { [key]: _old, ...rest } = item as Record<string, unknown>;
  const text = value.trim().slice(0, 200);
  return (text ? { ...rest, [key]: text } : rest) as WithText<T, K>;
}

/** Apply the step. `editLocation` types a Device's Location the way the Schedule does. */
export function setSuiteFieldsOn(
  document: PlotDocument,
  action: SuiteFieldsAction,
  editLocation: (document: PlotDocument, deviceId: string, value: string) => PlotDocument,
  now?: Date,
): PlotDocument {
  const stamp = { ...document.project, updatedAt: (now ?? new Date()).toISOString() };
  if (action.sheetId !== undefined) {
    const found = document.sections.some((section) => section.sheets.some((sheet) => sheet.id === action.sheetId));
    if (!found) throw new Error(`There is no Sheet ${action.sheetId}.`);
    return {
      ...document,
      project: stamp,
      sections: document.sections.map((section) => ({
        ...section,
        sheets: section.sheets.map((sheet) => {
          if (sheet.id !== action.sheetId) return sheet;
          const winged = withText(sheet, "wing", action.wing);
          const linked = withText(winged, "suitePage", action.suitePage);
          return withText(linked, "importedFloorLabel", action.importedFloorLabel);
        }),
      })),
    };
  }
  const suiteId = action.suiteId?.trim();
  const device = action.deviceId !== undefined ? document.devices.find((one) => one.id === action.deviceId) : suiteId ? document.devices.find((one) => deviceSuiteId(one) === suiteId) : undefined;
  if (!device) throw new Error(`No Device has the ${action.deviceId !== undefined ? "" : "shared "}id ${action.deviceId ?? suiteId ?? "(none)"}.`);
  const winged = action.wing === undefined ? document : { ...document, project: stamp, devices: document.devices.map((one) => (one.id === device.id ? withText(one, "wing", action.wing) : one)) };
  return action.location === undefined ? winged : editLocation(winged, device.id, action.location.trim());
}
