import type { PlotDocument } from "../document/model.ts";
import { drawingNumber } from "../document/sheet.ts";
import { hornLineHints, hornSpots, PAGE_DB, type HornLineHint } from "../document/systems/horn-coverage.ts";
import { areaCoverage } from "../document/systems/horn-area.ts";
import type { SystemHost } from "../document/systems/host.ts";
import { arg, ArgsError, flag } from "./args.ts";
import { read, type Command } from "./command-types.ts";
import { findSheetRef } from "./refs.ts";

/** "Warehouse 3: its 14 horns hang in one line ..." for `job check` (a hint, never a fault). */
export function hornLineHintText(hint: HornLineHint): string {
  const where = `${hint.area} on ${drawingNumber(hint.sheetId)}`;
  const reach = `At ${hint.watts} W a horn reaches about ${hint.reachFt} ft (${PAGE_DB} dB by its maker's chart)`;
  const check = `Check the floor: plot paging coverage <job> ${drawingNumber(hint.sheetId)} --area "x,y x,y x,y x,y".`;
  if (hint.kind === "oneLine") return `${where}: its ${hint.horns} horns hang in one line, ${hint.feet} ft long. ${reach}, so floor farther than that from the line gets no clear page. If the area is deeper, hang horns in rows across the racks, as EDC did at Simon & Schuster (Warehouse 2 in 3 rows of 4). ${check}`;
  return `${where}: two of its horns stand ${hint.feet} ft apart. ${reach}, so the floor between them gets no clear page. Add a horn in the gap. ${check}`;
}

/** The job's horn hints as one line, or null. */
export function hornCoverageHint(doc: PlotDocument): string | null {
  const hints = hornLineHints(doc as unknown as SystemHost);
  return hints.length ? hints.map(hornLineHintText).join(" ") : null;
}

function ringArg(text: string): { xIn: number; yIn: number }[] {
  const points = text.trim().split(/\s+/).map((pair) => pair.split(",").map(Number));
  if (points.some((p) => p.length !== 2 || p.some((n) => !Number.isFinite(n)))) throw new ArgsError(`--area takes Viewport inches as "x,y x,y x,y", not "${text}".`);
  const ring = points.map(([xIn, yIn]) => ({ xIn: xIn!, yIn: yIn! }));
  // Two corners are a rectangle.
  if (ring.length === 2) return [ring[0]!, { xIn: ring[1]!.xIn, yIn: ring[0]!.yIn }, ring[1]!, { xIn: ring[0]!.xIn, yIn: ring[1]!.yIn }];
  if (ring.length < 3) throw new ArgsError('--area needs two corners or three points at least, like --area "10,2 20,8".');
  return ring;
}

export const PAGING_COVERAGE_COMMANDS: Command[] = [
  {
    name: "paging coverage",
    usage: 'plot paging coverage <job> <sheet> [--area "x,y x,y" | "x,y x,y x,y ..."]',
    summary: `How far each horn on a scaled plan carries a clear page (${PAGE_DB} dB from its maker's chart: a Bogen BDT30A reaches about 80 ft at 30 W, 57 ft at 15 W, 40 ft at 7.5 W). --area, two corners or an outline in Viewport inches, adds how much of that floor the horns inside reach, the spot farthest from any horn, and the rows and columns of horns a square grid takes to cover it. Writes nothing.`,
    run: (ctx, args) =>
      read(ctx, args, (doc) => {
        const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
        const host = doc as unknown as SystemHost;
        const spots = hornSpots(host, sheet);
        const areaText = flag(args, "area");
        const horns = spots.map((spot) => ({ tag: spot.device.name, area: spot.area, watts: spot.watts, reachFt: spot.reachFt }));
        if (!areaText) return { sheet: drawingNumber(sheet.id), horns, ...(spots.length ? {} : { note: "No horn here that Plot has a maker's chart for, or the plan has no scale." }) };
        const found = areaCoverage(host, sheet, ringArg(areaText));
        if (!found) throw new ArgsError(`${drawingNumber(sheet.id)} has no scale, so Plot cannot measure the floor. Set one with plot sheet scale.`);
        return {
          sheet: drawingNumber(sheet.id),
          area: { sqFt: found.areaSqFt, horns: found.horns.length, coveredPercent: found.coveredPercent, farthestFromHornFt: found.farthestFt, ...(found.farthestAt ? { farthestAt: `${found.farthestAt.xIn},${found.farthestAt.yIn}` } : {}) },
          ...(found.gridNeeded ? { gridToCover: { ...found.gridNeeded, horns: found.gridNeeded.rows * found.gridNeeded.columns } } : { note: "No horn inside the area. Add horns, then check again." }),
          horns: found.horns.map((spot) => ({ tag: spot.device.name, watts: spot.watts, reachFt: spot.reachFt })),
        };
      }),
  },
];
