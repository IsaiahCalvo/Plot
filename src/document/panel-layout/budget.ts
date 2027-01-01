import { readerSwapOnly } from "../door-takeover.ts";
import { withCatalogRoles } from "../circuit/catalog.ts";
import { drawOf } from "../part-ratings.ts";
import type { PartKind, PartSpec, TypicalSpec } from "../typical-gen/types.ts";
import { deviceField, lockPowerValue } from "../device.ts";
import type { JobDoor } from "./doors.ts";
import { wetLockVolts, type Landing, type PanelBuild, type PlacedBoard, type PlacedSupply } from "./build.ts";
import { supplyVolts, wetFamily } from "./catalog.ts";
import { gatewayPartOf, gatewayProductOf, hasGateway, hubChainsPower, isGatewaySpec } from "./wireless.ts";
import { ESTIMATE_MA } from "./estimates.ts";
import { HUB_CLOSET_PART, hubClosetSupplyName } from "./gateway-supply.ts";
import { auxPartsOf, lockSupplyAuxPartsOf } from "./rex-power.ts";

export { ESTIMATE_MA };

/**
 * The power budget: each supply, what it feeds, and what it gives. Loads come
 * from the door's typical (a part's `drawMa` from its datasheet). A part with
 * no published draw takes the usual figure for its kind, marked as an
 * estimate so the sheet never passes a guess off as a fact.
 */

const LOCKS = new Set<PartKind>(["strike", "lock", "maglock", "exitDevice"]);

/**
 * A supply runs at or under 80 percent of its rating, the usual continuous-load
 * margin (NEC 210.19 and 215.2 size continuous loads at 125 percent, the same
 * 80 percent), so it keeps room to charge its batteries and take a lock's
 * inrush (bughunt 16, made by Claude, Isaiah may overrule). Plot splits its own
 * board supplies at this mark, and the panel check warns past it.
 */
export const SUPPLY_LOAD_SHARE = 0.8;

/** The most a supply should carry: 80 percent of its rating, in mA. */
export function supplyLimitMa(capacityMa: number): number {
  return Math.floor(capacityMa * SUPPLY_LOAD_SHARE);
}

export interface Load {
  readonly door: string;
  readonly what: string;
  readonly mA: number;
  readonly estimate: boolean;
  readonly kind: "reader" | "rex" | "lock" | "board" | "other";
  /** Powered from the lock power supply's AUX output (A10's motion sensor on E2), not the board. */
  readonly lockSupply?: true;
  /** A wireless lock hub (a GWE, a PIM): the Power Budget's Feeds names it a hub, not "other" (job 171). */
  readonly hub?: true;
}

export interface BudgetRow {
  /** "AC42 (Position A)", "LPS1-1-01". */
  readonly supply: string;
  readonly product: string;
  readonly loads: readonly Load[];
  readonly totalMa: number;
  /** Null: no published capacity (an AC12 on PoE). */
  readonly capacityMa: number | null;
  /**
   * Gateways the board's door ports power whose maker publishes no draw at 12 VDC (a WH32 in hub mode: "5 to 750 mA"
   * over 10 to 36 V). They count in Feeds but add nothing to the load (job 171 gap 6: an AC12 with two hubs read
   * "Nothing yet, 0 mA").
   */
  readonly unratedHubs?: number;
  /** A board's shared 12 V AUX output: the panel check words its overload itself. */
  readonly aux?: true;
}

function powered(part: PartSpec): boolean {
  return part.terminals.some((t) => t.role === "power+" || t.role === "power~") || LOCKS.has(part.kind);
}

function loadOf(door: string, part: PartSpec, volts?: string): Load | null {
  // What the user entered or the maker prints (part-ratings.ts), at the supply's volts where the maker gives both.
  const known = part.drawMa ?? drawOf(part, volts);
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
  return hasLatchRetraction(door.wiring) && !qelOnLockSupply(door.wiring) && !door.members.some((m) => /^(off|no|none|main)/i.test(deviceField(m, "exitSupply").trim()));
}

/**
 * The Typical runs its exit device's QEL power straight to the closet's lock power supply and draws no local supply
 * (no PS914): its drawing says the lock supply carries the QEL, so the panel gives it a lock output and the Power
 * Budget counts it. A2 and A3 (library A61, A62) home L4 "To Lock Power Supply" and say "give it its own fused 24 V
 * output"; the real set's one-line puts the door lock power supply in the telecom room (blind test set 10 job 02, answer
 * G002; round 3 gap: LPS1-1-01 read 0 mA, KAL-612 fix 170). A door that draws a PS914 (550 Madison SEC-L07) stays local.
 */
export function qelOnLockSupply(spec: Pick<TypicalSpec, "parts" | "cables"> | null | undefined): boolean {
  if (!spec || spec.parts.some((p) => p.kind === "powerSupply")) return false;
  const qel = new Set(spec.parts.filter((p) => p.kind === "exitDevice").map((p) => p.id));
  return spec.cables.some((cable) => /lock power/i.test(cable.home ?? "") && cable.conductors.some((k) => k.to.some((t) => qel.has(t.part) && /^QEL\b/i.test(t.terminal))));
}

/**
 * The supply that powers a Verkada door's lock instead of the controller, which then only gives it a dry contact:
 * "exit", an exit device on its own supply (localExitSupply); "door", a door his Lock Power field says is powered at
 * the door. Verkada: a crash bar must use an outside supply, the door's voltage switch at None (a dry relay); EDC on
 * Mt Holly's exit devices: "EDC will only provide a contact to activate the PSU unit" (KAL-699 gap 4: H01 printed
 * "Door 4 relay (wet)"). Null: the controller's relay powers the lock (wet).
 */
export function ownLockSupply(door: Pick<JobDoor, "wiring" | "members">): "exit" | "door" | null {
  if (localExitSupply(door)) return "exit";
  return door.members.some((m) => lockPowerValue(deviceField(m, "lockPower")) === "At door") ? "door" : null;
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
  // On a Mercury panel every gateway on the bus runs on the board supply (DPS1), so it counts there.
  if ((landing.pimBus ?? 1) > 1 && landing.board?.product.maker === "Verkada") return [];
  // An exit device on its own local supply draws nothing from the panel's supplies.
  const local = localExitSupply(landing.door);
  // A PIM door's lock runs on its own batteries (H02 reads "None (battery lock)").
  const battery = hasGateway(spec);
  const onSupply = new Set(lockSupplyAuxPartsOf(spec).map((p) => p.id));
  const gatePart = landing.gatewayVolts === 24 ? gatewayPartOf(spec) : null;
  const gate24 = gatePart ? gatewayProductOf(spec)?.mA24 : undefined;
  // A takeover door's REX is the old one, on its own existing power (hub job 161 gap 2; Mt Holly, KAL-699 gap 9: "7 REX").
  const takeover = landing.door.members.some(readerSwapOnly);
  const hubPart = gatewayPartOf(spec);
  const lockVolts = landing.lockOutput ? supplyVolts(landing.lockOutput.supply.product) : undefined;
  return spec.parts.filter((p) => !(battery && LOCKS.has(p.kind))).filter((p) => !(takeover && p.kind === "rex")).filter((p) => !p.byOthers || LOCKS.has(p.kind)).filter((p) => !(local && p.kind === "exitDevice")).filter(powered)
    .map((p) => { const load = loadOf(name, p, LOCKS.has(p.kind) || onSupply.has(p.id) ? lockVolts : undefined); return load && onSupply.has(p.id) ? { ...load, lockSupply: true as const } : load; })
    // A gateway the kit feeds 24 VDC draws its 24 VDC figure (build.ts Landing.gatewayVolts).
    .map((load) => (load && gate24 !== undefined && load.what === gatePart?.label ? { ...load, mA: gate24 } : load))
    .map((load) => (load && hubPart && load.what === hubPart.label ? { ...load, hub: true as const } : load))
    .filter((l): l is Load => l !== null);
}

/** What the lock power supply carries for a door: its lock, and anything on the supply's AUX output. */
export const onLockSupply = (load: Load): boolean => load.kind === "lock" || load.lockSupply === true;

const sum = (loads: readonly Load[]): number => loads.reduce((s, l) => s + l.mA, 0);

function boardRow(board: PlacedBoard, landings: readonly Landing[]): BudgetRow {
  const p = board.product;
  const mine = landings.filter((l) => l.board === board);
  // The column reads "Load at 12 VDC", so a lock the relay gives 24 VDC counts for the same power: twice its current.
  const at12 = (l: Landing, load: Load): Load => (load.kind === "lock" && p.maker === "Verkada" && wetLockVolts(l.door) === 24 ? { ...load, mA: load.mA * 2 } : load);
  const loads = mine.flatMap((l) => doorLoads(l).filter((load) => !load.lockSupply && (load.kind !== "lock" || !l.dryLock)).map((load) => at12(l, load)));
  // Verkada prints the box's AC input (60 W, 350 W), not a DC total; each door relay is rated on its own (check.ts).
  const capacityMa = null;
  const unratedHubs = mine.filter((l) => l.door.wiring && isGatewaySpec(l.door.wiring) && !gatewayPartOf(l.door.wiring)?.drawMa && ((l.pimBus ?? 1) === 1 || hubChainsPower(l.door.wiring))).length;
  return { supply: `${p.model} (Position ${board.position})`, product: `${p.maker} ${p.model}`, loads, totalMa: sum(loads), capacityMa, ...(unratedHubs > 0 ? { unratedHubs } : {}) };
}

function supplyRow(supply: PlacedSupply, build: PanelBuild): BudgetRow {
  let loads: Load[];
  // A lock supply that powers the boards too (the MaxFit, with no board supply beside it) carries both loads.
  const both = supply.role === "lock" && supply.product.boardsToo && !build.supplies.some((s) => s.role === "board") && build.supplies.find((s) => s.role === "lock" && s.product.boardsToo) === supply;
  if (supply.role === "lock") {
    loads = build.landings.filter((l) => l.lockOutput?.supply === supply).flatMap((l) => doorLoads(l).filter(onLockSupply));
    // An intercom door's strike on this supply (bughunt 16).
    for (const item of build.intercomLocks ?? []) {
      if (item.supply !== supply) continue;
      const landing: Landing = { door: item.door, board: null, port: 0, lockOutput: { supply, output: item.output }, dryLock: true };
      loads.push(...doorLoads(landing).filter(onLockSupply));
    }
    if (both) loads.push(...boardSideLoads(build, () => true, /^24\b/.test(supply.product.voltageSetting ?? "")));
  } else {
    // A second board supply (DPS2) feeds only its own boards and their doors (build.ts splitBoardPower).
    loads = boardSideLoads(build, (position) => !supply.feeds || (position !== undefined && supply.feeds.includes(position)));
  }
  return { supply: supply.tag, product: `${supply.product.maker} ${supply.product.model}`, loads, totalMa: sum(loads), capacityMa: supply.product.amps * 1000 };
}

/** The boards and what their doors draw from board power, for the boards `mine` takes. */
function boardSideLoads(build: PanelBuild, mine: (position: string | undefined) => boolean, at24 = false): Load[] {
  // On a 24 VDC supply a board draws what its maker gives at 24 VDC, where it gives it (LNL-1320-S3: 330 mA, not 550).
  const boards = build.boards.filter((b) => mine(b.position)).map((b): Load => ({ door: "", what: `${b.product.model} board (Position ${b.position})`, mA: (at24 ? b.product.selfMa24 : undefined) ?? b.product.selfMa ?? 0, estimate: Boolean(b.product.check), kind: "board" }));
  // A gateway on a supply of its own draws nothing from the board supply (gateway-supply.ts).
  const field = build.landings.filter((l) => mine(l.board?.position) && !l.localPower).flatMap((l) => doorLoads(l).filter((load) => !onLockSupply(load)));
  return [...boards.filter((b) => b.mA > 0), ...field];
}

/**
 * A Verkada board's shared 12 V AUX outputs and the motion sensors on them (AC43: 250 mA; AC62: two of 1 A).
 * A sensor moved to its own reader port counts in the board's row only (rex-power.ts).
 */
function auxRows(board: PlacedBoard, landings: readonly Landing[]): BudgetRow[] {
  const p = board.product;
  if (!p.auxMa || p.model === "AC41") return [];
  // A takeover door's REX is the old one, on its own existing power (Pinelands, hub job 161 gap 2).
  const mine = landings.filter((l) => l.board === board && l.door.wiring && (l.pimBus ?? 1) === 1 && !l.door.members.some(readerSwapOnly));
  const row = (name: string, on: readonly Landing[]): BudgetRow[] => {
    const loads = on.flatMap((l) => auxPartsOf(l.door.wiring!).map((part) => loadOf(l.door.name, part)).filter((x): x is Load => x !== null));
    if (loads.length === 0) return [];
    return [{ supply: `${p.model} (Position ${board.position}) ${name}`, product: `${p.maker} ${p.model}`, loads, totalMa: sum(loads), capacityMa: p.auxMa!, aux: true }];
  };
  return [...row("12 V AUX", mine.filter((l) => !l.rexPower)), ...row("12 V AUX2", mine.filter((l) => l.rexPower === "aux2"))];
}

/** One row per supply: Verkada controllers power their own doors; Mercury and i-PRO split boards and locks. */
export function powerBudget(build: PanelBuild): BudgetRow[] {
  const own = wetFamily(build.family) ? build.boards.flatMap((b) => [boardRow(b, build.landings), ...auxRows(b, build.landings)]) : [];
  return [...own, ...build.supplies.map((s) => supplyRow(s, build)), ...gatewaySupplyRows(build), ...hubSupplyRows(build)];
}

/**
 * The Verkada hubs past the first on a bus, on the supplies the BOM buys for them (set-schedules/bom.ts): two or more
 * on the hub supply in the panel's closet (gateway-supply.ts withHubClosetSupply), a lone one on an AL175ULX where it
 * hangs. The board's row feeds only the first hub, so without these H01 read "1 hub, 250 mA" for an AC12 with four
 * (blind test set 5 job 02, gap 5).
 */
export function hubSupplyRows(build: PanelBuild): BudgetRow[] {
  if (build.family !== "verkada") return [];
  const past = build.landings.filter((l) => (l.pimBus ?? 1) > 1 && !l.localPower && l.board?.product.maker === "Verkada" && l.door.wiring && isGatewaySpec(l.door.wiring) && !hubChainsPower(l.door.wiring) && /ACCX-HUB-/i.test(`${gatewayPartOf(l.door.wiring)?.productId ?? ""} ${gatewayPartOf(l.door.wiring)?.keyText ?? ""}`));
  const rooms = new Map<string, Landing[]>();
  for (const landing of past) {
    const lead = landing.door.lead;
    const room = landing.closetHubSupply ? "closet" : deviceField(lead, "location").trim().toLowerCase() || (lead.placement.kind === "placed" ? `${lead.placement.sheetId} ${Math.round(lead.placement.xIn)},${Math.round(lead.placement.yIn)}` : lead.id);
    rooms.set(room, [...(rooms.get(room) ?? []), landing]);
  }
  return [...rooms].map(([room, list]) => {
    const loads = list.flatMap((l) => doorLoads({ ...l, pimBus: 1 }).filter((load) => !onLockSupply(load)));
    const closet = room === "closet";
    return { supply: closet ? hubClosetSupplyName(build.panel.room.trim()) : `Supply at ${list[0]!.door.name}`, product: closet ? `Altronix ${HUB_CLOSET_PART}` : "Altronix AL175ULX", loads, totalMa: sum(loads), capacityMa: closet ? 6000 : 1750 };
  });
}

/** Each supply beside a wireless lock gateway, with the gateways it powers (gateway-supply.ts). */
export function gatewaySupplyRows(build: PanelBuild): BudgetRow[] {
  return (build.gatewaySupplies ?? []).map((supply) => {
    const loads = build.landings.filter((l) => supply.feeds.includes(l.door)).flatMap((l) => doorLoads(l).filter((load) => !onLockSupply(load)));
    return { supply: supply.tag, product: `${supply.product.maker} ${supply.product.model}`, loads, totalMa: sum(loads), capacityMa: supply.product.amps * 1000 };
  });
}

/** "1,250 mA". */
export function mAText(mA: number): string {
  return `${Math.round(mA).toLocaleString("en-US")} mA`;
}
