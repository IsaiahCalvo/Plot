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
 *
 * Future is a later phase (Phase 2) drawn on this set for reference: it
 * prints screened with an "F" and keeps its tag, but like Existing it is not
 * this contract's work. It leaves cable, the riser, the closets, the panels
 * and their power, and the Bill of Materials, which lists it apart under
 * "Future (Phase 2)" (Somerset rebuild, gap 7-4).
 *
 * Owner furnished, contractor installs (OFCI): the owner has the unit on hand and
 * the contractor mounts, cables and programs it. The words name no company: Plot is sold to any contractor, and an
 * engineer's set says it the same way (blind test set 7 jobs 03 and 04, SJPS bid set: "procured by owner ... require
 * labor of install and configuration only"; KAL-612 fixes 162 item 5). It is EDC's work like New (cable, the riser,
 * patching, power, its Typical's mounts and parts), prints solid with "OF",
 * and the Bill of Materials lists it without buying the unit (Paramus gap 4).
 *
 * Replace: a new Device where an existing one comes off (Hopatcong PD HQ, hub job 67). EDC's work like New in every
 * count, it prints solid with "RP", and the Demolition List lists the old unit at the same spot to come off.
 */

export const DEVICE_STATUSES = ["new", "existing", "relocate", "remove", "future", "owner", "replace"] as const;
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

/** EDC's work: a New, owner-furnished or relocated Device. Cable, parts, the BOM, the riser, patching and power count only these. */
export function isWork(device: HasStatus): boolean {
  const status = statusOf(device);
  return status === "new" || status === "relocate" || status === "owner" || status === "replace";
}

/** A new Device in place of an existing one, which comes off (listed on the Demolition List). */
export function isReplacement(device: HasStatus): boolean {
  return statusOf(device) === "replace";
}

/** The owner supplies the unit and EDC installs it: listed on the BOM, not bought. */
export function isOwnerFurnished(device: HasStatus): boolean {
  return statusOf(device) === "owner";
}

/** A Device already on the wall and staying (not relocated). */
export function isExisting(device: HasStatus): boolean {
  return statusOf(device) === "existing";
}

export function isRemoved(device: HasStatus): boolean {
  return statusOf(device) === "remove";
}

/** A later phase's Device: drawn for reference, not this contract's work. */
export function isFuture(device: HasStatus): boolean {
  return statusOf(device) === "future";
}

/** Off this contract's head end: demolished, or a later phase's. Its panel, closet gear and riser box go. */
export function isOffJob(device: HasStatus): boolean {
  return isRemoved(device) || isFuture(device);
}

/** The words the desk and the schedules show. */
export const STATUS_WORDS: { readonly [Key in DeviceStatus]: string } = {
  new: "New",
  existing: "Existing to remain",
  relocate: "Existing to relocate",
  remove: "Remove",
  future: "Future (Phase 2)",
  owner: "Owner furnished, contractor installs",
  replace: "Replace existing",
};

/** The one-letter mark on the plan and in the Legend: none for New. */
export const STATUS_MARK: { readonly [Key in DeviceStatus]: string } = {
  new: "",
  existing: "E",
  relocate: "R",
  remove: "X",
  future: "F",
  owner: "OF",
  replace: "RP",
};

/**
 * How wide the mark's ring is: round for one letter, longer with round ends for two (OF, RP), whose letters
 * stood on the ring's own line (KAL-973). The letters keep their size, the smallest a plan may print.
 */
export function statusMarkWidthIn(lettersWidthIn: number, heightIn: number): number {
  return Math.max(heightIn, lettersWidthIn + heightIn * 0.45);
}

/** The outline of a mark `w` wide and `h` tall about (cx, cy), its two ends half circles. */
export function statusMarkRing(cx: number, cy: number, w: number, h: number): { readonly x: number; readonly y: number }[] {
  const r = h / 2;
  const reach = w / 2 - r;
  const end = (at: number, from: number) =>
    Array.from({ length: 13 }, (_, i) => {
      const angle = ((from + (i * 180) / 12) * Math.PI) / 180;
      return { x: at + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
    });
  return [...end(cx + reach, -90), ...end(cx - reach, 90)];
}

/** What the Legend says each mark means. */
export const STATUS_LEGEND: { readonly [Key in DeviceStatus]: string } = {
  new: "New",
  existing: "Existing to remain",
  relocate: "Existing to relocate: dashed at the old spot, solid at the new",
  remove: "Existing to remove",
  future: "Future (Phase 2): shown for reference, not in this contract",
  owner: "Owner furnished, contractor installs",
  replace: "Replace: new device in place of an existing one, which comes off",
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

/** "new", "existing", "relocate", "remove", "future", "owner" and the words a person types for them. */
export function statusFromWords(text: string): DeviceStatus | null {
  const t = text.trim().toLowerCase();
  if (/^(new|n)$/.test(t)) return "new";
  if (/^(existing|exist|e|existing to remain|remain)$/.test(t)) return "existing";
  if (/^(relocate|relocated|move|r|existing to relocate)$/.test(t)) return "relocate";
  if (/^(remove|removed|demo|demolish|demolition|x|existing to remove)$/.test(t)) return "remove";
  if (/^(future|fut|f|later|phase ?[2-9]|p[2-9]|future \(phase ?[2-9]\))$/.test(t)) return "future";
  if (/^(replace|replaced|replacement|rp|swap|replace existing)$/.test(t)) return "replace";
  if (/^(owner|of|ofci|by owner|owner furnished|owner furnished,? (?:edc|contractor) installs|owner-furnished)$/.test(t)) return "owner";
  return null;
}
