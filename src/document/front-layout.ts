import { isLayerHidden, layerColor, LAYER_COVERAGE, LAYER_DORI, LAYER_VIEW_CONES, isDeviceHidden } from "./layers.ts";
import { deviceCoverage, deviceCoverageShape } from "./range-resolve.ts";
import type { ViewPurpose } from "./view-cone.ts";
import { deviceViewCone } from "./view-cone-resolve.ts";
import { DEVICE_STATUSES, statusOf } from "./device-status.ts";
import { legendBuildings, abbreviationsFor, cablesInSet, coverFacts, drawingList, labeling, legendSymbolRows, typicalIndex, type DrawingList, type FrontHost } from "./front-data.ts";
import { FRONT_PAD_IN, type FrontItem } from "./front-layout-kit.ts";
import { coverItems } from "./front-layout-cover.ts";
import { drawingListItems, leftOverWords, listTableWidth, planList, rfiLayout, rfiLeftWords } from "./front-layout-list.ts";
import { legendItems, type CoverageRole, type LegendInput } from "./front-layout-legend.ts";
import { frontOf } from "./front-matter.ts";
import { siteWork, siteWorkRows } from "./site-work.ts";
import { frontSheetOf, isFrontSheet, listSheetsOf } from "./front-sheets.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import { PATHWAY_KINDS, type PathwayKind } from "./pathways.ts";
import { wallFieldPlan } from "./wall-fields/columns.ts";
import { newFiberBackbones } from "./set-schedules/fiber-backbone.ts";
import { fiberEndParts } from "./set-schedules/fiber-parts.ts";

/**
 * Every item one front Sheet draws in its Viewport, in Viewport inches. The
 * desk (front-sheet-view.ts) and the Issue (print-front.ts) both call this.
 */

/** The DORI zones the set's plans draw: a plan with Camera views and DORI bands both on, and each cone's own purpose and bands on it. */
function doriInSet(host: FrontHost): LegendInput["dori"] {
  const purposes = new Set<ViewPurpose>();
  for (const sheet of host.sections.flatMap((section) => section.sheets)) {
    if (isLayerHidden(sheet.layerStates, LAYER_VIEW_CONES) || isLayerHidden(sheet.layerStates, LAYER_DORI)) continue;
    for (const device of host.devices) {
      if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id || isDeviceHidden(sheet.layerStates, device)) continue;
      const cone = deviceViewCone(host, sheet, device);
      if (!cone?.purpose) continue;
      purposes.add(cone.purpose);
      for (const band of cone.bands ?? []) purposes.add(band.purpose);
    }
  }
  return purposes.size > 0 ? { color: layerColor(LAYER_VIEW_CONES, host.layers), purposes: [...purposes] } : undefined;
}

/** The kinds of coverage the set's plans draw: a plan with the Coverage Layer on and a Device on it with a reach. */
function coverageInSet(host: FrontHost): LegendInput["coverage"] {
  const roles = new Set<CoverageRole>();
  for (const sheet of host.sections.flatMap((section) => section.sheets)) {
    if (isLayerHidden(sheet.layerStates, LAYER_COVERAGE)) continue;
    for (const device of host.devices) {
      if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id || isDeviceHidden(sheet.layerStates, device)) continue;
      const found = deviceCoverage(host, device);
      if (found && deviceCoverageShape(host, sheet, device)) roles.add(found.role);
    }
  }
  return roles.size > 0 ? { color: layerColor(LAYER_COVERAGE, host.layers), roles: [...roles] } : undefined;
}

/** The kinds of route the set's plans draw, in the order Plot offers them, home runs left out. */
function pathwaysInSet(host: FrontHost): Exclude<PathwayKind, "homeRun">[] {
  const kinds = new Set<PathwayKind>();
  for (const sheet of host.sections.flatMap((section) => section.sheets)) {
    for (const pathway of sheet.pathways ?? []) if (!isLayerHidden(sheet.layerStates, pathway.layerId)) kinds.add(pathway.kind);
  }
  return PATHWAY_KINDS.filter((kind): kind is Exclude<PathwayKind, "homeRun"> => kind !== "homeRun" && kinds.has(kind));
}

/**
 * The racks, fiber enclosures and fiber panels EDC furnishes in the closets, with their counts: by others left out. EDC's
 * Linde Keasbey layout keys "RACK MA-EWR-10-17SD 2" and the fiber panels beside its route (blind test set 5 job 03, round 2
 * gap 3). Only for a set whose plans place no Blocks, where the closets' gear is all the set draws; a Device job's Legend
 * keys its Blocks, as every Schneider Legend does.
 */
function closetGearInSet(host: FrontHost): { words: string; qty: number }[] {
  const counts = new Map<string, number>();
  const add = (words: string, qty = 1) => counts.set(words, (counts.get(words) ?? 0) + qty);
  const named = (label: string, part: string) => (part.trim() ? `${label} (${part.trim()})` : label);
  for (const gear of wallFieldPlan(host as never).gear) {
    if (gear.rack && !gear.rack.frame.byOthers) add(named(gear.rack.frame.label, gear.rack.frame.partNumber));
    for (const item of [...(gear.rack?.items ?? []), ...gear.wall]) if (item.kind === "fiberEnclosure" && !item.byOthers) add(named(item.label, item.partNumber));
  }
  for (const fiber of newFiberBackbones(host as never)) {
    for (const part of fiberEndParts(fiber)) if (part.item === "Fiber Adapter Panel") add(named(part.item, part.model), part.qty);
  }
  return [...counts].map(([words, qty]) => ({ words, qty }));
}

function legendInput(host: FrontHost): LegendInput {
  const legend = legendSymbolRows(host);
  const dori = doriInSet(host);
  const coverage = coverageInSet(host);
  const buildings = legendBuildings(host, legend.rows);
  const site = siteWorkRows(siteWork(host, host.sections.flatMap((section) => section.sheets)));
  const pathways = pathwaysInSet(host);
  const gear = legend.rows.length === 0 && host.cableTypes ? closetGearInSet(host) : [];
  return {
    symbols: legend.rows,
    ...(buildings.length > 0 ? { buildings } : {}),
    symbolStyle: legend.style,
    abbreviations: abbreviationsFor(host),
    labeling: labeling(host),
    cables: cablesInSet(host),
    typicals: typicalIndex(host),
    statuses: DEVICE_STATUSES.filter((status) => status !== "new" && host.devices.some((device) => statusOf(device) === status)),
    ...(dori ? { dori } : {}),
    ...(coverage ? { coverage } : {}),
    ...(site.length > 0 ? { siteWork: site } : {}),
    ...(pathways.length > 0 ? { pathways } : {}),
    ...(gear.length > 0 ? { closetGear: gear } : {}),
  };
}

/**
 * True when the Legend would print only its headings: no symbol, no closet gear, no route, no hand-hole, no
 * abbreviation and no cable. Issue names it, as it names an empty plan Page (tester A#16: a new job printed a
 * Legend with "Symbols" and "Abbreviations" and nothing under them, and Issue said nothing).
 */
export function legendIsEmpty(host: FrontHost): boolean {
  const input = legendInput(host);
  return input.symbols.length === 0 && !input.closetGear?.length && !input.siteWork?.length && !input.pathways?.length && input.abbreviations.length === 0 && input.cables.length === 0;
}

export function frontItems(host: FrontHost, sheet: Sheet): FrontItem[] {
  if (!isFrontSheet(sheet)) return [];
  const box = viewportBoxInches(sheet);
  const pad = FRONT_PAD_IN;
  const w = box.w - pad * 2;
  const h = box.h - pad * 2;
  const shift = (items: FrontItem[]): FrontItem[] => items.map((item) => moved(item, pad));
  switch (sheet.kind) {
    case "cover":
      return coverItems(coverFacts(host), box.w, box.h, box.x);
    case "drawingList": {
      // A long list runs on from one Drawing List Sheet to the next.
      const pages = listSheetsOf(host.sections);
      return shift(drawingListItems(drawingList(host), 0, w, h, Math.max(0, pages.findIndex((item) => item.id === sheet.id)), Math.max(1, pages.length)));
    }
    case "legend": {
      if (!frontOf(host).combineLegendAndList) return shift(legendItems(legendInput(host), 0, w, h));
      // A small job: the list on the left, the Legend on the right (Rock Center SE-T-A02).
      const list = drawingList(host);
      const listW = combinedListWidth(list, w);
      return shift([...drawingListItems(list, 0, listW, h, 0, 1, true), ...legendItems(legendInput(host), listW + 0.8, w - listW - 0.8, h)]);
    }
    default:
      return [];
  }
}

/** The list's share of a combined Sheet: one table wide, never more than 40 percent. */
function combinedListWidth(list: DrawingList, w: number): number {
  return Math.min(w * 0.4, listTableWidth(list));
}

function moved(item: FrontItem, d: number): FrontItem {
  switch (item.kind) {
    case "rule":
      return { ...item, x1: item.x1 + d, y1: item.y1 + d, x2: item.x2 + d, y2: item.y2 + d };
    case "circle":
      return { ...item, cx: item.cx + d, cy: item.cy + d };
    case "ring":
      return { ...item, points: item.points.map((point) => ({ x: point.x + d, y: point.y + d })) };
    case "figure":
      return { ...item, cx: item.cx + d, cy: item.cy + d };
    default:
      return { ...item, x: item.x + d, y: item.y + d };
  }
}

/**
 * How many Sheets of the set the Drawing List has no room for, and whether
 * its Revision Log fits. The panel offers another Drawing List Sheet and the
 * Issue warns while anything is left over.
 */
export function listOverflow(host: FrontHost): { readonly sheets: number; readonly attached: number; readonly log: boolean; readonly words: string; readonly rfis: number } {
  const combined = frontOf(host).combineLegendAndList;
  const pages = combined ? [] : listSheetsOf(host.sections);
  const first = combined ? frontSheetOf(host.sections, "legend") : pages[0];
  if (!first) return { sheets: 0, attached: 0, log: true, words: "", rfis: 0 };
  const box = viewportBoxInches(first);
  const list = drawingList(host);
  const w = box.w - 0.8;
  const plan = planList(list, combined ? combinedListWidth(list, w) : w, box.h - 0.8, Math.max(1, pages.length));
  // Attached rows run last; they are not Sheets, so they are counted apart.
  const left = list.rows.slice(list.rows.length - plan.unplaced);
  const attached = left.filter((row) => row.attached).length;
  // Pending RFI rows that run past the last Drawing List Page (blind test 04, round 2: Amity's 31 ran off A03).
  const rfis = plan.logPlaced ? rfiLayout(list, combined ? combinedListWidth(list, w) : w, box.h - 0.8, Math.max(1, pages.length)).left : 0;
  const words = [leftOverWords(left, " and "), ...(rfis > 0 ? [rfiLeftWords(rfis)] : [])].filter(Boolean).join(" and ");
  return { sheets: left.length - attached, attached, log: plan.logPlaced, words, rfis };
}
