import { deviceSuiteId, type FieldTaken } from "./device.ts";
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
  /** When the file of field changes it took was made (`Sheet.fieldSentAt`). */
  readonly fieldSentAt?: string;
  readonly location?: string;
  /** What the field said of the Device that was just taken (`Device.fieldTaken`). */
  readonly fieldTaken?: FieldTaken;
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
          const floored = withText(linked, "importedFloorLabel", action.importedFloorLabel);
          return withText(floored, "fieldSentAt", action.fieldSentAt);
        }),
      })),
    };
  }
  const suiteId = action.suiteId?.trim();
  const device = action.deviceId !== undefined ? document.devices.find((one) => one.id === action.deviceId) : suiteId ? document.devices.find((one) => deviceSuiteId(one) === suiteId) : undefined;
  if (!device) throw new Error(`No Device has the ${action.deviceId !== undefined ? "" : "shared "}id ${action.deviceId ?? suiteId ?? "(none)"}.`);
  const winged = action.wing === undefined && !action.fieldTaken ? document : {
    ...document,
    project: stamp,
    devices: document.devices.map((one) => (one.id === device.id
      ? { ...withText(one, "wing", action.wing), ...(action.fieldTaken ? { fieldTaken: { ...one.fieldTaken, ...action.fieldTaken } } : {}) }
      : one)),
  };
  return action.location === undefined ? winged : editLocation(winged, device.id, action.location.trim());
}

/**
 * A device got another Category in the walk or in the field (KAL-1055): its Block here follows, and it keeps its Tag,
 * its spot and all it says. A Typical picked by hand was for the old Block, so it gives way.
 */
export type TakeCategoryAction = {
  readonly type: "takeCategory";
  readonly deviceIds: readonly string[];
  /** The Block they move to. Absent: they keep theirs, and only the walk's name for their Category is new. */
  readonly blockId?: string;
  readonly typicalId?: string;
  /** What the walk calls their Category now (`Device.walkCategory`). */
  readonly walkCategory?: string;
};

export function takeCategoryOn(document: PlotDocument, action: TakeCategoryAction, now?: Date): PlotDocument {
  const ids = new Set(action.deviceIds);
  if (action.deviceIds.some((id) => !document.devices.some((one) => one.id === id))) throw new Error("Those Blocks are gone.");
  if (action.blockId !== undefined && !document.stencil.blocks.some((one) => one.id === action.blockId)) throw new Error("That Block is not in this job.");
  if (action.typicalId !== undefined && !document.typicals.some((one) => one.id === action.typicalId)) throw new Error("That Typical is not in this job.");
  const name = action.walkCategory?.trim().slice(0, 200);
  const devices = document.devices.map((device) => {
    if (!ids.has(device.id)) return device;
    const blockId = action.blockId ?? device.blockId;
    const { categoryId } = document.stencil.blocks.find((one) => one.id === blockId) ?? {};
    return {
      ...device,
      ...(name && categoryId ? { walkCategory: { name, categoryId } } : {}),
      ...(action.blockId === undefined ? {} : {
        blockId,
        typical: action.typicalId ? { kind: "ref" as const, typicalId: action.typicalId, override: true as const } : null,
        cable: device.cable?.override ? device.cable : null,
      }),
    };
  });
  return { ...document, devices, project: { ...document.project, updatedAt: (now ?? new Date()).toISOString() } };
}
