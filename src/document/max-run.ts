import { gaugeText, type CableType } from "./cable-types.ts";
import type { Device } from "./device.ts";
import { distance, type Point } from "./geom.ts";
import { deviceRunOn, nearestOnPolyline, planScaleOf, roundingOf, SLACK_FT, type Pathway } from "./pathways.ts";
import { bubbleCodes, cableRunsOf } from "./set-schedules/cable.ts";
import { cableTypeOf, type SetScheduleHost } from "./set-schedules/table.ts";
import { drawingNumber, type Sheet } from "./sheet.ts";

/**
 * How long one cable may run. Ethernet (CAT 5e, 6, 6A) stops at a 100 m
 * (328 ft) channel; the patch cords at both ends take up to 10 m, so the
 * installed run warns at 295 ft (TIA-568 permanent link, 90 m). Other cables
 * warn only when the Cable Type carries its own limit. Without a scale there
 * is no length, so no warning.
 */
export const ETHERNET_MAX_RUN_FT = 295;

/** The limit in feet, or null when this cable has none. 0 on the type means "no limit". */
export function cableMaxRunFt(type: Pick<CableType, "description" | "application"> & { readonly maxRunFt?: number }): number | null {
  if (typeof type.maxRunFt === "number" && Number.isFinite(type.maxRunFt)) return type.maxRunFt > 0 ? type.maxRunFt : null;
  const cat = /^CAT (5e|6|6A)$/.test(gaugeText(type));
  return cat && /ethernet|data/i.test(type.application) ? ETHERNET_MAX_RUN_FT : null;
}

/** A Device whose routed cable is longer than its cable allows. */
export type RunOver = {
  readonly deviceId: string;
  readonly tag: string;
  readonly sheetId: string;
  readonly pathwayId: string;
  readonly code: string;
  /** "CAT 6", or the code when the cable has no gauge words. */
  readonly cableWords: string;
  readonly lengthFt: number;
  readonly maxFt: number;
  readonly overFt: number;
};

type Host = SetScheduleHost;

/** The tightest limit among the Device's cables, with the code that sets it. */
export function deviceMaxRun(host: Host, device: Device): { code: string; words: string; maxFt: number } | null {
  let best: { code: string; words: string; maxFt: number } | null = null;
  for (const { code } of bubbleCodes(host, device)) {
    const type = cableTypeOf(host, code);
    const maxFt = type ? cableMaxRunFt(type) : null;
    if (type && maxFt !== null && (!best || maxFt < best.maxFt)) best = { code, words: gaugeText(type) || code, maxFt };
  }
  return best;
}

/** Every routed Device over its cable's limit on this Sheet. None when the plan has no scale. */
export function runsOverOn(host: Host, sheet: Sheet): RunOver[] {
  if (!sheet.pathways?.length || !planScaleOf(sheet)) return [];
  return host.devices.flatMap((device) => {
    const run = device.placement.kind === "placed" && device.placement.sheetId === sheet.id ? deviceRunOn(sheet, device, roundingOf(host)) : null;
    if (!run || run.lengthFt === null) return [];
    const limit = deviceMaxRun(host, device);
    if (!limit || run.lengthFt <= limit.maxFt) return [];
    return [{ deviceId: device.id, tag: device.name, sheetId: sheet.id, pathwayId: run.pathwayId, code: limit.code, cableWords: limit.words, lengthFt: run.lengthFt, maxFt: limit.maxFt, overFt: run.lengthFt - limit.maxFt }];
  });
}

/** Every Device over its limit, Sheet by Sheet. */
export function runsOver(host: Host): RunOver[] {
  return host.sections.flatMap((section) => section.sheets.flatMap((sheet) => runsOverOn(host, sheet)));
}

/** "C-1-03 is 405 ft. CAT 6 stops at 295 ft, so it is 110 ft over." */
export function runOverText(over: RunOver, withSheet = false): string {
  const where = withSheet ? ` on ${drawingNumber(over.sheetId)}` : "";
  return `${over.tag}${where} runs ${over.lengthFt} ft. ${over.cableWords} stops at ${over.maxFt} ft, so it is ${over.overFt} ft over.`;
}

/** The route past the limit: from the point where the cable reaches its limit to the closet end. */
export function overSection(pathway: Pathway, device: Point, maxFt: number, paperInPerWorldIn: number): Point[] {
  const budgetIn = (maxFt - SLACK_FT) * 12 * paperInPerWorldIn;
  const near = nearestOnPolyline(pathway.points, device);
  let left = budgetIn - near.distance;
  if (left <= 0) return [near.point, ...pointsAfter(pathway.points, near.alongIn)];
  let walked = 0;
  const pts = pathway.points;
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const length = distance(a, b);
    const end = walked + length;
    if (end > near.alongIn) {
      const from = Math.max(walked, near.alongIn);
      const room = end - from;
      if (room >= left) {
        const t = (from - walked + left) / (length || 1);
        return [{ xIn: a.xIn + (b.xIn - a.xIn) * t, yIn: a.yIn + (b.yIn - a.yIn) * t }, ...pts.slice(i)];
      }
      left -= room;
    }
    walked = end;
  }
  return [];
}

function pointsAfter(points: readonly Point[], alongIn: number): Point[] {
  let walked = 0;
  for (let i = 1; i < points.length; i += 1) {
    walked += distance(points[i - 1]!, points[i]!);
    if (walked > alongIn) return points.slice(i);
  }
  return [];
}

/** A cable with no drawn route whose estimated length is past its cable's limit (bughunt 21). */
export type EstimateOver = { readonly deviceId: string; readonly tag: string; readonly cableTag: string; readonly sheetId: string; readonly cableWords: string; readonly lengthFt: number; readonly maxFt: number };

/**
 * Plot's estimate prints on the Cable Schedule as a length; when it is past the limit (a WAP across a
 * plant, 365 ft of CAT 6), the set should not go out silently. A drawn route is checked by runsOverOn.
 */
export function estimatesOver(host: Host): EstimateOver[] {
  return cableRunsOf(host).flatMap((row) => {
    if (row.feet === null || !/^Estimate: no route/i.test(row.pathway)) return [];
    const type = cableTypeOf(host, row.code);
    const maxFt = type ? cableMaxRunFt(type) : null;
    const device = host.devices.find((item) => item.id === row.deviceId);
    if (!type || maxFt === null || row.feet <= maxFt || device?.placement.kind !== "placed") return [];
    return [{ deviceId: row.deviceId, tag: row.device, cableTag: row.tag, sheetId: device.placement.sheetId, cableWords: gaugeText(type) || row.code, lengthFt: row.feet, maxFt }];
  });
}

/** "W-01-02 (WAP-1-02) on B01 is about 365 ft by Plot's estimate. CAT 6 stops at 295 ft. ..." */
export function estimateOverText(over: EstimateOver): string {
  return `${over.cableTag} (${over.tag}) on ${drawingNumber(over.sheetId)} is about ${over.lengthFt} ft by Plot's estimate. ${over.cableWords} stops at ${over.maxFt} ft. Draw its route to measure it, or send ${over.tag} to a nearer closet.`;
}
