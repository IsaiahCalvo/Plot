import { mAText, powerBudget, type BudgetRow } from "./budget.ts";
import { portText, type Landing, type PanelBuild } from "./build.ts";
import type { Table } from "./draw-kit.ts";
import { distributionName } from "./names.ts";
import { hasPim } from "./wireless.ts";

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
  if (landing.lockOutput) {
    const { supply, output } = landing.lockOutput;
    const on = supply.product.distribution ? distributionName(supply.tag) : supply.tag;
    return `${on} ${supply.product.outputWord} ${output}`;
  }
  if (!landing.board) return "";
  const spec = landing.door.wiring;
  const lock = !spec || spec.parts.some((p) => ["strike", "lock", "maglock", "exitDevice"].includes(p.kind));
  if (!lock) return "No lock";
  // A C2 lock talks to its PIM by radio and runs on its own batteries: no relay powers it (CLI-E2E-2).
  if (hasPim(spec)) return "None (battery lock)";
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
    portText(l),
    typicalText(l, sheetOf),
    cablesText(l),
    lockText(l),
  ]);
  return {
    title: `Termination Schedule (${build.panel.tag})`,
    head: ["Position", "Board", "Door", "Port", "Typical", "Cables", "Lock Power"],
    rows: rows.length > 0 ? rows : [["", "", "No doors land on this panel yet", "", "", "", ""]],
    foot: "Land each conductor as Typical Terminations shows. For the device end, see the door's typical.",
    rowRefs: build.landings.map((l) => ({ ref: `device:${l.door.id}`, label: l.door.name, shows: l.door.members.map((member) => member.id) })),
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
  const gives = row.capacityMa === null ? (watts ? `Not published (${watts} W input)` : "Not published") : mAText(row.capacityMa);
  const spare = row.capacityMa === null ? "" : /^AMAG/.test(row.product) ? "Unknown: AMAG publishes no board draw" : row.totalMa <= row.capacityMa ? mAText(row.capacityMa - row.totalMa) : `Over by ${mAText(row.totalMa - row.capacityMa)}`;
  return [row.supply, row.product, feedsText(row), `${mAText(row.totalMa)}${estimate}`, gives, spare];
}

export const BUDGET_HEAD = ["Supply", "Part", "Feeds", "Load at 12 VDC", "Gives", "Spare"] as const;
export const ESTIMATE_FOOT = "* Includes usual draws for parts whose datasheet gives none (strike 450 mA, lock 300 mA, maglock 500 mA, reader 150 mA at 12 VDC). Confirm them before you order the supply.";

export function budgetTable(build: PanelBuild): Table {
  const watts = new Map(build.boards.map((b) => [`${b.product.model} (Position ${b.position})`, b.product.builtInWatts]));
  const rows = powerBudget(build).map((row) => budgetCells(row, watts.get(row.supply)));
  return { title: "Power Budget", head: [...BUDGET_HEAD], rows: rows.length > 0 ? rows : [["", "", "Nothing to power yet", "", "", ""]], foot: ESTIMATE_FOOT };
}
