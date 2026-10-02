import { mAText, powerBudget, type BudgetRow } from "./budget.ts";
import type { Landing, PanelBuild } from "./build.ts";
import type { Table } from "./draw-kit.ts";

/**
 * The tables a panel sheet carries: the Termination Schedule (which board and
 * port each door lands on, Schneider's SEC-H03 table), the Power Budget, and
 * the job-wide Board Schedule and Power Supply Schedule (SEC-H01, SEC-H02).
 */

export type SheetOf = (typicalId: string) => string | null;

function typicalText(landing: Landing, sheetOf: SheetOf): string {
  const t = landing.door.typical;
  if (!t) return "None";
  const sheet = sheetOf(t.id);
  return `${t.family}${t.number}${sheet ? ` (${sheet})` : ""}`;
}

function lockText(landing: Landing): string {
  if (landing.lockOutput) return `${landing.lockOutput.supply.tag} ${landing.lockOutput.supply.product.outputWord} ${landing.lockOutput.output}`;
  if (!landing.board) return "";
  return landing.board.product.maker === "Verkada" ? `${landing.board.product.portWord} ${landing.port} relay (wet)` : "None";
}

function cablesText(landing: Landing): string {
  const spec = landing.door.wiring;
  return spec ? [...new Set(spec.cables.filter((c) => c.home).map((c) => c.code))].join(", ") : "";
}

export function terminationTable(build: PanelBuild, sheetOf: SheetOf): Table {
  const rows = build.landings.map((l) => [
    l.board?.position ?? "",
    l.board?.product.model ?? "No port",
    l.door.name,
    l.board ? `${l.board.product.portWord} ${l.port}` : "",
    typicalText(l, sheetOf),
    cablesText(l),
    lockText(l),
  ]);
  return {
    title: `Termination Schedule (${build.panel.tag})`,
    head: ["Position", "Board", "Door", "Port", "Typical", "Cables", "Lock Power"],
    rows: rows.length > 0 ? rows : [["", "", "No doors land on this panel yet", "", "", "", ""]],
    foot: "Land each conductor as Typical Terminations shows. For the device end, see the door's typical.",
  };
}

function feedsText(row: BudgetRow): string {
  const count = (kind: string, one: string, many: string): string => {
    const n = row.loads.filter((l) => l.kind === kind).length;
    return n === 0 ? "" : `${n} ${n === 1 ? one : many}`;
  };
  return [count("board", "board", "boards"), count("reader", "reader", "readers"), count("rex", "REX", "REX"), count("lock", "lock", "locks"), count("other", "other", "others")].filter(Boolean).join(", ") || "Nothing yet";
}

export function budgetCells(row: BudgetRow, watts?: number): string[] {
  const estimate = row.loads.some((l) => l.estimate) ? "*" : "";
  const gives = row.capacityMa === null ? "Not published" : `${mAText(row.capacityMa)}${watts ? ` (${watts} W)` : ""}`;
  const spare = row.capacityMa === null ? "" : row.totalMa <= row.capacityMa ? mAText(row.capacityMa - row.totalMa) : `Over by ${mAText(row.totalMa - row.capacityMa)}`;
  return [row.supply, row.product, feedsText(row), `${mAText(row.totalMa)}${estimate}`, gives, spare];
}

export const BUDGET_HEAD = ["Supply", "Part", "Feeds", "Load at 12 VDC", "Gives", "Spare"] as const;
export const ESTIMATE_FOOT = "* Includes usual draws for parts whose datasheet gives none (strike 450 mA, lock 300 mA, maglock 500 mA, reader 150 mA at 12 VDC). Confirm them before you order the supply.";

export function budgetTable(build: PanelBuild): Table {
  const watts = new Map(build.boards.map((b) => [`${b.product.model} (Position ${b.position})`, b.product.builtInWatts]));
  const rows = powerBudget(build).map((row) => budgetCells(row, watts.get(row.supply)));
  return { title: "Power Budget", head: [...BUDGET_HEAD], rows: rows.length > 0 ? rows : [["", "", "Nothing to power yet", "", "", ""]], foot: ESTIMATE_FOOT };
}

/** SEC-H01: one row per door across every panel. */
export function boardScheduleRows(builds: readonly PanelBuild[], sheetOf: SheetOf, typeOf: (tag: string) => string): string[][] {
  return builds.flatMap((b) =>
    b.landings.map((l) => [
      b.panel.room || "",
      b.panel.tag,
      typeOf(b.panel.tag),
      l.board ? `${l.board.position}` : "",
      l.board ? `${l.board.product.maker} ${l.board.product.model}` : "No port",
      l.door.name,
      l.board ? `${l.board.product.portWord} ${l.port}` : "",
      typicalText(l, sheetOf),
      lockText(l),
    ]),
  );
}

export const BOARD_HEAD = ["Location", "Enclosure", "Panel Type", "Position", "Board", "Door", "Port", "Typical", "Lock Power"] as const;

/** SEC-H02: every supply in every panel, with its budget. */
export function supplyScheduleRows(builds: readonly PanelBuild[]): string[][] {
  return builds.flatMap((b) => {
    const watts = new Map(b.boards.map((x) => [`${x.product.model} (Position ${x.position})`, x.product.builtInWatts]));
    return powerBudget(b).map((row) => [b.panel.tag, ...budgetCells(row, watts.get(row.supply))]);
  });
}
