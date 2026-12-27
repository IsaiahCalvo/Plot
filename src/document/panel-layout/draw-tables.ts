import { gatewaySupplyRows, hubSupplyRows, mAText, ownLockSupply, powerBudget, type BudgetRow, type Load } from "./budget.ts";
import { HUB_CLOSET_AMPS, HUB_CLOSET_PART, hubClosetSupplies } from "./gateway-supply.ts";
import { portText, wetLockVolts, type Landing, type PanelBuild } from "./build.ts";
import type { Table } from "./draw-kit.ts";
import { outputWords } from "./names.ts";
import { hasGateway } from "./wireless.ts";
import { namesListed } from "./hub-groups.ts";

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

export function lockText(landing: Landing): string {
  if (landing.lockOutput) {
    const { supply, output } = landing.lockOutput;
    return outputWords(supply, output);
  }
  if (!landing.board) return "";
  const spec = landing.door.wiring;
  const lock = !spec || spec.parts.some((p) => ["strike", "lock", "maglock", "exitDevice"].includes(p.kind));
  // A Verkada roll-up door (D1): the door relay, set to dry, opens the operator (bughunt 17).
  if (!lock && landing.board.product.maker === "Verkada" && spec.parts.some((p) => p.kind === "doorOperator")) return `${landing.board.product.portWord} ${landing.port} relay (dry): door operator`;
  if (!lock) return "No lock";
  // A C2 lock talks to its PIM by radio and runs on its own batteries: no relay powers it (CLI-E2E-2).
  if (hasGateway(spec)) return "None (battery lock)";
  if (landing.board.product.maker !== "Verkada") return "None";
  // A lock on its own supply takes a dry contact that triggers that supply (KAL-699 gap 4, budget.ts ownLockSupply).
  const own = ownLockSupply(landing.door);
  const relay = `${landing.board.product.portWord} ${landing.port} relay`;
  return own === "exit" ? `${relay} (dry): exit device supply` : own === "door" ? `${relay} (dry): lock supply at door` : `${relay} (wet)${wetLockVolts(landing.door) === 24 ? ": 24 VDC" : ""}`;
}

function cablesText(landing: Landing): string {
  const spec = landing.door.wiring;
  // A door station's PoE run lands on a network switch, not on this panel (KAL-612 fixes 123, School 35 H04: the IX-DA's
  // A1 printed in the access panel's Cables column).
  return spec ? [...new Set(spec.cables.filter((c) => c.home && !/\bswitch\b/i.test(c.home)).map((c) => c.code))].join(", ") : "";
}

/**
 * The doors whose motion sensor left the full 12 V AUX (rex-power.ts): Typical Terminations draws one
 * door per Typical, so the exception is said under the table (bughunt 13).
 */
function movedFoot(build: PanelBuild): string {
  const at = (l: Landing): string => `${l.door.name} (${l.board?.position} ${portText(l)})`;
  const reader = build.landings.filter((l) => l.rexPower === "reader");
  const aux2 = build.landings.filter((l) => l.rexPower === "aux2");
  const list = (ls: readonly Landing[]): string => (ls.length > 1 ? `${ls.slice(0, -1).map(at).join(", ")} and ${at(ls.at(-1)!)}` : at(ls[0]!));
  const code = (ls: readonly Landing[]): string => ls[0]?.door.wiring?.cables.find((c) => Object.values(c.homeTerminals ?? {}).some((n) => /^12V\+ \(AUX/.test(n)))?.code ?? "REX";
  const out: string[] = [];
  if (reader.length > 0) out.push(` At ${list(reader)}, land ${code(reader)} Red and Black on that door's + and –, not the 12 V AUX.`);
  if (aux2.length > 0) out.push(` At ${list(aux2)}, land ${code(aux2)} Red and Black on AUX2's 12V+ and 12V–.`);
  return out.join("");
}

/**
 * An intercom door whose strike runs on this panel's lock supply (bughunt 16) takes no board port, but
 * its lock, relay and sensor power cables land here: a row of its own (bughunt 17).
 */
function intercomRows(build: PanelBuild, sheetOf: SheetOf): string[][] {
  return (build.intercomLocks ?? []).map(({ door, supply, output }) => {
    const spec = door.wiring;
    const relay = spec?.cables.flatMap((c) => c.conductors.flatMap((k) => k.to.map((t) => t.terminal))).find((name) => /^Relay \d/.test(name))?.replace(/ (NO|NC|COM)$/, "");
    const cables = spec ? [...new Set(spec.cables.filter((c) => /lock power|power supply|panel|board|controller/i.test(c.home ?? "")).map((c) => c.code))].join(", ") : "";
    const typical = door.typical ? `${door.typical.family}${door.typical.number}${sheetOf(door.typical.id) ? ` (${sheetOf(door.typical.id)})` : ""}` : "None";
    return ["", `Intercom ${door.lead.name}`, door.name, relay ?? "", typical, cables, outputWords(supply, output)];
  });
}

const TERMINATION_FOOT = "Land each conductor as Typical Terminations shows. For the device end, see the door's typical.";

/** The Termination grid's column keys (tables/termination.ts), in print order: a door row types into that grid. */
const TERMINATION_KEYS = ["position", "board", "door", "port", "typical", "cables", "lock"] as const;

/** Where the Power Budget's and Battery Standby's words come from: no grid holds them. */
export const BUDGET_WHY = "Plot works this out from the panel's parts and the doors on it. Change the panel's Model or its doors to change it.";

export function terminationTable(build: PanelBuild, sheetOf: SheetOf): Table {
  const intercoms = intercomRows(build, sheetOf);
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
    rows: rows.length + intercoms.length > 0 ? [...rows, ...intercoms] : [["", "", "No doors land on this panel yet", "", "", "", ""]],
    foot: `${TERMINATION_FOOT}${movedFoot(build)}`,
    rowRefs: [...build.landings.map((l) => l.door), ...(build.intercomLocks ?? []).map((item) => item.door)].map((door) => ({ ref: `device:${door.id}`, label: door.name, shows: door.members.map((member) => member.id) })),
    cells: { kind: "termination", keys: TERMINATION_KEYS },
  };
}

/**
 * A Panel Type's Termination Schedule: every panel the type stands for, each row led by its panel (Mt Holly schools,
 * KAL-699 gap 8: H01 was "Typical for" three AC62s yet printed the first one's 9 doors alone, so Folwell's 16 doors had
 * no panel table). Panels go in whole while the rows fit in `maxRows`; `leftOut` gets the panels past it, to be named
 * under the table (the Access Control Point Schedule lists every door's terminations). One panel prints as before.
 */
export function typeTerminationTable(builds: readonly PanelBuild[], sheetOf: SheetOf, maxRows = Infinity, leftOut?: (left: readonly PanelBuild[]) => string): Table {
  if (builds.length <= 1) return terminationTable(builds[0]!, sheetOf);
  const tables = builds.map((build) => terminationTable(build, sheetOf));
  let rows = 0;
  let kept = 0;
  for (const table of tables) {
    if (kept > 0 && rows + table.rows.length > maxRows) break;
    rows += table.rows.length;
    kept += 1;
  }
  const left = builds.slice(kept);
  const moved = tables.slice(0, kept).map((table) => (table.foot ?? "").slice(TERMINATION_FOOT.length)).join("");
  return {
    title: "Termination Schedule",
    head: ["Panel", ...tables[0]!.head],
    rows: tables.slice(0, kept).flatMap((table, at) => table.rows.map((row) => [builds[at]!.panel.tag, ...row])),
    foot: `${TERMINATION_FOOT}${moved}${left.length && leftOut ? ` ${leftOut(left)}` : ""}`,
    rowRefs: tables.slice(0, kept).flatMap((table) => table.rows.map((_, at) => table.rowRefs?.[at] ?? null)),
    // The Panel column is the grid's group: Plot's own words.
    cells: { kind: "termination", keys: ["", ...TERMINATION_KEYS] },
  };
}

function feedsText(row: BudgetRow): string {
  const hubs = row.loads.filter((l) => l.hub).length + (row.unratedHubs ?? 0);
  const count = (kind: string, one: string, many: string): string => {
    const n = row.loads.filter((l) => l.kind === kind && !l.hub).length;
    return n === 0 ? "" : `${n} ${n === 1 ? one : many}`;
  };
  return [count("board", "board", "boards"), count("reader", "reader", "readers"), count("rex", "REX", "REX"), count("lock", "lock", "locks"), count("other", "other", "others"), hubs ? `${hubs} ${hubs === 1 ? "hub" : "hubs"}` : ""].filter(Boolean).join(", ") || "Nothing yet";
}

export function budgetCells(row: BudgetRow, watts?: number): string[] {
  const estimate = row.loads.some((l) => l.estimate) ? "*" : "";
  const gives = row.capacityMa === null ? (watts ? `Not published (${watts} W input)` : "Not published") : mAText(row.capacityMa);
  const spare = row.capacityMa === null ? "" : /^AMAG/.test(row.product) ? "Unknown: AMAG publishes no board draw" : row.totalMa <= row.capacityMa ? mAText(row.capacityMa - row.totalMa) : `Over by ${mAText(row.totalMa - row.capacityMa)}`;
  // A hub with no published draw (a WH32): the load says so instead of a bare 0 mA (job 171 gap 6).
  const hubs = row.unratedHubs ? (row.totalMa === 0 ? "Not published (hubs)" : `${mAText(row.totalMa)}${estimate} plus hubs (not published)`) : "";
  return [row.supply, row.product, feedsText(row), hubs || `${mAText(row.totalMa)}${estimate}`, gives, spare];
}

export const BUDGET_HEAD = ["Supply", "Part", "Feeds", "Load at 12 VDC", "Gives", "Spare"] as const;
export const ESTIMATE_FOOT = "* Includes usual draws for parts whose datasheet gives none (strike 450 mA, lock 300 mA, maglock 500 mA, reader 150 mA at 12 VDC). Confirm them before you order the supply.";

/**
 * The Power Budget of a panel's page. A page that stands for other panels too ("Typical for ACP-1-01, ACP-1-02 ...") adds
 * each other panel's supplies out by its hubs: they power its own hubs, so the first panel's rows never stand for them
 * (blind test set 5 job 02 round 3: H01 listed ACP-1-01's three hub supplies of the eleven the BOM buys). Each panel's
 * own boards print a row each too, named by the panel's tag, since each board powers its own doors and first hub (round
 * 4: one "AC12 (Position A)" row stood for five AC12s).
 */
type BudgetEntry = { readonly row: BudgetRow; readonly panels: readonly PanelBuild[]; readonly raw: string };
const isHubCloset = (row: BudgetRow): boolean => row.product === `Altronix ${HUB_CLOSET_PART}` && row.supply.startsWith("Hub Supply in ");

/**
 * One closet's hub supply rows, one row each per AL600ULACMCB the BOM buys for that closet (set-schedules/bom.ts
 * hubSupplyPlan): every panel in the closet shares it, so it is not one supply a panel. Blind test set 5 job 02 round
 * 5: H01 printed 5 AL600ULACMCB rows, one a panel, while the BOM bought 2, one a closet. A closet whose hubs need more
 * than 6 A or 8 outputs prints a row for each supply ("(1 of 2)"). Rows already in `earlier` (this page's own panel)
 * take the other panels' hubs in.
 */
function sharedHubClosetRows(entries: readonly BudgetEntry[], earlier: BudgetEntry[] = []): BudgetEntry[] {
  const out: BudgetEntry[] = [];
  const merge = (list: BudgetEntry[], entry: BudgetEntry): boolean => {
    const at = list.findIndex((one) => isHubCloset(one.row) && one.row.supply.replace(/ \(\d+ of \d+\)$/, "") === entry.row.supply);
    if (at < 0) return false;
    const group = list.filter((one) => isHubCloset(one.row) && one.row.supply.replace(/ \(\d+ of \d+\)$/, "") === entry.row.supply);
    const loads = [...group.flatMap((one) => one.row.loads), ...entry.row.loads];
    const panels = [...new Set([...group.flatMap((one) => one.panels), ...entry.panels])];
    const split = hubClosetSplit(entry.row.supply, entry.row.product, loads, panels, entry.raw);
    const rest = list.filter((one) => !group.includes(one));
    list.splice(0, list.length, ...rest.slice(0, at), ...split, ...rest.slice(at));
    return true;
  };
  for (const entry of entries) {
    if (!isHubCloset(entry.row)) {
      out.push(entry);
      continue;
    }
    if (merge(earlier, entry) || merge(out, entry)) continue;
    out.push(...hubClosetSplit(entry.row.supply, entry.row.product, entry.row.loads, entry.panels, entry.raw));
  }
  return out;
}

/** A closet's hub loads on as many AL600ULACMCB rows as Altronix's 6 A and 8 outputs need, each hub on one. */
function hubClosetSplit(supply: string, product: string, loads: readonly Load[], panels: readonly PanelBuild[], raw: string): BudgetEntry[] {
  const doors = [...new Set(loads.map((load) => load.door))];
  const mA = loads.reduce((total, load) => total + load.mA, 0);
  const count = Math.max(1, hubClosetSupplies(mA, doors.length));
  const each = Math.ceil(doors.length / count);
  return Array.from({ length: count }, (_, i) => {
    const mine = new Set(doors.slice(i * each, (i + 1) * each));
    const part = loads.filter((load) => mine.has(load.door));
    const row: BudgetRow = { supply: count === 1 ? supply : `${supply} (${i + 1} of ${count})`, product, loads: part, totalMa: part.reduce((total, load) => total + load.mA, 0), capacityMa: HUB_CLOSET_AMPS * 1000 };
    return { row, panels, raw };
  });
}

export function budgetTable(build: PanelBuild, others: readonly PanelBuild[] = []): Table {
  const watts = new Map(build.boards.map((b) => [`${b.product.model} (Position ${b.position})`, b.product.builtInWatts]));
  const sharing = others.filter((other) => other !== build);
  const isBoard = (row: BudgetRow): boolean => /\(Position \w+\)/.test(row.supply);
  const named = (row: BudgetRow, panel: PanelBuild): BudgetRow => (sharing.length > 0 && isBoard(row) ? { ...row, supply: `${panel.panel.tag} ${row.supply}` } : row);
  const own = sharedHubClosetRows(powerBudget(build).map((row) => ({ row: named(row, build), panels: [build], raw: row.supply })));
  const names = new Set(own.map(({ row }) => row.supply));
  const more = sharedHubClosetRows(
    sharing.flatMap((other) => [...powerBudget(other).filter(isBoard).map((row) => named(row, other)), ...gatewaySupplyRows(other), ...hubSupplyRows(other)].map((row) => ({ row, panels: [other], raw: row.supply.replace(/^\S+ (?=\S+ \(Position )/, "") }))),
    own,
  ).map((entry) => {
    // Two panels' supplies of one name ("Supply at GW-1-04" twice): the second names its panel.
    const supply = names.has(entry.row.supply) ? `${entry.row.supply} (${entry.panels[0]!.panel.tag})` : entry.row.supply;
    names.add(supply);
    return { ...entry, row: { ...entry.row, supply } };
  });
  const all = [...own, ...more];
  // A page that stands for several panels names the hub each board powers (blind test 5 job 02 round 7: H01 read
  // "ACP-1-01 AC12 (Position A), 1 hub" and named none). EDC's closet boxes name each AC12's hubs: South River ES design
  // p.1, "AC12 (1) GWE-13 -> 12 -> 11 -> 10".
  const hubNames = (row: BudgetRow): string => {
    const names = [...new Set(row.loads.filter((load) => load.hub && load.door).map((load) => load.door))];
    return sharing.length > 0 && isBoard(row) && names.length > 0 && !row.unratedHubs ? ` (${namesListed(names)})` : "";
  };
  const rows = all.map(({ row, raw }) => { const cells = budgetCells(row, watts.get(raw)); cells[2] = `${cells[2]}${hubNames(row)}`; return cells; });
  const printed = rows.length > 0 ? rows : [["", "", "Nothing to power yet", "", "", ""]];
  const cells = { kind: "", keys: [], why: BUDGET_WHY, devices: rows.length > 0 ? all.map(({ panels }) => panels.map((one) => one.panel.device.id)) : [[build.panel.device.id]] };
  return { title: "Power Budget", head: [...BUDGET_HEAD], rows: printed, ...(rows.some((row) => (row[3] ?? "").endsWith("*")) ? { foot: ESTIMATE_FOOT } : {}), cells };
}
