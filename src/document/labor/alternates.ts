import type { PlotDocument } from "../model.ts";
import type { Device } from "../device.ts";
import { alternateOf, alternatesIn, alternateWords } from "../device-alternate.ts";
import type { LaborEstimate, LaborLine } from "./estimate.ts";

/**
 * Labor for each add alternate, priced apart from the base bid as the Bill of Materials lists its Devices (RSA's
 * Anchorage support-sites set, blind test set 9 job 04: SN-E201 and SN-E302, "Base bid: no work required. Additive
 * alternate #1: provide all work as shown on this sheet"; the owner prices the alternate on its own line). The base
 * estimate counts the job without any alternate's Devices; an alternate's lines are what its Devices add to that,
 * so a head-end line that grows with the cameras grows by the alternate's share only.
 */
export type AlternateLabor = {
  readonly alternate: number;
  /** "Add Alternate 1". */
  readonly name: string;
  readonly hours: number;
  readonly dollars: number;
  readonly lines: readonly LaborLine[];
};

const round2 = (value: number): number => Math.round(value * 100) / 100;

/**
 * A line whose tier is set by a count, priced on each bid from that bid's own Devices: the lift rental (EDC's Copper
 * Calculator, 1 day up to 10 drops that need a lift, 1 week for 11 to 50). Counting the alternate on top of the base
 * bid gave Anchorage's base bid (10 cameras up high) the day and its 8-camera alternate the week (blind test set 9
 * job 04 round 3, item 1).
 */
const ownTier = (line: LaborLine): boolean => line.rate.startsWith("cam.lift.");
const keyOf = (line: LaborLine): string => `${line.calculator}|${line.rate}|${line.system}`;

/** What `more` adds over `base`, line by line: the same rate with a larger count, or a rate the base has none of. */
export function addedLines(base: readonly LaborLine[], more: readonly LaborLine[], mine?: ReadonlySet<string>): LaborLine[] {
  const was = new Map(base.map((line) => [keyOf(line), line] as const));
  return more.flatMap((line): LaborLine[] => {
    const before = was.get(keyOf(line));
    if (!before) return [mine ? { ...line, devices: line.devices.filter((device) => mine.has(device)) } : line];
    const dollars = round2(line.dollars - before.dollars);
    const hours = line.hours === null ? null : round2(line.hours - (before.hours ?? 0));
    const qty = round2(line.qty - before.qty);
    if (Math.abs(dollars) < 0.005 && Math.abs(hours ?? 0) < 0.005 && Math.abs(qty) < 0.005) return [];
    const had = new Set(before.devices);
    return [{ ...line, qty, hours, dollars, devices: line.devices.filter((device) => (mine ? mine.has(device) : !had.has(device))) }];
  });
}

/**
 * The estimate with its add alternates split out: the base bid's lines and totals, and each alternate's own lines
 * and totals under `alternates`. A job with no alternate gets `count(doc)` unchanged.
 */
export function withAlternateLabor(doc: PlotDocument, count: (doc: PlotDocument) => LaborEstimate, namer: (doc: PlotDocument) => (device: Device) => string): LaborEstimate {
  const numbers = alternatesIn(doc.devices);
  if (numbers.length === 0) return count(doc);
  const only = (n: number | null): PlotDocument => ({ ...doc, devices: doc.devices.filter((device) => alternateOf(device) === null || alternateOf(device) === n) });
  const full = count(doc);
  const base = count(only(null));
  const alternates = numbers.map((n): AlternateLabor => {
    const withIt = only(n);
    // A tag reads "Student Nutrition/C-1-12" only while another building holds a C-1-12, so name them in this count's job.
    const name = namer(withIt);
    const mine = new Set(withIt.devices.filter((device) => alternateOf(device) === n).map(name));
    const added = addedLines(base.lines, count(withIt).lines, mine).filter((line) => !ownTier(line));
    // A lift is rented per bid: its tier follows the alternate's own cameras up high, never the base bid's plus them.
    const own = count({ ...doc, devices: doc.devices.filter((device) => alternateOf(device) === n) }).lines.filter(ownTier);
    const lines = [...added, ...own.map((line) => ({ ...line, devices: line.devices.filter((device) => mine.has(device)) }))];
    return {
      alternate: n,
      name: alternateWords(n),
      hours: round2(lines.reduce((sum, line) => sum + (line.hours ?? 0), 0)),
      dollars: round2(lines.reduce((sum, line) => sum + line.dollars, 0)),
      lines,
    };
  });
  const words = alternates.map((one) => `${one.name}: ${one.hours} h, $${one.dollars.toLocaleString("en-US")}`).join("; ");
  return {
    ...base,
    noRate: full.noRate,
    byDevice: full.byDevice,
    alternates,
    notes: [...base.notes, `The hours and dollars above are the base bid. Each add alternate is priced on its own lines (${words}).`],
  };
}
