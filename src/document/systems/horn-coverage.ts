import { deviceField, type Device } from "../device.ts";
import { isWork } from "../device-status.ts";
import { planScaleOf } from "../enlarged-plans.ts";
import type { Sheet } from "../sheet.ts";
import { typicalOfDevice, type SystemHost } from "./host.ts";
import { speakerTap } from "./paging-zones.ts";

/**
 * How far a paging horn carries a clear page across an open floor (blind test 3, Simon & Schuster gap 5: one line of
 * horns down a 300 ft deep warehouse, and Plot had no coverage check for horns).
 *
 * Bogen's BDT30A spec sheet gives its level on axis at 1 kHz: 97 dB at 64 ft on the 30 W tap, 3 dB less for each
 * halving of the tap (94 dB at 15 W, 91 dB at 7.5 W), falling 6 dB for each doubling of distance. A page reads clearly
 * at 95 dB: a busy warehouse runs near 85 dBA, and a page wants 10 dB over it. EDC's own grid agrees: Simon &
 * Schuster's Warehouse 2 hangs 30 W horns about 130 ft apart in rows about 80 ft apart, so no spot is farther than
 * about 76 ft from a horn (95.5 dB). A horn's reach is the distance where its level falls to 95 dB: about 80 ft at
 * 30 W, 57 ft at 15 W, 40 ft at 7.5 W. A two-way horn throws both ways down the aisle; Plot draws its reach as a circle.
 */
export const PAGE_DB = 95;
const HORN_TABLES: readonly { readonly product: RegExp; readonly dbAt64FtAt30W: number; readonly source: string }[] = [
  { product: /\bBDT30A\b/i, dbAt64FtAt30W: 97, source: "Bogen BDT30A spec sheet, SPL by distance" },
];

/** The horn's level table, when Plot has its maker's figures. */
function hornTable(host: SystemHost, device: Device): (typeof HORN_TABLES)[number] | undefined {
  const parts = typicalOfDevice(host, device)?.wiring?.parts ?? [];
  const horn = parts.find((part) => part.kind === "horn" && part.role !== "remote" && !part.byOthers);
  const words = `${horn?.productId ?? ""} ${horn?.keyText ?? ""} ${deviceField(device, "model")}`;
  return horn ? HORN_TABLES.find((table) => table.product.test(words)) : undefined;
}

/** Feet a horn on `watts` carries a 95 dB page, from its maker's table. */
export function hornReachFt(dbAt64FtAt30W: number, watts: number): number {
  if (watts <= 0) return 0;
  const at64 = dbAt64FtAt30W + 10 * Math.log10(watts / 30);
  return Math.round(64 * 10 ** ((at64 - PAGE_DB) / 20));
}

/**
 * Viewport inches per real foot: the floor plan's scale, else the typed Drawing Scale read as the walls read it
 * (enlarged-plans.ts planScaleOf). Null when the plan has no scale.
 */
export function hornInPerFt(sheet: Sheet): number | null {
  const scale = planScaleOf(sheet);
  return scale ? scale * 12 : null;
}

export type HornSpot = { readonly device: Device; readonly area: string; readonly watts: number; readonly reachFt: number; readonly xFt: number; readonly yFt: number };

/** The horns on a Sheet Plot has figures for, in plan feet. Empty when the plan has no scale. */
export function hornSpots(host: SystemHost, sheet: Sheet): HornSpot[] {
  const perFt = hornInPerFt(sheet);
  if (!perFt) return [];
  const feet = (paperIn: number): number => paperIn / perFt;
  return host.devices.flatMap((device) => {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id || !isWork(device)) return [];
    const table = hornTable(host, device);
    if (!table) return [];
    const watts = speakerTap(host, device).watts;
    // "Warehouse 3, North Rack Aisles" is in Warehouse 3; a horn with no Location goes by its zone.
    const area = deviceField(device, "location").split(",")[0]!.trim() || (deviceField(device, "zone").trim() ? `Zone ${deviceField(device, "zone").trim().replace(/^zone\s+/i, "")}` : "");
    return [{ device, area, watts, reachFt: hornReachFt(table.dbAt64FtAt30W, watts), xFt: feet(device.placement.xIn), yFt: feet(device.placement.yIn) }];
  });
}

/** One area's horns: the long line they hang on, how far they stray from it, and the biggest gap along it. */
function lineOf(spots: readonly HornSpot[]): { lengthFt: number; strays: number[]; gapFt: number } {
  const cx = spots.reduce((sum, s) => sum + s.xFt, 0) / spots.length;
  const cy = spots.reduce((sum, s) => sum + s.yFt, 0) / spots.length;
  let sxx = 0, syy = 0, sxy = 0;
  for (const s of spots) {
    sxx += (s.xFt - cx) ** 2;
    syy += (s.yFt - cy) ** 2;
    sxy += (s.xFt - cx) * (s.yFt - cy);
  }
  const angle = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const [ux, uy] = [Math.cos(angle), Math.sin(angle)];
  const along = spots.map((s) => (s.xFt - cx) * ux + (s.yFt - cy) * uy).sort((a, b) => a - b);
  const strays = spots.map((s) => Math.abs(-(s.xFt - cx) * uy + (s.yFt - cy) * ux));
  const gaps = along.slice(1).map((value, at) => value - along[at]!);
  return { lengthFt: along.at(-1)! - along[0]!, strays, gapFt: gaps.length ? Math.max(...gaps) : 0 };
}

export type HornLineHint = { readonly sheetId: string; readonly area: string; readonly horns: number; readonly watts: number; readonly reachFt: number; readonly kind: "oneLine" | "gap"; readonly feet: number };

/**
 * Horns of one area hung in a single line much longer than a horn's reach (four horns or more), or with a gap along
 * the line wider than two horns reach. A hint, never a fault: a narrow aisle or dock strip is one line on purpose.
 */
export function hornLineHints(host: SystemHost): HornLineHint[] {
  const out: HornLineHint[] = [];
  for (const sheet of (host.sections ?? []).flatMap((section) => section.sheets)) {
    const byArea = new Map<string, HornSpot[]>();
    for (const spot of hornSpots(host, sheet)) if (spot.area) byArea.set(spot.area, [...(byArea.get(spot.area) ?? []), spot]);
    for (const [area, spots] of byArea) {
      if (spots.length < 4) continue;
      const reachFt = Math.min(...spots.map((s) => s.reachFt));
      const watts = Math.min(...spots.map((s) => s.watts));
      const line = lineOf(spots);
      // One horn off the end (the last one round a corner, Simon & Schuster's HRN-1-39) still leaves a line.
      const off = line.strays.filter((feet) => feet >= reachFt / 2).length;
      if (off <= Math.max(1, Math.floor(spots.length * 0.15)) && line.lengthFt >= 4 * reachFt) out.push({ sheetId: sheet.id, area, horns: spots.length, watts, reachFt, kind: "oneLine", feet: Math.round(line.lengthFt) });
      else if (line.gapFt > 2 * reachFt) out.push({ sheetId: sheet.id, area, horns: spots.length, watts, reachFt, kind: "gap", feet: Math.round(line.gapFt) });
    }
  }
  return out;
}
