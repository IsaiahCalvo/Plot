import { withCatalogRoles } from "../circuit/catalog.ts";
import type { PartKind, PartSpec, TypicalSpec } from "../typical-gen/types.ts";
import { deviceField } from "../device.ts";
import type { JobDoor } from "./doors.ts";
import type { Landing, PanelBuild, PlacedBoard, PlacedSupply } from "./build.ts";
import { hasPim } from "./wireless.ts";

/**
 * The power budget: each supply, what it feeds, and what it gives. Loads come
 * from the door's typical (a part's `drawMa` from its datasheet). A part with
 * no published draw takes the usual figure for its kind, marked as an
 * estimate so the sheet never passes a guess off as a fact.
 */

/** Usual draw at 12 VDC, mA, for a part with no `drawMa`. */
export const ESTIMATE_MA: Partial<Record<PartKind, number>> = {
  cardReader: 150,
  rex: 65,
  strike: 450,
  lock: 300,
  maglock: 500,
  exitDevice: 900,
  intercom: 300,
  pushButton: 0,
};

const LOCKS = new Set<PartKind>(["strike", "lock", "maglock", "exitDevice"]);

export interface Load {
  readonly door: string;
  readonly what: string;
  readonly mA: number;
  readonly estimate: boolean;
  readonly kind: "reader" | "rex" | "lock" | "board" | "other";
}

export interface BudgetRow {
  /** "AC42 (Position A)", "LPS1-1-01". */
  readonly supply: string;
  readonly product: string;
  readonly loads: readonly Load[];
  readonly totalMa: number;
  /** Null: no published capacity (an AC12 on PoE). */
  readonly capacityMa: number | null;
}

function powered(part: PartSpec): boolean {
  return part.terminals.some((t) => t.role === "power+" || t.role === "power~") || LOCKS.has(part.kind);
}

function loadOf(door: string, part: PartSpec): Load | null {
  const known = part.drawMa;
  const guess = ESTIMATE_MA[part.kind];
  const mA = known ?? guess;
  if (mA === undefined || mA === 0) return null;
  const kind = part.kind === "cardReader" ? "reader" : part.kind === "rex" ? "rex" : LOCKS.has(part.kind) ? "lock" : "other";
  return { door, what: part.label, mA, estimate: known === undefined, kind };
}

/** The door's typical has an exit device with electric latch retraction (Von Duprin QEL). */
export function hasLatchRetraction(spec: Pick<TypicalSpec, "parts"> | undefined): boolean {
  return !!spec?.parts.some((p) => p.kind === "exitDevice" && p.terminals.some((t) => /^QEL\b/i.test(t.name)));
}

/**
 * The latch retraction runs on its own supply at the door (Von Duprin PS914),
 * as 550 Madison draws it: per door, on unless his Exit Device Supply field
 * says Off, when the main lock supply is big enough (Isaiah, 2026-10-02).
 */
export function localExitSupply(door: Pick<JobDoor, "wiring" | "members">): boolean {
  return hasLatchRetraction(door.wiring) && !door.members.some((m) => /^(off|no|none|main)/i.test(deviceField(m, "exitSupply").trim()));
}

/** Every powered part at one door, from its typical; a door with no wiring gets a reader, a REX and a strike, estimated. */
export function doorLoads(landing: Landing): Load[] {
  const name = landing.door.name;
  const spec = landing.door.wiring ? withCatalogRoles(landing.door.wiring) : null;
  if (!spec) {
    return [
      { door: name, what: "Card Reader", mA: ESTIMATE_MA.cardReader!, estimate: true, kind: "reader" },
      { door: name, what: "Request-to-exit", mA: ESTIMATE_MA.rex!, estimate: true, kind: "rex" },
      { door: name, what: "Lock", mA: ESTIMATE_MA.strike!, estimate: true, kind: "lock" },
    ];
  }
  // A PIM chained second to fourth on Door 1 runs on its own 12 VDC supply (Verkada: "Each hub must be
  // powered individually"), so it draws nothing from the panel (bughunt 7).
  if ((landing.pimBus ?? 1) > 1) return [];
  // An exit device on its own local supply draws nothing from the panel's supplies.
  const local = localExitSupply(landing.door);
  // A PIM door's lock runs on its own batteries (H02 reads "None (battery lock)").
  const battery = hasPim(spec);
  return spec.parts.filter((p) => !(battery && LOCKS.has(p.kind))).filter((p) => !p.byOthers || LOCKS.has(p.kind)).filter((p) => !(local && p.kind === "exitDevice")).filter(powered).map((p) => loadOf(name, p)).filter((l): l is Load => l !== null);
}

const sum = (loads: readonly Load[]): number => loads.reduce((s, l) => s + l.mA, 0);

function boardRow(board: PlacedBoard, landings: readonly Landing[]): BudgetRow {
  const mine = landings.filter((l) => l.board === board);
  const loads = mine.flatMap((l) => doorLoads(l).filter((load) => load.kind !== "lock" || !l.dryLock));
  const p = board.product;
  // Verkada prints the box's AC input (60 W, 350 W), not a DC total; each door relay is rated on its own (check.ts).
  const capacityMa = null;
  return { supply: `${p.model} (Position ${board.position})`, product: `${p.maker} ${p.model}`, loads, totalMa: sum(loads), capacityMa };
}

function supplyRow(supply: PlacedSupply, build: PanelBuild): BudgetRow {
  let loads: Load[];
  if (supply.role === "lock") {
    loads = build.landings.filter((l) => l.lockOutput?.supply === supply).flatMap((l) => doorLoads(l).filter((load) => load.kind === "lock"));
  } else {
    const boards = build.boards.map((b): Load => ({ door: "", what: `${b.product.model} board (Position ${b.position})`, mA: b.product.selfMa ?? 0, estimate: Boolean(b.product.check), kind: "board" }));
    const field = build.landings.flatMap((l) => doorLoads(l).filter((load) => load.kind !== "lock"));
    loads = [...boards.filter((b) => b.mA > 0), ...field];
  }
  return { supply: supply.tag, product: `${supply.product.maker} ${supply.product.model}`, loads, totalMa: sum(loads), capacityMa: supply.product.amps * 1000 };
}

/** One row per supply: Verkada controllers power their own doors; Mercury and i-PRO split boards and locks. */
export function powerBudget(build: PanelBuild): BudgetRow[] {
  const own = build.family === "verkada" ? build.boards.map((b) => boardRow(b, build.landings)) : [];
  return [...own, ...build.supplies.map((s) => supplyRow(s, build))];
}

/** "1,250 mA". */
export function mAText(mA: number): string {
  return `${Math.round(mA).toLocaleString("en-US")} mA`;
}
