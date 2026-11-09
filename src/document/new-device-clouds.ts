import { cloudFrame, drawsCloud } from "./cloud-border.ts";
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
 * An issue recorded before Plot kept its Devices is read from the cable tags it
 * kept: a Device that has a cable now and had none then is new.
 */

/** Devices closer than this, on paper, share a cloud. */
const GROUP_GAP_IN = 2;
/** Room around a group for its symbols. */
const CLOUD_PAD_IN = 0.45;
/** Room above it: a tag bubble sits over its symbol, and the cloud goes around both. */
const CLOUD_PAD_TOP_IN = 0.95;

type Issue = { readonly number: string; readonly deviceIds?: readonly string[]; readonly cableTags?: Readonly<Record<string, readonly string[]>> };
type Host = PlotLike & { readonly devices: readonly Device[]; readonly issues?: readonly Issue[] };

export type NewDeviceClouds = {
  readonly sheetId: string;
  readonly number: string;
  /** New Devices on this Sheet with no cloud around them. */
  readonly count: number;
  /** One box per group, in the Viewport's inches. */
  readonly boxes: readonly { readonly a: Point; readonly b: Point }[];
};

/** The Devices on the job that were not in the last issue. `cabled`: ids that carry a cable tag now, for an old issue. */
function newDevices(host: Host, cabled?: ReadonlySet<string>): Device[] {
  const last = host.issues?.at(-1);
  if (!last) return [];
  if (last.deviceIds) {
    const known = new Set(last.deviceIds);
    return host.devices.filter((device) => !known.has(device.id));
  }
  if (!last.cableTags || !cabled) return [];
  const known = new Set(Object.keys(last.cableTags));
  return host.devices.filter((device) => cabled.has(device.id) && !known.has(device.id));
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

export function uncloudedNewDevices(host: Host, cabled?: ReadonlySet<string>): NewDeviceClouds[] {
  const fresh = newDevices(host, cabled);
  if (fresh.length === 0) return [];
  return setSheets(host).flatMap((sheet) => {
    const frames = sheet.shapes.filter(drawsCloud).map((shape) => cloudFrame(shape)?.points ?? []).filter((frame) => frame.length > 0);
    const points = fresh.flatMap((device): Point[] => {
      const at = device.placement;
      if (at.kind !== "placed" || at.sheetId !== sheet.id) return [];
      const point = { xIn: at.xIn, yIn: at.yIn };
      return frames.some((frame) => inside(point, frame)) ? [] : [point];
    });
    if (points.length === 0) return [];
    const box = viewportBoxInches(sheet);
    const clamp = (value: number, max: number): number => Math.min(max, Math.max(0, value));
    const boxes = groups(points).map((group) => ({
      a: { xIn: clamp(Math.min(...group.map((p) => p.xIn)) - CLOUD_PAD_IN, box.w), yIn: clamp(Math.min(...group.map((p) => p.yIn)) - CLOUD_PAD_TOP_IN, box.h) },
      b: { xIn: clamp(Math.max(...group.map((p) => p.xIn)) + CLOUD_PAD_IN, box.w), yIn: clamp(Math.max(...group.map((p) => p.yIn)) + CLOUD_PAD_IN, box.h) },
    }));
    return [{ sheetId: sheet.id, number: drawingNumber(sheet.id), count: points.length, boxes }];
  });
}

/** "20 Devices on B01 and 3 on B02 are new since revision 0 and have no revision cloud." */
export function newDeviceCloudsText(list: readonly NewDeviceClouds[], last: string): string {
  const total = list.reduce((sum, item) => sum + item.count, 0);
  const where = list.map((item, index) => `${index === 0 ? `${item.count} ${total === 1 ? "Device" : "Devices"}` : item.count} on ${item.number}`);
  const words = where.length > 1 ? `${where.slice(0, -1).join(", ")} and ${where.at(-1)}` : where[0]!;
  return `${words} ${total === 1 ? "is" : "are"} new since revision ${last} and ${total === 1 ? "has" : "have"} no revision cloud.`;
}

/** One cloud around each group, marked with the revision being recorded. Steps for one undo. */
export function newDeviceCloudActions(list: readonly NewDeviceClouds[], next: string): { type: "drawCloud"; sheetId: string; a: Point; b: Point; revision: string }[] {
  const revision = cleanRevision(next);
  if (!revision) return [];
  return list.flatMap((item) => item.boxes.map((box) => ({ type: "drawCloud" as const, sheetId: item.sheetId, a: box.a, b: box.b, revision })));
}
