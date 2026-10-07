/**
 * A Device's Status on a renovation (bughunt 14, left 1): New (the default),
 * Existing to remain, Existing to relocate, or Remove (demolition). Plot
 * copies the CAD phase model AutoCAD and Revit use: new work prints solid,
 * existing prints screened (halftone) with an "E", demolition prints dashed
 * with an "X", and a relocated Device prints at its new spot with its old
 * spot dashed and a leader between them.
 *
 * Only New and relocated Devices are EDC's work: they count toward cable,
 * parts, the Bill of Materials, the riser, patching and power. Existing stay
 * on the Device schedules marked "(Existing)"; Remove leaves those schedules
 * for the Demolition List (rulings 2026-10-07, typicals-decisions.md).
 */

export const DEVICE_STATUSES = ["new", "existing", "relocate", "remove"] as const;
export type DeviceStatus = (typeof DEVICE_STATUSES)[number];

/** The old spot of a relocated Device, in Viewport inches on its own Sheet. */
export type MovedFrom = { readonly xIn: number; readonly yIn: number };

type HasStatus = { readonly status?: Exclude<DeviceStatus, "new">; readonly movedFrom?: MovedFrom };

export function statusOf(device: HasStatus): DeviceStatus {
  return device.status ?? "new";
}

export function isDeviceStatus(value: unknown): value is DeviceStatus {
  return typeof value === "string" && (DEVICE_STATUSES as readonly string[]).includes(value);
}

/** EDC's work: a New or relocated Device. Cable, parts, the BOM, the riser, patching and power count only these. */
export function isWork(device: HasStatus): boolean {
  const status = statusOf(device);
  return status === "new" || status === "relocate";
}

/** A Device already on the wall and staying (not relocated). */
export function isExisting(device: HasStatus): boolean {
  return statusOf(device) === "existing";
}

export function isRemoved(device: HasStatus): boolean {
  return statusOf(device) === "remove";
}

/** The words the desk and the schedules show. */
export const STATUS_WORDS: { readonly [Key in DeviceStatus]: string } = {
  new: "New",
  existing: "Existing to remain",
  relocate: "Existing to relocate",
  remove: "Remove",
};

/** The one-letter mark on the plan and in the Legend: none for New. */
export const STATUS_MARK: { readonly [Key in DeviceStatus]: string } = {
  new: "",
  existing: "E",
  relocate: "R",
  remove: "X",
};

/** What the Legend says each mark means. */
export const STATUS_LEGEND: { readonly [Key in DeviceStatus]: string } = {
  new: "New",
  existing: "Existing to remain",
  relocate: "Existing to relocate: dashed at the old spot, solid at the new",
  remove: "Existing to remove",
};

/** A saved status, or none for New, a missing one, or one Plot does not know. */
export function parseStatus(value: unknown): { status?: Exclude<DeviceStatus, "new"> } {
  return isDeviceStatus(value) && value !== "new" ? { status: value } : {};
}

export function parseMovedFrom(value: unknown): { movedFrom?: MovedFrom } {
  if (typeof value !== "object" || value === null) return {};
  const { xIn, yIn } = value as Record<string, unknown>;
  return typeof xIn === "number" && typeof yIn === "number" && Number.isFinite(xIn) && Number.isFinite(yIn) ? { movedFrom: { xIn, yIn } } : {};
}

/** "new", "existing", "relocate", "remove" and the words a person types for them. */
export function statusFromWords(text: string): DeviceStatus | null {
  const t = text.trim().toLowerCase();
  if (/^(new|n)$/.test(t)) return "new";
  if (/^(existing|exist|e|existing to remain|remain)$/.test(t)) return "existing";
  if (/^(relocate|relocated|move|r|existing to relocate)$/.test(t)) return "relocate";
  if (/^(remove|removed|demo|demolish|demolition|x|existing to remove)$/.test(t)) return "remove";
  return null;
}
