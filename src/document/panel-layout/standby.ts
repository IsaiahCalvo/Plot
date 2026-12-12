import type { Battery } from "./catalog.ts";
import { supplyBatteryCount, type PanelBuild } from "./build.ts";
import { mAText, powerBudget, type BudgetRow } from "./budget.ts";
import type { Table } from "./draw-kit.ts";

/**
 * Battery Standby: each battery set in the panel, the supplies it backs, the load on it and the hours
 * it carries that load (beat Schneider, Nov 10: VA 28 05 00, 1.14.B asks battery-backed supplies "sized
 * for [8] hours of operation at actual connected load", and 1.6.F.6 the calculations).
 *
 * Only what the job holds goes in. The load is the Power Budget's own (every part drawing at once, at
 * 12 VDC). The batteries are the ones the panel build buys. Hours are the batteries' energy (volts x
 * amp-hours, so a pair reads the same in series or parallel) over the load's power, with nothing taken
 * off for supply losses, battery age or cold, and the foot says so. Where a figure is missing the cell
 * says which one, and no hours print. Made by Claude; Isaiah may overrule.
 */

export interface BatterySet {
  /** The Power Budget rows this set backs, by their Supply name. */
  readonly supplies: readonly string[];
  readonly batteries: readonly Battery[];
}

const TROVE2_LOCK = "eFlow104NB";

/**
 * Which supply each battery backs, by the same rules the build buys them with (build.ts batteries):
 * a kit's one supply board backs every kit row; each Altronix or LifeSafety supply has its own pair,
 * an AMAG supply one; a Verkada board carries its own. Null when the sets do not add up to the
 * batteries the build lists, so the table never shows a split the build did not make.
 */
export function batterySets(build: PanelBuild): BatterySet[] | null {
  if (build.family === "lens") return null;
  const sets: BatterySet[] = [];
  let left = [...build.batteries];
  const take = (n: number): Battery[] => {
    const out = left.slice(0, n);
    left = left.slice(n);
    return out;
  };
  // His battery pick (build.ts batteriesByHand): the panel's own batteries back its kit, its inside supplies and its
  // controllers together; each outside supply keeps its own.
  if (build.batteryHand) {
    const own = take(build.batteryHand.own);
    const ownNames = [
      ...build.supplies.filter((s) => s.inKit || !s.enclosureTag).map((s) => s.tag),
      ...(build.family === "verkada" ? build.boards.filter((b) => /^AC(41|42|43|62)$/.test(b.product.model)).map((b) => `${b.product.model} (Position ${b.position})`) : []),
    ];
    if (own.length > 0 && ownNames.length > 0) sets.push({ supplies: ownNames, batteries: own });
    for (const supply of build.supplies.filter((s) => !s.inKit && s.enclosureTag)) {
      const n = supplyBatteryCount(supply.product);
      if (n > 0) sets.push({ supplies: [supply.tag], batteries: take(n) });
    }
    return left.length > 0 || sets.some((set) => set.batteries.length === 0) ? null : sets;
  }
  const kit = build.supplies.filter((s) => s.inKit);
  const loose = build.supplies.filter((s) => !s.inKit);
  if (kit.length > 0) {
    // One eFlow board in the kit feeds its lock and board outputs: its batteries back both rows.
    const count = kit.some((s) => s.product.model === TROVE2_LOCK) ? 2 : 1;
    sets.push({ supplies: kit.map((s) => s.tag), batteries: take(count) });
  }
  if (build.family === "verkada") {
    for (const board of build.boards) {
      const model = board.product.model;
      if (model === "AC41" || model === "AC42" || model === "AC43" || model === "AC62") sets.push({ supplies: [`${model} (Position ${board.position})`], batteries: take(1) });
    }
  }
  // Each loose supply takes the batteries the build buys it (build.ts supplyBatteryCount): four on a Maximal33D, none on
  // an AL175ULX. A Maximal33D taking two left two over and the table read "Not worked out" (blind test set 10, job 01).
  for (const supply of loose) {
    const n = supplyBatteryCount(supply.product);
    if (n > 0) sets.push({ supplies: [supply.tag], batteries: take(n) });
  }
  const given = sets.reduce((sum, set) => sum + set.batteries.length, 0);
  if (left.length > 0 || given !== build.batteries.length || sets.some((set) => set.batteries.length === 0)) return null;
  return sets;
}

/** "2 x 12 V 7 Ah", "12 V 4.5 Ah". */
export function batteriesText(batteries: readonly Battery[]): string {
  const kinds = new Map<string, number>();
  for (const battery of batteries) kinds.set(`${battery.volts} V ${battery.ah} Ah`, (kinds.get(`${battery.volts} V ${battery.ah} Ah`) ?? 0) + 1);
  return [...kinds].map(([words, n]) => (n > 1 ? `${n} x ${words}` : words)).join(", ");
}

export interface StandbyRow {
  readonly set: BatterySet;
  readonly loadMa: number;
  /** A load in it is a usual figure, not a datasheet's. */
  readonly estimate: boolean;
  /** Hours at this load, or null with `why`. */
  readonly hours: number | null;
  readonly why?: string;
}

/** The volts the Power Budget's loads are stated at. */
const LOAD_VOLTS = 12;

export function standbyRows(build: PanelBuild): StandbyRow[] | null {
  const panelSets = batterySets(build);
  if (!panelSets) return null;
  // A supply beside a wireless lock gateway backs that gateway and the ones after it on its own battery (gateway-supply.ts).
  const sets = [...panelSets, ...(build.gatewaySupplies ?? []).map((supply): BatterySet => ({ supplies: [supply.tag], batteries: supply.batteries }))];
  const budget = new Map(powerBudget(build).map((row): [string, BudgetRow] => [row.supply, row]));
  return sets.map((set) => {
    const rows = set.supplies.map((name) => budget.get(name)).filter((row): row is BudgetRow => row !== undefined);
    const loadMa = rows.reduce((sum, row) => sum + row.totalMa, 0);
    const estimate = rows.some((row) => row.loads.some((load) => load.estimate));
    const wh = set.batteries.reduce((sum, battery) => sum + battery.volts * battery.ah, 0);
    if (rows.length < set.supplies.length) return { set, loadMa, estimate, hours: null, why: "No load listed for this supply" };
    // AMAG publishes no draw for its boards, so the board supply's true load is not known.
    if (rows.some((row) => /^AMAG/.test(row.product))) return { set, loadMa, estimate, hours: null, why: "Not known: AMAG publishes no board draw" };
    if (loadMa <= 0) return { set, loadMa, estimate, hours: null, why: "No load yet" };
    return { set, loadMa, estimate, hours: wh / ((loadMa / 1000) * LOAD_VOLTS) };
  });
}

/** "5.6 h", "12 h", "0.8 h": one decimal under ten hours, whole hours from there. */
export function hoursText(hours: number): string {
  return hours >= 10 ? `${Math.floor(hours)} h` : `${(Math.floor(hours * 10) / 10).toFixed(1)} h`;
}

export const STANDBY_HEAD = ["Backs", "Batteries", "Load at 12 VDC", "Standby at This Load"] as const;
export const STANDBY_FOOT = "Standby is the batteries' energy over the load with every part drawing, and nothing off for supply losses, age or cold. Check it against the hours the spec asks. * as above.";

/** Where Battery Standby's words come from: no grid holds them, so a double-click says so (draw-kit.ts, `TableCells`). */
export const STANDBY_WHY = "Plot works this out from the panel's batteries and the load on its supplies. Change the panel's Model or its doors to change it.";

export function standbyTable(build: PanelBuild): Table | null {
  const rows = standbyRows(build);
  const cells = (count: number) => ({ kind: "", keys: [], why: STANDBY_WHY, devices: Array.from({ length: count }, () => [build.panel.device.id]) });
  if (rows === null) return { title: "Battery Standby", head: [...STANDBY_HEAD], rows: [["", "Plot can't tell which supply each battery backs here", "", "Not worked out"]], cells: cells(1) };
  if (rows.length === 0) return null;
  return {
    title: "Battery Standby",
    head: [...STANDBY_HEAD],
    rows: rows.map((row) => [row.set.supplies.join(", "), batteriesText(row.set.batteries), row.loadMa > 0 ? `${mAText(row.loadMa)}${row.estimate ? "*" : ""}` : "", row.hours === null ? row.why ?? "" : `${hoursText(row.hours)}${row.estimate ? "*" : ""}`]),
    foot: STANDBY_FOOT,
    cells: cells(rows.length),
  };
}
