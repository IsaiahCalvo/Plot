import { cloudFrame, marksRevision } from "./cloud-border.ts";
import { cleanRevision } from "./cloud-delta.ts";
import type { Device } from "./device.ts";
import type { Point } from "./geom.ts";
import { drawingNumber, setSheets, viewportBoxInches, type PlotLike } from "./sheet.ts";

/**
 * Devices added since the set last went out that no revision cloud marks (Hazlet
 * week-two walk, 2026-11-09: ten speakers and ten clocks went out as revision 1
 * with no cloud, and Issue said nothing). An issue keeps the Devices it went out
 * with; the next Issue lists the ones that are new and offers to cloud them, one
 * cloud around each group that sits together, in one undo step.
 *
 * An issue recorded before Plot kept its Devices is read from the cable tags it kept.
 */

/** Devices closer than this, in the Viewport's inches, share a cloud (about 1.5 in on an 11x17 print). */
const GROUP_GAP_IN = 3;
/**
 * Room around a group, in the Sheet's own inches: the tag bubble sits beside its symbol on whichever side has
 * room, about an inch out, and the cloud goes around both (edit day walk, 2026-11-09: a bubble to the right of
 * its door sat outside a cloud padded for a bubble above).
 */
const CLOUD_PAD_IN = 1.25;

type Issue = { readonly number: string; readonly sheetIds?: readonly string[]; readonly deviceMarks?: Readonly<Record<string, string>>; readonly planMarks?: Readonly<Record<string, string>>; readonly deviceIds?: readonly string[]; readonly cableTags?: Readonly<Record<string, readonly string[]>> };
type Host = PlotLike & { readonly devices: readonly Device[]; readonly issues?: readonly Issue[] };

/** A Device that moved less than this, in the Viewport's inches, was nudged, not moved. */
const MOVED_IN = 0.25;

/** The Typical a Device carries by hand: its id, "tbd", "blank", or nothing when it takes its Block's. */
function typicalMark(device: Device): string {
  const slot = device.typical;
  return !slot ? "" : slot.kind === "ref" ? slot.typicalId : slot.kind;
}

/** "sheetId|xIn|yIn|blockId|typical" for every placed Device: what an issue keeps of where things were. */
export function deviceMarksOf(devices: readonly Device[]): Record<string, string> {
  return Object.fromEntries(devices.flatMap((device) => (device.placement.kind === "placed" ? [[device.id, `${device.placement.sheetId}|${device.placement.xIn.toFixed(2)}|${device.placement.yIn.toFixed(2)}|${device.blockId}|${typicalMark(device)}`] as const] : [])));
}

export type ChangeKind = "new" | "moved" | "changed" | "deleted";

export type NewDeviceClouds = {
  readonly sheetId: string;
  readonly number: string;
  /** New Devices on this Sheet with no cloud around them. */
  readonly count: number;
  /** How many of each kind, when any is not new (moved, changed to another Block, deleted). */
  readonly kinds?: Readonly<Partial<Record<ChangeKind, number>>>;
  /** One box per group, in the Viewport's inches. */
  readonly boxes: readonly { readonly a: Point; readonly b: Point }[];
};

/**
 * The Devices on the job that were not in the last issue. An older issue kept only the Devices that had a
 * cable tag; a Device gets a tag later without being new (Davion: ACP-1-01), so that issue is read by order
 * instead: Devices join the end of the job's list, and the ones past the last Device it knew are new.
 */
function newDevices(host: Host): Device[] {
  const last = host.issues?.at(-1);
  if (!last) return [];
  if (last.deviceIds) {
    const known = new Set(last.deviceIds);
    return host.devices.filter((device) => !known.has(device.id));
  }
  if (!last.cableTags) return [];
  const known = new Set(Object.keys(last.cableTags));
  const end = host.devices.reduce((at, device, index) => (known.has(device.id) ? index : at), -1);
  return end < 0 ? [] : host.devices.slice(end + 1);
}

function inside(point: Point, frame: readonly Point[]): boolean {
  const xs = frame.map((p) => p.xIn);
  const ys = frame.map((p) => p.yIn);
  return point.xIn >= Math.min(...xs) && point.xIn <= Math.max(...xs) && point.yIn >= Math.min(...ys) && point.yIn <= Math.max(...ys);
}

/** Groups by nearness: a point joins a group when any member is within the gap. */
function groups(points: readonly Point[]): Point[][] {
  const out: Point[][] = [];
  for (const point of points) {
    const near = out.filter((group) => group.some((other) => Math.hypot(other.xIn - point.xIn, other.yIn - point.yIn) <= GROUP_GAP_IN));
    if (near.length === 0) {
      out.push([point]);
      continue;
    }
    near[0]!.push(point, ...near.slice(1).flat());
    for (const merged of near.slice(1)) out.splice(out.indexOf(merged), 1);
  }
  return out;
}

/**
 * Devices moved, changed to another Block or deleted since the last issue, each at the place the cloud belongs:
 * a moved or changed one where it is now, a deleted one where it was (edit day walk, 2026-11-09: a door deleted,
 * one swapped for a card reader and one moved went out as revision 3 with no cloud and no word from Issue).
 */
function editedDevices(host: Host): { sheetId: string; point: Point; kind: ChangeKind }[] {
  const marks = host.issues?.at(-1)?.deviceMarks;
  if (!marks) return [];
  const now = new Map(host.devices.map((device) => [device.id, device]));
  return Object.entries(marks).flatMap(([id, mark]): { sheetId: string; point: Point; kind: ChangeKind }[] => {
    const [sheetId, x, y, blockId, typical] = mark.split("|");
    const was = { xIn: Number(x), yIn: Number(y) };
    if (!sheetId || !Number.isFinite(was.xIn) || !Number.isFinite(was.yIn)) return [];
    const device = now.get(id);
    if (!device || device.placement.kind !== "placed") return [{ sheetId, point: was, kind: "deleted" as const }];
    const at = device.placement;
    const point = { xIn: at.xIn, yIn: at.yIn };
    // Another Block, or another Typical by hand (a door moved from A6 to A8 has other parts and another detail).
    if (device.blockId !== blockId || (typical !== undefined && typicalMark(device) !== typical)) return [{ sheetId: at.sheetId, point, kind: "changed" as const }];
    // Moved to another Sheet: gone from the one it was on, so that Sheet clouds the empty spot too
    // (hard walk 2026-11-10: three cameras left B01 for a new B02 and B01 went out with no mark where they had been).
    if (at.sheetId !== sheetId) return [{ sheetId, point: was, kind: "moved" as const }, { sheetId: at.sheetId, point, kind: "moved" as const }];
    if (Math.hypot(at.xIn - was.xIn, at.yIn - was.yIn) >= MOVED_IN) return [{ sheetId: at.sheetId, point, kind: "moved" as const }];
    return [];
  });
}

export function uncloudedNewDevices(host: Host): NewDeviceClouds[] {
  const fresh = newDevices(host);
  const edited = editedDevices(host);
  if (fresh.length === 0 && edited.length === 0) return [];
  // A Sheet that joined the set after the last issue is new as a whole: the Drawing List says so, and nobody
  // clouds a whole new page (mixed job walk, 2026-11-09: a second floor's eight Devices were offered a cloud).
  const went = host.issues?.at(-1)?.sheetIds ?? [];
  // A cloud from an issue that already went out marks that issue's change, not this one's.
  const issued = new Set((host.issues ?? []).map((issue) => cleanRevision(issue.number)));
  return setSheets(host).flatMap((sheet) => {
    if (went.length > 0 && !went.includes(sheet.id)) return [];
    const frames = sheet.shapes.filter((shape) => marksRevision(shape) && !(shape.revision && issued.has(cleanRevision(shape.revision)))).map((shape) => cloudFrame(shape)?.points ?? []).filter((frame) => frame.length > 0);
    const all: { point: Point; kind: ChangeKind }[] = [
      ...fresh.flatMap((device) => (device.placement.kind === "placed" && device.placement.sheetId === sheet.id ? [{ point: { xIn: device.placement.xIn, yIn: device.placement.yIn }, kind: "new" as const }] : [])),
      ...edited.filter((item) => item.sheetId === sheet.id),
    ].filter((item) => !frames.some((frame) => inside(item.point, frame)));
    if (all.length === 0) return [];
    const points = all.map((item) => item.point);
    const box = viewportBoxInches(sheet);
    const clamp = (value: number, max: number): number => Math.min(max, Math.max(0, value));
    const boxes = groups(points).map((group) => ({
      a: { xIn: clamp(Math.min(...group.map((p) => p.xIn)) - CLOUD_PAD_IN, box.w), yIn: clamp(Math.min(...group.map((p) => p.yIn)) - CLOUD_PAD_IN, box.h) },
      b: { xIn: clamp(Math.max(...group.map((p) => p.xIn)) + CLOUD_PAD_IN, box.w), yIn: clamp(Math.max(...group.map((p) => p.yIn)) + CLOUD_PAD_IN, box.h) },
    }));
    const kinds: Partial<Record<ChangeKind, number>> = {};
    for (const item of all) kinds[item.kind] = (kinds[item.kind] ?? 0) + 1;
    const onlyNew = all.every((item) => item.kind === "new");
    return [{ sheetId: sheet.id, number: drawingNumber(sheet.id), count: points.length, ...(onlyNew ? {} : { kinds }), boxes }];
  });
}

/** "20 Devices on B01 and 3 on B02 are new since revision 0 and have no revision cloud." */
export function newDeviceCloudsText(list: readonly NewDeviceClouds[], last: string): string {
  const total = list.reduce((sum, item) => sum + item.count, 0);
  if (list.some((item) => item.kinds)) {
    // "3 Devices on B01 (1 moved, 1 changed, 1 deleted) and 2 on B02 (2 new) have no revision cloud since revision 2."
    const ORDER: readonly ChangeKind[] = ["new", "moved", "changed", "deleted"];
    const where = list.map((item, index) => {
      const kinds = item.kinds ?? { new: item.count };
      const said = ORDER.filter((kind) => kinds[kind]).map((kind) => `${kinds[kind]} ${kind}`).join(", ");
      return `${index === 0 ? `${item.count} ${item.count === 1 ? "Block" : "Blocks"}` : item.count} on ${item.number} (${said})`;
    });
    const words = where.length > 1 ? `${where.slice(0, -1).join(", ")} and ${where.at(-1)}` : where[0]!;
    return `${words} ${total === 1 ? "has" : "have"} no revision cloud since revision ${last}.`;
  }
  const where = list.map((item, index) => `${index === 0 ? `${item.count} ${item.count === 1 ? "Block" : "Blocks"}` : item.count} on ${item.number}`);
  const words = where.length > 1 ? `${where.slice(0, -1).join(", ")} and ${where.at(-1)}` : where[0]!;
  return `${words} ${total === 1 ? "is" : "are"} new since revision ${last} and ${total === 1 ? "has" : "have"} no revision cloud.`;
}

/** One cloud around each group, marked with the revision being recorded. Steps for one undo. */
export function newDeviceCloudActions(list: readonly NewDeviceClouds[], next: string): { type: "drawCloud"; sheetId: string; a: Point; b: Point; revision: string }[] {
  const revision = cleanRevision(next);
  if (!revision) return [];
  return list.flatMap((item) => item.boxes.map((box) => ({ type: "drawCloud" as const, sheetId: item.sheetId, a: box.a, b: box.b, revision })));
}

/**
 * "file|page|width x height|length" for the floor plan on each Sheet of the set: what an issue keeps of the
 * plans it went out on. A plan replaced since then is named at the next Issue (second-path walk, 2026-11-10:
 * a revised architect's plan went out as revision 1 and Issue said only that one Device had moved).
 */
export function planMarksOf(host: PlotLike): Record<string, string> {
  return Object.fromEntries(setSheets(host).flatMap((sheet) => {
    const source = sheet.viewport.underlay?.source;
    return source ? [[sheet.id, `${source.fileName}|${source.page}|${Math.round(source.width)}x${Math.round(source.height)}|${source.bytesBase64.length}`] as const] : [];
  }));
}

/** Sheets whose floor plan is not the one the last issue went out on. Nothing for an issue that kept no plans. */
export function replacedPlans(host: Host): { readonly sheetId: string; readonly number: string }[] {
  const marks = host.issues?.at(-1)?.planMarks;
  if (!marks) return [];
  const now = planMarksOf(host);
  return Object.keys(now).filter((id) => marks[id] !== undefined && marks[id] !== now[id]).map((sheetId) => ({ sheetId, number: drawingNumber(sheetId) }));
}

/** "B01 has a new floor plan since revision 0." */
export function replacedPlansText(list: readonly { readonly number: string }[], last: string): string {
  const names = list.map((item) => item.number);
  const words = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]!;
  return `${words} ${names.length === 1 ? "has a new floor plan" : "have new floor plans"} since revision ${last}. Say so in the Description if the reader should know.`;
}
