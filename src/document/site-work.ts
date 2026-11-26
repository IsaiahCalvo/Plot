import { findBlock, type Device, type Stencil } from "./device.ts";
import { isWork } from "./device-status.ts";
import type { Point } from "./geom.ts";
import { nearestOnPolyline, planScaleOf, type Pathway } from "./pathways.ts";
import { drawingNumber, type Sheet } from "./sheet.ts";
import { conduitNeeds, existingConduitFill, isSiteConduit } from "./conduit-size.ts";
import { closetsOf } from "./links/types.ts";
import { isSitePlanSheet } from "./plan-furniture.ts";

/**
 * The site work a camera job leaves to the general contractor, listed so the GC can price it (blind test set 2,
 * job 06 gap 3). EDC's Hillsdale design (p. 1) draws a red octagon at every pole, "Ground Hand-Hole Conduit Junction
 * Box to be installed by GC", and the GC's 2.5 in and 1.5 in underground conduit between them, each in its legend.
 * So Plot counts the hand-hole Devices and adds up the conduit drawn on the plans, size by size.
 *
 * A branch drawn with `pathway add --joins` carries on along its trunk to the closet, so its points repeat the
 * trunk's. A stretch that runs along an earlier conduit is the same trench and is counted once.
 */

export type SiteConduit = {
  /** The trade size as typed, 2" or 1-1/2"; "No size" when none was given. */
  readonly size: string;
  readonly runs: number;
  /** Real feet along the drawn routes, rounded up, or null when no plan they are on has a scale. */
  readonly feet: number | null;
  /** The pathways, B01/3, so a reader can find each one. */
  readonly pathways: readonly string[];
};

export type SiteWork = {
  readonly handholes: readonly string[];
  readonly conduit: readonly SiteConduit[];
  /** Conduit on a plan with no scale: drawn, but Plot cannot measure it. */
  readonly unmeasured: readonly string[];
  /** Each site conduit drawn at another size than its cables need (conduit-size.ts): what `pathway size` would set. */
  readonly resize?: readonly { readonly pathway: string; readonly drawn: string; readonly needs: string; readonly cables: number }[];
  /** The owner's existing conduit the cables reuse: no GC work, only how full it runs (conduit-size.ts). */
  readonly existing?: readonly { readonly pathway: string; readonly size: string; readonly cables: number; readonly fillPct: number | null; readonly overFill: boolean }[];
};

type Host = { readonly stencil: Stencil; readonly devices: readonly Device[] };

/** The one command that makes the GC's hand-hole Block in a job (the handhole figure, HH tags, no Typical). */
export const HANDHOLE_ADD = 'plot block add <job> --name "Hand-hole (by GC)" --figure handhole --category "Site work by GC" --prefix HH';

/** True when a Device draws the GC's hand-hole. */
export function isHandhole(stencil: Stencil, device: Pick<Device, "blockId">): boolean {
  return findBlock(stencil, device.blockId)?.figure === "handhole";
}

/**
 * Whether a sized route on this Sheet runs inside a building, so it is sized as building raceway, not a GC trench: a
 * home run with Devices on a plan that is not a site plan, shows no hand-hole and runs to no pole (blind test 6 job 01,
 * the garage's 1" RGS home runs). A conduit drawn as such stays site work, as does anything on a site plan.
 */
export function insideRunOf(host: Host, sheet: Sheet): (pathway: Pathway) => boolean {
  if (isSitePlanSheet(sheet)) return () => false;
  const placedHere = host.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id);
  if (placedHere.some((device) => isHandhole(host.stencil, device))) return () => false;
  const closets = closetsOf(host as never);
  const poles = new Set(closets.filter((closet) => closet.kind === "pole").map((closet) => closet.id));
  const poleNames = closets.filter((closet) => closet.kind === "pole").map((closet) => closet.name.trim().toLowerCase());
  const onPole = new Set(host.devices.filter((device) => device.homeClosetId && poles.has(device.homeClosetId)).map((device) => device.id));
  return (pathway) =>
    pathway.kind === "homeRun" && pathway.deviceIds.length > 0 && !poleNames.includes((pathway.toLabel ?? "").trim().toLowerCase()) && !pathway.deviceIds.some((id) => onPole.has(id));
}

/** How close two routes run, in paper inches, to be one trench (pathways.ts JOIN_IN). */
const SAME_TRENCH_IN = 0.08;

/**
 * Paper inches of a route that do not run along any route before it. A leg counts as the same trench when its two
 * ends and three points between lie on one earlier route: a `--joins` branch repeats its trunk's points exactly, and
 * the leg that meets the trunk still counts in full.
 */
function newLengthIn(points: readonly Point[], earlier: readonly (readonly Point[])[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const length = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
    if (length <= 0) continue;
    const spots = [0, 0.25, 0.5, 0.75, 1].map((t) => ({ xIn: a.xIn + (b.xIn - a.xIn) * t, yIn: a.yIn + (b.yIn - a.yIn) * t }));
    const repeated = earlier.some((route) => route.length > 1 && spots.every((spot) => nearestOnPolyline(route, spot).distance <= SAME_TRENCH_IN));
    if (!repeated) total += length;
  }
  return total;
}

const sizeOf = (pathway: Pathway): string => pathway.size?.trim() || "No size";

/** The job's hand-holes and conduit, from the placed Devices and the drawn pathways of the given Sheets. */
export function siteWork(host: Host, sheets: readonly Sheet[]): SiteWork {
  const onSheets = new Set(sheets.map((sheet) => sheet.id));
  const handholes = host.devices
    .filter((device) => device.placement.kind === "placed" && onSheets.has(device.placement.sheetId) && isWork(device) && isHandhole(host.stencil, device))
    .map((device) => device.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const bySize = new Map<string, { runs: number; feet: number; measured: boolean; pathways: string[] }>();
  const unmeasured: string[] = [];
  for (const sheet of sheets) {
    const scale = planScaleOf(sheet);
    // A run drawn along the owner's existing conduit is no new trench (Carteret Chrome Park, blind test 3 job 01).
    const earlier: (readonly Point[])[] = (sheet.pathways ?? []).filter((pathway) => pathway.kind === "existingConduit").map((pathway) => pathway.points);
    (sheet.pathways ?? []).forEach((pathway, index) => {
      // A home run drawn with a trade size runs in conduit too: Hillsdale drew each pole's with --size 2" and had to draw
      // a second, branch conduit beside it before the GC count saw its feet (blind test 2 round 5, job 06 gap 4).
      if (!isSiteConduit(pathway) || pathway.points.length < 2) return;
      const ref = `${drawingNumber(sheet.id)}/${index + 1}`;
      const size = sizeOf(pathway);
      const entry = bySize.get(size) ?? { runs: 0, feet: 0, measured: false, pathways: [] };
      entry.runs += 1;
      entry.pathways.push(ref);
      if (scale && scale > 0) {
        entry.feet += newLengthIn(pathway.points, earlier) / scale / 12;
        entry.measured = true;
      } else unmeasured.push(ref);
      earlier.push(pathway.points);
      bySize.set(size, entry);
    });
  }
  const conduit = [...bySize.entries()]
    .map(([size, entry]) => ({ size, runs: entry.runs, feet: entry.measured ? Math.ceil(entry.feet - 1e-6) : null, pathways: entry.pathways }))
    .sort((a, b) => tradeInches(b.size) - tradeInches(a.size) || a.size.localeCompare(b.size));
  const resize = sheets.flatMap((sheet) => {
    const index = new Map((sheet.pathways ?? []).map((pathway, at) => [pathway.id, { pathway, at }]));
    return conduitNeeds(sheet, insideRunOf(host, sheet)).flatMap((need) => {
      const hit = index.get(need.pathwayId)!;
      const drawn = sizeOf(hit.pathway);
      return drawn.replace(/\s+/g, "") === need.size ? [] : [{ pathway: `${drawingNumber(sheet.id)}/${hit.at + 1}`, drawn, needs: need.size, cables: need.cables }];
    });
  });
  const existing = sheets.flatMap((sheet) => {
    const at = new Map((sheet.pathways ?? []).map((pathway, index) => [pathway.id, index]));
    return existingConduitFill(sheet).map(({ pathwayId, ...fill }) => ({ pathway: `${drawingNumber(sheet.id)}/${at.get(pathwayId)! + 1}`, ...fill }));
  });
  return { handholes, conduit, unmeasured, ...(resize.length ? { resize } : {}), ...(existing.length ? { existing } : {}) };
}

/** A trade size in inches, for the order (2-1/2" before 1-1/2"); 0 when it reads as none. */
function tradeInches(size: string): number {
  const match = /^(\d+(?:\.\d+)?)?(?:[- ]?(\d+)\/(\d+))?/.exec(size.trim());
  if (!match) return 0;
  const whole = match[1] ? Number(match[1]) : 0;
  const part = match[2] && match[3] ? Number(match[2]) / Number(match[3]) : 0;
  return whole + part;
}

/** The Legend's Site Work rows: what, how many, and who puts it in. Empty when the job draws no hand-hole. */
export function siteWorkRows(work: SiteWork): string[][] {
  if (work.handholes.length === 0) return [];
  const rows: string[][] = [["Ground hand-hole", String(work.handholes.length), "Conduit junction box, installed by GC"]];
  for (const run of work.conduit) {
    const what = run.size === "No size" ? "Conduit" : `${run.size} conduit`;
    const feet = run.feet === null ? "Not measured" : `${run.feet.toLocaleString("en-US")} ft`;
    rows.push([what, feet, `${run.runs} run${run.runs === 1 ? "" : "s"}, installed by GC`]);
  }
  return rows;
}
