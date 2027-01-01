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
/**
 * `topW` is the horn's highest tap (Bogen's BDT30A taps 30/15/7.5/3.7/1.8 W at 70 V). Each doubling of the tap adds
 * 3 dB, so a horn on its top tap reaches farther and a floor takes fewer horns: EDC hangs its BDT30As at 30 W at Simon &
 * Schuster (48 horns, 12 in Warehouse 2 in 3 rows of 4; PA Design Document p1, Nyquist calculator sheet C4000).
 */
const HORN_TABLES: readonly { readonly product: RegExp; readonly dbAt64FtAt30W: number; readonly topW: number; readonly source: string }[] = [
  { product: /\bBDT30A\b/i, dbAt64FtAt30W: 97, topW: 30, source: "Bogen BDT30A spec sheet, SPL by distance and taps" },
  // The library's own horn (V3). Bogen's SPT15A spec sheet: "121 dB @ four feet on axis with 15 watt input @ 1000 Hz",
  // its SPL table 97 dB at 64 ft on 15 W, taps 15/7.5/3.8/1.8/0.9 W at 70 V. On this table's 30 W footing that is
  // 100 dB, so it reaches about 80 ft at 15 W and 57 ft at 7.5 W. Blind test set 11 job 03 bug 6: `paging coverage`
  // knew no chart for it, so the fire station's bay horns could not be checked.
  { product: /\bSPT-?15A\b/i, dbAt64FtAt30W: 100, topW: 15, source: "Bogen SPT15A spec sheet, SPL by distance and taps" },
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

export type HornSpot = {
  readonly device: Device;
  readonly area: string;
  readonly watts: number;
  readonly reachFt: number;
  /** The horn's top tap and its reach there (HORN_TABLES). */
  readonly topW: number;
  readonly topReachFt: number;
  readonly xFt: number;
  readonly yFt: number;
};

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
    return [{ device, area, watts, reachFt: hornReachFt(table.dbAt64FtAt30W, watts), topW: table.topW, topReachFt: hornReachFt(table.dbAt64FtAt30W, table.topW), xFt: feet(device.placement.xIn), yFt: feet(device.placement.yIn) }];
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

/**
 * An area's horns split into parallel lines: across the area's long axis, a step wider than one reach starts a new
 * line. Each line's length along the axis. Simon & Schuster's Warehouse 3 hangs two lines of 12 and 14 horns, about
 * 500 ft long and about 185 ft apart (blind test set 3, job 03, round 2 gap 6); the one-line hint said nothing.
 */
function parallelLines(spots: readonly HornSpot[], reachFt: number): { lines: { horns: number; lengthFt: number; widthFt: number }[]; apartFt: number; lengthFt: number; spanFt: number } {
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
  const placed = spots.map((s) => ({ along: (s.xFt - cx) * ux + (s.yFt - cy) * uy, across: -(s.xFt - cx) * uy + (s.yFt - cy) * ux })).sort((a, b) => a.across - b.across);
  const groups: (typeof placed)[] = [];
  for (const one of placed) {
    const last = groups.at(-1);
    if (last && one.across - last.at(-1)!.across <= reachFt) last.push(one);
    else groups.push([one]);
  }
  const middles = groups.map((group) => group.reduce((sum, p) => sum + p.across, 0) / group.length);
  const apart = middles.slice(1).map((value, at) => value - middles[at]!);
  return {
    lines: groups.map((group) => {
      const along = group.map((p) => p.along);
      return { horns: group.length, lengthFt: Math.max(...along) - Math.min(...along), widthFt: group.at(-1)!.across - group[0]!.across };
    }),
    apartFt: apart.length ? Math.max(...apart) : 0,
    lengthFt: Math.max(...placed.map((p) => p.along)) - Math.min(...placed.map((p) => p.along)),
    spanFt: placed.at(-1)!.across - placed[0]!.across,
  };
}

export type HornLineHint = {
  readonly sheetId: string;
  readonly area: string;
  readonly horns: number;
  readonly watts: number;
  readonly reachFt: number;
  /**
   * "lines": two or more parallel lines, `lines` of them, `feet` apart at most, each `lengthFt` long or more.
   * "strip": the horns reach a strip `feet` deep and `lengthFt` long, at least twice as long as it is deep.
   */
  readonly kind: "oneLine" | "gap" | "lines" | "strip";
  readonly feet: number;
  readonly lines?: number;
  readonly lengthFt?: number;
  /** The horns' top tap when they hang below it, with its reach (HORN_TABLES). */
  readonly topW?: number;
  readonly topReachFt?: number;
};

/**
 * Horns of one area hung in a single line much longer than a horn's reach (four horns or more), in parallel lines
 * farther apart than two horns reach, or with a gap along the line wider than two horns reach. A hint, never a fault:
 * a narrow aisle or dock strip is one line on purpose.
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
      const topW = Math.min(...spots.map((s) => s.topW));
      const top = watts < topW ? { topW, topReachFt: Math.min(...spots.map((s) => s.topReachFt)) } : {};
      const base = { sheetId: sheet.id, area, horns: spots.length, watts, reachFt, ...top };
      const line = lineOf(spots);
      // One horn off the end (the last one round a corner, Simon & Schuster's HRN-1-39) still leaves a line.
      const off = line.strays.filter((feet) => feet >= reachFt / 2).length;
      if (off <= Math.max(1, Math.floor(spots.length * 0.15)) && line.lengthFt >= 4 * reachFt) {
        out.push({ ...base, kind: "oneLine", feet: Math.round(line.lengthFt) });
        continue;
      }
      // Rows of a grid stand within two reaches of each other, so the floor between them is covered (EDC's Warehouse 2).
      const rows = parallelLines(spots, reachFt);
      const long = rows.lines.length >= 2 && rows.lines.every((one) => one.horns >= 3 && one.lengthFt >= 4 * reachFt && one.widthFt <= reachFt);
      if (long && rows.apartFt > 2 * reachFt) out.push({ ...base, kind: "lines", feet: Math.round(rows.apartFt), lines: rows.lines.length, lengthFt: Math.round(Math.min(...rows.lines.map((one) => one.lengthFt))) });
      else if (line.gapFt > 2 * reachFt) out.push({ ...base, kind: "gap", feet: Math.round(line.gapFt) });
      // Two lines 90 ft apart reach a strip about 200 ft deep: Simon & Schuster's Warehouse 3 is about 300 ft deep, and
      // EDC hangs 5 rows there (PA Design Document p1). A strip twice as long as it is deep is a line of horns, widened.
      else if (rows.lengthFt >= 2 * (rows.spanFt + 2 * reachFt)) out.push({ ...base, kind: "strip", feet: Math.round(rows.spanFt + 2 * reachFt), lengthFt: Math.round(rows.lengthFt) });
    }
  }
  return out;
}
